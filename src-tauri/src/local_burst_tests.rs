//! Exercise the real managed engine and native client with disposable accounts and silent PCM.
use crate::local_secret_test_support::test_engine;
use phemios_core::{local::Engine, network::Client, playback::Player};
use serde_json::{Value, json};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::Barrier,
    thread,
    time::{Duration, Instant},
};

struct Workspace(PathBuf);
impl Drop for Workspace {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

fn silent_track(path: &Path, seconds: u32) {
    let len = 48_000 * seconds * 4;
    let mut wav = b"RIFF".to_vec();
    wav.extend((36 + len).to_le_bytes());
    wav.extend(b"WAVEfmt \x10\0\0\0\x01\0\x02\0");
    wav.extend(48_000_u32.to_le_bytes());
    wav.extend(192_000_u32.to_le_bytes());
    wav.extend(b"\x04\0\x10\0data");
    wav.extend(len.to_le_bytes());
    wav.resize(44 + len as usize, 0);
    fs::write(path, wav).unwrap();
}

fn scan(engine: &Engine, admin: &Client) -> String {
    let body = engine.scan_request(true, 1).unwrap();
    let task = admin
        .request("POST", "/api/admin/v1/scan", &[], Some(&body))
        .unwrap();
    engine.accepted_scan().unwrap();
    format!("/api/admin/v1/tasks/{}", task["task_id"].as_u64().unwrap())
}
fn complete(admin: &Client, url: &str) {
    let deadline = Instant::now() + Duration::from_secs(60);
    loop {
        let task = admin.request("GET", url, &[], None).unwrap();
        match task["status"].as_str() {
            Some("completed") => return,
            Some("queued" | "running") if Instant::now() < deadline => {
                thread::sleep(Duration::from_millis(50))
            }
            _ => panic!("scan did not complete: {task}"),
        }
    }
}

fn burst(admin: &Client, user: &Client, track: &str) {
    let barrier = Barrier::new(18);
    let mut timings = thread::scope(|scope| {
        let reads: Vec<_> = (0..18)
            .map(|i| {
                let client = if i % 2 == 0 { admin } else { user };
                let barrier = &barrier;
                scope.spawn(move || {
                    let (path, params): (&str, &[(&str, &str)]) = match i {
                        0 => ("/api/v1/waveform", &[("ref", track)]),
                        1 => ("/api/me/v1/parental", &[]),
                        2 | 3 => ("/api/auth/v1/session", &[]),
                        _ if i % 3 == 0 => ("/api/v1/presentation/artists", &[("limit", "50")]),
                        _ if i % 3 == 1 => ("/api/v1/presentation/albums", &[("limit", "50")]),
                        _ => ("/api/v1/presentation/tracks", &[("limit", "50")]),
                    };
                    barrier.wait();
                    let now = Instant::now();
                    let value = client
                        .request("GET", path, params, None)
                        .unwrap_or_else(|e| panic!("{path}: {e}"));
                    assert!(value.is_object(), "{path}");
                    if i == 0 {
                        assert!(
                            value["peaks"]
                                .as_array()
                                .is_some_and(|peaks| !peaks.is_empty())
                        );
                    }
                    now.elapsed()
                })
            })
            .collect();
        reads
            .into_iter()
            .map(|r| r.join().unwrap())
            .collect::<Vec<_>>()
    });
    timings.sort();
    eprintln!(
        "18 simultaneous reads, median {:?}, max {:?}",
        timings[8], timings[17]
    );
}

fn exercise(with_output: bool) {
    let executable = PathBuf::from(
        std::env::var_os("PHEMIOS_TRANSFER_ENGINE").expect("supply the tested engine"),
    );
    let root = std::env::temp_dir().join(format!(
        "phemios-burst-{}-{with_output}",
        std::process::id()
    ));
    fs::create_dir(&root).unwrap();
    let _workspace = Workspace(root.clone());
    let folder = root
        .join("source")
        .join("Example Artist")
        .join("Example Album");
    fs::create_dir_all(&folder).unwrap();
    silent_track(&folder.join("01.wav"), if with_output { 45 } else { 2 });
    let mut engine = test_engine(root.join("local"), executable);
    let bootstrap = engine.start_managed().unwrap();
    let password = "Fictional-burst-password-123";
    for (name, role) in [("operator", "admin"), ("listener", "user")] {
        bootstrap
            .request(
                "POST",
                "/api/admin/v1/accounts",
                &[],
                Some(&json!({"username":name,"password":password,"role":role})),
            )
            .unwrap();
    }
    let admin = engine.login_account("operator", password).unwrap();
    let user = engine.login_account("listener", password).unwrap();
    engine.add_roots(&[root.join("source")]).unwrap();
    complete(&admin, &scan(&engine, &admin));
    let tracks = user
        .request(
            "GET",
            "/api/v1/presentation/tracks",
            &[("limit", "50")],
            None,
        )
        .unwrap();
    let track = tracks["items"][0]["reference"]
        .as_str()
        .expect("scanned fixture");
    let player = Player::default();
    let position = || {
        let snapshot = player.snapshot().unwrap();
        assert_eq!(snapshot["status"], "playing", "{snapshot}");
        snapshot["position_ms"].as_u64().unwrap()
    };
    let before = if with_output {
        player
            .start(
                user.clone(),
                vec![track.into()],
                String::new(),
                0,
                "without-effects",
            )
            .unwrap();
        let deadline = Instant::now() + Duration::from_secs(10);
        loop {
            let state = player.snapshot().unwrap();
            if state["position_ms"].as_u64().unwrap_or_default() > 100 {
                break position();
            }
            assert!(Instant::now() < deadline, "no PCM progress: {state}");
            thread::sleep(Duration::from_millis(50));
        }
    } else {
        0
    };
    let started = Instant::now();
    burst(&admin, &user, track);
    let route = "/api/me/v1/annotation";
    let query = [("ref", track)];
    user.request(
        "PUT",
        route,
        &query,
        Some(&json!({"loved":true,"rating":4,"note":"Example"})),
    )
    .unwrap();
    let task = scan(&engine, &admin);
    user.request("GET", "/api/auth/v1/session", &[], None)
        .unwrap();
    complete(&admin, &task);
    let saved = user.request("GET", route, &query, None).unwrap();
    assert_eq!(saved["annotation"]["loved"], true);
    assert_eq!(saved["annotation"]["note"], "Example");
    assert_eq!(saved["annotation"]["rating"], 4);
    assert_eq!(
        admin.request("GET", route, &query, None).unwrap()["annotation"],
        Value::Null
    );
    if with_output {
        let mut last = before;
        for cycle in 1..=3 {
            let at = started + Duration::from_secs(cycle * 5);
            thread::sleep(at.saturating_duration_since(Instant::now()));
            burst(&admin, &user, track);
            let now = position();
            assert!(now > last, "stalled playback at {now}");
            last = now;
        }
        let after = position();
        eprintln!(
            "PCM before {before} ms, after {after} ms, elapsed {:?}",
            started.elapsed()
        );
        assert!(after > before + 14000);
    }
    user.request("DELETE", "/api/auth/v1/session", &[], None)
        .unwrap();
    let error = user
        .request("GET", "/api/auth/v1/session", &[], None)
        .unwrap_err();
    assert!(error.contains("expirée"), "{error}");
    if with_output {
        let revoked = Instant::now();
        while player.snapshot().unwrap()["status"] == "playing" {
            assert!(
                revoked.elapsed() < Duration::from_secs(8),
                "player ignored revocation"
            );
            thread::sleep(Duration::from_millis(50));
        }
        eprintln!("Stopped after revocation in {:?}", revoked.elapsed());
        // The worker reports the server's revocation on the first join. The
        // next explicit stop must be clean without hiding unrelated failures.
        let refusal = player.halt().unwrap_err();
        assert!(refusal.contains("revoked"), "{refusal}");
        player.halt().unwrap();
    }
    admin
        .request("GET", "/api/auth/v1/session", &[], None)
        .unwrap();
    engine.stop().unwrap();
}

#[test]
fn managed_burst_keeps_accounts_independent_across_scan_and_logout() {
    exercise(false);
}

#[test]
#[ignore = "opens the default audio device with synthetic silence"]
fn managed_burst_preserves_native_playback_during_scan() {
    exercise(true);
}

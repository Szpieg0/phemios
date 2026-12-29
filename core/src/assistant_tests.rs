use super::*;

fn draft(mode: &str, endpoint: &str, model: &str, key: Option<&str>) -> Config {
    serde_json::from_value(json!({"mode":mode,"endpoint":endpoint,"model":model,"key":key}))
        .unwrap()
}

#[test]
fn cloud_keys_are_redacted_and_only_carried_to_the_same_endpoint() {
    let saved = draft(
        "cloud",
        "https://api.example.com/v1/",
        "model",
        Some("private-key"),
    )
    .checked(None)
    .unwrap();
    assert_eq!(saved.status()["endpoint"], "https://api.example.com/v1");
    assert_eq!(saved.status()["hasKey"], true);
    assert!(!saved.status().to_string().contains("private-key"));
    assert!(
        draft("cloud", "https://api.example.com/v1", "other", None)
            .checked(Some(&saved))
            .is_ok()
    );
    for endpoint in [
        "https://other.example.com/v1",
        "https://api.example.com/elsewhere",
    ] {
        assert!(
            draft("cloud", endpoint, "model", None)
                .checked(Some(&saved))
                .is_err()
        );
    }
}

#[test]
fn modes_separate_loopback_and_public_https_and_refuse_url_credentials() {
    let local = draft("local", "http://localhost:11434/v1", "model", None)
        .checked(None)
        .unwrap();
    assert_eq!(local.status()["endpoint"], "http://127.0.0.1:11434/v1");
    for (mode, endpoint) in [
        ("local", "http://192.168.0.1/v1"),
        ("cloud", "http://api.example.com/v1"),
        ("cloud", "https://127.0.0.1/v1"),
        ("cloud", "https://user@api.example.com/v1"),
        ("cloud", "https://api.example.com/v1?token=secret"),
    ] {
        assert!(
            draft(mode, endpoint, "model", Some("key"))
                .checked(None)
                .is_err()
        );
    }
}

pub(super) fn local_provider(
    check: impl FnOnce(Value) -> Value + Send + 'static,
) -> (Config, std::thread::JoinHandle<()>) {
    use std::io::{BufRead, BufReader, Read, Write};
    use std::net::TcpListener;

    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let endpoint = format!("http://{}/v1", listener.local_addr().unwrap());
    let server = std::thread::spawn(move || {
        let (mut client, _) = listener.accept().unwrap();
        client
            .set_read_timeout(Some(Duration::from_secs(3)))
            .unwrap();
        let mut reader = BufReader::new(&mut client);
        let mut request = String::new();
        reader.read_line(&mut request).unwrap();
        assert_eq!(request.trim(), "POST /v1/chat/completions HTTP/1.1");

        let mut length = 0;
        loop {
            let mut line = String::new();
            assert!(reader.read_line(&mut line).unwrap() > 0);
            if line.trim().is_empty() {
                break;
            }
            if let Some((header, value)) = line.split_once(':')
                && header.eq_ignore_ascii_case("content-length")
            {
                length = value.trim().parse::<usize>().unwrap();
            }
        }
        let mut body = vec![0; length];
        reader.read_exact(&mut body).unwrap();
        let value: Value = serde_json::from_slice(&body).unwrap();
        assert_eq!(value["model"], "fictional-model");
        assert_eq!(value["stream"], false);
        let body = check(value).to_string();
        write!(client, "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}", body.len()).unwrap();
    });

    let config = draft("local", &endpoint, "fictional-model", None)
        .checked(None)
        .unwrap();
    (config, server)
}

#[test]
fn one_local_request_uses_the_configured_route_and_explicit_payload() {
    let (config, server) = local_provider(|value| {
        assert_eq!(value["response_format"]["type"], "json_object");
        assert_eq!(
            value["messages"][1]["content"],
            "{\"description\":\"Jazz des années 1960\"}"
        );
        json!({"choices":[{"finish_reason":"stop","message":{"content":"{\"name\":\"Jazz\",\"expression\":\"genre:Jazz year:1960..1969\"}"}}]})
    });
    let proposal = suggest(
        &config,
        Task::Collection {
            description: "Jazz des années 1960".into(),
        },
    )
    .unwrap();
    assert_eq!(
        serde_json::from_str::<Value>(&proposal).unwrap()["expression"],
        "genre:Jazz year:1960..1969"
    );
    server.join().unwrap();
}

use super::*;
use crate::playback::{Player, dsp_settings::DspSettings, post_processing::Post};
use serde_json::json;

fn setting(kind: &str, intensity: u8) -> Control {
    let control = Control::default();
    control
        .set(json!({"kind":kind,"intensity":intensity}))
        .unwrap();
    control
}

#[test]
fn live_controls_reject_invalid_settings_without_losing_the_previous_pair() {
    let player = Player::default();
    let set = |value| player.control("ambience", value);
    set(json!({"kind":"vinyl","intensity":55})).unwrap();
    for invalid in [
        json!({"kind":"vinyl","intensity":101}),
        json!({"kind":"fm","intensity":-1}),
        json!({"kind":"off","intensity":0.1}),
        json!({"kind":"am","intensity":25}),
        json!({"kind":"fm","intensity":20,"path":"sample.wav"}),
        json!({"kind":"fm"}),
        json!(null),
    ] {
        assert!(set(invalid).is_err());
    }
    let mut ambience = Ambience::seeded(48000, 13);
    ambience.mix(&player.signals.ambience, &mut [0.; 8]);
    assert_eq!(ambience.effect(), Some("vinyl"));
    assert!((ambience.target[0] - 0.55_f64.powf(1.5)).abs() < 1e-12);
    assert_eq!(player.snapshot().unwrap()["status"], "idle");
}

#[test]
fn dry_and_zero_are_exact_and_do_not_advance_the_noise_clock() {
    let mut ambience = Ambience::seeded(44100, 13);
    let initial = ambience.noise.0;
    for control in [
        Control::default(),
        setting("off", 100),
        setting("vinyl", 0),
        setting("fm", 0),
    ] {
        let input = [-0., 0.184, 1., -1., 0., -0.5, 0.25, 0.3];
        let mut frame = input;
        ambience.mix(&control, &mut frame);
        assert_eq!(frame.map(f64::to_bits), input.map(f64::to_bits));
        assert_eq!(ambience.effect(), None);
        assert_eq!(ambience.noise.0, initial);
    }
}

#[test]
fn switching_fades_both_layers_and_ramps_back_to_exact_silence() {
    let mut ambience = Ambience::seeded(48000, 751);
    let vinyl = setting("vinyl", 100);
    let fm = setting("fm", 100);
    let off = setting("off", 55);
    for _ in 0..1300 {
        ambience.mix(&vinyl, &mut [0.; 8]);
    }
    assert_eq!(ambience.gain, [1., 0.]);
    ambience.mix(&fm, &mut [0.; 8]);
    assert!(ambience.gain[0] > 0.99 && ambience.gain[1] > 0.);
    for _ in 0..1300 {
        ambience.mix(&fm, &mut [0.; 8]);
    }
    assert_eq!(ambience.effect(), Some("fm"));
    for _ in 0..1300 {
        ambience.mix(&off, &mut [0.; 8]);
    }
    assert_eq!(ambience.effect(), None);
    let mut frame = [0.; 8];
    ambience.mix(&off, &mut frame);
    assert_eq!(frame, [0.; 8]);
}

#[test]
fn both_textures_are_stereo_bounded_and_do_not_touch_surrounds_or_existing_peaks() {
    for rate in [8000, 44100, 48000, 192000] {
        for kind in ["vinyl", "fm"] {
            let control = setting(kind, 100);
            let mut ambience = Ambience::seeded(rate, 312);
            let mut energy = 0.;
            let mut side = 0.;
            for _ in 0..rate * 3 {
                let mut frame = [0., 0., 0.2, 0.3, 0.4, 0.5, 0.6, 0.7];
                ambience.mix(&control, &mut frame);
                assert_eq!(&frame[2..], &[0.2, 0.3, 0.4, 0.5, 0.6, 0.7]);
                assert!(frame[0].abs() < 0.24 && frame[1].abs() < 0.24);
                energy += frame[0].powi(2);
                side += (frame[0] - frame[1]).abs();
            }
            assert!(energy > 0.001 && side > 0.1, "{kind}, {rate}");
            let mut frame = [1.01, -1., 0., 0., 0., 0., 0., 0.];
            ambience.mix(&control, &mut frame);
            assert_eq!(frame[..2], [1.01, -1.]);
        }
    }
}

#[test]
fn mixer_state_spans_track_cuts_and_varies_by_seed_and_intensity() {
    fn render(seed: u64, cuts: &[usize], kind: &str, intensity: u8) -> Vec<f64> {
        let mut ambience = Ambience::seeded(48000, seed);
        let control = setting(kind, intensity);
        let mut out = vec![];
        for &length in cuts {
            for _ in 0..length {
                let mut frame = [0.; 8];
                ambience.mix(&control, &mut frame);
                out.push(frame[0]);
            }
        }
        out
    }
    for kind in ["vinyl", "fm"] {
        let full = render(43, &[125000], kind, 100);
        assert_eq!(full, render(43, &[31, 1234, 76001, 47734], kind, 100));
        assert_ne!(full, render(44, &[125000], kind, 100));
        let quiet = render(43, &[125000], kind, 25);
        assert!(
            quiet[1300..]
                .iter()
                .zip(&full[1300..])
                .all(|(q, f)| (q * 8. - f).abs() < 1e-12)
        );
    }
}

#[test]
fn final_volume_mutes_the_noise_and_no_frames_are_added() {
    let control = setting("vinyl", 100);
    let mut ambience = Ambience::seeded(48000, 15);
    let mut post = Post::for_live_profile(48000, 2, &DspSettings::neutral(), 0.).unwrap();
    for _ in 0..4096 {
        let mut frame = [0.; 8];
        ambience.mix(&control, &mut frame);
        post.push(frame, 0.).unwrap();
        assert_eq!(post.pop(), Some([0.; 8]));
    }
    assert_eq!(post.finish().unwrap(), 0);
    assert!(post.pop().is_none());
}

#[test]
fn dense_stereo_music_keeps_both_effects_audible_without_clipping() {
    // Identical noise at different programme levels. Opposite channels must not
    // cancel in the detector, even on a heavily limited repeating waveform.
    // Include several seconds of reception so a clear FM gap cannot hide
    // all bursts after the initial detector settling period.
    const SETTLE: usize = 24000;
    for kind in ["vinyl", "fm"] {
        let samples = if kind == "fm" { 48000 * 12 } else { 48000 * 2 };
        let control = setting(kind, 40);
        let [quiet, loud, near_peak] = [0.02, 0.35, 0.96].map(|level| {
            let mut mixer = Ambience::seeded(48000, 28);
            let mut energy = 0.;
            for i in 0..samples {
                let dry = if i % 64 < 32 { level } else { -level };
                let mut frame = [dry, -dry, 0., 0., 0., 0., 0., 0.];
                mixer.mix(&control, &mut frame);
                assert!(frame[0].abs() <= 1. && frame[1].abs() <= 1.);
                if i >= SETTLE {
                    energy += (frame[0] - dry).powi(2) + (frame[1] + dry).powi(2);
                }
            }
            (energy / (2 * (samples - SETTLE)) as f64).sqrt()
        });
        assert!(loud > 3. * quiet, "{kind}: {quiet} vs {loud}");
        assert!(near_peak > 0.85 * loud, "{kind}: {loud} vs {near_peak}");
    }
}

#[test]
fn both_textures_have_quieter_and_busier_sections() {
    for kind in ["vinyl", "fm"] {
        let control = setting(kind, 80);
        let mut ambience = Ambience::seeded(24000, 703);
        let mut levels = Vec::new();
        for _ in 0..80 {
            let mut level = 0.;
            for _ in 0..12000 {
                let mut frame = [0.; 8];
                ambience.mix(&control, &mut frame);
                level += frame[0].abs();
            }
            levels.push(level);
        }
        levels.sort_by(f64::total_cmp);
        assert!(
            levels[71] > 1.6 * levels[8],
            "{kind}: {} vs {}",
            levels[8],
            levels[71]
        );
    }
}

#[test]
fn isolated_peaks_do_not_pump_and_boost_falls_away_in_a_break() {
    for rate in [8000, 48000, 192000] {
        let mut detector = Masking::new(1. / f64::from(rate));
        let mut high = 1.0_f64;
        for i in 0..rate / 2 {
            let frame = if i == 0 { [1.; 8] } else { [0.; 8] };
            high = high.max(detector.gain(&frame));
        }
        assert!(high < 1.6, "{rate}, {high}");
        for _ in 0..rate {
            detector.gain(&[0.4; 8]);
        }
        assert!(detector.gain(&[0.; 8]) > 5.);
        for _ in 0..rate / 4 {
            detector.gain(&[0.; 8]);
        }
        let quiet = detector.gain(&[0.; 8]);
        assert!(quiet < 1.1, "{rate}, {quiet}");
    }
}

#[test]
fn peaks_only_limit_additions_in_the_direction_of_the_peak() {
    for sign in [1., -1.] {
        let sample = 0.98 * sign;
        assert_eq!(overlay(sample, -0.3 * sign), sample - 0.3 * sign);
        assert_eq!(overlay(sample, 0.005 * sign), sample + 0.005 * sign);
        let limited = overlay(sample, 0.3 * sign);
        assert!(limited.abs() > sample.abs() && limited.abs() < 1.);
    }
}

#[test]
fn fm_alternates_clear_reception_and_variable_interference() {
    const RATE: u32 = 24000;
    let control = setting("fm", 40);
    for seed in [28, 703] {
        let mut ambience = Ambience::seeded(RATE, seed);
        let mut levels = Vec::new();
        // Keep the programme level fixed so differences come from reception.
        for _ in 0..320 {
            let mut energy = 0.;
            for i in 0..RATE / 8 {
                let dry = if i % 32 < 16 { 0.35 } else { -0.35 };
                let mut frame = [dry, -dry, 0., 0., 0., 0., 0., 0.];
                ambience.mix(&control, &mut frame);
                energy += (frame[0] - dry).powi(2) + (frame[1] + dry).powi(2);
            }
            levels.push(energy.sqrt());
        }

        let clear_periods = levels
            .split(|&level| level > 0.)
            .filter(|run| run.len() >= 3);
        assert!(
            clear_periods.count() >= 3,
            "missing clean FM gaps, seed {seed}"
        );
        let mut bursts: Vec<_> = levels
            .split(|&level| level == 0.)
            .filter(|run| run.len() >= 2)
            .map(|run| run.iter().copied().fold(0., f64::max))
            .collect();
        bursts.sort_by(f64::total_cmp);
        assert!(bursts.len() >= 4, "missing FM bursts, seed {seed}");
        assert!(
            bursts[bursts.len() - 2] > 2. * bursts[1],
            "FM burst levels are too similar: {bursts:?}"
        );
    }
}

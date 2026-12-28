use super::*;

#[test]
fn system_texts_follow_the_language_and_an_unknown_one_is_refused() {
    assert_eq!(text("Ouvrir", "Open"), "Open");
    FRENCH.store(is_french("fr").unwrap(), Ordering::Relaxed);
    assert_eq!(text("Ouvrir", "Open"), "Ouvrir");
    for language in ["", "FR", "de", "en-GB"] {
        assert!(is_french(language).is_err(), "{language}");
    }
    FRENCH.store(is_french("en").unwrap(), Ordering::Relaxed);
    assert_eq!(text("Ouvrir", "Open"), "Open");
}

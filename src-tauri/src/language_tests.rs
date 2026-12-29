use super::*;

#[test]
fn system_texts_follow_the_language_and_an_unknown_one_is_refused() {
    let dialogs = DialogLanguage(AtomicBool::new(false));
    assert_eq!(dialogs.text("Ouvrir", "Open"), "Open");
    dialogs.set("fr").unwrap();
    assert_eq!(dialogs.text("Ouvrir", "Open"), "Ouvrir");
    for language in ["", "FR", "de", "en-GB"] {
        assert!(dialogs.set(language).is_err(), "{language}");
        assert_eq!(dialogs.text("Ouvrir", "Open"), "Ouvrir");
    }
    dialogs.set("en").unwrap();
    assert_eq!(dialogs.text("Ouvrir", "Open"), "Open");
}

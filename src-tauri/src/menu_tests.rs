use super::labels;

#[test]
fn each_interface_language_names_the_menus_and_their_actions() {
    let english = labels("en").unwrap();
    assert_eq!((english.edit, english.window), ("Edit", "Window"));
    assert_eq!((english.copy, english.quit), ("Copy", "Quit Phémios"));
    let french = labels("fr").unwrap();
    assert_eq!((french.edit, french.window), ("Édition", "Fenêtre"));
    assert_eq!((french.copy, french.quit), ("Copier", "Quitter Phémios"));
}

#[test]
fn an_unsupported_language_is_refused_instead_of_replacing_the_menu() {
    for language in ["", "FR", "de", "en-GB"] {
        assert!(labels(language).is_err(), "{language}");
    }
}

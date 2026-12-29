//! The interface language for the few texts drawn by the system instead of the web view.
use std::sync::atomic::{AtomicBool, Ordering};

/// English until the interface has restored its preferences.
static DIALOGS: DialogLanguage = DialogLanguage(AtomicBool::new(false));

struct DialogLanguage(AtomicBool);

impl DialogLanguage {
    fn set(&self, language: &str) -> Result<(), String> {
        self.0.store(is_french(language)?, Ordering::Relaxed);
        Ok(())
    }

    fn text(&self, french: &'static str, english: &'static str) -> &'static str {
        if self.0.load(Ordering::Relaxed) {
            french
        } else {
            english
        }
    }
}

/// Store the selected language for system dialogs. A synchronous
/// command runs on the main thread and in call order, so the last selected language always wins.
#[tauri::command]
pub(crate) fn interface_language(version: u32, language: &str) -> Result<(), String> {
    crate::aede::bridge(version)?;
    DIALOGS.set(language)
}

/// Pick a system dialog or window text in the selected language.
pub(crate) fn text(french: &'static str, english: &'static str) -> &'static str {
    DIALOGS.text(french, english)
}

fn is_french(language: &str) -> Result<bool, String> {
    match language {
        "fr" => Ok(true),
        "en" => Ok(false),
        _ => Err("Préférences invalides.".into()),
    }
}

#[cfg(test)]
#[path = "language_tests.rs"]
mod tests;

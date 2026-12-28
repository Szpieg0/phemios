//! The interface language for the few texts drawn by the system instead of the web view.
use std::sync::atomic::{AtomicBool, Ordering};

/// English until the interface has restored its preferences.
static FRENCH: AtomicBool = AtomicBool::new(false);

/// Store the selected language and update the macOS menu bar without a restart. A synchronous
/// command runs on the main thread and in call order, so the last selected language always wins.
#[tauri::command]
pub(crate) fn interface_language(
    version: u32,
    language: &str,
    app: tauri::AppHandle,
) -> Result<(), String> {
    crate::aede::bridge(version)?;
    let french = is_french(language)?;
    FRENCH.store(french, Ordering::Relaxed);
    #[cfg(target_os = "macos")]
    crate::menu::apply(&app, french).map_err(|error| error.to_string())?;
    #[cfg(not(target_os = "macos"))]
    let _ = app;
    Ok(())
}

/// Whether French is selected, for a window owned by another process.
pub(crate) fn french() -> bool {
    FRENCH.load(Ordering::Relaxed)
}

/// Pick a system dialog or window text in the selected language.
pub(crate) fn text(french: &'static str, english: &'static str) -> &'static str {
    if self::french() { french } else { english }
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

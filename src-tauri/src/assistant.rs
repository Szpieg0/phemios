//! Explicit native model access. The bridge never returns a provider credential.
use phemios_core::assistant::{self, Config, Task};
use serde_json::Value;
use tauri::State;

#[tauri::command]
pub(crate) async fn assistant_config(
    version: u32,
    draft: Option<Config>,
    remove: bool,
    state: State<'_, crate::aede::Aede>,
) -> Result<Option<Value>, String> {
    crate::aede::bridge(version)?;
    let engine = state.engine.clone();
    crate::aede::blocking(move || {
        engine
            .lock()
            .map_err(|_| "Configuration occupée.")?
            .configure_assistant(draft, remove)
    })
    .await
}

#[tauri::command]
pub(crate) async fn assistant_test(
    version: u32,
    draft: Config,
    state: State<'_, crate::aede::Aede>,
) -> Result<(), String> {
    crate::aede::bridge(version)?;
    let engine = state.engine.clone();
    crate::aede::blocking(move || {
        let config = engine
            .lock()
            .map_err(|_| "Configuration occupée.")?
            .assistant_draft(draft)?;
        assistant::test(&config)
    })
    .await
}

#[tauri::command]
pub(crate) async fn assistant_suggest(
    version: u32,
    source: String,
    session: String,
    task: Task,
    state: State<'_, crate::aede::Aede>,
) -> Result<String, String> {
    crate::aede::bridge(version)?;
    let origin = crate::aede::source(Some(&source))?;
    let owner = state.owner(origin);
    let client = crate::aede::client(owner)?;
    let held = owner.session.clone();
    let generation = owner.generation.clone();
    let engine = state.engine.clone();
    crate::aede::blocking(move || {
        crate::sessions::scoped_dispatch(&held, &generation, Some(&session), &client, || {
            let identity = client.account();
            let account = &identity["account"];
            if (task.requires_admin() && account["role"] != "admin") || account["role"] == "auditor"
            {
                return Err("Votre compte ne permet pas cette opération.".into());
            }
            with_saved_config(&engine, |config| assistant::suggest(config, task))
        })
    })
    .await
}

fn with_saved_config(
    engine: &std::sync::Mutex<phemios_core::local::Engine>,
    work: impl FnOnce(&Config) -> Result<String, String>,
) -> Result<String, String> {
    let saved = || {
        engine
            .lock()
            .map_err(|_| "Configuration occupée.")?
            .assistant()
    };
    let config = saved()?.ok_or("Configurez d’abord un fournisseur IA dans les Préférences.")?;
    let result = work(&config)?;
    if saved()?.as_ref() != Some(&config) {
        return Err("La configuration IA a changé. Relancez la demande.".into());
    }
    Ok(result)
}

//! Device configuration stored inside the existing native encrypted desktop document.
use super::Engine;
use crate::assistant::Config;
use serde_json::Value;

impl Engine {
    /// Read the configured model and credentials for use strictly inside native Rust.
    pub fn assistant(&self) -> Result<Option<Config>, String> {
        let value = self.config()?;
        value
            .get("assistant")
            .map(|assistant| {
                serde_json::from_value::<Config>(assistant.clone())
                    .map_err(|_| "Configuration IA illisible.".to_owned())?
                    .checked(None)
            })
            .transpose()
    }

    /// Validate a draft against the stored connection without sending data or changing the vault.
    pub fn assistant_draft(&self, draft: Config) -> Result<Config, String> {
        draft.checked(self.assistant()?.as_ref())
    }

    /// Read redacted status, save a validated draft, or explicitly remove the connection.
    pub fn configure_assistant(
        &self,
        draft: Option<Config>,
        remove: bool,
    ) -> Result<Option<Value>, String> {
        if remove {
            let mut value = self.config()?;
            value
                .as_object_mut()
                .ok_or("Configuration locale invalide.")?
                .remove("assistant");
            self.save(&value)?;
            return Ok(None);
        }
        if let Some(draft) = draft {
            let checked = self.assistant_draft(draft)?;
            let mut value = self.config()?;
            value["assistant"] =
                serde_json::to_value(&checked).map_err(|_| "Configuration IA invalide.")?;
            self.save(&value)?;
            return Ok(Some(checked.status()));
        }
        Ok(self.assistant()?.map(|config| config.status()))
    }
}

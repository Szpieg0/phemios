//! Text-only DJ preview. Its contexts cannot contain raw files or private account data.
use super::{Config, RESPONSE, complete, text};
use serde::Deserialize;
use serde_json::{Value, json};

#[path = "dj_host.rs"]
mod host;
#[path = "dj_script.rs"]
mod output;
use host::{Character, Style};

#[derive(Deserialize, serde::Serialize)]
#[serde(deny_unknown_fields)]
struct Turn {
    listener: String,
    script: String,
}

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "snake_case")]
enum Placement {
    Between,
    OverIntro,
}

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "snake_case")]
enum Length {
    Short,
    Standard,
}

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "snake_case")]
enum Language {
    Fr,
    En,
}

#[derive(Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
enum Topic {
    Catalogue,
    Preferences,
    Listening,
    Collections,
    Notes,
    Weather,
    Calendar,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
/// Editor choices for one script, independent of the playback engine.
pub struct DjPreview {
    character: Character,
    partner: Option<Character>,
    direction: Option<String>,
    partner_direction: Option<String>,
    #[serde(default)]
    listener: String,
    #[serde(default)]
    recent: Vec<Turn>,
    #[serde(default)]
    take: u32,
    style: Style,
    placement: Placement,
    length: Length,
    language: Language,
    topics: Vec<Topic>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
/// Visible catalogue names only. Track references stay on the device.
pub struct DjTrack {
    title: String,
    artist: String,
}

impl DjTrack {
    fn facts(self) -> Result<Value, String> {
        if !text(&self.title, 512) || !text(&self.artist, 512) {
            return Err("Titres de l’aperçu DJ invalides ou trop longs.".into());
        }
        Ok(json!({"title": self.title.trim(), "artist": self.artist.trim()}))
    }
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case", deny_unknown_fields)]
/// Either an internal fictional programme or the explicitly selected queue labels.
pub enum DjContext {
    /// Build a small fictional programme without reading the user's library.
    Fictional,
    /// Use the current catalogue title and, when available, its immediate successor.
    Queue {
        /// Track shown as currently playing.
        current: DjTrack,
        /// Track shown as next in the current order.
        next: Option<DjTrack>,
    },
}

fn valid_listener(message: &str) -> bool {
    message.chars().count() <= 400 && !message.chars().any(|c| c.is_control() && c != '\n')
}

fn prompt(preview: &DjPreview, context: DjContext) -> Result<Value, String> {
    if preview.topics.len() > 7
        || preview.partner == Some(preview.character)
        || (preview.partner.is_none() && preview.partner_direction.is_some())
        || preview.recent.len() > 3
        || !valid_listener(&preview.listener)
        || preview
            .recent
            .iter()
            .any(|turn| !valid_listener(&turn.listener) || !text(&turn.script, 2048))
    {
        return Err("Demande IA invalide ou trop longue.".into());
    }
    let mut facts = match context {
        DjContext::Fictional => json!({
            "current": {"title": "Signal 87", "artist": "Quartz Parade"},
            "next": {"title": "Lignes de fuite", "artist": "Les Veilleurs d'étain"},
        }),
        DjContext::Queue { current, next } => {
            let mut tracks = json!({"current": current.facts()?});
            if let Some(next) = next {
                tracks["next"] = next.facts()?;
            }
            return brief(preview, tracks);
        }
    };
    for topic in preview.topics.iter().copied() {
        let (key, fact) = match topic {
            Topic::Catalogue => (
                "next_release",
                json!({"album": "Cartes de nuit", "year": 2021}),
            ),
            Topic::Preferences => (
                "current_track",
                json!({"favourite": true, "stars_out_of_five": 4}),
            ),
            Topic::Listening => (
                "listening",
                json!({"current_track_weekly_rank": 3, "next_track_plays": 0}),
            ),
            Topic::Collections => (
                "collections",
                json!({"next_track_collection": "Nuits électriques", "next_track_listen_later": true}),
            ),
            Topic::Notes => (
                "sample_personal_note",
                json!({"current_track": "Une batterie qui donne envie de marcher plus vite"}),
            ),
            Topic::Weather => ("weather", json!({"condition": "light rain", "celsius": 12})),
            Topic::Calendar => (
                "calendar",
                json!({"event": "Record fair / Bourse aux disques", "local_time": "17:00"}),
            ),
        };
        facts[key] = fact;
    }
    brief(preview, facts)
}

fn brief(preview: &DjPreview, facts: Value) -> Result<Value, String> {
    let mut data = json!({
        "language": match preview.language {
            Language::Fr => "French",
            Language::En => "English",
        },
        "host_name": preview.character.name(preview.language),
        "host": preview.character.direction(preview.language, preview.direction.as_deref())?,
        "editorial_style": preview.style.direction(),
        "placement": match preview.placement {
            Placement::Between => "Between tracks. Bridge the outgoing track to the next one if present.",
            Placement::OverIntro => "Over the intro. Lead with the point and get out immediately. Avoid a long set-up.",
        },
        "length": match (preview.placement, preview.length) {
            (Placement::OverIntro, _) => "At most 22 words in total.",
            (_, Length::Short) => "At most 35 words in total.",
            (_, Length::Standard) => "At most 65 words in total.",
        },
        "facts": facts,
        "angle": host::angle(preview.take),
        "listener_message": preview.listener.trim(),
        "recent": preview.recent,
        "format": "Solo. Only the host's words, without a speaker label.",
    });
    if let Some(partner) = preview.partner {
        data["partner_name"] = json!(partner.name(preview.language));
        data["partner"] =
            json!(partner.direction(preview.language, preview.partner_direction.as_deref())?);
        data["format"] = json!(
            "Two distinct hosts share one microphone. A is the host. B is the partner. Write 2 to 4 short alternating lines, each prefixed exactly A: or B:, starting with A:. B must pick up a precise word from A and challenge it, misinterpret it playfully or complete the thought. Let A concede or push back if there is room. One shared hand-off, no greetings or repeated billing. The word budget covers both voices."
        );
    }
    Ok(data)
}

/// Generate plain text using the same configured endpoint as other AI assistance.
pub fn preview_dj(
    config: &Config,
    settings: DjPreview,
    context: DjContext,
) -> Result<String, String> {
    let data = prompt(&settings, context)?;
    let result = complete(config, host::SYSTEM, data, false)?;
    output::script(
        &result,
        settings.language,
        settings.character,
        settings.partner,
        &settings.recent,
    )
}

#[cfg(test)]
#[path = "assistant_dj_tests.rs"]
mod tests;

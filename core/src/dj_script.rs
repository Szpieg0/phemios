//! Validate the tiny script format before making a take part of conversation history.
use super::{Character, Language, RESPONSE, Turn, text};

fn spoken(line: &str) -> &str {
    let line = line.trim();
    for (open, close) in [('"', '"'), ('«', '»'), ('“', '”')] {
        if let Some(inner) = line.strip_prefix(open).and_then(|s| s.strip_suffix(close)) {
            return inner.trim();
        }
    }
    line
}

fn speaker<'a>(line: &'a str, host: Character, label: &str) -> Option<&'a str> {
    let (name, words) = line.split_once(':').or_else(|| line.split_once(" — "))?;
    let name = name.trim().trim_matches('*');
    (name.eq_ignore_ascii_case(label)
        || name.eq_ignore_ascii_case(host.name(Language::Fr))
        || name.eq_ignore_ascii_case(host.name(Language::En)))
    .then(|| spoken(words.trim_start_matches('*')))
}

fn comparable(line: &str) -> String {
    line.chars()
        .filter(|ch| ch.is_alphanumeric())
        .flat_map(char::to_lowercase)
        .collect()
}

pub(super) fn script(
    raw: &str,
    language: Language,
    host: Character,
    partner: Option<Character>,
    recent: &[Turn],
) -> Result<String, String> {
    const FORMAT: &str =
        "Le modèle n’a pas produit un dialogue à deux voix. Relancez la génération.";
    let result = if let Some(partner) = partner {
        let lines: Vec<_> = raw
            .lines()
            .map(str::trim)
            .filter(|line| !line.is_empty())
            .collect();
        if !(2..=4).contains(&lines.len()) {
            return Err(FORMAT.into());
        }
        let mut output = Vec::new();
        for (index, line) in lines.into_iter().enumerate() {
            let (who, label) = if index % 2 == 0 {
                (host, "A")
            } else {
                (partner, "B")
            };
            let words = speaker(line, who, label)
                .filter(|s| !s.is_empty())
                .ok_or(FORMAT)?;
            output.push(format!("{} — {words}", who.name(language)));
        }
        output.join("\n")
    } else {
        let line = spoken(raw);
        speaker(line, host, "DJ").unwrap_or(line).to_owned()
    };
    if !text(&result, 2048) || result.chars().any(|c| c.is_control() && c != '\n') {
        return Err(RESPONSE.into());
    }
    let normalized = comparable(&result);
    if normalized.is_empty() {
        return Err(RESPONSE.into());
    }
    if recent
        .iter()
        .any(|turn| comparable(&turn.script) == normalized)
    {
        return Err("Le DJ vient de se répéter. Essayez une autre relance.".into());
    }
    Ok(result)
}

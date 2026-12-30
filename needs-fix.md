# Needs fix

Findings from a click-through of the packaged application on 30 December 2026. [ROADMAP.md](ROADMAP.md) remains the working list.

## Tested build

- macOS 27.3.1, Apple Silicon, library on a network share (SMB), English interface.
- Phémios 0.4.0, a local integration build (`3589ed68`, never pushed): `feat/mp4-film-chapters` with `feat/disc-audio-formats`, `feat/file-links`, `fix/save-messages-and-folder-names` and the upstream `main` they contain.
- Aède 0.8.0 (`53a03c8e`, never pushed): `feat/mp4-film-chapters` with `feat/file-location` and `fix/missing-album-folder-report`.
- Driven by computer use. Nothing was listened to, and nothing was tried on Windows or Linux.

"Checked" below says how far a finding was verified beyond being seen in the app.

## Before 1 January 2027

### AcoustID: a local build has no application key

- Severity: high for local builds.
- Seen: Settings → External services says that the bundled engine supplies the application key. The engine in this build reports `"acoustid_default_app_key": false`.
- Effect: AcoustID requires an application key and a personal key for lookups from 1 January 2027, so identification is expected to fail in this build. No lookup was made to confirm it.
- To do: build with `PHEMIOS_ACOUSTID_APP_KEY` set, and show the sentence only when the engine really has a key.
- Checked: engine version output and interface text.

## Playback and library

### The waveform fails and is not retried

- Severity: medium.
- Steps: play a track or a long film that has no cached waveform, here an SACD ISO and a 72-minute film.
- Expected: the waveform appears, or the request is tried again.
- Actual: "Waveform unavailable" for the rest of the track.
- Checked: the diagnostic log has three waveform requests ending with 503 after 15 seconds. It also has many 409 answers on the same route, not explained yet.

### Search reports that the M3U inventory took too long

- Severity: medium.
- Steps: run a search with the library on a network share.
- Actual: "The M3U inventory took too long. Check your drives and try again." It appears on most searches.
- Checked: in the diagnostic log, the M3U requests that fail do so with 503 after 3 seconds, and they are close to half of all of them.

### SACD seek and resume are slow

- Severity: medium.
- Steps: play an SACD ISO, seek, then pause and resume.
- Actual: about 7 seconds for a seek and 4 to 10 seconds to resume. "Preparing album loudness…" is shown, the buttons are dimmed and Next is ignored.
- Reproduced: 3 of 3. Only one SACD ISO was available.

### Turning chapters off breaks the open album page

- Severity: medium. Seen once.
- Steps: play a chapter, then turn "Split into chapters" off on the album page.
- Expected: the page and the queue follow the film.
- Actual: the page shows only "Album not found.". The removed chapter stays in the queue and Play answers "Playback interrupted".

### Analyzing a long concert MKV never ends

- Severity: medium. Seen once.
- Steps: open the page of a 3.4 GB MKV track with AC-3 sound and choose "Analyze track".
- Expected: a result, or a clear message that the format is not supported.
- Actual: "Processing in progress…" for about nine minutes without progress. Cancelled by hand. Whether it would have finished is unknown.

### Changing the volume of a paused DVD shows an error

- Severity: medium.
- Steps: pause a DVD and move the volume slider, in the video window or in the main window.
- Actual: "The media output changed.". From the video window the volume does not change. Reproduced on both sliders. While playing, the video window slider works.
- Likely cause, from reading the code: `media_volume` (`core/src/playback/media.rs`) refuses the change when there is no media worker, which pausing appears to release. Not tried on a paused Blu-ray.

### Analyzing a Blu-ray library track fails without a message

- Severity: medium. Seen once.
- Steps: open a Blu-ray library track and choose "Analyze track".
- Actual: "Processing in progress…" for a few seconds, then "No retained analysis for this track.". No error was seen; Analyses counts one failed analysis.
- Checked: the engine recorded "decode error: end of stream" for the `.mpls` playlist, so the playlist file itself appears to be analyzed instead of the programme's audio.

### Compilations page is empty

- Severity: medium, possibly intended.
- Steps: open Compilations.
- Actual: "0 result(s)", while some album cards are labelled "Compilation". Statistics also counts none. Reproduced 2 of 2.
- Likely cause, from reading the code: the page asks for `compilation=true` (`src/views/LibraryPage.tsx`), while artist pages also count the release category "compilation" (`src/library/artist-catalogue.ts`).

## Smaller defects

| Defect | Severity | Seen |
| --- | --- | --- |
| A queued track without an album keeps "Track without album" in the language it was queued in. The text is translated when the item is built (`src/library/playback-selection.ts`). | Low | Once |
| The player bar keeps a chapter name after the name is removed and the film rescanned. | Low | Once |
| An MKV video is labelled "Audio" in Folders. It plays. | Low | One file |
| "DVD menu" does nothing while the disc is paused. It works while playing. | Low | Once |
| Leaving MTV while it prepares shows "The media DSP did not confirm the audio output." | Low | Once |
| Library artwork → Artist photos says that logos cannot be searched, for an artist without a MusicBrainz ID. | Low | 2 of 2 |
| The main player bar shows a DVD length as "98:31", the video window as "1:38:31". | Cosmetic | Once |
| Moods shows "0 result(s)" above three mood cards. | Low | Once |
| The Settings tab bar is cut off at full width, with wide empty margins. | Cosmetic | Every visit |
| "Favorites" and "favourites" are both used. | Cosmetic | — |
| The add panel of the Tag editor shows only two or three rows. | Cosmetic | 2 of 2 |

## To look at

Seen, but not confirmed as defects.

- Two `store_busy` answers (409) in the log, around the two "Save and scan" runs. No message was shown.
- File integrity says "Outdated observation or unavailable source" for a file that exists on the mounted share.
- The close button of the DVD page is disabled while playing, and the resume button reads "Playback".
- At the narrowest window, shuffle, repeat and the volume slider are hidden.
- "+" on one video row did not change the queue count.

## Checked without finding a problem

- DVD video window: keys (Space, arrows, F, Escape), pause, chapters, timeline drag while paused and playing, full screen, closing, switching between three audio tracks.
- Decrypted Blu-ray folder: picture and clock, pause, next chapter, switching between LPCM and TrueHD.
- File paths opening in Finder, French menus and labels, save messages, long folder names, MP3, ALAC and E-AC-3 playback, splitting a film into chapters and back.

## Not tested

- Listening, physical discs, real DAC or surround output, AirPlay, external players, Windows and Linux.
- Keeping or importing an artist image, the expiry of an image preview, generating spectrograms and importing a FlacCompagnon report: they write into the music folders or need material that was not there.
- A second SACD, a film with E-AC-3 sound and an MKV that belongs to an album: no sample.
- Personal data surviving a chapter split: the film used had none.
- Naming chapters on a Matroska film (tried on an M4V film), and the message for a missing file.
- The video window bar appearing on mouse movement: computer use cannot hover.
- The Blu-ray folder was opened through a temporary link, because computer use could not browse the network share in the system picker.

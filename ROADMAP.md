# Fork roadmap

Working list for this fork: confirmed defects first, then media support, then ideas. The project's own implementation phases remain in [docs/design/roadmap.md](https://github.com/Szpieg0/phemios/blob/main/docs/design/roadmap.md).

An item is ticked once its change is merged into this fork's `main`. A crossed-out item is done elsewhere: submitted upstream in a pull request, or already in upstream `main`. It stays unticked until this fork's `main` has it. "Aède" marks work that belongs in the engine rather than in Phémios.

Defects found by the click-through of 30 December are in [needs-fix.md](needs-fix.md).

## Defects

### High priority

- [ ] ~~**One busy reply locks the whole app.**~~ In upstream `main` ([`08f6e4e5`](https://github.com/craft-and-code/phemios/commit/08f6e4e5)), adapted from [phemios#4](https://github.com/craft-and-code/phemios/pull/4). No lockout was seen on 30 December with an SACD on a network share.
- [ ] ~~**The waveform area stays blank while it loads.**~~ Submitted in [phemios#7](https://github.com/craft-and-code/phemios/pull/7) and [aede#3](https://github.com/craft-and-code/aede/pull/3). A waveform that fails is a separate [open defect](needs-fix.md).
- [ ] ~~**Albums whose artwork exists only in the file tags show "Artwork unavailable".**~~ Merged upstream: [phemios#5](https://github.com/craft-and-code/phemios/pull/5) and [aede#2](https://github.com/craft-and-code/aede/pull/2).

### Interface

- [ ] ~~**The Folders view is French in the English interface.**~~ In upstream `main` ([`38b4f14b`](https://github.com/craft-and-code/phemios/commit/38b4f14b)).
- [ ] ~~**The DVD file and folder pickers have French titles.**~~ In upstream `main` ([`38b4f14b`](https://github.com/craft-and-code/phemios/commit/38b4f14b)).
- [ ] ~~**Some labels overflow their frame**, including the library name in the Folders sidebar.~~ Submitted in [phemios#14](https://github.com/craft-and-code/phemios/pull/14). The long name wrapped on 30 December.
- [ ] ~~**"Saved in your Aède account" appears when Settings or Home opens**, although nothing was changed.~~ Submitted in [phemios#14](https://github.com/craft-and-code/phemios/pull/14). It did not come back on 30 December.
- [ ] **MKV files are labelled "Audio"** in Folders. (Aède classification) Play worked on 30 December in the build with the pending engine changes.
- [ ] ~~**Search keeps empty sections**, with their heading and a zero count.~~ Not seen on 30 December.

### To reproduce

- [ ] Playback resumed once by itself after a pause while moving between Search and Folders. No reliable steps yet; not reproduced on 30 December.

## Media support

Behavior checked on macOS with a library on a network share:

| Format                                                | Status                                                        |
| ----------------------------------------------------- | ------------------------------------------------------------- |
| FLAC, stereo and 5.1                                  | Plays                                                         |
| SACD ISO (stereo DSD)                                 | Plays; the waveform is slow to prepare                        |
| ALAC, MP3 | Play, seek and pause (30 December) |
| DVD-Video folder (`VIDEO_TS`)                         | Decoder check passes; full in-app playback still to be tested |
| E-AC-3 / Dolby Atmos in M4A | Plays with [aede#3](https://github.com/craft-and-code/aede/pull/3); not merged |
| MKV, MP4 and M4V concerts | Listed by chapter with [phemios#12](https://github.com/craft-and-code/phemios/pull/12) and [phemios#13](https://github.com/craft-and-code/phemios/pull/13); not merged |
| Decrypted Blu-ray folders (`BDMV`) | Separate view with [phemios#10](https://github.com/craft-and-code/phemios/pull/10); not merged. AVCHD not checked |

- [ ] **Play standalone concert videos.** Open MKV, M4V and MP4 files that are not beside an album's audio tracks, at least from Folders.
- [ ] **Add a Concerts section to the library** for local concert films, separate from the existing nearby-events widget. (Aède and Phémios)
- [ ] **Open `VIDEO_TS` directly from Folders** instead of finding it again in the system picker.
- [ ] **Play long videos in formats the system player refuses.** The optional GStreamer conversion is limited to 1 GiB, is absent from default builds and must finish before playback starts. Evaluate the bundled libVLC reader first.
- [ ] ~~**Play the main title of an unencrypted Blu-ray folder.**~~ Submitted in [phemios#10](https://github.com/craft-and-code/phemios/pull/10). AVCHD folders were not checked.
- [ ] ~~**Decode E-AC-3**, at least its 5.1 channels without Atmos objects. (Aède)~~ Submitted in [aede#3](https://github.com/craft-and-code/aede/pull/3). An E-AC-3 M4A file played on 30 December.
- [ ] **Choose audio tracks and subtitles** in concert videos.

## Ideas

- [ ] Prepare waveforms in the background for the next queued tracks, without delaying playback.
- [ ] Offer to save embedded artwork beside the album from Diagnostics, after an explicit review. This writes into the music folder. (Aède already provides `extract`)
- [ ] Explain in the interface why a file cannot be played and what can open it.
- [ ] Show when files changed since the last scan and offer to scan again.
- [ ] Group whole-disc files that have no album tags, and show them in album views.
- [ ] Remember the playback position in long concert videos.
- [ ] Add a Polish translation.
- [ ] ~~Add an automated check that rejects interface text that bypasses translation.~~ In upstream `main` ([`38b4f14b`](https://github.com/craft-and-code/phemios/commit/38b4f14b)).

## Already proposed upstream

- [ ] ~~[Start the interface in English by default](https://github.com/craft-and-code/phemios/pull/1)~~ Closed; upstream now follows the preferred language.
- [ ] ~~[Allow cancelling sign-in while signed out](https://github.com/craft-and-code/phemios/pull/2)~~ Merged upstream.
- [ ] ~~[Let users turn off confirmation notifications](https://github.com/craft-and-code/phemios/pull/3)~~ Merged upstream.

## Submitted and waiting for review

- [ ] [phemios#7](https://github.com/craft-and-code/phemios/pull/7): timeline without a waveform, AC-3 labels. Engine: [aede#3](https://github.com/craft-and-code/aede/pull/3).
- [ ] [phemios#8](https://github.com/craft-and-code/phemios/pull/8): history, spectrogram and menu bar labels.
- [ ] [phemios#10](https://github.com/craft-and-code/phemios/pull/10): Blu-ray view, disc names, AcoustID contributions. Engine: [aede#6](https://github.com/craft-and-code/aede/pull/6).
- [ ] [phemios#11](https://github.com/craft-and-code/phemios/pull/11): open file paths in the file browser. Engine: [aede#7](https://github.com/craft-and-code/aede/pull/7).
- [ ] [phemios#12](https://github.com/craft-and-code/phemios/pull/12): split a concert film into chapters. Engine: [aede#8](https://github.com/craft-and-code/aede/pull/8).
- [ ] [phemios#13](https://github.com/craft-and-code/phemios/pull/13): chapters for MP4 and M4V films. Engine: [aede#9](https://github.com/craft-and-code/aede/pull/9).
- [ ] [phemios#14](https://github.com/craft-and-code/phemios/pull/14): save messages and long library names.
- [ ] [aede#10](https://github.com/craft-and-code/aede/pull/10): an album whose folder is gone.

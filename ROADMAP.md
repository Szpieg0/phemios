# Fork roadmap

Working list for this fork: confirmed defects first, then media support, then ideas. The project's own implementation phases remain in [docs/design/roadmap.md](https://github.com/Szpieg0/phemios/blob/main/docs/design/roadmap.md).

An item is ticked once its change is merged into this fork's `main`. "Aède" marks work that belongs in the engine rather than in Phémios.

## Defects

### High priority

- [ ] **One busy reply locks the whole app.** The access check runs every five seconds. A single "Aède is busy" answer replaces every view with "The Aède session needs verification" and clears the playback queue. Retry short contention before treating access as unavailable. (`src/library/parental-access.ts`)
- [ ] **The waveform area stays blank while it loads.** Decoding can take many seconds for DSD/SACD, high-resolution or network files. Show a plain seek line with the current position until the envelope is ready. (`src/components/WaveformSeek*.tsx`)
- [ ] **Albums whose artwork exists only in the file tags show "Artwork unavailable".** Only images beside the music, such as `cover.jpg`, are displayed. (Aède, then Phémios)

### Interface

- [ ] **The Folders view is French in the English interface.** Many labels bypass the translation function. (`src/components/folder-browser/`)
- [ ] **The DVD file and folder pickers have French titles.** (`src-tauri/src/dvd.rs`)
- [ ] **Some labels overflow their frame**, including the library name in the Folders sidebar. Check English, French and narrow windows.
- [ ] **"Saved in your Aède account" appears when Settings or Home opens**, although nothing was changed. (`src/views/SettingsPage.tsx`, `src/views/HomePage.tsx`)
- [ ] **MKV files are labelled "Audio" and offer Play**, which always fails with "Aède refused this request's parameters". (Aède classification, Phémios action)
- [ ] **Search keeps empty sections**, with their heading and a zero count, for every category without a result.

### To reproduce

- [ ] Playback resumed once by itself after a pause while moving between Search and Folders. No reliable steps yet.

## Media support

Current behavior, checked on macOS with a library on a network share:

| Format                                                | Status                                                        |
| ----------------------------------------------------- | ------------------------------------------------------------- |
| FLAC, stereo and 5.1                                  | Plays                                                         |
| SACD ISO (stereo DSD)                                 | Plays; the waveform is slow to prepare                        |
| ALAC, MP3                                             | Catalogued; playback still to be checked                      |
| DVD-Video folder (`VIDEO_TS`)                         | Decoder check passes; full in-app playback still to be tested |
| E-AC-3 / Dolby Atmos in M4A                           | Refused by the engine                                         |
| MKV and M4V concerts without audio tracks beside them | Not reachable from the library                                |
| Blu-ray and AVCHD folders (`BDMV`)                    | Not supported                                                 |

- [ ] **Play standalone concert videos.** Open MKV, M4V and MP4 files that are not beside an album's audio tracks, at least from Folders.
- [ ] **Add a Concerts section to the library** for local concert films, separate from the existing nearby-events widget. (Aède and Phémios)
- [ ] **Open `VIDEO_TS` directly from Folders** instead of finding it again in the system picker.
- [ ] **Play long videos in formats the system player refuses.** The optional GStreamer conversion is limited to 1 GiB, is absent from default builds and must finish before playback starts. Evaluate the bundled libVLC reader first.
- [ ] **Play the main title of an unencrypted Blu-ray or AVCHD folder.** Menus and protected discs are out of scope.
- [ ] **Decode E-AC-3**, at least its 5.1 channels without Atmos objects. (Aède)
- [ ] **Choose audio tracks and subtitles** in concert videos.

## Ideas

- [ ] Prepare waveforms in the background for the next queued tracks, without delaying playback.
- [ ] Offer to save embedded artwork beside the album from Diagnostics, after an explicit review. This writes into the music folder. (Aède already provides `extract`)
- [ ] Explain in the interface why a file cannot be played and what can open it.
- [ ] Show when files changed since the last scan and offer to scan again.
- [ ] Group whole-disc files that have no album tags, and show them in album views.
- [ ] Remember the playback position in long concert videos.
- [ ] Add a Polish translation.
- [ ] Add an automated check that rejects interface text that bypasses translation.

## Already proposed upstream

- [ ] [Start the interface in English by default](https://github.com/craft-and-code/phemios/pull/1)
- [ ] [Allow cancelling sign-in while signed out](https://github.com/craft-and-code/phemios/pull/2)
- [ ] [Let users turn off confirmation notifications](https://github.com/craft-and-code/phemios/pull/3)

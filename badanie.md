# Research: future improvements and new ideas

A short study from 29 December 2026. It lists proposals, not decisions. [ROADMAP.md](ROADMAP.md) remains the working list; an idea moves there once it is accepted.

**Method.** The code and documentation on the `feat/concert-chapters` branch were searched for each idea, to leave out what already exists. A few web searches covered similar players and open standards. Nothing was measured or tested in the running application, and users were not surveyed.

**Effort** is a rough guess: S is one small change, M is several connected changes, L is a project of its own. "Aède" marks work that starts in the engine.

## Where to start

1. **Settle the AcoustID key question.** The manual says that looking up a recording needs a user key from 1 January 2027. This study found no public announcement of that date, so check it with AcoustID. If it is right, the support waiting in [aede#6](https://github.com/craft-and-code/aede/pull/6) and [phemios#10](https://github.com/craft-and-code/phemios/pull/10) is urgent.
2. **Complete the macOS "Now Playing" panel** (idea 1). Small, and visible every day.
3. **Podcast speed and chapters** (ideas 6 and 7). Common in podcast players and absent here.
4. **Similar music from the existing sound analysis** (idea 10). Most of the groundwork is done.

## Improvements to existing features

| #   | Idea                                   | What exists today                                                                                    | Proposal                                                                                                                                                                           | Effort |
| --- | -------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 1   | Full "Now Playing" information         | macOS receives only the title and the play state (`src-tauri/src/media_keys.m`)                      | Add artist, album, cover, duration and position, and let the system panel seek                                                                                                     | S–M    |
| 2   | Media keys on Windows and Linux        | The media key module is compiled for macOS only                                                      | Use the system media controls on Windows and MPRIS on Linux                                                                                                                        | M      |
| 3   | Undo in the queue                      | Clearing the queue or removing a track cannot be undone                                              | Offer "Undo" in the confirmation message for a few seconds                                                                                                                         | M      |
| 4   | Lyrics timing                          | Timed lyrics can be downloaded and chosen, but not shifted                                           | Add an earlier/later control, saved per track without changing the file                                                                                                            | S–M    |
| 5   | ListenBrainz: "playing now" and import | Only finished listens are sent; the design leaves out live status and older history                  | Add both as separate choices, off by default                                                                                                                                       | M      |
| 6   | Podcast playback speed                 | No speed control was found                                                                           | 0.8× to 2× with unchanged pitch, remembered per podcast                                                                                                                            | S–M    |
| 7   | Podcast chapters and transcripts       | Neither was found in the podcast code                                                                | Read them from the feed when present; open a chapter with one click                                                                                                                | M      |
| 8   | Accessibility review                   | Status messages and some high-contrast styles exist; no recorded screen reader test was found        | Test the main tasks with VoiceOver and the keyboard alone; confirm that everything done by dragging, such as reordering the queue, also works without it and 24 px minimum targets | M      |
| 9   | Simpler installation and updates       | macOS builds are not notarized and Windows installers are unsigned; no in-app update check was found | Sign and notarize first, then add an update check that runs only on request                                                                                                        | M–L    |

Notes:

- **Idea 8** follows two WCAG 2.2 level AA rules: an alternative to dragging, and a minimum target size.
- **Idea 9** needs paid certificates. The Tauri updater signature is separate from Apple notarization, so one does not replace the other. A new plugin also needs agreement under the project's dependency rule.

## New ideas

### Discovering music

**10. Similar music, by sound.** Track suggestions currently use a shared work, a shared credit or a close tempo. Moods already compare tracks by measured sound features. The same measurements could provide "more like this" for a track or an album. Plexamp users often praise this function, although opinions on its accuracy differ, so each suggestion should say why it appears. (Aède, L)

**11. A path between two tracks.** Choose a start and an end, and get a playlist that moves gradually from one to the other. It depends on idea 10. (Aède, M)

**12. Forgotten music.** A Home widget with highly rated or once frequently played albums that have not been heard for a long time. The collection workshop already finds tracks that were never played; this would cover music that was played and then forgotten. It uses only local history. (S–M)

**13. A year in music.** A private summary with top artists, new discoveries, listening by month and a card to export as an image. Statistics, history and share cards already exist, and nothing would leave the device by itself. (M)

**14. On this day.** Albums released, or first heard, on today's date. Show only releases with a complete known date. (S)

### Everyday use

**15. Command palette.** One keyboard window to open any page, play an album or change the output. It can share its base with the suggestions on `feat/search-suggestions`, whose cost on large libraries still has to be measured. (M)

**16. Mini player.** A small window that can stay on top, with cover, timeline and controls. (M)

**17. Menu bar or tray control.** Current track, pause and next without opening the main window. (M)

**18. Listening notes at a moment.** Attach a private note to a position in a track, such as "solo at 3:42", and play from there. Useful for concerts and long recordings. (Aède, M)

### Sound and collection

**19. Blind listening test.** Compare two editions or formats at matched loudness without knowing which one is playing, then see how likely the result is by chance. It would extend the edition comparison and suits the project's focus on measured facts. (L)

**20. Collection quality plan.** Combine Library Health, FlacCompagnon and edition data into one short list of what to fix first: damaged files, suspected lossy sources, missing covers. It only links to existing tools and changes nothing itself. (M)

**21. One wish list.** The physical collection already has a "to acquire" status, and artist pages show missing albums. Let a missing album be added to that list in one click, and show everything wanted in one place. (S–M)

**22. Contributing lyrics.** Send corrected timed lyrics to LRCLIB after an explicit review, in the same way as the AcoustID contribution. LRCLIB asks the sender's computer to solve a small calculation to prevent spam. (M)

### Other devices

**23. Phone as a remote.** A small page on the home network to see the queue, pause and change volume, joined with a QR code. It opens a new network surface, so it needs its own security design and must be off by default. (L)

**24. Access from existing mobile players.** If Aède offered the OpenSubsonic interface, existing phone applications could play the library without a new mobile application. This is entirely an engine decision. (Aède, L)

**25. Music in several rooms at once.** Sendspin, from the Open Home Foundation, is an open protocol for synchronized playback. It is still a technical preview, so watch it for now. (L)

## Suggested order

| Stage | Ideas                 | Reason                                              |
| ----- | --------------------- | --------------------------------------------------- |
| First | 1, 3, 4, 6, 12, 14    | Small changes that are noticed quickly              |
| Next  | 2, 7, 8, 9, 13, 15–17 | Wider use and easier access on every system         |
| Later | 10, 11, 18–22         | New features that need engine or design work        |
| Watch | 5, 23–25              | Depends on privacy, security or an outside standard |

Before starting new features, finish the checks already listed for the submitted pull requests. Many changes are waiting for review, and each new one makes that list longer.

## Questions to decide

- Is wider use on Windows and Linux a goal for this fork, or is macOS enough for now?
- Which ideas should be discussed with the upstream author before any code is written? Those marked "Aède" need it most.
- Is paying for signing certificates acceptable, and who would hold them?

## Sources

Based on search summaries; the pages were not read in full.

- Similar music: [Roon forum on Plex sonic analysis](https://community.roonlabs.com/t/can-roon-analyse-sonic-similarity-like-plex-super-sonic/169372), [Plex: Super Sonic](https://www.plex.tv/sv/blog/super-sonic-get-closer-to-your-music-in-plexamp/)
- Mobile players: [OpenSubsonic extensions](https://opensubsonic.netlify.app/docs/extensions/_print), [Navidrome compatibility](https://www.navidrome.org/docs/developers/subsonic-api)
- Several rooms: [Sendspin in ESPHome](https://esphome.io/components/sendspin/), [Music Assistant discussion](https://github.com/orgs/music-assistant/discussions/4200)
- Accessibility: [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- Lyrics: [LRCLIB client documentation](https://lrclibapi.readthedocs.io/en/stable/lrclib.html)
- Signing and updates: [Tauri macOS signing](https://v2.tauri.app/distribute/sign/macos/), [Tauri updater](https://v2.tauri.app/plugin/updater/)
- Recording identification: [AcoustID FAQ](https://acoustid.org/faq)

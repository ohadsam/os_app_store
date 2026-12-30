# Changelog

## 1.5.124
- SoundLikeIt 0.99.2: song editor in parts, next song on the small widget, dialog fixes

## 1.5.123
- SoundLikeIt 0.99.1: dialogs pass (Cancel, keyboard on name dialog, folded song menu)

## 1.5.122
- SoundLikeIt 0.99.0: Android Auto (browse and play from the car screen), bug sweep, shrink pill and mini-player picture

## 1.5.121
- SoundLikeIt 0.98.2: easier play queue (search while playing, add to queue everywhere, clear queue or from a song, shrink player), Search key works, UI/UX rounds

## 1.5.120
- pdfOS 0.29.1 in the catalog.

## 1.5.119
- pdfOS 0.29.0 in the catalog.

## 1.5.118
- pdfOS 0.28.0 in the catalog.

## 1.5.117
- pdfOS 0.27.0 in the catalog.

## 1.5.119
- SoundLikeIt 0.97.0: five learning suggestion cards, playlist from a YouTube Mix link; 0.96.0 player Up next and history menu

## 1.5.118
- SoundLikeIt web 1.3.0 (request 32): the **multi-track mix** in the Studio (`#/studio/mix`, button "Multi-track mix"): up to 6 tracks and 24 clips, add songs from the library or any audio/video file, drag a clip in time (or arrow keys), trim, split, per-clip and per-track volume, fades, mute/solo, undo/redo, preview, save to the library or download WAV. Pure model `js/mix.js` (6 unit tests), screen `js/mixer.js`, e2e step at 3 screen sizes, worker cache 1.3.0. Limits: the mix is rendered in the browser (about 20 clips of a few minutes is fine); no live waveform on the clips.

## 1.5.117
- SoundLikeIt 0.95.0: More list fix, background update check, films in the Studio, widget Continue

## 1.5.116
- pdfOS 0.26.0 in the catalog.

## 1.5.115
- pdfOS 0.25.0 in the catalog.

## 1.5.114
- pdfOS 0.24.0 in the catalog.

## 1.5.113
- pdfOS 0.23.0 in the catalog.

## 1.5.112
- pdfOS 0.22.0 in the catalog.

## 1.5.113
- SoundLikeIt 0.94.0: Studio wing

## 1.5.111
- pdfOS 0.21.0 in the catalog.

## 1.5.112
- SoundLikeIt web 1.2.0: the editor now lives in its own wing, the **Studio** (new item in the navigation, `#/studio`). The Studio page offers "Edit a file" (audio or a video's sound) and lists your songs from this computer, each with an Edit button; the editor opens inside the page (`#/studio/<song>`, reload keeps you there). Every song menu has one "Go to the studio" button that opens the Studio with that song already loaded (YouTube songs are told they cannot be edited). The library no longer has its own edit button.
- `editor.js` can draw inline (`opts.host`) or as a dialog; the desktop sidebar hides "Playing" (its panel is on the right) by position, fixed for the new item. E2E: the Studio route, the inline editor at three widths, the song-menu button, six (five on desktop) navigation items.

## 1.5.111
- SoundLikeIt 0.93.0: advanced editing tools

## 1.5.110
- pdfOS 0.20.0 in the catalog.

## 1.5.110
- SoundLikeIt web 1.1.0: a song editor in the browser (phone, tablet, computer). Open it from "Edit a file" in the library (audio OR a video file: it edits the video's sound track) or from the menu of a song you added from your computer. Waveform with drag-to-select, zoom, preview of the selection, undo/redo (15 steps). Tools: cut, keep selection, mute, insert silence, reverse, duplicate (loop); volume, fade in/out, make-as-loud-as-is-safe; speed (like a record), tempo (same pitch), pitch; echo, reverb, bass/treble, compressor; remove silences, trim silence at the ends, mono, swap channels; remix: mix another song over this one, insert a song at the cursor, add a song at the end. Saves to the library or downloads as WAV.
- All the audio math is in `web/soundlikeit/js/dsp.js` (pure, no browser): `tests/unit/soundlikeit-dsp.test.js` (6 tests: lengths, reverse, silence finding, speed/tempo/pitch change the right thing, echo/reverb tails, EQ and compressor levels, WAV bytes). The screen is `editor.js`; `tests/e2e/soundlikeit.mjs` opens a file, selects, cuts, undoes, applies four effects and saves, at phone/tablet/desktop widths.
- GitHub Pages was checked live (store, `/soundlikeit/`, its worker and icons answer 200) and the e2e test also runs against the live URL (`BASE_URL=...`).
- Limits: editing happens in memory (up to 20 minutes, 15 undo steps); YouTube songs cannot be edited (the browser may not touch YouTube's audio); no multi-track timeline in the web version yet (use the three remix tools); video editing (picture) is not supported, only its sound.

## 1.5.109
- pdfOS 0.19.0 in the catalog.

## 1.5.108
- pdfOS 0.18.0 in the catalog.

## 1.5.109
- SoundLikeIt 0.92.0: multi-track remix

## 1.5.108
- SoundLikeIt web version (new, `web/soundlikeit/`, URL `/soundlikeit/`): an installable PWA of the music app for phone, tablet and computer. One responsive layout: bottom bar on phones, side rail on tablets, sidebar + "now playing" panel on computers; Hebrew RTL first, English equal, light/dark; keyboard shortcuts; the address bar keeps your place (reload/back).
- It plays YouTube links (embedded player, no search - no key, no server), audio files from the computer (kept on this device in IndexedDB), and imports the Android app's backup file (library, playlists, favourites). No account, no analytics; only YouTube is contacted, and only when a YouTube song plays.
- Own service worker (offline shell), own CSP allowing only the YouTube player; the store worker ignores `/soundlikeit/`. `scripts/static-checks.mjs` treats the folder as a separate app (banned APIs and syntax still checked, only YouTube may be named, its own SHELL must list all files).
- Catalog: SoundLikeIt now has a web link and the `pwa` platform next to the APK. New tests: `tests/unit/soundlikeit.test.js`, `tests/e2e/soundlikeit.mjs` (phone/tablet/desktop).
- Not in the web version: the song editor, multi-track mix, karaoke maker, radio, widgets (they need the phone).

## 1.5.107
- pdfOS 0.17.0 in the catalog.

## 1.5.106
- pdfOS 0.16.2 in the catalog.

## 1.5.105
- pdfOS 0.16.1 in the catalog.

## 1.5.104
- pdfOS 0.16.0 in the catalog.

## 1.5.103
- pdfOS 0.15.0 in the catalog.

## 1.5.102
- pdfOS 0.14.0 in the catalog.

## 1.5.83
- SoundLikeIt 0.91.0: editor time stretch

## 1.5.82
- SoundLikeIt 0.90.0: editor pitch change

## 1.5.101
- pdfOS 0.13.0 in the catalog.

## 1.5.81
- SoundLikeIt 0.89.0: editor effects

## 1.5.80
- SoundLikeIt 0.88.0: editor layers and voice recording

## 1.5.79
- SoundLikeIt 0.87.0: song editor

## 1.5.78
- SoundLikeIt 0.86.0: karaoke maker, words screen

## 1.5.100
- pdfOS 0.12.0 in the catalog.

## 1.5.99
- pdfOS 0.11.1 in the catalog.

## 1.5.98
- pdfOS 0.11.0 in the catalog.

## 1.5.97
- pdfOS 0.10.1 in the catalog.

## 1.5.96
- pdfOS 0.10.0 in the catalog.

## 1.5.95
- pdfOS 0.9.6 in the catalog.

## 1.5.77
- SoundLikeIt 0.84.1: shelves, artist page, tour

## 1.5.94
- pdfOS 0.9.5 in the catalog.

## 1.5.93
- pdfOS 0.9.4 in the catalog.

## 1.5.76
- SoundLikeIt 0.83.0: mini swipe, Up next, Song radio

## 1.5.92
- pdfOS 0.9.3 in the catalog.

## 1.5.75
- SoundLikeIt 0.82.0: icons-only mode

## 1.5.91
- pdfOS 0.9.2 in the catalog.

## 1.5.74
- SoundLikeIt 0.81.0: storage buttons

## 1.5.73
- SoundLikeIt 0.80.0: player chips, library header

## 1.5.90
- pdfOS 0.9.1 in the catalog.

## 1.5.72
- SoundLikeIt 0.78.0: player chips

## 1.5.89
- pdfOS 0.9.0 in the catalog.

## 1.5.71
- SoundLikeIt 0.77.0: bottom bar

## 1.5.88
- pdfOS 0.8.3 in the catalog.

## 1.5.87
- pdfOS 0.8.2 in the catalog.

## 1.5.70
- SoundLikeIt 0.76.0: search gap, links, keep the music going

## 1.5.86
- pdfOS 0.8.1 in the catalog.

## 1.5.85
- pdfOS 0.8.0 in the catalog.

## 1.5.84
- pdfOS 0.7.3 in the catalog (fix for scrambled Hebrew in the viewer).

## 1.5.83
- pdfOS 0.7.2 in the catalog (UI polish).

## 1.5.82
- pdfOS 0.7.1 in the catalog (collapsible toolbars, writer Tools menu).

## 1.5.81
- pdfOS 0.7.0 in the catalog (rich writer, edit original text, toolbar menus, new update window, widgets). New informational catalog link report (`scripts/check-links.mjs`).

## 1.5.80
- pdfOS 0.6.3 in the catalog (long file name fix, Open with / Scan with pdfOS).

## 1.5.79
- pdfOS 0.6.2 in the catalog (multi-file share on Android, animations).

## 1.5.78
- pdfOS 0.6.1 in the catalog (deep safety scan, shrink levels, scanner swipe).

## 1.5.77
- pdfOS 0.6.0 in the catalog (recent files, searchable PDF, privacy tools, ID card page, shortcuts).

## 1.5.76
- pdfOS 0.5.3 in the catalog; release checklist run (see REQUESTS).

## 1.5.75
- pdfOS 0.5.1: new icon and brand art, adaptive Android icon, desktop layout, Hebrew default everywhere.

## 1.5.74
- pdfOS 0.5.0: polish documents, pictures/screenshots to PDF, retake a scanned page, scan-quality advice, page size and print from results.

## 1.5.73
- pdfOS 0.4.0: camera document scanner (page detection, straightening, shadow removal, PDF/PNG, widget and shortcut), AcroForm filling, read aloud, haptics, OCR, compare, seal, phone lock, voice typing, sign-and-send. New screenshots from the app's own journey test.

## 1.5.72
- pdfOS 0.3.0: navigation panel with contents, marks and real black-out, organise/merge pages, scan to PDF, protected mode, comfort settings. New screenshots from the app's own journey test.

## 1.5.71
- pdfOS 0.2.0: Hebrew-aware text boxes, styling, markdown writer, HTML/PowerPoint conversions, printing, global search. App-development skill: global search + maintained user guide are now mandatory defaults.

## 1.5.70
- New app in the store: **pdfOS** (view, edit, sign and convert PDFs; PWA + Android APK with in-app updates). Screenshots come from pdfOS's own journey test.

## 1.5.69
- SoundLikeIt 0.75.0: radio song info switch

## 1.5.68
- SoundLikeIt 0.74.0: radio song/programme fallback

## 1.5.67
- Fix: long unbroken words in an app's "what's new" list no longer cause sideways scrolling at 320 px (`.bullets` wraps anywhere); CI had failed on the Tehilim page.

## 1.5.66
- SoundLikeIt 0.73.0: radio now playing

## 1.5.65
- SoundLikeIt 0.72.0: playlist import, scrolling search, add to queue

## 1.5.64
- Catalog: SoundLikeIt 0.70.0 (search by popularity).

## 1.5.63
- Catalog: SoundLikeIt 0.69.0 (paste link, year filter).

## 1.5.62
- Catalog: SoundLikeIt 0.68.0 (search order, always-on more results).

## 1.5.61
- Catalog: SoundLikeIt 0.67.0 (pick the next song automatically).

## 1.5.60
- Catalog: SoundLikeIt 0.66.0 (more search results, videos, year added).

## 1.5.59
- Catalog: SoundLikeIt 0.64.0 (close buttons, clear history, suggestion thumbnails).

## 1.5.58
- Catalog: SoundLikeIt 0.63.0 (smart song repository, save whole playlist, delete playlist with songs).

## 1.5.57
- Catalog: SoundLikeIt 0.62.0 (widget fixes, fold-away buttons).

## 1.5.56
- Catalog: SoundLikeIt 0.61.0 (auto update offer, review suggested songs, shuffle everywhere).

## 1.5.55
- Catalog: SoundLikeIt 0.59.0 (queue drag, continue playlist).

## 1.5.54
- Catalog: SoundLikeIt 0.58.0 (driving v2, accessibility, undo, easy mode, sing along).

## 1.5.53
- Catalog: SoundLikeIt 0.55.0 (suggestions menu, wizard options, send to nearby phone).

## 1.5.52
- Catalog: SoundLikeIt 0.52.0 (similar-things suggestions).

## 1.5.51
- New "New phone kit" page (`#/phone`, from Settings): old-phone / new-phone steps, a per-app installed tick list, and an honest note that apps cannot share settings.

## 1.5.50
- New "What's new in all apps" page (`#/news`, link next to "Recently updated"): every app's latest notes, newest first, with a one-tap WhatsApp message to the family.

## 1.5.49
- Catalog: SoundLikeIt 0.51.0 (replace gone songs).

## 1.5.48
- Catalog: SoundLikeIt 0.50.0 (weekly auto-backup).

## 1.5.47
- Catalog: SoundLikeIt 0.49.0 (forgotten songs cleanup).

## 1.5.46
- Catalog: SoundLikeIt 0.48.0 (big widget).

## 1.5.45
- Catalog: SoundLikeIt 0.47.0 (more like this, say a song).

## 1.5.44
- Catalog: SoundLikeIt 0.46.0 (context queue).

## 1.5.43
- Catalog: SoundLikeIt 0.45.0 (your year).

## 1.5.42
- Catalog: SoundLikeIt 0.44.0 (share card).

## 1.5.41
- Catalog: SoundLikeIt 0.43.0 (live lyrics, opt-in).

## 1.5.40
- Catalog: SoundLikeIt 0.42.0 (song alarm and Shabbat song).

## 1.5.39
- Catalog: SoundLikeIt 0.41.1 (Hebrew texts fix, search X and voice, History screen, foldable search, dancers react to the song).

## 1.5.38
- Catalog: SoundLikeIt 0.40.0 (designed wordmark; round-5 art complete).

## 1.5.37
- Catalog: SoundLikeIt 0.39.2 (16 playlist covers redrawn).

## 1.5.36
- Catalog: SoundLikeIt 0.39.1 (five holiday symbols redrawn).

## 1.5.35
- Catalog: SoundLikeIt 0.39.0 (Cloudy redrawn).

## 1.5.34
- Catalog: SoundLikeIt 0.38.1 (Mochi sway and hype redrawn).

## 1.5.33
- Catalog: SonRise 1.51.0 (move to a new phone).

## 1.5.32
- Catalog: "Move to a new phone" shipped in SoundLikeIt 0.38.0, StepUp 0.36.0, ClockWise 0.6.0, Find my car 1.58.0, Special events 0.37.0 and Smart alarm clock 1.16.0.
- Fixed my own earlier catalog mistake: the SoundLikeIt rename and version lines had been written into the StepUp entry. StepUp is back to its own notes, and SoundLikeIt carries its real version.

## 1.5.31
- Catalog: SoundLikeIt 0.37.0 (wordmark on Home, holiday covers) and a refreshed Home screenshot.

## 1.5.30
- Catalog: OS Music is now called SoundLikeIt (0.36.0); the store id, APK link and updates are unchanged; the old name stays searchable in the description.

## 1.5.29
- Catalog: OS Music 0.35.0 (illustrated holiday symbols and playlist covers, animated logo opening) and a holiday-banner screenshot.

## 1.5.28
- Catalog: OS Music 0.34.0 (new dancers Mochi and Cloudy) and a six-dancers screenshot.

## 1.5.27
- Catalog: OS Music 0.33.0 (live player glow, card slide, list animations, background colours, lyrics, listen later, screen-off look).
- Screenshots: OS Music shots refreshed from the app's own Paparazzi run (0.33.0), plus a Kids mode shot.

## 1.5.26
- Catalog: OS Music 0.32.0 (0.30-0.32: smooth playback, mixes, kids mode, voice and shortcuts, library health check).

## 1.5.25
- Catalog: OS Music 0.29.0 (holiday banner, shared player card, equalizer source choice).

## 1.5.24
- Catalog: OS Music 0.28.0 (up to three dancers, switch to hide the blurred song picture).

## 1.5.23
- Catalog: OS Music 0.27.0 (share-in, listening, queue, song of the day, duplicates, real navigation).

## 1.5.22
- Catalog: OS Music 0.24.0 (directional screen transitions).

## 1.5.21
- Catalog: ClockWise 0.5.1 (OS Music is optional).

## 1.5.20
- Catalog: OS Music 0.23.2 (review fixes).

## 1.5.19
- Catalog: OS Music 0.23.1 (screen-reader names for selection boxes).

## 1.5.18
- Catalog: OS Music highlights no longer promise MP3 conversion.

## 1.5.17
- Catalog: OS Music 0.23.0 (song-coloured player, player grows out of the mini player, sound bars).

## 1.5.16
- Catalog: OS Music 0.22.1 (livelier look: home tiles, gradient chips).

## 1.5.15
- Catalog: OS Music 0.22.0 (video view, Quick Settings tile).

## 1.5.14
- Catalog: OS Music 0.21.0 (driving mode, tag lessons, storage limit).

## 1.5.13
- Catalog: OS Music 0.20.0 (backup and restore).

## 1.5.12
- Catalog: OS Music 0.19.0 (scheduled plays). OS Music now declares exact-alarm and boot permissions.

## 1.5.11
- Catalog: OS Music 0.18.2 (smooth screen entrance).

## 1.5.10
- Catalog: OS Music 0.18.1 (softer rows and buttons).

## 1.5.9
- Catalog: OS Music 0.18.0 (new look step 3).

## 1.5.8
- Catalog: OS Music 0.17.2 (new look, step 1-2).

## 1.5.7
- Catalog: OS Music 0.16.0 (library widget).

## 1.5.6
- Catalog: OS Music 0.15.2 (small-screen layout fixes, guide chapters).

## 1.5.5
- Catalog: OS Music 0.15.1 (layout fixes for small screens and large fonts).

## 1.5.4
- Catalog: OS Music 0.15.0 (bedtime fade, quick mute, calls pause and resume).

## 1.5.3
- Catalog: OS Music 0.14.0 (smart search, playlist wizard, drag reorder).

## 1.5.2
- Catalog: OS Music 0.13.0 (sleep timer with fade-out).

## 1.5.1
- Catalog: ClockWise 0.5.0 (music banner for OS Music: current + next song, play/pause/skip, radio, hide switch), new permission entry "Notification access".

## 1.5.0
- Catalog: OS Music 0.12.1 (save songs on the phone, share the file, storage screen, cleanup suggestion and archive), new storage screenshot.

## 1.4.9
- Catalog: OS Music 0.11.1 (the widget dancer dances while music plays).

## 1.4.8
- Catalog: OS Music 0.11.0 (notification with volume, Close and next song).

## 1.4.7
- Catalog: OS Music 0.10.1 (playlists, select several, global search, search history, other versions), new playlists and search screenshots from its own tests.

## 1.4.6
- Catalog: OS Music 0.9.0 (YouTube search with pictures, dates, sorting and narrowing; a menu on every song; per-song speed and volume; catches up 0.8.1 and 0.8.2), refreshed search screenshot from its own tests.

## 1.4.5
- Catalog: OS Music 0.8.0 (home-screen widgets: radio and mini player).

## 1.4.4
- Catalog: OS Music 0.7.0 (a dancer and an equalizer on the player), new player and empty-library screenshots from its own tests.

## 1.4.3
- Catalog: OS Music 0.6.1 (songs from the phone), refreshed library screenshots.

## 1.4.2
- Catalog: OS Music 0.5.0 (library, folders, automatic tags), new screenshots from its own tests.

## 1.4.1
- Catalog: OS Music 0.3.1 (radio, YouTube songs, full player), new screenshots from its own tests, permissions list updated.

## 1.4.0
- The real logo: the horizontal lockup with the name "OS APPs & Downs" in the header (light/dark pair), the stacked lockup on the About page, and a link-preview share card (`og:image`, WhatsApp etc.). Third ChatGPT round (the ampersand fix).

## 1.3.0
- "Browse by category" row on the home page with nine new AI-made category badges (tap to filter, tap again to clear); refreshed hero banner and a new About-page illustration (second ChatGPT round, brand/illustration kit).

## 1.2.1
- The store is now named "OS APPs & Downs" (with the ampersand) in the app, manifest, page title, About text and all docs.

## 1.2.0
- Every Android app page now lists its permissions from its real manifest, in three groups (asked in a pop-up / need a Settings screen / granted automatically), with what each is for and exactly what to tap; plus per-app setup notes (background location, battery, Autostart, alarms...).
- Install guide: new steps for expanding "More details" in the Play Protect dialog and for the first-launch permission prompts; new collapsible troubleshooting list (Chrome block, Play Protect, unknown sources, Samsung Auto Blocker, Xiaomi, package conflict, restricted settings, work profile, background limits), shown on the guide and on every APK app page.
- New Settings page: language (Hebrew default / English), appearance, reset of favourites and install marks.

## 1.1.0
- New AI-made visuals: store logo/icon, hero banner, page background, empty/offline/error/coming-soon illustrations, install-guide strip and category icons (light + dark).

## 1.0.0
- First release: the store with 11 apps, search, filters, tags, screenshots, install guides, bilingual (he/en), offline PWA.

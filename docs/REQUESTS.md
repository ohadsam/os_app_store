# Requests ledger (nothing is silently dropped)

Owner's brief, 2026-11-24 (Hebrew, voice dictated). Status: done / partial / open.
1. PWA that is the owner's app store; web-only apps (System Designer, seating planner) are links. **done**
2. PWA/native apps downloadable with all links and info. **done** (APK direct links; ClockWise/Tehilim link to the releases page; Extended File Manager has no public APK yet - stated in the app)
3. Install explanation for APK outside Play Store, with Android-style screens (unknown source, harmful-file warning, scan), generic, behind a "show more" in every app. **partial**: drawn phone illustrations of each real Android dialog (localised, RTL), not real screenshots - see PENDING_CHATGPT_PROMPTS.md
4. Looks like a real store: links, search, filtering, tags, what each app is. **done**
5. Always points to the latest version and shows it. **done** (catalog + `sync-catalog` + daily workflow)
6. The store's release checklist checks every app for needed updates and updates the store. **done** (release-checklist step + sync script)
7. Other apps' release checklists must update the store the same way. **done** (2026-11-24, owner approved): step added to the release-checklist of StepUp, SonRise, FindMyCar, Special Events, SmartRing, ClockWise, Extended File Manager, System Designer, Tehilim Daily (also in the two copies of the generic checklist), and to `AGENT.md` (Itim) / `CLAUDE.md` (Seating Planner), which have no checklist file. Pushed to `main` of each repo with `[skip ci]` (docs only)
8. A release-checklist file; use the app-creation skill (PWA only); same standards, tests, Playwright display tests. **done**
9. Screenshots from the apps (run their tests) inside each description. **partial**: 6 web apps done; 5 native apps need a device
10. Release dates, update dates, copyright, "all images from various AI tools; contact if a problem". **done**
11. Name: OS APPs & Downs ("Ups" written APPs). **done**
12. Token-efficient, beautiful, comfortable, high quality. **ongoing**
13. Include every app built since the seating planner: StepUp, SonRise, FindMyCar, Itim, System Designer, Special Events, SmartRing, ClockWise, Extended File Manager, Tehilim Daily (+ seating planner). **done** (AITracker is private and not an app for others: left out; jira-addin-host and the small tools are not apps)
14. (2026-11-24) Detailed per-app install explanation: all steps, what to expand in the pop-ups, permissions needed. **done (1.2.0)**: permissions from the real manifests + per-app setup notes + guide steps + troubleshooting. Still drawn illustrations, not real screenshots (pending).
15. Hebrew and English, Hebrew default, changeable in settings. **done (1.2.0)**: Settings page + top-bar switch.
16. The store logo shows the store name. **done (1.4.0)**: header lockup + About + share card with "OS APPs & Downs". History: lockups delivered but spell "and" instead of "&" - to be regenerated; earlier note: the delivered logo is a symbol only (the name is shown as text next to it in the header); prompt for a logo lockup with the name is in `docs/prompts/LOGO_LOCKUP_PROMPT.md`.
17. Tehilim Daily: available, in-app update check + update, release checklist, build. **partial**: the in-app updater already existed (0.18.0) and is now merged to `main`; stable APK assets added; build run from CI. Blocked on the owner: the repo is private (see its AGENT.md: make it public after rotating the signing key, or publish releases to a public repo).
18. Keep every app at its latest version with up-to-date screenshots, and run the release checklist. **done (1.5.27)**: OS Music 0.33.0 + 11 fresh shots from its own screenshot test; other apps not readable from this session (see CHANGELOG).
19. What's new in all apps feed + send update to family. **done (1.5.50)**: page `#/news`.
20. One-tap migration across all apps + shared family preferences. **partial (1.5.51)**: not technically possible between separate apps (no shared storage); delivered an honest step-by-step new-phone kit page instead.
21. (2026-12-13) A record + designed entry in the store for the new app pdfOS (ohadsam/os_pdf). **done (1.5.70)**: catalog entry `pdfos`, placeholder icon until the ChatGPT design round, 4 screenshots from the app's own journey test, source for the daily sync. Every new app must be registered here (app-development skill §2b).
22. (2026-12-14) Global search and a maintained user guide are mandatory in every app (skill). **done (1.5.71)**: SKILL.md §2b items 6-8, capability table; pdfos entry updated to 0.2.0.
23. (2026-12-14) Keep the pdfOS entry current with each release. **done (1.5.72)**: version 0.3.0, five new journey screenshots, highlights and What's New in both languages.
24. (2026-12-14) pdfOS camera scanning, AcroForm, read aloud, haptics and the follow-up suggestions. **done (1.5.73)**: catalog entry updated to pdfOS 0.4.0 with new screenshots; skill lesson added.
25. (2026-12-14) pdfOS 0.5.0 polish + pictures to PDF in the catalog. **done (1.5.74)**.
26. (2026-12-15) pdfOS brand assets in the store entry. **done (1.5.75)**: new `art/icons/pdfos.svg`, version 0.5.1.
27. (2026-12-15) Run the release checklist and update the store to pdfOS 0.5.2 (then 0.5.3, the latest). **done (1.5.76)**. Note: the other 12 apps are private/unreachable from the sandbox, so their versions could not be checked this run (owner or each app's own checklist must trigger the sync).
28. (2026-12-15) Follow-up pdfOS 0.6.0 features + full regression + release checklist + store update. **done (1.5.77)**.
29. (2026-12-19) A PWA version of SoundLikeIt that opens on a phone, a normal computer and a tablet, with the layout adapting by itself. **done (1.5.108)**: `web/soundlikeit/`, linked from the SoundLikeIt entry. Limits: no YouTube search, no editor/multi-track/radio/widgets on the web.
30. (2026-12-20) Editing in the web version, check Pages, more advanced music (and video) editing. **done (1.5.110)** except picture-video editing (not built; the web editor edits a video's sound). See SoundLikeIt request 127.
31. (2026-12-21) All music editing in its own dedicated screen with a button in the song that goes straight to it. **done (1.5.112)**: web Studio page; Android Studio in SoundLikeIt 0.94.0 (request 128).
32. (2026-12-21) Build the multi-track timeline in the web version too (and the other open items). **done (1.5.118)**: `#/studio/mix` (up to 6 tracks, 24 clips, drag/keys, trim, split, volume, fades, mute/solo, preview, save to the library or download WAV). Android items: SoundLikeIt 0.95.0 (request 129).

# Flash Chords — Product Roadmap

Distilled from the dev journal (`README.md`, Jan 2022 – Sep 2024) and the state of the codebase as of October 2026; status updated December 2026.

## Guiding principle

From the January 2023 retrospective, the project stalls for exactly one reason:

> "I wasn't generating features that I personally found useful fast enough."

Every phase below is ordered by one question: **does this make the author (an intermediate jazz piano student) prefer practicing with the app over practicing without it?** Infrastructure and polish only earn a slot when they unblock that.

The minimum bar, stated in the journal and still unmet:

- Chord progressions rendered in the correct key with proper accidentals, symbol above the staff.
- A completion threshold per exercise (e.g. "4 clean runs at 90 bpm").
- Error feedback — show where the mistake was, ideally what it was.
- A record of practice over time.

## Where we are (December 2026)

**Done and solid:**
- Interval-first music-theory core (`Note`, `Chord`, `Scale`, `Circle`) — rewritten in 2023, heavily tested, has survived every feature since.
- VexFlow rendering, interactive/scrolling staff, beat indicator.
- Chord practice, progression, and scale exercise pages.
- MIDI access behind a swappable provider; hardware-free testing via `NoteEmitter`; MIDI timestamps on every note event.
- Settings, MIDI input and instrument persist across reloads (December 2026).
- Progression exercise on a pure exercise model: a judge grades each chord against the beat, live on a scrolling staff, with a "clean runs in a row" target (December 2026).
- Native UI on CSS Modules (Material UI removed); keep-awake while a keyboard is connected; `npm run perf`, `npm run perf:progression` and `npm run screens` harnesses.

**Not done yet:**
- **There is no iOS app.** A Capacitor iOS project exists (static export, a MIDI plugin adapter, keep-awake, iPadOS 16 minimum) and builds for the simulator, but nothing has run on a real iPad, been distributed, or been submitted. iPad browsers can't use MIDI at all (WebKit has no Web MIDI), so until the app exists, iPad players are locked out.
- Per-exercise report card with ghost noteheads (designed; next after the staff layout fix).
- Practice history / stats / calendar view.
- Exercise DSL; gamification; users.

## Phase 1 — Ship the iPad app (high priority)

The native wrapper exists; turn it into an app on the App Store. App Review is the riskiest step, so plan for it from the start rather than at the end.

**Make it work on a real iPad**
- [ ] Install a development build on the author's iPad from Xcode and practice with the real piano: USB and, if the piano has it, Bluetooth MIDI (pairing needs iOS's Bluetooth MIDI screen; check whether the MIDI plugin offers it).
- [ ] Validate the Capacitor MIDI provider against real hardware (quirks like velocity-0 `NOTE_OFF` substitutes), audio latency, and keep-awake.
- [ ] iPad-first layout pass: fit the staff to the screen, music-stand layout, feedback readable from the bench.

**Be ready for App Review.** Common reasons apps like this are rejected, and our answer to each (check against Apple's current App Review Guidelines when starting this phase):
- [ ] *Minimum functionality / "just a website" (guideline 4.2).* Apps that mostly wrap a website are rejected. Our strongest argument is real: the app reads MIDI keyboards through CoreMIDI, which no iPad browser can do. Also make it feel native: works fully offline from the bundled export, no browser-style chrome, no links out to the website for core features, native-feeling navigation.
- [ ] *Privacy (5.1).* A privacy policy URL is required even for apps that collect nothing, plus the App Privacy answers in App Store Connect. Keep it "data not collected": no analytics or third-party SDKs that phone home.
- [ ] *Permission prompts.* Every permission needs a clear usage description in `Info.plist` (Bluetooth, if Bluetooth MIDI pairing is used). Ask only when needed.
- [ ] *Completeness.* No placeholder pages or broken links; the scale and grand-staff pages either work well or are hidden for the first release.
- [ ] *Metadata.* App name, description, support URL, age rating, and iPad screenshots that show real practice (`npm run screens` is a start, but screenshots must come from the app itself).

**Ship it**
- [ ] Apple Developer Program membership in the author's name (an annual fee), app ID, signing.
- [ ] TestFlight beta first: external testers go through a lighter beta review, which surfaces review problems early.
- [ ] Submit; budget for at least one rejection-and-resubmit round.

**Exit criterion:** the author's daily practice happens on the iPad with this app, installed from the App Store.

## Phase 2 — Stickiness core

The smallest set of features that makes daily use rewarding. This is the journal's "minimum feature set" from 2023, verbatim.

- [x] **Persist settings** in localStorage (practice settings, selected MIDI device, chosen keys/qualities). Done December 2026.
- [ ] **Per-exercise report card**: after a run, show accuracy, timing offset per note ("how off-center was each note"), and evenness. The MIDI event data (timestamps, velocity) is already captured — this is presentation work.
- [ ] **Error feedback in the moment**: when a voicing fails, show the required notes vs. what was played. Done on the chord page (held, missing and wrong note chips); ghost noteheads on the progression staff are designed and next.
- [ ] **Completion thresholds**: an exercise config declares its bar (n clean runs at x bpm) and reports pass/fail. The model and target check exist for progressions; the report card that shows them is next.

**Exit criterion:** finishing an exercise tells you something you didn't already know about your playing.

## Phase 3 — Progress over time

Make improvement visible, because "it's not interesting enough to expect the user to notice their progress on their own."

- [ ] Store exercise results locally (still no backend — IndexedDB/localStorage).
- [ ] GitHub-style practice calendar.
- [ ] Trend views: highest clean bpm over time, accuracy by key / chord quality, timing evenness. D3 was the journal's chosen tool; any lightweight approach is fine as long as the staff SVGs can be annotated.

## Phase 4 — Exercise breadth

More kinds of practice, cheaply authored.

- [ ] An exercise definition format (the journal sketched a scale-degree DSL, then leaned toward extending VexFlow's EasyScore grammar — decide and commit).
- [ ] Exercise types from the journal backlog: inversions, rootless voicings and shells, scale runs, arpeggios/interval patterns, melodic cells.
- [ ] "Snappy mode": staff advances as fast as you play, evenness reported afterwards (Sept 2024 idea).

## Phase 5 — Gamification

Only after Phases 2–3 exist, since it decorates data they produce.

- [ ] Skill tree (Khan-Academy-style map of keys/techniques) with Duolingo-style decay nudging daily review.
- [ ] Target feel: "between Duolingo's 3-star system and RuneScape's grind-fest."

## Deferred / non-goals

- **Users, logins, dashboards** — repeatedly deferred in the journal; requires a backend and isn't needed for a single-player local app.
- **Teacher tools / monetization** (assignments, student progress) — the 2022 monetization idea; revisit only if Phase 5 ships and there's outside demand.
- **A backend of any kind** — the Spring app was deleted for good reason; local-first until users exist.
- **In-app staff/sheet editor** — a 2022 vision; large, and nothing above depends on it.

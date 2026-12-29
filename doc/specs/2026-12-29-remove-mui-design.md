# Replace Material UI with native elements and CSS Modules

Status: approved design, 2026-12-29.

## Why

- **Simplicity.** The journal records repeated MUI build problems (2023: "it's always MUI"). Emotion's runtime style injection caused the per-row `styled()` slowdown fixed in `VoicingHistory`, and MUI 9 removed `Stack` system props mid-feature.
- **Fit with the design principles** in `AGENTS.md`: quiet controls, no decoration, iPad first. Native `<select>` opens the iOS picker; MUI's menu is awkward by touch.
- **Size.** MUI and Emotion are about a quarter of the client module source (roughly 100 KB gzipped). The larger cost, VexFlow's embedded music fonts (about 480 KB gzipped), is a separate decision (see Later).

## Scope

In: every `@mui/*` and `@emotion/*` use in `src/` (17 files), `src/styles/theme.ts`, the `compiler.emotion` flag, the packages, and the style conventions in `AGENTS.md` and `CLAUDE.md`.

Out: redesigning screens. Each screen should look about the same, minus Material quirks; taste changes go to the author as screenshots. Also out: choosing the VexFlow music font, ghost notes, and the progression report card (Task 4 of the progression plan), which resumes after this.

## Design

- **`src/styles/globals.css`**, imported once in `src/app/layout.tsx`: CSS variables (ink, quiet ink, paper, line, accent, good/warn/bad and their tints, spacing, radius, `--touch: 44px`, `--font-ui`), a small reset, safe-area padding on `body`, a visible `:focus-visible` ring, and `prefers-reduced-motion` handling. Roboto (from `next/font`) is the UI font everywhere, which replaces the Times fallback on headings.
- **`src/components/ui/`**, each with a `.module.css` and tests:
  - `Button`: variants `filled`, `outlined`, `text`, `icon`; `type="button"` by default; at least 44px tall.
  - `Select`: native `<select>` with a real `<label>`; `onChange(value: string)`.
  - `Checkbox`: native checkbox inside its `<label>`; `onChange(checked: boolean)`.
  - `Chip`: tones `neutral`, `held` (filled), `missing` (outlined), `wrong` (filled with a ✕ marker), so tone is never color alone.
  - `Alert`: tones `info`, `success`; `role="status"`.
  - `Drawer`: a `<dialog>` that slides in from `left` or `right`; `showModal()` when open, closes on Escape and on a backdrop tap. Its children stay mounted.
  - `icons.tsx`: inline SVG `MenuIcon`, `SettingsIcon`, `CheckIcon` with the same `data-testid`s as the MUI icons.
- **Replacements:** `Stack` → flex rules in the component's module; `LinearProgress` → `<progress>`; `TextField` → labelled `<input>`; `Autocomplete` (scale page) → `Select`; `IconButton` → `Button variant="icon"`; `ThemeProvider`, `AppRouterCacheProvider`, `createTheme` → removed.
- **Behavior change, decided:** because `Drawer` children stay mounted, the MIDI input selector runs at page load, so a connected keyboard is picked without opening the menu. The browser's MIDI permission prompt therefore appears on load rather than when the menu is opened.
- **Dropped, decided:** MUI's ripple and the menu's edge-swipe gesture. Either can return if missed.

## Commits on local `main`

Each leaves the app working; MUI stays installed until the last.

1. Global styles and the UI components, with tests. Nothing uses them yet.
2. App shell: `layout.tsx`, `AppDrawer`, `MidiInputSelector`, `MidiSoundSelector`.
3. Practice: `PracticePage`, `PracticeSettings`, `VoicingHistory`, `Keyboard`, `src/app/page.tsx`.
4. Everything else: progression, scale and grand-staff pages, `Exercise`, `NotesExercise`, `ProgressionExercise`, `ProgressionStaff`.
5. Remove packages, `theme.ts`, `compiler.emotion`, the unused `index.module.css`; update conventions in `AGENTS.md` and `CLAUDE.md`; measure the bundle.

## Verification, every commit

- `npx jest --ci`, `npx tsc --noEmit -p .`, `npx eslint .`, `npx next build --webpack`.
- `npm run screens -- --label <commit>` compared with `perf/results/screens/before-mui-removal/` for every changed screen, in WebKit at iPad sizes.
- `npm run perf` and `npm run perf:progression` stay green with no latency regression.
- Commit 5 repeats the bundle measurement for a before/after download size.

## Later

- Choose one VexFlow music font (for example Bravura or Petaluma), shown to the author side by side; the biggest size win.
- Ghost notes and per-note feedback, then the report card (progression plan, Task 4).

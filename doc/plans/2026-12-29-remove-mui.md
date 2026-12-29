# Remove Material UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace every MUI and Emotion use with native elements, a few shared components in `src/components/ui/`, and CSS Modules, without changing how screens look beyond Material quirks.

**Architecture:** One global stylesheet of CSS variables and resets; small presentational components with co-located `.module.css`; each migrated component gets its own `.module.css` in place of `styled`/`sx`.

**Tech Stack:** Next.js 16 CSS Modules (built in), React 19, Jest 30 with `next/jest` (maps CSS Modules), Testing Library `userEvent`, Playwright WebKit for screenshots.

**Spec:** `doc/specs/2026-12-29-remove-mui-design.md`

## Global Constraints

- Commit each task directly to local `main`; no branches, PRs or `git push`. Messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Follow the design principles in `AGENTS.md`: quiet controls, no shadows, ripples, gradients or uppercase buttons; color never the only signal; touch targets at least 44px (`var(--touch)`); hover styles only inside `@media (hover: hover)`.
- Keep accessible roles and names that tests rely on: selects are `combobox` with a `<label>`; checkboxes are found by label text; icon `data-testid`s stay `MenuIcon`, `SettingsIcon`, `CheckIcon`; the existing `aria-label`s (`open-drawer`, `open-settings`) stay.
- Verify each task with `npx jest --ci`, `npx tsc --noEmit -p .`, `npx eslint .`, `npx next build --webpack` (rerun once if Next stops to show its upgrade notice), then `npm run screens -- --label <task>` against a production server on port 3100, compared with `perf/results/screens/before-mui-removal/`.

---

### Task 1: Global styles and UI components

**Files:**
- Rewrite: `src/styles/globals.css`
- Modify: `src/app/layout.tsx` (import `globals.css` only)
- Create: `src/components/ui/{Button,Select,Checkbox,Chip,Alert,Drawer}.tsx` with `.module.css` each, `src/components/ui/icons.tsx`
- Test: `src/components/ui/ui.test.tsx`

**Interfaces (produced):**
- `Button(props: ButtonHTMLAttributes & {variant?: 'filled' | 'outlined' | 'text' | 'icon'})`
- `Select(props: {label: string, value: string, options: {value: string, label: string}[], onChange(value: string): void, disabled?, id?, className?})`
- `Checkbox(props: {label: string, checked: boolean, onChange(checked: boolean): void, disabled?})`
- `Chip(props: {label: string, tone?: 'neutral' | 'held' | 'missing' | 'wrong'} & HTMLAttributes<HTMLSpanElement>)`
- `Alert(props: {tone?: 'info' | 'success', children})`
- `Drawer(props: {open: boolean, onClose(): void, side?: 'left' | 'right', label: string, children})`
- `MenuIcon`, `SettingsIcon`, `CheckIcon`: `(props: SVGProps<SVGSVGElement>)`

- [ ] **Step 1: Write the failing tests**

Create `src/components/ui/ui.test.tsx`:

```tsx
import React, {useState} from 'react'
import {fireEvent, render, screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {Button} from "@/components/ui/Button";
import {Select} from "@/components/ui/Select";
import {Checkbox} from "@/components/ui/Checkbox";
import {Chip} from "@/components/ui/Chip";
import {Alert} from "@/components/ui/Alert";
import {Drawer} from "@/components/ui/Drawer";
import {CheckIcon, MenuIcon, SettingsIcon} from "@/components/ui/icons";

describe('ui components', () => {
  it('should render buttons that never submit forms by default', () => {
    render(<Button>Start</Button>)
    expect(screen.getByRole('button', {name: 'Start'})).toHaveAttribute('type', 'button')
  })

  it('should label a select and report the chosen value', async () => {
    const onChange = jest.fn()
    render(<Select label="Key" value="C" onChange={onChange}
                   options={[{value: 'C', label: 'C major'}, {value: 'G', label: 'G major'}]}/>)
    await userEvent.selectOptions(screen.getByRole('combobox', {name: 'Key'}), 'G')
    expect(onChange).toHaveBeenCalledWith('G')
  })

  it('should toggle a labelled checkbox', async () => {
    const Toggle = () => {
      const [checked, setChecked] = useState(false)
      return <Checkbox label="Sevenths" checked={checked} onChange={setChecked}/>
    }
    render(<Toggle/>)
    await userEvent.click(screen.getByLabelText('Sevenths'))
    expect(screen.getByLabelText('Sevenths')).toBeChecked()
  })

  it('should mark chip tones with more than color', () => {
    render(<Chip label="E" tone="wrong" data-testid="chip"/>)
    expect(screen.getByTestId('chip')).toHaveAttribute('data-tone', 'wrong')
    expect(screen.getByTestId('chip')).toHaveTextContent('E')
  })

  it('should announce alerts politely', () => {
    render(<Alert>Connect a keyboard</Alert>)
    expect(screen.getByRole('status')).toHaveTextContent('Connect a keyboard')
  })

  it('should open and close a drawer, keeping its children mounted', () => {
    const onClose = jest.fn()
    const {rerender} = render(<Drawer open={false} onClose={onClose} label="Menu"><p>inside</p></Drawer>)
    expect(screen.getByText('inside')).toBeInTheDocument()

    rerender(<Drawer open onClose={onClose} label="Menu"><p>inside</p></Drawer>)
    const dialog = screen.getByRole('dialog', {name: 'Menu', hidden: true})
    expect(dialog).toHaveAttribute('open')

    fireEvent(dialog, new Event('cancel'))
    expect(onClose).toHaveBeenCalledTimes(1)

    fireEvent.click(dialog)
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('should keep the icon test ids the old MUI icons had', () => {
    render(<><MenuIcon/><SettingsIcon/><CheckIcon/></>)
    ;['MenuIcon', 'SettingsIcon', 'CheckIcon'].forEach(id => expect(screen.getByTestId(id)).toBeInTheDocument())
  })
})
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx jest src/components/ui`
Expected: FAIL, "Cannot find module '@/components/ui/Button'".

- [ ] **Step 3: Write `src/styles/globals.css`**

```css
:root {
  --ink: #1d1d1f;
  --ink-quiet: #6b6b70;
  --paper: #ffffff;
  --line: #d8d6d0;
  --surface: #f6f5f2;
  --accent: #2f5d8a;
  --good: #2e7d32;
  --good-tint: rgba(46, 125, 50, 0.12);
  --warn: #b26a00;
  --warn-tint: rgba(178, 106, 0, 0.12);
  --bad: #c62828;
  --bad-tint: rgba(198, 40, 40, 0.12);
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 16px;
  --space-4: 24px;
  --radius: 6px;
  --touch: 44px;
}

*, *::before, *::after {
  box-sizing: border-box;
}

html {
  -webkit-text-size-adjust: 100%;
}

body {
  /* next/font defines --font-roboto on <body>, so the font stack must be built here, not on :root */
  --font-ui: var(--font-roboto), system-ui, -apple-system, 'Segoe UI', sans-serif;
  margin: 0;
  font-family: var(--font-ui);
  color: var(--ink);
  background: var(--paper);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
}

button, input, select, textarea {
  font: inherit;
  color: inherit;
}

a {
  color: inherit;
  text-decoration: none;
}

:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

In `src/app/layout.tsx`, add `import '@/styles/globals.css'` as the first import after `'use client'`. Change nothing else in this task.

- [ ] **Step 4: Write the components**

`src/components/ui/cx.ts`:

```ts
/** Joins class names, skipping empty ones */
export const cx = (...names: Array<string | false | null | undefined>) => names.filter(Boolean).join(' ')
```

`src/components/ui/Button.tsx`:

```tsx
'use client'

import React from 'react'
import styles from './Button.module.css'
import {cx} from './cx'

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {variant?: 'filled' | 'outlined' | 'text' | 'icon'}

export function Button({variant = 'outlined', className, type = 'button', ...rest}: Props) {
  return <button type={type} className={cx(styles.button, styles[variant], className)} {...rest}/>
}
```

`src/components/ui/Button.module.css`:

```css
.button {
  min-height: var(--touch);
  min-width: var(--touch);
  padding: 0 var(--space-3);
  border-radius: var(--radius);
  border: 1px solid transparent;
  background: none;
  cursor: pointer;
  font-weight: 500;
  letter-spacing: 0.01em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  transition: background-color 120ms ease, border-color 120ms ease;
}

.button:disabled {
  cursor: default;
  opacity: 0.45;
}

.filled {
  background: var(--ink);
  color: var(--paper);
}

.outlined {
  border-color: var(--line);
}

.text {
  padding: 0 var(--space-2);
}

.icon {
  padding: 0;
  color: var(--ink-quiet);
}

.icon svg {
  width: 28px;
  height: 28px;
}

@media (hover: hover) {
  .outlined:hover:not(:disabled), .text:hover:not(:disabled), .icon:hover:not(:disabled) {
    background: var(--surface);
  }

  .filled:hover:not(:disabled) {
    background: #000;
  }
}
```

`src/components/ui/Select.tsx`:

```tsx
'use client'

import React, {useId} from 'react'
import styles from './Select.module.css'
import {cx} from './cx'

interface Props {
  label: string
  value: string
  options: Array<{value: string, label: string}>
  onChange: (value: string) => void
  disabled?: boolean
  id?: string
  className?: string
}

export function Select({label, value, options, onChange, disabled, id, className}: Props) {
  const autoId = useId()
  const selectId = id ?? autoId
  return <div className={cx(styles.field, className)}>
    <label htmlFor={selectId} className={styles.label}>{label}</label>
    <select id={selectId} className={styles.select} value={value} disabled={disabled}
            onChange={e => onChange(e.target.value)}>
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  </div>
}
```

`src/components/ui/Select.module.css`:

```css
.field {
  display: inline-flex;
  flex-direction: column;
  gap: var(--space-1);
}

.label {
  font-size: 0.75rem;
  color: var(--ink-quiet);
}

.select {
  min-height: var(--touch);
  padding: 0 calc(var(--space-3) + 16px) 0 var(--space-3);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--paper) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%236b6b70'/%3E%3C/svg%3E") no-repeat right var(--space-3) center;
  appearance: none;
  cursor: pointer;
}

.select:disabled {
  cursor: default;
  opacity: 0.45;
}
```

`src/components/ui/Checkbox.tsx`:

```tsx
'use client'

import React from 'react'
import styles from './Checkbox.module.css'

interface Props {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}

export function Checkbox({label, checked, onChange, disabled}: Props) {
  return <label className={styles.checkbox}>
    <input type="checkbox" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)}/>
    <span>{label}</span>
  </label>
}
```

`src/components/ui/Checkbox.module.css`:

```css
.checkbox {
  min-height: var(--touch);
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  cursor: pointer;
}

.checkbox input {
  width: 20px;
  height: 20px;
  margin: 0;
  accent-color: var(--ink);
  cursor: inherit;
}

.checkbox:has(input:disabled) {
  cursor: default;
  opacity: 0.45;
}
```

`src/components/ui/Chip.tsx`:

```tsx
'use client'

import React from 'react'
import styles from './Chip.module.css'
import {cx} from './cx'

type Tone = 'neutral' | 'held' | 'missing' | 'wrong'
type Props = React.HTMLAttributes<HTMLSpanElement> & {label: string, tone?: Tone}

/** A small note label. Each tone differs in fill or marker as well as color */
export function Chip({label, tone = 'neutral', className, ...rest}: Props) {
  return <span data-tone={tone} className={cx(styles.chip, styles[tone], className)} {...rest}>{label}</span>
}
```

`src/components/ui/Chip.module.css`:

```css
.chip {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  padding: 0 10px;
  border-radius: 14px;
  border: 1px solid var(--line);
  font-size: 0.875rem;
}

.held {
  background: var(--good);
  border-color: var(--good);
  color: var(--paper);
}

.missing {
  border-style: dashed;
  color: var(--ink-quiet);
}

.wrong {
  background: var(--bad);
  border-color: var(--bad);
  color: var(--paper);
}

.wrong::before {
  content: '✕';
  margin-right: 4px;
  font-size: 0.7em;
}
```

`src/components/ui/Alert.tsx`:

```tsx
'use client'

import React from 'react'
import styles from './Alert.module.css'
import {cx} from './cx'

export function Alert({tone = 'info', children}: {tone?: 'info' | 'success', children: React.ReactNode}) {
  return <div role="status" className={cx(styles.alert, styles[tone])}>{children}</div>
}
```

`src/components/ui/Alert.module.css`:

```css
.alert {
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius);
  border-left: 3px solid var(--ink-quiet);
  background: var(--surface);
  color: var(--ink);
}

.success {
  border-left-color: var(--good);
  background: var(--good-tint);
}
```

`src/components/ui/Drawer.tsx`:

```tsx
'use client'

import React, {useEffect, useRef} from 'react'
import styles from './Drawer.module.css'
import {cx} from './cx'

interface Props {
  open: boolean
  onClose: () => void
  side?: 'left' | 'right'
  label: string
  children: React.ReactNode
}

/**
 * A side panel on a modal <dialog>: focus is trapped while open, Escape and a tap
 * on the backdrop close it. Children stay mounted while closed.
 */
export function Drawer({open, onClose, side = 'left', label, children}: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal()
      else dialog.setAttribute('open', '')
      // showModal focuses the first link, which draws a focus ring after a tap; focusing
      // the panel keeps focus inside the dialog without highlighting anything
      panelRef.current?.focus()
    } else if (!open && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close()
      else dialog.removeAttribute('open')
    }
  }, [open])

  return <dialog ref={ref} aria-label={label} className={cx(styles.drawer, styles[side])}
                 onCancel={e => {
                   e.preventDefault()
                   onClose()
                 }}
                 onClick={e => {
                   if (e.target === ref.current) onClose()
                 }}>
    <div ref={panelRef} tabIndex={-1} data-drawer-panel="" className={styles.panel}>{children}</div>
  </dialog>
}
```

`src/components/ui/Drawer.module.css`:

```css
.drawer {
  margin: 0;
  padding: 0;
  border: none;
  max-width: none;
  max-height: none;
  width: 100%;
  height: 100%;
  background: transparent;
}

.drawer::backdrop {
  background: rgba(0, 0, 0, 0.25);
}

.panel {
  position: absolute;
  top: 0;
  bottom: 0;
  width: min(22rem, 85vw);
  overflow-y: auto;
  background: var(--paper);
  padding: calc(env(safe-area-inset-top) + var(--space-3)) var(--space-3) var(--space-3);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  /* Pages may center their text; the panel is always a left-aligned list */
  text-align: start;
}

.panel:focus {
  outline: none;
}

.left .panel {
  left: 0;
  border-right: 1px solid var(--line);
  animation: slide-from-left 160ms ease-out;
}

.right .panel {
  right: 0;
  border-left: 1px solid var(--line);
  animation: slide-from-right 160ms ease-out;
}

@keyframes slide-from-left {
  from { transform: translateX(-100%); }
}

@keyframes slide-from-right {
  from { transform: translateX(100%); }
}
```

`src/components/ui/icons.tsx`:

```tsx
import React from 'react'

type IconProps = React.SVGProps<SVGSVGElement>

const Icon = ({testId, children, ...props}: IconProps & {testId: string}) =>
  <svg data-testid={testId} viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true" {...props}>
    {children}
  </svg>

export const MenuIcon = (props: IconProps) =>
  <Icon testId="MenuIcon" {...props}><path d="M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z"/></Icon>

export const SettingsIcon = (props: IconProps) =>
  <Icon testId="SettingsIcon" {...props}>
    <path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.61-.22l-2.39.96a7 7 0 0 0-1.62-.94l-.36-2.54a.5.5 0 0 0-.5-.42h-3.84a.5.5 0 0 0-.5.42l-.36 2.54c-.59.24-1.13.56-1.62.94l-2.39-.96a.5.5 0 0 0-.61.22L2.71 8.84a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32c.13.22.39.3.61.22l2.39-.96c.49.38 1.03.7 1.62.94l.36 2.54c.05.24.26.42.5.42h3.84c.24 0 .45-.18.5-.42l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.48 0 .61-.22l1.92-3.32a.5.5 0 0 0-.12-.64zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/>
  </Icon>

export const CheckIcon = (props: IconProps) =>
  <Icon testId="CheckIcon" {...props}><path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></Icon>
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx jest src/components/ui`
Expected: PASS (7 tests).

- [ ] **Step 6: Verify the whole app and take screenshots**

Run the Global Constraints checks. Screens should match the baseline except body text now in Roboto (the global stylesheet was not loaded before).

- [ ] **Step 7: Commit**

```bash
git add src/styles/globals.css src/app/layout.tsx src/components/ui
git commit -m "Add global styles and native UI components

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tasks 2–4: Migrate components

For each file in the task, replace MUI and Emotion with the Task 1 components and a co-located `<Name>.module.css`, using this mapping, then run the checks and compare screenshots for the screens it touches:

| MUI / Emotion | Replacement |
| --- | --- |
| `styled('div')\`…\``, `styled(X)` | class in `<Name>.module.css`, `className={styles.x}` |
| `sx={{…}}`, `style` for layout | class in the module |
| `Stack direction spacing` | `display: flex; gap: var(--space-N)` |
| `Button variant="contained"` | `Button variant="filled"` |
| `IconButton` | `Button variant="icon"` with an `aria-label` |
| `Select` + `MenuItem` + `InputLabel` + `FormControl` + `OutlinedInput` | `Select` with `options` |
| `FormControlLabel` + `Checkbox` | `Checkbox` |
| `TextField` (number) | `<label>` + `<input type="number">` in the module |
| `Autocomplete` | `Select` |
| `Chip color/variant` | `Chip tone` (`held`, `missing`, `wrong`) |
| `Alert severity` | `Alert tone` (`info`, `success`) |
| `Drawer`, `SwipeableDrawer` | `Drawer side` |
| `LinearProgress` | `<progress value max={100}>` |
| `FormHelperText` | `<p className={styles.error}>` |
| `@mui/icons-material/*` | `@/components/ui/icons` |
| `ThemeProvider`, `AppRouterCacheProvider` | removed |

Tests that open MUI menus with `fireEvent.mouseDown(combobox)` and click an `option` change to `await userEvent.selectOptions(screen.getByRole('combobox', {name}), value)`.

- **Task 2, app shell:** `src/app/layout.tsx`, `src/components/app-drawer/AppDrawer.tsx`, `src/components/midi-input-selector/MidiInputSelector.tsx`, `src/components/midi-sound-selector/MidiSoundSelector.tsx`, and their tests. Navigation becomes quiet text links in the menu, not filled buttons.
- **Task 3, practice:** `src/app/page.tsx`, `src/components/practice/{PracticePage,VoicingHistory,Keyboard}.tsx`, `src/components/settings/PracticeSettings.tsx`, and their tests. The settings panel loses its black border.
- **Task 4, everything else:** `src/app/{progression,scale,altscale}/page.tsx`, `src/components/exercises/{Exercise,NotesExercise}.tsx`, `src/components/progression/{ProgressionExercise,ProgressionStaff}.tsx`, and their tests. Also run `npm run perf:progression`.

Each task commits on `main` with a message naming the screens it changed.

---

### Task 5: Remove the dependencies and update conventions

- [ ] `grep -rn "@mui\|@emotion" src` returns nothing.
- [ ] `npm uninstall @mui/material @mui/icons-material @mui/material-nextjs @mui/system @emotion/react @emotion/styled @emotion/cache @emotion/server` (only those installed).
- [ ] Delete `src/styles/theme.ts` and `src/styles/index.module.css`; remove `compiler.emotion` from `next.config.js`.
- [ ] In `AGENTS.md` and `CLAUDE.md`, replace the MUI styling rules with: "Styling: CSS Modules next to each component, shared variables in `src/styles/globals.css`, shared controls in `src/components/ui/`; no CSS-in-JS."
- [ ] Run every check, both perf harnesses, and screenshots; repeat the bundle measurement from the original question and record the before/after in the commit message.
- [ ] Commit.

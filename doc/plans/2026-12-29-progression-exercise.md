# Progression Exercise Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild `/progression` on a pure exercise model: a judge grades each chord of a progression against the MIDI timestamps, drives live feedback on a scrolling staff, and produces a report card and progress toward "4 clean runs in a row at the chosen bpm".

**Architecture:** Pure logic in `src/lib/exercise/` (model, progression library, judge, target, summary) on a single `performance.now()` timebase. `MidiPiano` passes the browser's MIDI timestamps. React components only schedule the metronome on the AudioContext, animate the staff with a Web Animation whose `startTime` is the run start, and restyle SVG notes from judge updates.

**Tech Stack:** Next.js 16 (App Router, `'use client'`), React 19, MUI 9 + Emotion `styled`, VexFlow 5, smplr 1.1, Jest 30 + Testing Library, Playwright (perf harness, real Chrome).

**Spec:** `doc/specs/2026-12-29-progression-exercise-design.md`

## Global Constraints

- Commit each task directly to local `main`. No branches, no PRs, no `git push`.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Files under `src/app/` and interactive components start with `'use client'`.
- Styling uses Emotion `styled` from `@mui/system` or `@mui/material/styles`; no raw CSS files, no MUI Grid.
- Tests live next to source as `*.test.ts(x)`. Test MIDI with `NoteEmitter` or `midiMessage` from `src/note-emitter.tsx`; never mock Web MIDI directly.
- Never call `navigator.requestMIDIAccess` directly; go through `src/lib/midi/midi-access.ts`.
- Flats are written `b` in code and symbols.
- Timing defaults: `beatsPerBar: 4`, `countInBars: 1`, `goodWindowMs: 100`, `hitWindowMs: 200`, `latencyOffsetMs: 0`. Default target: 4 clean runs in a row at the chosen bpm.
- Verify each task with `npx jest --ci`, `npx tsc --noEmit -p .` and `npx eslint .`. For a production build use `npx next build --webpack` (Turbopack can't fetch Google Fonts on this machine's network). Next 16.4 stops every other build to show a security-upgrade notice; rerun once if it exits 1 with that notice. Don't run the upgrade command it suggests.

## File Structure

| File | Responsibility |
| --- | --- |
| `src/lib/music/MidiPiano.ts` (modify) | `NoteEvent.time` from `MIDIMessageEvent.timeStamp` |
| `src/note-emitter.tsx` (modify) | `midiMessage()` helper; events stamped when played |
| `src/lib/music/Circle.ts` (modify) | `CIRCLE_OF_FIFTHS` includes C♯ major |
| `src/lib/exercise/model.ts` | `ExerciseDefinition`, `ExpectedChord`, timing math |
| `src/lib/exercise/progressions.ts` | Progression library and `buildProgression` |
| `src/lib/exercise/judge.ts` | `createJudge`: key presses → grades |
| `src/lib/exercise/target.ts` | `evaluateTarget`: streak of clean runs |
| `src/lib/exercise/summary.ts` | `summarizeRun`: report-card numbers |
| `src/components/progression/ProgressionStaff.tsx` | Draw once, animate, restyle grades |
| `src/components/progression/ProgressionExercise.tsx` | One run: Start, metronome, judge, abort |
| `src/components/progression/RunReport.tsx` | Report card and target progress |
| `src/app/progression/page.tsx` (rewrite) | Pickers, session runs, wiring |
| `src/components/exercises/DiatonicChordExercise.tsx` (delete) | Replaced |
| `perf/progression.mjs` | Real-browser timing checks for `/progression` |

---

### Task 1: MIDI timestamps on note events

**Files:**
- Modify: `src/lib/music/MidiPiano.ts`
- Modify: `src/note-emitter.tsx`
- Test: `src/lib/music/MidiPiano.test.ts`

**Interfaces:**
- Produces: `NoteEvent.time` is the event's `timeStamp` (the `performance.now()` timebase), falling back to `performance.now()`. `midiMessage(flag: number, note: Note | string, timeStamp: number, velocity?: number): WebMidi.MIDIMessageEvent` exported from `src/note-emitter.tsx`. `NoteEmitter` stamps each event with `performance.now()` when it is played, not when it was queued.

- [ ] **Step 1: Write the failing tests**

Append inside the top-level `describe('a midi piano', ...)` block in `src/lib/music/MidiPiano.test.ts`, and add `import {midiMessage} from "../../note-emitter";` to the imports:

```ts
  const pianoWithCallback = () => {
    let midiCallback = (e: WebMidi.MIDIMessageEvent) => {
    }
    const input: Partial<WebMidi.MIDIInput> = {
      addEventListener: jest.fn().mockImplementation((key: string, cb: (e: WebMidi.MIDIMessageEvent) => void) => {
        midiCallback = cb
      })
    }
    const piano = new MidiPiano(input as WebMidi.MIDIInput)
    const listener: jest.Mock<NoteSubscriber> = jest.fn()
    piano.addSubscriber(_.uniqueId('timestamp-test'), listener)
    return {send: (e: WebMidi.MIDIMessageEvent) => midiCallback(e), listener}
  }

  it('should time note events with the MIDI message timestamp', () => {
    const {send, listener} = pianoWithCallback()
    send(midiMessage(MIDI.KEY_DOWN, 'C4', 1234.5))
    expect(listener.mock.calls[0][0].time).toBe(1234.5)
  })

  it('should fall back to performance.now when a message has no timestamp', () => {
    const {send, listener} = pianoWithCallback()
    const now = jest.spyOn(performance, 'now').mockReturnValue(42)
    const message = midiMessage(MIDI.KEY_DOWN, 'C4', 0)
    Object.defineProperty(message, 'timeStamp', {value: undefined})
    send(message)
    expect(listener.mock.calls[0][0].time).toBe(42)
    now.mockRestore()
  })
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx jest src/lib/music/MidiPiano.test.ts`
Expected: FAIL. TypeScript reports that `midiMessage` is not exported from `note-emitter`.

- [ ] **Step 3: Add `midiMessage` and stamp events at play time**

Replace everything below the `NoteEmitter` class in `src/note-emitter.tsx` (the `noteToMidiEvent` function) with:

```ts
/** A synthetic MIDI message as Web MIDI delivers it, with an explicit timestamp */
export const midiMessage = (flag: number, note: Note | string, timeStamp: number, velocity: number = 50): WebMidi.MIDIMessageEvent => {
  const n = typeof note === 'string' ? Note.of(note) : note
  const data = new Uint8Array([flag, MIDI_KEYBOARD_OFFSET + findNoteOnKeyboard(standardizeNote(n)), velocity])
  return {...new Event('midi'), timeStamp, data} as unknown as WebMidi.MIDIMessageEvent
}
```

Replace the `keyDown` and `keyUp` methods of `NoteEmitter` with:

```ts
  keyDown(notes: Note[] | string[], velocity: number = 50) {
    notes.forEach((n: Note | string) => this._queuedActions.push(
      () => Promise.resolve(this._midiHook(midiMessage(MIDI.KEY_DOWN, n, performance.now(), velocity)))))
    return this
  }

  keyUp(notes: Note[] | string[]) {
    notes.forEach((n: Note | string) => this._queuedActions.push(
      () => Promise.resolve(this._midiHook(midiMessage(MIDI.KEY_UP, n, performance.now(), 0)))))
    return this
  }
```

- [ ] **Step 4: Use the timestamp in `MidiPiano`**

In `src/lib/music/MidiPiano.ts`, change the `time` field of the `NoteEvent` type and its construction:

```ts
  flag: "keydown" | "keyup",

  /** When the key moved, in the performance.now() timebase: the MIDI message's own timestamp */
  time: number
```

```ts
    const event = {
      note,
      midiNote,
      velocity,
      flag: keyFlag,
      time: Number.isFinite(midiEvent.timeStamp) ? midiEvent.timeStamp : performance.now()
    }
```

- [ ] **Step 5: Run the full suite, typecheck and lint**

Run: `npx jest --ci && npx tsc --noEmit -p . && npx eslint .`
Expected: all suites pass (the new tests included), no type errors, no lint errors. The only other readers of `.time` (`src/lib/react/hooks.tsx:108`, `src/components/exercises/Exercise.tsx:35`) destructure it without using it.

- [ ] **Step 6: Commit**

```bash
git add src/lib/music/MidiPiano.ts src/lib/music/MidiPiano.test.ts src/note-emitter.tsx
git commit -m "Time note events with the MIDI message timestamp

NoteEvent.time now uses MIDIMessageEvent.timeStamp, the performance.now()
timebase that animations and the audio clock can be mapped onto, instead
of Date.getTime() at processing time. NoteEmitter stamps events when they
are played and exports midiMessage() for tests that need exact times.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Exercise model, progression library, judge and target

**Files:**
- Modify: `src/lib/music/Circle.ts:70`
- Create: `src/lib/exercise/model.ts`, `src/lib/exercise/progressions.ts`, `src/lib/exercise/judge.ts`, `src/lib/exercise/target.ts`
- Test: `src/lib/music/Circle.test.ts`, `src/lib/exercise/progressions.test.ts`, `src/lib/exercise/judge.test.ts`, `src/lib/exercise/target.test.ts`

**Interfaces:**
- Consumes: `NoteEvent` (`time`, `midiNote`, `note`, `flag`) from Task 1; `diatonicChords(key, sevenths)`, `isValidVoicingForChord(notes, chord)`, `getKey(root)`, `CIRCLE_OF_FIFTHS` from `src/lib/music/Circle.ts`.
- Produces:
  - `model.ts`: `ExpectedChord = {index, chord: Chord, startBeat, beats}`; `ExerciseDefinition = {bpm, beatsPerBar, countInBars, goodWindowMs, hitWindowMs, latencyOffsetMs, chords: ExpectedChord[]}`; `DEFAULT_TIMING`; `defineExercise(chords, bpm, overrides?)`; `beatMs(d)`; `countInBeats(d)`; `totalBeats(d)`; `expectedTimeMs(d, runStartMs, c)`; `runEndMs(d, runStartMs)`.
  - `progressions.ts`: `Progression = {id, name, steps: {degree, beats}[]}`; `PROGRESSIONS`; `progressionById(id)`; `buildProgression(p, key, {sevenths})`.
  - `judge.ts`: `Grade`, `ChordResult = {index, grade: Grade | 'pending', offsetMs?, wrongNotes: Note[]}`, `JudgeUpdate = {index, result}`, `RunResult = {bpm, chords: ChordResult[], clean}`, `createJudge(d, runStartMs) → {onEvent(e), advance(nowMs), finish()}`, `pendingResults(d)`.
  - `target.ts`: `Target = {bpm, cleanRunsInARow}`, `evaluateTarget(runs, target) → {streak, met}`.

- [ ] **Step 1: Write the failing tests**

Add to `src/lib/music/Circle.test.ts`, inside its top-level `describe` (add `CIRCLE_OF_FIFTHS` to the existing import from `./Circle` if missing):

```ts
  it('should include all fifteen major keys, Cb through C#', () => {
    expect(CIRCLE_OF_FIFTHS.map(k => k.root.toString())).toEqual(
      ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'])
  })
```

Create `src/lib/exercise/progressions.test.ts`:

```ts
import {buildProgression, progressionById, PROGRESSIONS} from "@/lib/exercise/progressions";
import {getKey} from "@/lib/music/Circle";

// Hand-verified major scale spellings
const SCALES: Record<string, string[]> = {
  'Cb': ['Cb', 'Db', 'Eb', 'Fb', 'Gb', 'Ab', 'Bb'],
  'Gb': ['Gb', 'Ab', 'Bb', 'Cb', 'Db', 'Eb', 'F'],
  'Db': ['Db', 'Eb', 'F', 'Gb', 'Ab', 'Bb', 'C'],
  'Ab': ['Ab', 'Bb', 'C', 'Db', 'Eb', 'F', 'G'],
  'Eb': ['Eb', 'F', 'G', 'Ab', 'Bb', 'C', 'D'],
  'Bb': ['Bb', 'C', 'D', 'Eb', 'F', 'G', 'A'],
  'F': ['F', 'G', 'A', 'Bb', 'C', 'D', 'E'],
  'C': ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
  'G': ['G', 'A', 'B', 'C', 'D', 'E', 'F#'],
  'D': ['D', 'E', 'F#', 'G', 'A', 'B', 'C#'],
  'A': ['A', 'B', 'C#', 'D', 'E', 'F#', 'G#'],
  'E': ['E', 'F#', 'G#', 'A', 'B', 'C#', 'D#'],
  'B': ['B', 'C#', 'D#', 'E', 'F#', 'G#', 'A#'],
  'F#': ['F#', 'G#', 'A#', 'B', 'C#', 'D#', 'E#'],
  'C#': ['C#', 'D#', 'E#', 'F#', 'G#', 'A#', 'B#'],
}
const SEVENTHS = ['maj7', 'm7', 'm7', 'maj7', '7', 'm7', 'ø7']
const TRIADS = ['', 'm', 'm', '', '', 'm', 'dim']

describe('progressions', () => {
  describe.each(Object.keys(SCALES))('in %s major', (root) => {
    const key = getKey(root)
    it.each(PROGRESSIONS.map(p => [p.id, p] as const))('%s spells its seventh chords', (_id, p) => {
      const symbols = buildProgression(p, key, {sevenths: true}).map(c => c.chord.toString())
      expect(symbols).toEqual(p.steps.map(s => SCALES[root][s.degree - 1] + SEVENTHS[s.degree - 1]))
    })
    it.each(PROGRESSIONS.map(p => [p.id, p] as const))('%s spells its triads', (_id, p) => {
      const symbols = buildProgression(p, key, {sevenths: false}).map(c => c.chord.toString())
      expect(symbols).toEqual(p.steps.map(s => SCALES[root][s.degree - 1] + TRIADS[s.degree - 1]))
    })
  })

  it('should place chords on consecutive bars', () => {
    const chords = buildProgression(progressionById('ii-V-I'), getKey('C'), {sevenths: true})
    expect(chords.map(c => [c.index, c.startBeat, c.beats])).toEqual([[0, 0, 4], [1, 4, 4], [2, 8, 4]])
  })

  it('should fall back to the first progression for an unknown id', () => {
    expect(progressionById('nope')).toBe(PROGRESSIONS[0])
  })
})
```

Create `src/lib/exercise/judge.test.ts`:

```ts
import {createJudge} from "@/lib/exercise/judge";
import {defineExercise, ExerciseDefinition, expectedTimeMs} from "@/lib/exercise/model";
import {buildProgression, progressionById} from "@/lib/exercise/progressions";
import {getKey} from "@/lib/music/Circle";
import {findNoteOnKeyboard, Note} from "@/lib/music/Note";
import {MIDI_KEYBOARD_OFFSET, NoteEvent} from "@/lib/music/MidiPiano";

const T0 = 10_000
// ii-V-I in C at 120 bpm: 500ms beats, one count-in bar, chords expected at T0 + 2000, 4000, 6000
const def = (overrides: Partial<ExerciseDefinition> = {}): ExerciseDefinition =>
  defineExercise(buildProgression(progressionById('ii-V-I'), getKey('C'), {sevenths: true}), 120, overrides)

const event = (flag: 'keydown' | 'keyup', symbol: string, time: number): NoteEvent => {
  const note = Note.of(symbol)
  return {note, midiNote: MIDI_KEYBOARD_OFFSET + findNoteOnKeyboard(note), velocity: 80, flag, time}
}
const DM7 = ['D3', 'F3', 'A3', 'C4']
const G7 = ['G3', 'B3', 'D4', 'F4']
const CMAJ7 = ['C3', 'E3', 'G3', 'B3']

/** Strike every note at `at` (+ `rollMs` between notes), release them 300ms later */
const play = (notes: string[], at: number, rollMs = 0): NoteEvent[] => [
  ...notes.map((n, i) => event('keydown', n, at + i * rollMs)),
  ...notes.map(n => event('keyup', n, at + 300)),
]

const run = (d: ExerciseDefinition, events: NoteEvent[]) => {
  const judge = createJudge(d, T0)
  events.sort((a, b) => a.time - b.time).forEach(e => judge.onEvent(e))
  return judge.finish()
}

describe('the judge', () => {
  it('should expect chords after the count-in', () => {
    const d = def()
    expect(d.chords.map(c => expectedTimeMs(d, T0, c))).toEqual([12_000, 14_000, 16_000])
  })

  it('should grade a run played on the beat as clean', () => {
    const r = run(def(), [...play(DM7, 12_000), ...play(G7, 14_000), ...play(CMAJ7, 16_000)])
    expect(r.chords.map(c => [c.grade, c.offsetMs])).toEqual([['good', 0], ['good', 0], ['good', 0]])
    expect(r.clean).toBe(true)
    expect(r.bpm).toBe(120)
  })

  it.each([
    [100, 'good'], [-100, 'good'], [101, 'late'], [-101, 'early'], [200, 'late'], [-200, 'early'],
  ])('should grade an offset of %ims as %s', (offset, grade) => {
    const r = run(def(), play(DM7, 12_000 + offset))
    expect(r.chords[0]).toMatchObject({grade, offsetMs: offset})
  })

  it.each([201, -201])('should miss a chord played %ims off the beat', (offset) => {
    expect(run(def(), play(DM7, 12_000 + offset)).chords[0].grade).toBe('missed')
  })

  it('should not count a run with an early chord as clean', () => {
    const r = run(def(), [...play(DM7, 11_850), ...play(G7, 14_000), ...play(CMAJ7, 16_000)])
    expect(r.clean).toBe(false)
  })

  it('should time a rolled chord from its first note', () => {
    const r = run(def(), play(DM7, 12_010, 25))
    expect(r.chords[0]).toMatchObject({grade: 'good', offsetMs: 10})
  })

  it('should accept any inversion and octave', () => {
    expect(run(def(), play(['F4', 'A4', 'C5', 'D5'], 12_000)).chords[0].grade).toBe('good')
  })

  it('should count held common tones toward the next chord', () => {
    // Hold D and F from Dm7 into G7, striking only G and B on the beat
    const events = [
      ...['D3', 'F3', 'A3', 'C4'].map(n => event('keydown', n, 12_000)),
      event('keyup', 'A3', 13_900), event('keyup', 'C4', 13_900),
      event('keydown', 'G3', 14_000), event('keydown', 'B3', 14_000),
    ]
    expect(run(def(), events).chords[1]).toMatchObject({grade: 'good', offsetMs: 0})
  })

  it('should not count a chord that was only held, never struck in its window', () => {
    const events = G7.map(n => event('keydown', n, 13_500))
    expect(run(def(), events).chords[1].grade).toBe('missed')
  })

  it('should record wrong notes without blocking the chord', () => {
    const r = run(def(), [...play(DM7, 12_000), event('keydown', 'E3', 12_050), event('keyup', 'E3', 12_100)])
    expect(r.chords[0].grade).toBe('good')
    expect(r.chords[0].wrongNotes.map(n => n.toString())).toEqual(['E3'])
    expect(r.clean).toBe(false)
  })

  it('should ignore notes during the count-in', () => {
    const r = run(def(), [...play(['E3'], 10_500), ...play(DM7, 12_000), ...play(G7, 14_000), ...play(CMAJ7, 16_000)])
    expect(r.clean).toBe(true)
  })

  it('should not regrade a chord struck again', () => {
    const r = run(def(), [...play(DM7, 12_000), ...play(DM7, 12_150)])
    expect(r.chords[0]).toMatchObject({grade: 'good', offsetMs: 0})
  })

  it('should miss chords as their windows close', () => {
    const judge = createJudge(def(), T0)
    expect(judge.advance(12_200)).toEqual([])
    expect(judge.advance(12_201)).toEqual([{index: 0, result: {index: 0, grade: 'missed', wrongNotes: []}}])
  })

  it('should report each change as an update', () => {
    const judge = createJudge(def(), T0)
    const updates = play(DM7, 12_040).flatMap(e => judge.onEvent(e))
    expect(updates).toEqual([{index: 0, result: {index: 0, grade: 'good', offsetMs: 40, wrongNotes: []}}])
  })

  it('should subtract the latency offset', () => {
    const r = run(def({latencyOffsetMs: 40}), play(DM7, 12_040))
    expect(r.chords[0]).toMatchObject({grade: 'good', offsetMs: 0})
  })
})
```

Create `src/lib/exercise/target.test.ts`:

```ts
import {evaluateTarget} from "@/lib/exercise/target";
import {RunResult} from "@/lib/exercise/judge";

const runAt = (bpm: number, clean: boolean): RunResult => ({bpm, clean, chords: []})
const TARGET = {bpm: 90, cleanRunsInARow: 4}

describe('evaluateTarget', () => {
  it('should count a streak of clean runs', () => {
    expect(evaluateTarget([runAt(90, true), runAt(90, true)], TARGET)).toEqual({streak: 2, met: false})
  })

  it('should be met after enough clean runs in a row, and stay met', () => {
    const runs = [true, true, true, true, false].map(c => runAt(90, c))
    expect(evaluateTarget(runs, TARGET)).toEqual({streak: 0, met: true})
  })

  it('should reset the streak on a run that is not clean', () => {
    const runs = [true, true, false, true].map(c => runAt(90, c))
    expect(evaluateTarget(runs, TARGET)).toEqual({streak: 1, met: false})
  })

  it('should ignore runs at other tempos', () => {
    const runs = [runAt(90, true), runAt(60, false), runAt(90, true)]
    expect(evaluateTarget(runs, TARGET)).toEqual({streak: 2, met: false})
  })
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx jest src/lib/exercise src/lib/music/Circle.test.ts`
Expected: FAIL. The new modules can't be found, and the circle test receives 14 keys without `C#`.

- [ ] **Step 3: Include C♯ major in the circle**

In `src/lib/music/Circle.ts` line 70, `_.range` excludes its end, so `-7` to `7` stops at F♯:

```ts
export const CIRCLE_OF_FIFTHS = _.chain(_.range(-7, 8))
```

- [ ] **Step 4: Write `model.ts`**

```ts
import {Chord} from "@/lib/music/Chord";

export type ExpectedChord = {
  index: number
  chord: Chord
  /** Beats from the first chord, not counting the count-in */
  startBeat: number
  beats: number
}

export type ExerciseDefinition = {
  bpm: number
  beatsPerBar: number
  countInBars: number
  /** Within this many ms of the beat a chord is good */
  goodWindowMs: number
  /** Within this many ms it is early or late; beyond, missed */
  hitWindowMs: number
  /** Subtracted from every key press time; set by calibration later */
  latencyOffsetMs: number
  chords: ExpectedChord[]
}

export const DEFAULT_TIMING = {
  beatsPerBar: 4,
  countInBars: 1,
  goodWindowMs: 100,
  hitWindowMs: 200,
  latencyOffsetMs: 0,
}

export const defineExercise = (chords: ExpectedChord[], bpm: number,
                               overrides: Partial<ExerciseDefinition> = {}): ExerciseDefinition =>
  ({...DEFAULT_TIMING, ...overrides, bpm, chords})

export const beatMs = (d: ExerciseDefinition) => 60_000 / d.bpm

export const countInBeats = (d: ExerciseDefinition) => d.countInBars * d.beatsPerBar

/** Count-in plus every chord */
export const totalBeats = (d: ExerciseDefinition) => {
  const last = d.chords[d.chords.length - 1]
  return countInBeats(d) + (last ? last.startBeat + last.beats : 0)
}

export const expectedTimeMs = (d: ExerciseDefinition, runStartMs: number, c: ExpectedChord) =>
  runStartMs + (countInBeats(d) + c.startBeat) * beatMs(d)

export const runEndMs = (d: ExerciseDefinition, runStartMs: number) =>
  runStartMs + totalBeats(d) * beatMs(d)
```

- [ ] **Step 5: Write `progressions.ts`**

```ts
import {diatonicChords, MusicKey} from "@/lib/music/Circle";
import {ExpectedChord} from "@/lib/exercise/model";

export type ProgressionStep = {
  /** Scale degree, 1-7 */
  degree: number
  beats: number
}

export type Progression = {id: string, name: string, steps: ProgressionStep[]}

const bars = (...degrees: number[]): ProgressionStep[] => degrees.map(degree => ({degree, beats: 4}))

export const PROGRESSIONS: Progression[] = [
  {id: 'ii-V-I', name: 'ii–V–I', steps: bars(2, 5, 1)},
  {id: 'I-vi-ii-V', name: 'I–vi–ii–V', steps: bars(1, 6, 2, 5)},
  {id: 'iii-vi-ii-V', name: 'iii–vi–ii–V', steps: bars(3, 6, 2, 5)},
  {id: 'diatonic-walk', name: 'Diatonic walk (I–vii)', steps: bars(1, 2, 3, 4, 5, 6, 7)},
]

export const progressionById = (id: string): Progression => PROGRESSIONS.find(p => p.id === id) ?? PROGRESSIONS[0]

export function buildProgression(p: Progression, key: MusicKey, {sevenths}: {sevenths: boolean}): ExpectedChord[] {
  const chords = diatonicChords(key, sevenths)
  let startBeat = 0
  return p.steps.map((step, index) => {
    const expected = {index, chord: chords[step.degree - 1], startBeat, beats: step.beats}
    startBeat += step.beats
    return expected
  })
}
```

- [ ] **Step 6: Write `judge.ts`**

```ts
import {NoteEvent} from "@/lib/music/MidiPiano";
import {Note} from "@/lib/music/Note";
import {isValidVoicingForChord} from "@/lib/music/Circle";
import {ExerciseDefinition, expectedTimeMs} from "@/lib/exercise/model";

export type Grade = 'good' | 'early' | 'late' | 'missed'

export type ChordResult = {
  index: number
  grade: Grade | 'pending'
  /** Onset minus expected time; negative is early */
  offsetMs?: number
  wrongNotes: Note[]
}

export type JudgeUpdate = {index: number, result: ChordResult}

export type RunResult = {bpm: number, chords: ChordResult[], clean: boolean}

export const pendingResults = (d: ExerciseDefinition): ChordResult[] =>
  d.chords.map(c => ({index: c.index, grade: 'pending', wrongNotes: []}))

/**
 * Grades one run. Times are in the performance.now() timebase; each key press
 * has latencyOffsetMs subtracted before it is compared with the beat.
 * Live feedback and the final result both come from here, so they can't disagree.
 */
export function createJudge(d: ExerciseDefinition, runStartMs: number) {
  const expected = d.chords.map(c => expectedTimeMs(d, runStartMs, c))
  const opensAt = (i: number) => expected[i] - d.hitWindowMs
  const closesAt = (i: number) => expected[i] + d.hitWindowMs
  const inWindow = (i: number, t: number) => t >= opensAt(i) && t <= closesAt(i)
  const inChord = (note: Note, i: number) => d.chords[i].chord.notes().some(cn => cn.equalsWithoutOctave(note))

  const results = pendingResults(d)
  const held = new Map<number, {note: Note, struckAt: number}>()

  const set = (i: number, result: ChordResult): JudgeUpdate => {
    results[i] = result
    return {index: i, result}
  }

  const advance = (nowMs: number): JudgeUpdate[] => {
    const t = nowMs - d.latencyOffsetMs
    return results.flatMap((r, i) => r.grade === 'pending' && t > closesAt(i) ? [set(i, {...r, grade: 'missed'})] : [])
  }

  const completeChords = (): JudgeUpdate[] => {
    const heldNotes = [...held.values()]
    return results.flatMap((r, i) => {
      if (r.grade !== 'pending') return []
      if (!isValidVoicingForChord(heldNotes.map(h => h.note), d.chords[i].chord)) return []
      const strikes = heldNotes.filter(h => inChord(h.note, i) && inWindow(i, h.struckAt)).map(h => h.struckAt)
      if (strikes.length === 0) return []
      const offsetMs = Math.min(...strikes) - expected[i]
      const grade: Grade = Math.abs(offsetMs) <= d.goodWindowMs ? 'good' : offsetMs < 0 ? 'early' : 'late'
      return [set(i, {...r, grade, offsetMs})]
    })
  }

  const recordWrongNote = (note: Note, t: number): JudgeUpdate[] => {
    const open = d.chords.map((_, i) => i).filter(i => inWindow(i, t))
    // A note belonging to any chord whose window is open is not wrong
    if (open.some(i => inChord(note, i))) return []
    return open.map(i => set(i, {...results[i], wrongNotes: [...results[i].wrongNotes, note]}))
  }

  const onEvent = (e: NoteEvent): JudgeUpdate[] => {
    const t = e.time - d.latencyOffsetMs
    const updates = advance(e.time)
    if (e.flag === 'keyup') {
      held.delete(e.midiNote)
      return updates
    }
    held.set(e.midiNote, {note: e.note, struckAt: t})
    return [...updates, ...recordWrongNote(e.note, t), ...completeChords()]
  }

  const finish = (): RunResult => {
    advance(Infinity)
    const chords = results.map(r => ({...r, wrongNotes: [...r.wrongNotes]}))
    return {bpm: d.bpm, chords, clean: chords.every(r => r.grade === 'good' && r.wrongNotes.length === 0)}
  }

  return {onEvent, advance, finish}
}
```

- [ ] **Step 7: Write `target.ts`**

```ts
import {RunResult} from "@/lib/exercise/judge";

export type Target = {bpm: number, cleanRunsInARow: number}

/** Runs at other tempos don't count. Once met, the target stays met for the session */
export function evaluateTarget(runs: RunResult[], target: Target): {streak: number, met: boolean} {
  let streak = 0
  let met = false
  for (const r of runs) {
    if (r.bpm !== target.bpm) continue
    streak = r.clean ? streak + 1 : 0
    if (streak >= target.cleanRunsInARow) met = true
  }
  return {streak, met}
}
```

- [ ] **Step 8: Run the tests to verify they pass**

Run: `npx jest src/lib/exercise src/lib/music/Circle.test.ts`
Expected: PASS. 15 keys × 4 progressions × 2 spelling tests, plus the judge and target cases.

- [ ] **Step 9: Run the full suite, typecheck and lint**

Run: `npx jest --ci && npx tsc --noEmit -p . && npx eslint .`
Expected: all pass. If an existing test counted 14 circle keys or snapshot-listed them, update it to 15 and name it in the commit message.

- [ ] **Step 10: Commit**

```bash
git add src/lib/exercise src/lib/music/Circle.ts src/lib/music/Circle.test.ts
git commit -m "Add the exercise model, progression library, judge and target

A pure exercise definition (tempo, count-in, timing windows, expected
chords) and a judge that grades timestamped key presses: good within
100ms, early or late within 200ms, otherwise missed, with wrong notes
recorded per chord. Held common tones count; a chord must be struck in
its window. evaluateTarget tracks clean runs in a row at a tempo.

CIRCLE_OF_FIFTHS now includes C# major; _.range(-7, 7) stopped at F#.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: The `/progression` page with live grading

**Files:**
- Create: `src/components/progression/ProgressionStaff.tsx`, `src/components/progression/ProgressionExercise.tsx`
- Rewrite: `src/app/progression/page.tsx`
- Delete: `src/components/exercises/DiatonicChordExercise.tsx`
- Create: `perf/progression.mjs`
- Modify: `package.json` (script `perf:progression`)
- Test: `src/components/progression/ProgressionExercise.test.tsx`

**Interfaces:**
- Consumes: everything Task 2 produces; `midiMessage` (Task 1); `usePersistentState` from `src/lib/react/usePersistentState.ts`; `useInstrument(sample)` from `src/lib/react/hooks.tsx`, which returns a smplr `Soundfont` with `load: Promise`, `start({note, velocity, time, duration})` and `stop()`; `MidiPianoContext`, `MidiInputContext`, `WebAudioContext` from `src/lib/react/contexts.tsx`; `notesToStaveNote(notes, {chord})` from `src/lib/vexMusic.ts`; `notesInKey`, `placeOnOctave`.
- Produces:
  - `ProgressionStaff` props `{definition, musicKey, runStartMs?: number, results: ChordResult[]}`. Exported layout constants `BEAT_WIDTH = 60` and `CURSOR_X = 200`. Note groups carry `data-chord-index` and `data-grade`; the scrolling group carries `data-scroll`. The root has `data-beat-width` and `data-origin-x`.
  - `ProgressionExercise` props `{definition, musicKey, onRunEnd(result: RunResult), onRunningChange?(running: boolean)}`. The root has `data-state="idle"|"running"`, `data-run-start` and `data-expected` (a JSON array of expected times).

- [ ] **Step 1: Write the failing component test**

Create `src/components/progression/ProgressionExercise.test.tsx`:

```tsx
import React from 'react'
import {act, fireEvent, screen} from "@testing-library/react";
import {midiRender} from "../../jest.setup";
import ProgressionExercise from "@/components/progression/ProgressionExercise";
import {defineExercise} from "@/lib/exercise/model";
import {buildProgression, progressionById} from "@/lib/exercise/progressions";
import {getKey} from "@/lib/music/Circle";
import {MidiInputContext} from "@/lib/react/contexts";
import {midiMessage} from "../../note-emitter";
import {MIDI} from "@/lib/music/MidiPiano";
import {RunResult} from "@/lib/exercise/judge";

const key = getKey('C')
const definition = defineExercise(buildProgression(progressionById('ii-V-I'), key, {sevenths: true}), 120)
const CHORDS = [['D3', 'F3', 'A3', 'C4'], ['G3', 'B3', 'D4', 'F4'], ['C3', 'E3', 'G3', 'B3']]

const setup = () => {
  const onRunEnd = jest.fn()
  const [, midiCallback] = midiRender(
    <MidiInputContext.Provider value={{} as WebMidi.MIDIInput}>
      <ProgressionExercise definition={definition} musicKey={key} onRunEnd={onRunEnd}/>
    </MidiInputContext.Provider>)
  return {onRunEnd, midiCallback}
}

const start = async () => {
  await act(async () => fireEvent.click(screen.getByRole('button', {name: /start/i})))
  const root = screen.getByTestId('progression-exercise')
  return JSON.parse(root.getAttribute('data-expected')!!) as number[]
}

describe('the progression exercise', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('should disable Start without a MIDI input', () => {
    midiRender(<ProgressionExercise definition={definition} musicKey={key} onRunEnd={jest.fn()}/>)
    expect(screen.getByRole('button', {name: /start/i})).toBeDisabled()
  })

  it('should report a clean run when every chord lands on the beat', async () => {
    const {onRunEnd, midiCallback} = setup()
    const expected = await start()

    act(() => {
      CHORDS.forEach((notes, i) => {
        notes.forEach(n => midiCallback(midiMessage(MIDI.KEY_DOWN, n, expected[i])))
        notes.forEach(n => midiCallback(midiMessage(MIDI.KEY_UP, n, expected[i] + 300)))
      })
    })
    act(() => jest.advanceTimersByTime(9_000))

    expect(onRunEnd).toHaveBeenCalledTimes(1)
    expect((onRunEnd.mock.calls[0][0] as RunResult).clean).toBe(true)
  })

  it('should mark a skipped chord as missed on the staff and fail the run', async () => {
    const {onRunEnd, midiCallback} = setup()
    const expected = await start()

    act(() => {
      CHORDS[0].forEach(n => midiCallback(midiMessage(MIDI.KEY_DOWN, n, expected[0])))
      CHORDS[0].forEach(n => midiCallback(midiMessage(MIDI.KEY_UP, n, expected[0] + 300)))
    })
    act(() => jest.advanceTimersByTime(expected[1] + 300 - performance.now()))

    expect(document.querySelector('[data-chord-index="0"]')).toHaveAttribute('data-grade', 'good')
    expect(document.querySelector('[data-chord-index="1"]')).toHaveAttribute('data-grade', 'missed')

    act(() => jest.advanceTimersByTime(9_000))
    expect((onRunEnd.mock.calls[0][0] as RunResult).clean).toBe(false)
  })

  it('should abort the run when the tab is hidden', async () => {
    const {onRunEnd} = setup()
    await start()

    Object.defineProperty(document, 'visibilityState', {value: 'hidden', configurable: true})
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    Object.defineProperty(document, 'visibilityState', {value: 'visible', configurable: true})
    act(() => jest.advanceTimersByTime(9_000))

    expect(onRunEnd).not.toHaveBeenCalled()
    expect(screen.getByTestId('progression-exercise')).toHaveAttribute('data-state', 'idle')
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx jest src/components/progression`
Expected: FAIL with "Cannot find module '@/components/progression/ProgressionExercise'".

- [ ] **Step 3: Write `ProgressionStaff.tsx`**

```tsx
'use client'

import React, {useEffect, useRef} from "react"
import {styled} from "@mui/system"
import {ChordSymbol, ModifierContext, Renderer, Stave, StaveNote, TickContext} from "vexflow"
import {MusicKey, notesInKey} from "@/lib/music/Circle"
import {placeOnOctave} from "@/lib/music/Note"
import {notesToStaveNote} from "@/lib/vexMusic"
import {beatMs, countInBeats, ExerciseDefinition, totalBeats} from "@/lib/exercise/model"
import {ChordResult} from "@/lib/exercise/judge"

/** Horizontal pixels per beat; the scroll speed is BEAT_WIDTH per beat */
export const BEAT_WIDTH = 60
/** Where the beat cursor sits, in pixels from the left of the viewport */
export const CURSOR_X = 200
const KEY_STAVE_WIDTH = 140
const NOTE_PAD = 20
const HEIGHT = 200
const STAVE_Y = 40

/** x of a beat counted from the run start (count-in included), within the scrolling content */
const beatX = (beat: number) => KEY_STAVE_WIDTH + NOTE_PAD + beat * BEAT_WIDTH

const Root = styled('div')`
  position: relative;
  width: 100%;
  height: ${HEIGHT}px;
  overflow: hidden;

  .cursor {
    position: absolute;
    left: ${CURSOR_X - 2}px;
    top: 0;
    width: 4px;
    height: 100%;
    background: rgba(75, 150, 150, 0.6);
  }

  [data-grade="good"] * { fill: #2e7d32; stroke: #2e7d32; }
  [data-grade="early"] *, [data-grade="late"] * { fill: #ed6c02; stroke: #ed6c02; }
  [data-grade="missed"] * { fill: #d32f2f; stroke: #d32f2f; }
`

interface Props {
  definition: ExerciseDefinition
  musicKey: MusicKey
  /** Set while a run is playing: the performance.now() time the run started */
  runStartMs?: number
  results: ChordResult[]
}

/**
 * Draws the whole progression once per definition and scrolls it under a fixed
 * cursor with a Web Animation pinned to the run clock. Grades only restyle the
 * existing notes; nothing is redrawn during a run.
 */
export function ProgressionStaff({definition, musicKey, runStartMs, results}: Props) {
  const outputRef = useRef<HTMLDivElement>(null)
  const groupRef = useRef<SVGElement | null>(null)
  const notesRef = useRef<StaveNote[]>([])
  const wrongCounts = useRef<number[]>([])

  const startX = CURSOR_X - beatX(0)

  useEffect(() => {
    const output = outputRef.current
    if (!output) return
    output.innerHTML = ''
    const width = beatX(totalBeats(definition)) + CURSOR_X
    const renderer = new Renderer(output, Renderer.Backends.SVG)
    renderer.resize(width, HEIGHT)
    const context = renderer.getContext()
    const group = context.openGroup('progression-content') as SVGElement

    new Stave(0, STAVE_Y, KEY_STAVE_WIDTH)
      .addClef('treble').addKeySignature(musicKey.root.withOctave(undefined).toString()).addTimeSignature('4/4')
      .setContext(context).draw()
    new Stave(KEY_STAVE_WIDTH, STAVE_Y, countInBeats(definition) * BEAT_WIDTH).setContext(context).draw()

    notesRef.current = definition.chords.map((c) => {
      const firstBeat = countInBeats(definition) + c.startBeat
      const stave = new Stave(KEY_STAVE_WIDTH + firstBeat * BEAT_WIDTH, STAVE_Y, c.beats * BEAT_WIDTH)
      stave.setContext(context).draw()
      const staveNote = notesToStaveNote(placeOnOctave(4, notesInKey(c.chord.notes(), musicKey)), {chord: c.chord})
      new TickContext().addTickable(staveNote).preFormat().setX(beatX(firstBeat) - stave.getNoteStartX())
      const modifiers = new ModifierContext()
      staveNote.getModifiersByType('ChordSymbol').forEach(m => modifiers.addModifier(m as ChordSymbol))
      modifiers.preFormat()
      staveNote.setStave(stave).setContext(context).draw()
      staveNote.getSVGElement()?.setAttribute('data-chord-index', String(c.index))
      return staveNote
    })

    context.closeGroup()
    group.setAttribute('data-scroll', '')
    group.style.transform = `translateX(${startX}px)`
    groupRef.current = group
    wrongCounts.current = definition.chords.map(() => 0)
  }, [definition, musicKey, startX])

  useEffect(() => {
    const group = groupRef.current
    if (!group || runStartMs === undefined || typeof group.animate !== 'function') return
    const beats = totalBeats(definition)
    const animation = group.animate([
      {transform: `translateX(${startX}px)`},
      {transform: `translateX(${startX - beats * BEAT_WIDTH}px)`},
    ], {duration: beats * beatMs(definition), easing: 'linear', fill: 'forwards'})
    // document.timeline shares performance.now()'s timebase, so this pins the scroll to the run clock
    animation.startTime = runStartMs
    return () => animation.cancel()
  }, [definition, runStartMs, startX])

  useEffect(() => {
    results.forEach((r, i) => {
      const element = notesRef.current[i]?.getSVGElement()
      if (!element) return
      element.setAttribute('data-grade', r.grade)
      if (r.wrongNotes.length > (wrongCounts.current[i] ?? 0) && typeof element.animate === 'function') {
        element.animate([{filter: 'drop-shadow(0 0 6px #d32f2f)'}, {filter: 'none'}], {duration: 300})
      }
      wrongCounts.current[i] = r.wrongNotes.length
    })
  }, [results])

  return <Root data-beat-width={BEAT_WIDTH} data-origin-x={startX}>
    <div ref={outputRef}/>
    <div className="cursor"/>
  </Root>
}
```

- [ ] **Step 4: Write `ProgressionExercise.tsx`**

```tsx
'use client'

import React, {useCallback, useContext, useEffect, useMemo, useRef, useState} from "react"
import {Alert, Button, Stack} from "@mui/material"
import _ from "lodash"
import {MusicKey} from "@/lib/music/Circle"
import {NoteEvent} from "@/lib/music/MidiPiano"
import {MidiInputContext, MidiPianoContext, WebAudioContext} from "@/lib/react/contexts"
import {useInstrument} from "@/lib/react/hooks"
import {beatMs, ExerciseDefinition, expectedTimeMs, runEndMs, totalBeats} from "@/lib/exercise/model"
import {ChordResult, createJudge, JudgeUpdate, pendingResults, RunResult} from "@/lib/exercise/judge"
import {ProgressionStaff} from "@/components/progression/ProgressionStaff"

/** Lead time so the first click is scheduled in the future */
const START_DELAY_MS = 150
const ADVANCE_INTERVAL_MS = 50

interface Props {
  definition: ExerciseDefinition
  musicKey: MusicKey
  onRunEnd: (result: RunResult) => void
  onRunningChange?: (running: boolean) => void
}

/**
 * Plays one run of a progression: count-in, metronome, live grading, result.
 * Give it a React key that changes with the definition so its state starts fresh.
 */
export default function ProgressionExercise({definition, musicKey, onRunEnd, onRunningChange}: Props) {
  const piano = useContext(MidiPianoContext)
  const midiInput = useContext(MidiInputContext)
  const audioContext = useContext(WebAudioContext)
  const clicker = useInstrument('woodblock')
  const [runStartMs, setRunStartMs] = useState<number | undefined>(undefined)
  const [results, setResults] = useState<ChordResult[]>(() => pendingResults(definition))
  const judgeRef = useRef<ReturnType<typeof createJudge> | undefined>(undefined)

  const expectedTimes = useMemo(() => runStartMs === undefined ? []
    : definition.chords.map(c => expectedTimeMs(definition, runStartMs, c)), [definition, runStartMs])

  const apply = useCallback((updates: JudgeUpdate[]) => {
    if (updates.length === 0) return
    setResults(prev => {
      const next = [...prev]
      updates.forEach(u => next[u.index] = u.result)
      return next
    })
  }, [])

  const stop = useCallback(() => {
    judgeRef.current = undefined
    setRunStartMs(undefined)
    onRunningChange?.(false)
  }, [onRunningChange])

  const abort = useCallback(() => {
    clicker?.stop()
    stop()
    setResults(pendingResults(definition))
  }, [clicker, definition, stop])

  const start = async () => {
    await audioContext?.resume()
    await clicker?.load
    const t0 = performance.now() + START_DELAY_MS
    judgeRef.current = createJudge(definition, t0)
    setResults(pendingResults(definition))
    if (clicker && audioContext) {
      // Read both clocks once: the audio clock ticks in ~2.7ms steps, and re-reading it per
      // click let a tick during the first start() shift every later click against the first
      const audioBase = audioContext.currentTime
      const perfBase = performance.now()
      _.range(0, totalBeats(definition)).forEach(beat => {
        const clickMs = t0 + beat * beatMs(definition)
        const accent = beat % definition.beatsPerBar === 0
        clicker.start({
          note: accent ? 'C6' : 'G5',
          velocity: accent ? 120 : 70,
          duration: 0.1,
          time: audioBase + (clickMs - perfBase) / 1000,
        })
      })
    }
    setRunStartMs(t0)
    onRunningChange?.(true)
  }

  // Key presses go straight to the judge; its updates restyle the staff
  useEffect(() => {
    const id = _.uniqueId('progression-exercise-')
    piano.addSubscriber(id, (e: NoteEvent) => {
      if (judgeRef.current) apply(judgeRef.current.onEvent(e))
    })
    return () => piano.removeSubscriber(id)
  }, [piano, apply])

  // Close windows as time passes, and finish the run at its end
  useEffect(() => {
    if (runStartMs === undefined) return
    const end = runEndMs(definition, runStartMs)
    const interval = setInterval(() => {
      const judge = judgeRef.current
      if (!judge) return
      const now = performance.now()
      apply(judge.advance(now))
      if (now >= end) {
        const result = judge.finish()
        stop()
        onRunEnd(result)
      }
    }, ADVANCE_INTERVAL_MS)
    return () => clearInterval(interval)
  }, [apply, definition, onRunEnd, runStartMs, stop])

  // A hidden tab throttles timers and the layout is fixed for a run, so either aborts it
  useEffect(() => {
    if (runStartMs === undefined) return
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') abort()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('resize', abort)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('resize', abort)
    }
  }, [abort, runStartMs])

  const running = runStartMs !== undefined
  return <Stack data-testid="progression-exercise"
                data-state={running ? 'running' : 'idle'}
                data-run-start={runStartMs ?? ''}
                data-expected={JSON.stringify(expectedTimes)}
                spacing={2} sx={{width: '100%', alignItems: 'center'}}>
    {!midiInput && <Alert severity="info">
      Connect a MIDI keyboard, then pick it under &quot;MIDI Input&quot; in the menu (top left) to start playing
    </Alert>}
    <ProgressionStaff definition={definition} musicKey={musicKey} runStartMs={runStartMs} results={results}/>
    <Button variant="contained" size="large" disabled={!midiInput || running} onClick={start}>
      {running ? 'Playing…' : 'Start'}
    </Button>
  </Stack>
}
```

- [ ] **Step 5: Run the component test**

Run: `npx jest src/components/progression`
Expected: PASS (4 tests). If the clean-run test reports `clean: false`, print `onRunEnd.mock.calls[0][0].chords`. A `missed` first chord means `performance.now()` isn't faked; add `jest.useFakeTimers({doNotFake: []})` in `beforeEach` and rerun.

- [ ] **Step 6: Rewrite the `/progression` page**

Replace `src/app/progression/page.tsx`:

```tsx
'use client'

import React, {useCallback, useMemo, useState} from 'react'
import {styled} from "@mui/material/styles";
import {Checkbox, FormControl, FormControlLabel, InputLabel, MenuItem, Select, Stack} from "@mui/material";
import _ from "lodash";
import ProgressionExercise from "@/components/progression/ProgressionExercise";
import {buildProgression, progressionById, PROGRESSIONS} from "@/lib/exercise/progressions";
import {defineExercise} from "@/lib/exercise/model";
import {RunResult} from "@/lib/exercise/judge";
import {CIRCLE_OF_FIFTHS, getKey, MusicKey} from "@/lib/music/Circle";
import {usePersistentState} from "@/lib/react/usePersistentState";

const StyledRoot = styled('div')({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  width: '100vw',
  paddingTop: '5rem',
})

const RANDOM = 'random'
const KEY_ROOTS = CIRCLE_OF_FIFTHS.map(k => k.root.toString())
const TEMPOS = _.range(40, 201, 10)

type Setup = {progressionId: string, keyRoot: string, bpm: number, sevenths: boolean}
const DEFAULT_SETUP: Setup = {progressionId: 'ii-V-I', keyRoot: RANDOM, bpm: 90, sevenths: true}

const pickKey = (keyRoot: string): MusicKey =>
  KEY_ROOTS.includes(keyRoot) ? getKey(keyRoot) : _.sample(CIRCLE_OF_FIFTHS)!!

export default function ProgressionPage() {
  const [setup, setSetup] = usePersistentState<Setup>('progression-setup', DEFAULT_SETUP)
  // A fixed key comes from the saved setup on every render, so it is right once storage
  // loads; only random mode keeps its own state
  const [randomKey, setRandomKey] = useState<MusicKey>(() => pickKey(RANDOM))
  const musicKey = KEY_ROOTS.includes(setup.keyRoot) ? getKey(setup.keyRoot) : randomKey
  const [runs, setRuns] = useState<RunResult[]>([])
  const [running, setRunning] = useState(false)

  const definition = useMemo(() => defineExercise(
    buildProgression(progressionById(setup.progressionId), musicKey, {sevenths: setup.sevenths}), setup.bpm),
    [musicKey, setup.bpm, setup.progressionId, setup.sevenths])
  // Remounts the exercise, resetting its grades, whenever it becomes a different exercise
  const exerciseKey = `${setup.progressionId}-${musicKey.root.toString()}-${setup.bpm}-${setup.sevenths}`

  // A changed setup is a different exercise, so this session's runs start over
  const update = (changes: Partial<Setup>) => {
    const next = {...setup, ...changes}
    setSetup(next)
    setRuns([])
  }

  const onRunEnd = useCallback((result: RunResult) => {
    setRuns(prev => [...prev, result])
    if (!KEY_ROOTS.includes(setup.keyRoot)) setRandomKey(pickKey(RANDOM))
  }, [setup.keyRoot])

  const last = runs[runs.length - 1]

  return <StyledRoot>
    <Stack direction="row" spacing={2} sx={{marginBottom: 2, alignItems: 'center'}}>
      <FormControl disabled={running}>
        <InputLabel id="progression-label">Progression</InputLabel>
        <Select labelId="progression-label" label="Progression" value={progressionById(setup.progressionId).id}
                onChange={e => update({progressionId: e.target.value})}>
          {PROGRESSIONS.map(p => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
        </Select>
      </FormControl>
      <FormControl disabled={running}>
        <InputLabel id="key-label">Key</InputLabel>
        <Select labelId="key-label" label="Key" value={KEY_ROOTS.includes(setup.keyRoot) ? setup.keyRoot : RANDOM}
                onChange={e => update({keyRoot: e.target.value})}>
          <MenuItem value={RANDOM}>Random</MenuItem>
          {KEY_ROOTS.map(k => <MenuItem key={k} value={k}>{k} major</MenuItem>)}
        </Select>
      </FormControl>
      <FormControl disabled={running}>
        <InputLabel id="bpm-label">Tempo</InputLabel>
        <Select labelId="bpm-label" label="Tempo" value={TEMPOS.includes(setup.bpm) ? setup.bpm : DEFAULT_SETUP.bpm}
                onChange={e => update({bpm: Number(e.target.value)})}>
          {TEMPOS.map(t => <MenuItem key={t} value={t}>{t} bpm</MenuItem>)}
        </Select>
      </FormControl>
      <FormControlLabel disabled={running} label="Sevenths" control={
        <Checkbox checked={setup.sevenths} onChange={() => update({sevenths: !setup.sevenths})}/>}/>
    </Stack>
    <h2>{musicKey.root.toString()} major</h2>
    <ProgressionExercise key={exerciseKey} definition={definition} musicKey={musicKey}
                         onRunEnd={onRunEnd} onRunningChange={setRunning}/>
    {last && <p data-testid="last-run">{last.clean ? 'Clean run!' : 'Not clean yet'}</p>}
  </StyledRoot>
}
```

- [ ] **Step 7: Delete the old exercise**

```bash
git rm src/components/exercises/DiatonicChordExercise.tsx
grep -rn "DiatonicChordExercise" src || echo "no references left"
```

Expected: `no references left`.

- [ ] **Step 8: Write the browser timing harness**

Create `perf/progression.mjs`:

```js
// Real-browser timing checks for /progression.
//
// Usage:  npm run perf:progression -- [--url http://localhost:3100] [--throttle 4] [--headed]
//
// Injects a fake Web MIDI keyboard, starts a ii-V-I in C at 90 bpm, and plays
// each chord with an explicit MIDI timestamp: first exactly on the beat (every
// chord must grade good within 2ms), then 150ms late (every chord must grade
// late). It also checks metronome scheduling, cursor drift against the clock,
// key-to-paint latency and frame drops. Exits 1 if a check fails.
import {chromium} from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] === undefined ? true : all[i + 1]])
  return acc
}, []))
const URL = (args.url || 'http://localhost:3100') + '/progression'
const THROTTLE = Number(args.throttle || 1)
const OUT = args.out || 'perf/results'
const VIEWPORTS = {ipad: [1180, 820], 'ipad-portrait': [820, 1180], phone: [390, 844], desktop: [1440, 900]}

function installFakeMidi() {
  const input = Object.assign(new EventTarget(), {id: 'perf-kbd', name: 'Perf Harness Keyboard', state: 'connected', type: 'input'})
  const access = Object.assign(new EventTarget(), {inputs: new Map([[input.id, input]]), outputs: new Map()})
  navigator.requestMIDIAccess = () => Promise.resolve(access)
  localStorage.setItem('flashchords:progression-setup',
    JSON.stringify({progressionId: 'ii-V-I', keyRoot: 'C', bpm: 90, sevenths: true}))

  const perf = window.__perf = {clicks: [], loaf: [], frames: [], latencies: []}
  for (const proto of [AudioScheduledSourceNode.prototype, AudioBufferSourceNode.prototype]) {
    const orig = proto.start
    // Record the audio-clock time each sound is scheduled for; converting back to
    // performance.now() here would add the audio clock's ~2.7ms tick as jitter
    proto.start = function (when = 0, ...rest) {
      perf.clicks.push(when * 1000)
      return orig.call(this, when, ...rest)
    }
  }
  new PerformanceObserver(l => l.getEntries().forEach(e => perf.loaf.push(e.duration)))
    .observe({type: 'long-animation-frame', buffered: true})

  const send = (status, midi, timeStamp) => {
    const ev = new Event('midimessage')
    ev.data = new Uint8Array([status, midi, status === 144 ? 90 : 0])
    Object.defineProperty(ev, 'timeStamp', {value: timeStamp})
    input.dispatchEvent(ev)
  }

  // Plays the chords at expected[i] + offsetMs, dispatching each just in time
  perf.playRun = (chords, offsetMs) => {
    const root = document.querySelector('[data-testid="progression-exercise"]')
    const expected = JSON.parse(root.dataset.expected)
    chords.forEach((notes, i) => {
      const at = expected[i] + offsetMs
      setTimeout(() => {
        const t0 = performance.now()
        notes.forEach(m => send(144, m, at))
        const el = document.querySelector(`[data-chord-index="${i}"]`)
        const obs = new MutationObserver(() => {
          if (el.getAttribute('data-grade') === 'pending') return
          obs.disconnect()
          requestAnimationFrame(() => {
            const ch = new MessageChannel()
            ch.port1.onmessage = () => perf.latencies.push(performance.now() - t0)
            ch.port2.postMessage(0)
          })
        })
        obs.observe(el, {attributes: true})
      }, Math.max(0, at - performance.now()))
      setTimeout(() => notes.forEach(m => send(128, m, at + 300)), Math.max(0, at + 300 - performance.now()))
    })
  }

  // Samples the scroll position every frame against where the clock says it should be
  perf.sampleCursor = () => {
    const staff = document.querySelector('[data-beat-width]')
    const group = staff.querySelector('[data-scroll]')
    const root = document.querySelector('[data-testid="progression-exercise"]')
    const beatWidth = Number(staff.dataset.beatWidth), originX = Number(staff.dataset.originX)
    const t0 = Number(root.dataset.runStart), beatMs = 60_000 / 90
    let last = performance.now()
    const tick = (now) => {
      if (root.dataset.state !== 'running') return
      const x = new DOMMatrix(getComputedStyle(group).transform).m41
      const expectedX = originX - Math.max(0, now - t0) / beatMs * beatWidth
      if (now > t0) perf.frames.push({driftMs: Math.abs(x - expectedX) / beatWidth * beatMs, deltaMs: now - last})
      last = now
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }
}

// ii-V-I in C as MIDI notes: Dm7, G7, Cmaj7
const CHORDS = [[50, 53, 57, 60], [55, 59, 62, 65], [48, 52, 55, 59]]

const browser = await chromium.launch({channel: 'chrome', headless: !args.headed})
const context = await browser.newContext({viewport: {width: 1180, height: 820}})
await context.addInitScript(installFakeMidi)
const page = await context.newPage()
if (THROTTLE > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', {rate: THROTTLE})
await page.goto(URL, {waitUntil: 'networkidle'})
await page.mouse.click(600, 600) // user gesture for the AudioContext
await page.getByLabel('open-drawer').click()
await page.getByText('Perf Harness Keyboard').first().waitFor({timeout: 5000}).catch(() => {})
await page.keyboard.press('Escape')
await page.waitForTimeout(1500)

fs.mkdirSync(OUT, {recursive: true})
for (const [name, [w, h]] of Object.entries(VIEWPORTS)) {
  await page.setViewportSize({width: w, height: h})
  await page.screenshot({path: path.join(OUT, `progression-before-${name}.png`)})
}
await page.setViewportSize({width: 1180, height: 820})
await page.waitForTimeout(300)

const playOnce = async (offsetMs, screenshotName) => {
  await page.getByRole('button', {name: 'Start'}).click()
  await page.waitForSelector('[data-state="running"]')
  await page.evaluate(([chords, offset]) => {
    window.__perf.sampleCursor()
    window.__perf.playRun(chords, offset)
  }, [CHORDS, offsetMs])
  if (screenshotName) {
    await page.waitForSelector('[data-chord-index="1"]:not([data-grade="pending"])', {timeout: 10000})
    await page.screenshot({path: path.join(OUT, screenshotName)})
  }
  await page.waitForSelector('[data-state="idle"]', {timeout: 20000})
  return page.$$eval('[data-chord-index]', els => els.map(e => e.getAttribute('data-grade')))
}

const onBeat = await playOnce(0, 'progression-mid-run-ipad.png')
const late = await playOnce(150)
const perf = await page.evaluate(() => window.__perf)

const pct = (xs, p) => xs.length ? +[...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(p * xs.length))].toFixed(1) : null
const beatSpacing = perf.clicks.slice(1).map((c, i) => c - perf.clicks[i]).filter(d => d < 2000)
const checks = {
  'on-beat run grades every chord good': onBeat.every(g => g === 'good'),
  '150ms-late run grades every chord late': late.every(g => g === 'late'),
  'metronome clicks are 666.7ms apart within 1ms': beatSpacing.every(d => Math.abs(d - 60_000 / 90) <= 1),
  'cursor drift p95 within one frame (16.7ms)': pct(perf.frames.map(f => f.driftMs), .95) <= 16.7,
  'key press to graded paint p95 within 25ms': pct(perf.latencies, .95) <= 25,
}
const report = {
  url: URL, cpuThrottle: THROTTLE, onBeat, late, checks,
  clicks: perf.clicks.length,
  cursorDriftMs: {p50: pct(perf.frames.map(f => f.driftMs), .5), p95: pct(perf.frames.map(f => f.driftMs), .95)},
  keyToPaintMs: {p50: pct(perf.latencies, .5), p95: pct(perf.latencies, .95)},
  droppedFrames: perf.frames.filter(f => f.deltaMs > 25).length,
  longAnimationFrames: perf.loaf.length,
}
fs.writeFileSync(path.join(OUT, `progression-throttle${THROTTLE}.json`), JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
await browser.close()
process.exit(Object.values(checks).every(Boolean) ? 0 : 1)
```

Add the script: `npm pkg set scripts.perf:progression="node perf/progression.mjs"`

- [ ] **Step 9: Verify in the real browser**

```bash
npx jest --ci && npx tsc --noEmit -p . && npx eslint .
npx next build --webpack || npx next build --webpack
PORT=3100 npm run start   # in the background
npm run perf:progression
npm run perf:progression -- --throttle 4
```

Expected: both runs exit 0 with every check `true`. Look at the screenshots in `perf/results/progression-*.png`: the staff isn't clipped at the left, the cursor crosses the notes, and graded chords are colored. If the cursor-drift check fails, the Web Animation isn't pinned to the run clock; check `animation.startTime` in DevTools against `data-run-start`. Stop the server afterwards.

- [ ] **Step 10: Commit**

```bash
git add src/components/progression src/app/progression/page.tsx perf/progression.mjs package.json
git commit -m "Rebuild /progression on the exercise model with live grading

Pick a progression, key (or random), tempo and triads or sevenths; the
setup is saved. Start schedules a count-in and metronome on the audio
clock and scrolls the staff with a Web Animation pinned to the run start,
so motion stays on the clock off the main thread. Key presses go to the
judge, whose updates restyle the chord on the staff: green good, amber
early or late, red missed, a red flash on a wrong note. Hiding the tab
or resizing aborts a run.

npm run perf:progression plays timestamped runs in real Chrome and checks
that on-beat chords grade good and 150ms-late ones late, metronome
spacing, cursor drift and key-to-paint latency.

DiatonicChordExercise, which read the beat from the staff's CSS
transform, is removed.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Report card and target progress

**Files:**
- Create: `src/lib/exercise/summary.ts`, `src/components/progression/RunReport.tsx`
- Modify: `src/app/progression/page.tsx`
- Test: `src/lib/exercise/summary.test.ts`, `src/components/progression/RunReport.test.tsx`

**Interfaces:**
- Consumes: `RunResult`, `ChordResult` (Task 2), `ExpectedChord`, `evaluateTarget`, `Target`.
- Produces: `summarizeRun(r: RunResult) → {good, total, meanAbsOffsetMs: number | null, meanSignedOffsetMs: number | null}`, counting only chords with an `offsetMs`. `RunReport` props `{result: RunResult, chords: ExpectedChord[], musicKey: MusicKey, target: Target, streak: number, met: boolean}`.

- [ ] **Step 1: Write the failing tests**

Create `src/lib/exercise/summary.test.ts`:

```ts
import {summarizeRun} from "@/lib/exercise/summary";
import {RunResult} from "@/lib/exercise/judge";

describe('summarizeRun', () => {
  it('should average timing over the chords that were played', () => {
    const r: RunResult = {bpm: 90, clean: false, chords: [
      {index: 0, grade: 'good', offsetMs: -20, wrongNotes: []},
      {index: 1, grade: 'late', offsetMs: 140, wrongNotes: []},
      {index: 2, grade: 'missed', wrongNotes: []},
    ]}
    expect(summarizeRun(r)).toEqual({good: 1, total: 3, meanAbsOffsetMs: 80, meanSignedOffsetMs: 60})
  })

  it('should report no timing when nothing was played', () => {
    const r: RunResult = {bpm: 90, clean: false, chords: [{index: 0, grade: 'missed', wrongNotes: []}]}
    expect(summarizeRun(r)).toEqual({good: 0, total: 1, meanAbsOffsetMs: null, meanSignedOffsetMs: null})
  })
})
```

Create `src/components/progression/RunReport.test.tsx`:

```tsx
import React from 'react'
import {render, screen} from "@testing-library/react";
import {RunReport} from "@/components/progression/RunReport";
import {buildProgression, progressionById} from "@/lib/exercise/progressions";
import {getKey} from "@/lib/music/Circle";
import {Note} from "@/lib/music/Note";
import {RunResult} from "@/lib/exercise/judge";

const key = getKey('Db')
const chords = buildProgression(progressionById('ii-V-I'), key, {sevenths: true})
const result: RunResult = {bpm: 90, clean: false, chords: [
  {index: 0, grade: 'good', offsetMs: -12, wrongNotes: []},
  {index: 1, grade: 'late', offsetMs: 143, wrongNotes: [Note.of('D#4')]},
  {index: 2, grade: 'missed', wrongNotes: []},
]}

describe('the run report', () => {
  it('should list each chord with its grade, offset and wrong notes spelled in the key', () => {
    render(<RunReport result={result} chords={chords} musicKey={key}
                      target={{bpm: 90, cleanRunsInARow: 4}} streak={0} met={false}/>)

    expect(screen.getByTestId('report-row-0')).toHaveTextContent(/Ebm7.*good.*12 ms early/)
    expect(screen.getByTestId('report-row-1')).toHaveTextContent(/Ab7.*late.*143 ms late.*Eb/)
    expect(screen.getByTestId('report-row-2')).toHaveTextContent(/Dbmaj7.*missed/)
  })

  it('should summarize the run and the progress toward the target', () => {
    render(<RunReport result={result} chords={chords} musicKey={key}
                      target={{bpm: 90, cleanRunsInARow: 4}} streak={0} met={false}/>)

    expect(screen.getByText(/1 of 3 chords good/)).toBeInTheDocument()
    expect(screen.getByText(/dragging by 66 ms/)).toBeInTheDocument()
    expect(screen.getByText(/0 of 4 clean in a row at 90 bpm/)).toBeInTheDocument()
  })

  it('should celebrate a met target', () => {
    render(<RunReport result={{...result, clean: true}} chords={chords} musicKey={key}
                      target={{bpm: 90, cleanRunsInARow: 4}} streak={4} met={true}/>)
    expect(screen.getByText(/target met/i)).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx jest src/lib/exercise/summary.test.ts src/components/progression/RunReport.test.tsx`
Expected: FAIL with "Cannot find module".

- [ ] **Step 3: Write `summary.ts`**

```ts
import {RunResult} from "@/lib/exercise/judge";

const mean = (xs: number[]) => xs.length === 0 ? null : Math.round(xs.reduce((a, b) => a + b, 0) / xs.length)

/** Report-card numbers; timing averages only cover chords that were played */
export function summarizeRun(r: RunResult) {
  const offsets = r.chords.flatMap(c => c.offsetMs === undefined ? [] : [c.offsetMs])
  return {
    good: r.chords.filter(c => c.grade === 'good').length,
    total: r.chords.length,
    meanAbsOffsetMs: mean(offsets.map(Math.abs)),
    meanSignedOffsetMs: mean(offsets),
  }
}
```

- [ ] **Step 4: Write `RunReport.tsx`**

The signed mean in the test is (−12 + 143) / 2 = 65.5, which rounds to 66.

```tsx
'use client'

import React from "react"
import {styled} from "@mui/material/styles"
import {Alert} from "@mui/material"
import {MusicKey, notesInKey} from "@/lib/music/Circle"
import {ExpectedChord} from "@/lib/exercise/model"
import {Grade, RunResult} from "@/lib/exercise/judge"
import {Target} from "@/lib/exercise/target"
import {summarizeRun} from "@/lib/exercise/summary"

const GRADE_COLORS: Record<Grade | 'pending', string> = {
  good: 'rgba(46, 125, 50, 0.15)',
  early: 'rgba(237, 108, 2, 0.15)',
  late: 'rgba(237, 108, 2, 0.15)',
  missed: 'rgba(211, 47, 47, 0.15)',
  pending: 'transparent',
}

const Root = styled('div')`
  width: min(40rem, 90vw);
  margin-top: 1rem;

  .row {
    display: grid;
    grid-template-columns: 6rem 5rem 8rem 1fr;
    padding: .4rem .75rem;
    border-top: 1px solid rgba(0, 0, 0, 0.12);
  }

  .summary {
    margin: .75rem 0;
  }
`

const describeOffset = (ms?: number) =>
  ms === undefined ? '' : ms === 0 ? 'on the beat' : `${Math.abs(ms)} ms ${ms < 0 ? 'early' : 'late'}`

interface Props {
  result: RunResult
  chords: ExpectedChord[]
  musicKey: MusicKey
  target: Target
  streak: number
  met: boolean
}

export function RunReport({result, chords, musicKey, target, streak, met}: Props) {
  const summary = summarizeRun(result)
  const lean = summary.meanSignedOffsetMs
  return <Root>
    {met
      ? <Alert severity="success">Target met: {target.cleanRunsInARow} clean runs in a row at {target.bpm} bpm</Alert>
      : <Alert severity={result.clean ? 'success' : 'info'}>
        {result.clean ? 'Clean run! ' : ''}{streak} of {target.cleanRunsInARow} clean in a row at {target.bpm} bpm
      </Alert>}
    <p className="summary">
      {summary.good} of {summary.total} chords good
      {summary.meanAbsOffsetMs !== null && ` · average ${summary.meanAbsOffsetMs} ms off`}
      {lean !== null && lean !== 0 && ` · ${lean < 0 ? 'rushing' : 'dragging'} by ${Math.abs(lean)} ms`}
    </p>
    {result.chords.map((c, i) => <div key={i} className="row" data-testid={`report-row-${i}`}
                                      style={{backgroundColor: GRADE_COLORS[c.grade]}}>
      <span>{chords[i]?.chord.toString()}</span>
      <span>{c.grade}</span>
      <span>{describeOffset(c.offsetMs)}</span>
      <span>{c.wrongNotes.length > 0 &&
        `wrong: ${notesInKey(c.wrongNotes, musicKey).map(n => n.withOctave(undefined).toString()).join(', ')}`}</span>
    </div>)}
  </Root>
}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx jest src/lib/exercise/summary.test.ts src/components/progression/RunReport.test.tsx`
Expected: PASS (5 tests).

- [ ] **Step 6: Show the report on the page**

In `src/app/progression/page.tsx`:

Add the imports:

```tsx
import {RunReport} from "@/components/progression/RunReport";
import {ExpectedChord} from "@/lib/exercise/model";
import {evaluateTarget} from "@/lib/exercise/target";
```

Keep the chords and key of the finished run, because a random key changes as soon as a run ends. Replace the `runs` state and `onRunEnd`:

```tsx
  const [runs, setRuns] = useState<Array<{result: RunResult, chords: ExpectedChord[], key: MusicKey}>>([])
```

```tsx
  const onRunEnd = useCallback((result: RunResult) => {
    setRuns(prev => [...prev, {result, chords: definition.chords, key: musicKey}])
    if (!KEY_ROOTS.includes(setup.keyRoot)) setRandomKey(pickKey(RANDOM))
  }, [definition.chords, musicKey, setup.keyRoot])
```

Replace `const last = runs[runs.length - 1]` with:

```tsx
  const last = runs[runs.length - 1]
  const target = {bpm: setup.bpm, cleanRunsInARow: 4}
  const {streak, met} = evaluateTarget(runs.map(r => r.result), target)
```

Replace the `{last && <p data-testid="last-run">…</p>}` line with:

```tsx
    {last && !running && <RunReport result={last.result} chords={last.chords} musicKey={last.key}
                                    target={target} streak={streak} met={met}/>}
```

- [ ] **Step 7: Verify everything, including the real browser**

```bash
npx jest --ci && npx tsc --noEmit -p . && npx eslint .
npx next build --webpack || npx next build --webpack
PORT=3100 npm run start   # in the background
npm run perf:progression
```

Expected: tests, types and lint pass; the harness exits 0. Then take a screenshot of the report card after the harness's late run (`npm run perf:progression -- --headed`, or a Playwright screenshot of `/progression` once `data-state` is `idle`) and check that its rows read "late · 150 ms late". Stop the server.

- [ ] **Step 8: Commit**

```bash
git add src/lib/exercise/summary.ts src/lib/exercise/summary.test.ts src/components/progression/RunReport.tsx src/components/progression/RunReport.test.tsx src/app/progression/page.tsx
git commit -m "Show a report card and target progress after each progression run

Each chord shows its grade, how many ms early or late it was and any
wrong notes spelled in the key. The summary gives chords good, average
timing error and whether the player rushes or drags, plus progress
toward 4 clean runs in a row at the chosen tempo.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

# Progression exercise on a data-first exercise model

Status: approved design, 2026-12-29. Covers roadmap Phase 2: report card, completion thresholds and in-the-moment error feedback, built on the data-first exercise kernel from the July 2023 journal entry.

## Why

The three existing exercise components (`DiatonicChordExercise`, `NotesExercise`, `Exercise`) mix timing, judgment and rendering. `DiatonicChordExercise` finds the current beat by reading the staff's CSS transform mid-animation (`WebKitCSSMatrix(...).m41`), so whether a chord was on time depends on rendering. `MidiPiano` stamps notes with `Date.getTime()`, discarding the browser's MIDI timestamps. Neither a report card nor a "4 clean runs at 90 bpm" target can be built on that.

## Scope

In:
- A pure exercise model, a judge and a target check in `src/lib/exercise/`.
- A library of chord progressions: ii–V–I, I–vi–ii–V, iii–vi–ii–V and the diatonic walk (I through vii), in any major key of `CIRCLE_OF_FIFTHS`, as triads or sevenths. Minor-key progressions are out of scope.
- A rebuilt `/progression` page: pickers, count-in, metronome, scrolling staff with live grading, a report card after each run, and progress toward a fixed target.
- MIDI timestamps on note events.
- A `latencyOffsetMs` field that the judge subtracts (default 0).

Out, each a later design:
- Audio/input latency calibration. It will set `latencyOffsetMs` per MIDI input and audio output.
- A tempo ladder (raise the bpm after each clean run). It only needs to change the definition between runs.
- Ghost notes (rendering what the player is holding).
- Practice history across sessions; run results are plain JSON so they can be stored later unchanged.
- Scale runs and the chord flash-card page on the new model.

## Approach

Pure model on a single clock. The exercise is data; one judge turns timestamped key presses into results and drives both live feedback and the final report. Key presses, the metronome and the staff animation all use the `performance.now()` timebase. The staff is drawn once per run and only restyled during play.

Rejected: keeping the CSS scroll animation as the timeline (animation start time is not guaranteed precisely, so timing would again depend on rendering), and a per-frame game loop (rewrites rendering and spends frame time on slow devices).

Known trade-offs of this approach: drawing and judging run on separate representations of time and must be kept within a frame of each other; the staff layout is fixed for a run, so resizing aborts the run; per-frame visual effects must be CSS animations synchronized to the clock.

## Units

### `src/lib/exercise/progressions.ts`

```ts
type ProgressionStep = {degree: number /* 1-7 */, beats: number}
type Progression = {id: string, name: string, steps: ProgressionStep[]}

const PROGRESSIONS: Progression[]  // ii-V-I, I-vi-ii-V, iii-vi-ii-V, diatonic walk; one chord per 4/4 bar
function buildProgression(p: Progression, key: MusicKey, opts: {sevenths: boolean}): ExpectedChord[]
```

Chords are taken from `diatonicChords(key, sevenths)` in `Circle.ts`, so spelling comes from the existing theory core. Start beats accumulate from each step's `beats`.

### `src/lib/exercise/model.ts`

```ts
type ExpectedChord = {index: number, chord: Chord, startBeat: number, beats: number}

type ExerciseDefinition = {
  bpm: number
  beatsPerBar: number          // 4
  countInBars: number          // 1
  goodWindowMs: number         // 100
  hitWindowMs: number          // 200
  latencyOffsetMs: number      // 0
  chords: ExpectedChord[]
}

const beatMs = (d: ExerciseDefinition) => 60_000 / d.bpm
function expectedTimeMs(d: ExerciseDefinition, runStartMs: number, c: ExpectedChord): number
  // runStartMs + (countInBars * beatsPerBar + c.startBeat) * beatMs(d)
function runEndMs(d: ExerciseDefinition, runStartMs: number): number
```

### `src/lib/exercise/judge.ts`

```ts
type Grade = 'good' | 'early' | 'late' | 'missed'
type ChordResult = {index: number, grade: Grade | 'pending', offsetMs?: number, wrongNotes: Note[]}
type JudgeUpdate = {index: number, result: ChordResult}
type RunResult = {bpm: number, chords: ChordResult[], clean: boolean}

function createJudge(d: ExerciseDefinition, runStartMs: number): {
  onEvent(e: NoteEvent): JudgeUpdate[]   // keydown and keyup
  advance(nowMs: number): JudgeUpdate[]  // closes windows that have passed
  finish(): RunResult                    // closes everything
}
```

Rules, with every event time `t` first adjusted to `t - latencyOffsetMs`:
- Each chord has a window `[expected - hitWindowMs, expected + hitWindowMs]`.
- The judge tracks held notes from keydown and keyup.
- A chord is played when the held notes are a valid voicing (`isValidVoicingForChord`) and at least one of them was struck inside its window. Held common tones from the previous chord count. Any inversion or octave is valid.
- The chord's onset is the earliest strike inside its window among the held notes that belong to it. `offsetMs = onset - expected`. Within `goodWindowMs` is `good`, otherwise `early` (negative) or `late` (positive).
- Once graded, a chord is never regraded; later strikes in its window are ignored.
- A key struck inside an open window whose pitch class is not in that chord is added to that chord's `wrongNotes`. Wrong notes don't stop the chord from being played.
- A chord whose window closes unplayed is `missed`.
- Events before the first window opens (the count-in) and after the last closes are ignored.
- `clean` = every chord `good` and no wrong notes.

Live feedback and the final result come from the same judge, so they can't disagree.

### `src/lib/exercise/target.ts`

```ts
type Target = {bpm: number, cleanRunsInARow: number}   // default {bpm: 90, cleanRunsInARow: 4}
function evaluateTarget(runs: RunResult[], t: Target): {streak: number, met: boolean}
```

Only runs at `t.bpm` count. Any non-clean run at that tempo resets the streak.

### Clock: `MidiPiano`

`NoteEvent.time` becomes `MIDIMessageEvent.timeStamp` (the `performance.now()` timebase), falling back to `performance.now()` if missing. Every reader of `.time` is checked and updated in the same commit. `NoteEmitter` sets `timeStamp` from the current clock, so Jest fake timers control it.

### Components

- **`ProgressionExercise`** runs one attempt. It takes a definition, sets `T0 = performance.now()` on Start, schedules every metronome click up front on the `AudioContext` (beat 1 accented, woodblock sample), feeds the judge from `MidiPiano`, calls `judge.advance` on a timer, and reports the `RunResult`. It exposes `T0` and the expected times through a `data-` attribute for the browser harness.
- **`ProgressionStaff`** draws the progression once per run, with chord symbols above, in the key's signature. A Web Animation scrolls it, with `startTime` set to `T0` so motion is driven by the clock but runs off the main thread. It applies grades by restyling the chord's existing SVG elements: green good, amber early/late, red missed, a brief red flash on a wrong note. It never redraws during a run.
- **`RunReport`**: for each chord, symbol, grade, signed offset in ms and wrong notes. Summary: clean or not, good chords out of total, mean absolute offset, mean signed offset (rushing or dragging), and target progress ("2 of 4 clean in a row at 90 bpm").
- **`/progression` page**: pickers for progression (or random), key (or random), bpm and sevenths, saved with `usePersistentState`. Keeps this session's runs in memory for the target. `DiatonicChordExercise` is deleted.

## Timing and data flow

1. The player presses Start, which is also the user gesture that resumes the `AudioContext`.
2. `T0 = performance.now()`. Clicks are scheduled at audio time `ctx.currentTime + (clickMs - performance.now()) / 1000`.
3. The staff animation starts with `startTime = T0`.
4. The count-in bar plays; key presses during it are ignored.
5. Each MIDI event reaches the judge with its hardware timestamp; its updates restyle the staff.
6. At `runEndMs`, `judge.finish()` produces the `RunResult`, the report card shows, and the run joins the session list.

## Errors and edge cases

- No MIDI input: Start is disabled, with the existing "connect a MIDI keyboard" hint.
- `AudioContext` suspended: resumed by the Start click.
- Tab hidden mid-run (`visibilitychange`), window resized or device rotated: the run is aborted and not recorded.
- Pickers are disabled during a run.

## Testing

- **Unit (Jest)**, with timestamps passed directly:
  - Judge cases: on time; each window edge (±100 and ±200 ms); a rolled chord; held common tones; wrong notes; a missed chord closed by `advance`; `latencyOffsetMs`; count-in notes; re-striking a graded chord.
  - `buildProgression`: every progression in every key of `CIRCLE_OF_FIFTHS`, triads and sevenths, against a hand-verified spelling table. `CIRCLE_OF_FIFTHS` is `_.range(-7, 7)`, which leaves out C♯ major; commit 2 fixes that to `_.range(-7, 8)` with a test, so the table covers all 15 keys.
  - `evaluateTarget`: streaks, broken streaks, other tempos.
- **Component (Jest)**: `NoteEmitter` with fake timers plays a clean run (the report says clean) and one with a missed chord (it turns red and the run isn't clean).
- **Browser (`npm run perf`, extended to `/progression`)**: the harness reads `T0` and expected times from the page.
  - Playing every chord exactly on the beat grades all `good` with |offset| ≤ 2 ms.
  - Playing 150 ms late grades all `late`.
  - Scheduled click times are within 1 ms of the beat times.
  - The cursor position sampled each frame stays within 16.7 ms of the clock.
  - Key press to restyled note paints within one frame.
  - Dropped frames and long animation frames are reported at 1x and 4x CPU.
- **Visual**: screenshots at iPad landscape and portrait, phone and desktop sizes, before Start, mid-run with mixed grades, and the report card.
- **At the piano** (real keyboard or MidiKeys): the count-in feels natural; chords played on the beat grade `good` (consistently late points to calibration); feedback is readable from the bench.

## Delivery

Four commits on local `main`, each tested and checkable on its own:

1. Clock: MIDI timestamps on `NoteEvent`, every `.time` reader updated, `NoteEmitter` timestamps.
2. Logic: model, progression library, judge and target check, with unit tests.
3. `/progression` page: pickers, Start, count-in, metronome, scrolling staff with live grading, browser timing tests; `DiatonicChordExercise` deleted.
4. Report card and target progress.

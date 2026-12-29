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

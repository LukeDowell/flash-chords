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

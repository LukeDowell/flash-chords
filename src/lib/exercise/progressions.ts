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

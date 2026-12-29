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

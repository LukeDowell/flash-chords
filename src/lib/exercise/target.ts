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

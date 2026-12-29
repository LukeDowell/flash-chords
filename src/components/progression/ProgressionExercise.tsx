'use client'

import React, {useCallback, useContext, useEffect, useMemo, useRef, useState} from "react"
import {Alert} from "@/components/ui/Alert"
import {Button} from "@/components/ui/Button"
import styles from "./ProgressionExercise.module.css"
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
  return <div data-testid="progression-exercise"
                data-state={running ? 'running' : 'idle'}
                data-run-start={runStartMs ?? ''}
                data-expected={JSON.stringify(expectedTimes)}
                className={styles.root}>
    {!midiInput && <Alert>
      Connect a MIDI keyboard, then pick it under &quot;MIDI Input&quot; in the menu (top left) to start playing
    </Alert>}
    <ProgressionStaff definition={definition} musicKey={musicKey} runStartMs={runStartMs} results={results}/>
    <Button variant="filled" className={styles.start} disabled={!midiInput || running} onClick={start}>
      {running ? 'Playing…' : 'Start'}
    </Button>
  </div>
}

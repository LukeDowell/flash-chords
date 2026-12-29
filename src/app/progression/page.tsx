'use client'

import React, {useCallback, useMemo, useState} from 'react'
import {Select} from "@/components/ui/Select";
import {Checkbox} from "@/components/ui/Checkbox";
import pageStyles from "@/styles/page.module.css";
import styles from "./page.module.css";
import _ from "lodash";
import ProgressionExercise from "@/components/progression/ProgressionExercise";
import {buildProgression, progressionById, PROGRESSIONS} from "@/lib/exercise/progressions";
import {defineExercise} from "@/lib/exercise/model";
import {RunResult} from "@/lib/exercise/judge";
import {CIRCLE_OF_FIFTHS, getKey, MusicKey} from "@/lib/music/Circle";
import {usePersistentState} from "@/lib/react/usePersistentState";
import {useSSRLayoutEffect} from "@/lib/react/hooks";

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
  // The first render must match the server's markup, so the random key is rolled after
  // mount (before paint) rather than during render
  const [randomKey, setRandomKey] = useState<MusicKey>(() => getKey('C'))
  useSSRLayoutEffect(() => setRandomKey(pickKey(RANDOM)), [])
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

  return <main className={pageStyles.page}>
    <div className={styles.pickers}>
      <Select label="Progression" disabled={running} value={progressionById(setup.progressionId).id}
              options={PROGRESSIONS.map(p => ({value: p.id, label: p.name}))}
              onChange={progressionId => update({progressionId})}/>
      <Select label="Key" disabled={running} value={KEY_ROOTS.includes(setup.keyRoot) ? setup.keyRoot : RANDOM}
              options={[{value: RANDOM, label: 'Random'}, ...KEY_ROOTS.map(k => ({value: k, label: `${k} major`}))]}
              onChange={keyRoot => update({keyRoot})}/>
      <Select label="Tempo" disabled={running}
              value={String(TEMPOS.includes(setup.bpm) ? setup.bpm : DEFAULT_SETUP.bpm)}
              options={TEMPOS.map(t => ({value: String(t), label: `${t} bpm`}))}
              onChange={bpm => update({bpm: Number(bpm)})}/>
      <Checkbox label="Sevenths" disabled={running} checked={setup.sevenths}
                onChange={sevenths => update({sevenths})}/>
    </div>
    <h2>{musicKey.root.toString()} major</h2>
    <ProgressionExercise key={exerciseKey} definition={definition} musicKey={musicKey}
                         onRunEnd={onRunEnd} onRunningChange={setRunning}/>
    {last && <p data-testid="last-run">{last.clean ? 'Clean run!' : 'Not clean yet'}</p>}
  </main>
}

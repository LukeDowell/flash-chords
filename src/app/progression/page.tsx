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
import {useSSRLayoutEffect} from "@/lib/react/hooks";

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

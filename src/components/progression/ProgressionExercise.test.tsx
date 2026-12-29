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

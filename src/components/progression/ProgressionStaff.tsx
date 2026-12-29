'use client'

import React, {useEffect, useRef} from "react"
import {styled} from "@mui/system"
import {ChordSymbol, ModifierContext, Renderer, Stave, StaveNote, TickContext} from "vexflow"
import {MusicKey, notesInKey} from "@/lib/music/Circle"
import {placeOnOctave} from "@/lib/music/Note"
import {notesToStaveNote} from "@/lib/vexMusic"
import {beatMs, countInBeats, ExerciseDefinition, totalBeats} from "@/lib/exercise/model"
import {ChordResult} from "@/lib/exercise/judge"

/** Horizontal pixels per beat; the scroll speed is BEAT_WIDTH per beat */
export const BEAT_WIDTH = 60
/** Where the beat cursor sits, in pixels from the left of the viewport */
export const CURSOR_X = 200
const KEY_STAVE_WIDTH = 140
const NOTE_PAD = 20
const HEIGHT = 200
const STAVE_Y = 40

/** x of a beat counted from the run start (count-in included), within the scrolling content */
const beatX = (beat: number) => KEY_STAVE_WIDTH + NOTE_PAD + beat * BEAT_WIDTH

const Root = styled('div')`
  position: relative;
  width: 100%;
  height: ${HEIGHT}px;
  overflow: hidden;

  .cursor {
    position: absolute;
    left: ${CURSOR_X - 2}px;
    top: 0;
    width: 4px;
    height: 100%;
    background: rgba(75, 150, 150, 0.6);
  }

  [data-grade="good"] * { fill: #2e7d32; stroke: #2e7d32; }
  [data-grade="early"] *, [data-grade="late"] * { fill: #ed6c02; stroke: #ed6c02; }
  [data-grade="missed"] * { fill: #d32f2f; stroke: #d32f2f; }
`

interface Props {
  definition: ExerciseDefinition
  musicKey: MusicKey
  /** Set while a run is playing: the performance.now() time the run started */
  runStartMs?: number
  results: ChordResult[]
}

/**
 * Draws the whole progression once per definition and scrolls it under a fixed
 * cursor with a Web Animation pinned to the run clock. Grades only restyle the
 * existing notes; nothing is redrawn during a run.
 */
export function ProgressionStaff({definition, musicKey, runStartMs, results}: Props) {
  const outputRef = useRef<HTMLDivElement>(null)
  const groupRef = useRef<SVGElement | null>(null)
  const notesRef = useRef<StaveNote[]>([])
  const wrongCounts = useRef<number[]>([])

  const startX = CURSOR_X - beatX(0)

  useEffect(() => {
    const output = outputRef.current
    if (!output) return
    output.innerHTML = ''
    const width = beatX(totalBeats(definition)) + CURSOR_X
    const renderer = new Renderer(output, Renderer.Backends.SVG)
    renderer.resize(width, HEIGHT)
    const context = renderer.getContext()
    const group = context.openGroup('progression-content') as SVGElement

    new Stave(0, STAVE_Y, KEY_STAVE_WIDTH)
      .addClef('treble').addKeySignature(musicKey.root.withOctave(undefined).toString()).addTimeSignature('4/4')
      .setContext(context).draw()
    new Stave(KEY_STAVE_WIDTH, STAVE_Y, countInBeats(definition) * BEAT_WIDTH).setContext(context).draw()

    notesRef.current = definition.chords.map((c) => {
      const firstBeat = countInBeats(definition) + c.startBeat
      const stave = new Stave(KEY_STAVE_WIDTH + firstBeat * BEAT_WIDTH, STAVE_Y, c.beats * BEAT_WIDTH)
      stave.setContext(context).draw()
      const staveNote = notesToStaveNote(placeOnOctave(4, notesInKey(c.chord.notes(), musicKey)), {chord: c.chord})
      new TickContext().addTickable(staveNote).preFormat().setX(beatX(firstBeat) - stave.getNoteStartX())
      const modifiers = new ModifierContext()
      staveNote.getModifiersByType('ChordSymbol').forEach(m => modifiers.addModifier(m as ChordSymbol))
      modifiers.preFormat()
      staveNote.setStave(stave).setContext(context).draw()
      staveNote.getSVGElement()?.setAttribute('data-chord-index', String(c.index))
      return staveNote
    })

    context.closeGroup()
    group.setAttribute('data-scroll', '')
    group.style.transform = `translateX(${startX}px)`
    groupRef.current = group
    wrongCounts.current = definition.chords.map(() => 0)
  }, [definition, musicKey, startX])

  useEffect(() => {
    const group = groupRef.current
    if (!group || runStartMs === undefined || typeof group.animate !== 'function') return
    const beats = totalBeats(definition)
    const animation = group.animate([
      {transform: `translateX(${startX}px)`},
      {transform: `translateX(${startX - beats * BEAT_WIDTH}px)`},
    ], {duration: beats * beatMs(definition), easing: 'linear', fill: 'forwards'})
    // document.timeline shares performance.now()'s timebase, so this pins the scroll to the run clock
    animation.startTime = runStartMs
    return () => animation.cancel()
  }, [definition, runStartMs, startX])

  useEffect(() => {
    results.forEach((r, i) => {
      const element = notesRef.current[i]?.getSVGElement()
      if (!element) return
      element.setAttribute('data-grade', r.grade)
      if (r.wrongNotes.length > (wrongCounts.current[i] ?? 0) && typeof element.animate === 'function') {
        element.animate([{filter: 'drop-shadow(0 0 6px #d32f2f)'}, {filter: 'none'}], {duration: 300})
      }
      wrongCounts.current[i] = r.wrongNotes.length
    })
  }, [results])

  return <Root data-beat-width={BEAT_WIDTH} data-origin-x={startX}>
    <div ref={outputRef}/>
    <div className="cursor"/>
  </Root>
}

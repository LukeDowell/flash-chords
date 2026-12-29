'use client'

import React, {RefObject, useEffect, useRef, useState} from "react"
import {getKey, MusicKey, notesInKey} from "@/lib/music/Circle";
import {Formatter, Renderer, Stave, Voice} from "vexflow";
import {Note, placeOnOctave} from "@/lib/music/Note";
import {Chord} from "@/lib/music/Chord";
import {notesToStaveNote} from "@/lib/vexMusic";
import {layoutStaff} from "./layout";
import styles from "./InteractiveStaff.module.css";

/** Room above the staff for chord symbols, before scaling */
const STAVE_Y = 75
/** Staff plus chord symbols plus ledger lines below, before scaling */
const HEIGHT = 200
/** Breathing room after the time signature, before scaling */
const KEY_SIGNATURE_PADDING = 12
/** --good in globals.css; VexFlow writes SVG attributes, which can't read CSS variables */
const PLAYED_COLOR = '#2e7d32'

interface Props {
  musicKey?: MusicKey,
  /** The current chord first, then earlier chords, newest first */
  chords?: Chord[],
  /** What the player voiced for each earlier chord: chordVoicings[i] belongs to chords[i + 1] */
  chordVoicings?: Array<Note[]>
  /** Draw only the current chord's symbol, for practicing from the symbol alone */
  hideCurrentNotes?: boolean
}

/** Container width in CSS pixels, following resizes and iPad rotation */
function useContainerWidth(ref: RefObject<HTMLDivElement | null>) {
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    // jsdom and pre-layout renders report 0; the window is the best available guess
    const update = () => setWidth(element.clientWidth || window.innerWidth)
    update()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update)
      return () => window.removeEventListener('resize', update)
    }
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return width
}

/**
 * The current chord and the most recent earlier ones, fitted to the container: the key
 * signature gets the width VexFlow measures for it, and only as many bars as fit are
 * drawn, dropping the oldest.
 */
export function InteractiveStaff({musicKey = getKey('C', 'Major'), chords = [], chordVoicings = [], hideCurrentNotes = false}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const outputRef = useRef<HTMLDivElement>(null)
  const width = useContainerWidth(containerRef)

  useEffect(() => {
    const output = outputRef.current
    if (!output || width === 0) return
    output.innerHTML = ''

    const keyName = musicKey.root.withOctave(undefined).toString()
    const withSignature = (stave: Stave) => stave.addClef('treble').addTimeSignature('4/4').addKeySignature(keyName)
    // Measure the clef, key signature and time signature rather than guessing a share of
    // the width: seven sharps need far more room than none
    const keySignatureWidth = withSignature(new Stave(0, 0, 500)).getNoteStartX() + KEY_SIGNATURE_PADDING
    const layout = layoutStaff({width, keySignatureWidth, chordCount: Math.max(1, chords.length)})

    const renderer = new Renderer(output, Renderer.Backends.SVG)
    renderer.resize(width, HEIGHT * layout.scale)
    const context = renderer.getContext()
    context.scale(layout.scale, layout.scale)

    withSignature(new Stave(0, STAVE_Y, keySignatureWidth)).setContext(context).draw()

    chords.slice(0, layout.bars).forEach((chord, i) => {
      const x = keySignatureWidth + i * layout.barWidth
      const stave = new Stave(x, STAVE_Y, layout.barWidth)
      stave.setContext(context).draw()

      const chordVoicing = chordVoicings[i - 1]
      const staveNote = (chordVoicing && chordVoicing.length > 0)
        ? notesToStaveNote(chordVoicing, {fillStyle: PLAYED_COLOR, chord})
        : notesToStaveNote(placeOnOctave(4, notesInKey(chord.notes(), musicKey)), {chord})

      const voice = new Voice({numBeats: 4, beatValue: 4})
      voice.addTickables([staveNote])
      // formatToStave leaves room for accidentals left of the notes, so they don't touch the bar line
      new Formatter().joinVoices([voice]).formatToStave([voice], stave)
      voice.draw(context, stave)
      // Drawn in full so the symbol keeps its place; the stylesheet hides the notes
      if (i === 0 && hideCurrentNotes) staveNote.getSVGElement()?.setAttribute('data-hide-notes', '')
    })
  }, [musicKey, chords, chordVoicings, width, hideCurrentNotes])

  return <div ref={containerRef} className={styles.container}>
    <div id={'vexflow-output'} ref={outputRef}/>
  </div>
}

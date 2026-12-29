'use client'

import React, {useEffect, useState} from 'react'
import _ from "lodash";
import {MAJOR_SCALE, SCALES_FOR_ALL_NOTES} from "@/lib/music/Scale";
import {findNoteOnKeyboard, KEYBOARD, Note, placeOnOctave} from "@/lib/music/Note";
import {noteToEasyScore} from "@/lib/vexMusic";
import {ScalePicker} from "@/components/scale-picker/ScalePicker";
import pageStyles from "@/styles/page.module.css";
import Exercise from "@/components/exercises/Exercise";
import {getKey} from "@/lib/music/Circle";



export default function AltScalePage() {
  const numOctaves = 3
  const [scale, setScale] = useState(MAJOR_SCALE)
  const [rootNote, setRootNote] = useState(Note.of('C'))
  const [bassVoice, setBassVoice] = useState('')
  const [trebleVoice, setTrebleVoice] = useState('')

  useEffect(() => {
    const rootIndex = findNoteOnKeyboard(rootNote.withOctave(1))
    const scaleNotesWithoutOctave = _.range(0, numOctaves)
      .flatMap(_ => scale.semitonesFromRoot.map(semi => KEYBOARD[rootIndex + semi]))
      .map(n => n.withOctave(undefined))

    const scaleNotes = placeOnOctave(3, [rootNote, ...scaleNotesWithoutOctave])
    const scaleNotesGoingDown = _.reverse(placeOnOctave(3, [rootNote, ...scaleNotesWithoutOctave]))
    scaleNotes.push(...scaleNotesGoingDown)

    setBassVoice(scaleNotes.map((n) => n.withOctave(n.octave! - 1)).map((n) => noteToEasyScore(n, "q")).join(', '))
    setTrebleVoice(scaleNotes.map((n) => noteToEasyScore(n, "8")).join(', '))
  }, [scale, rootNote])

  return <main className={pageStyles.page}>
    <ScalePicker rootNote={rootNote} scale={scale} onChange={(note, newScale) => {
      setScale(newScale)
      setRootNote(note)
    }}/>
    {(bassVoice.length > 0 || trebleVoice.length > 0) &&
      <Exercise musicKey={getKey('C')} bassVoice={bassVoice} trebleVoice={trebleVoice}/>
    }
  </main>
}

'use client'

import React, {useState} from 'react'
import _ from "lodash";
import NotesExercise, {ExerciseResult} from "@/components/exercises/NotesExercise";
import {MAJOR_SCALE, SCALES_FOR_ALL_NOTES} from "@/lib/music/Scale";
import {findNoteOnKeyboard, KEYBOARD, Note, placeOnOctave} from "@/lib/music/Note";
import {notesToStaveNote} from "@/lib/vexMusic";
import {StaveNote} from "vexflow";
import {ScalePicker} from "@/components/scale-picker/ScalePicker";
import pageStyles from "@/styles/page.module.css";



const NUM_NOTES_EQUAL_DURATION: Record<number, string> = {
  1: 'w',
  2: 'h',
  4: 'q',
  8: '8',
  16: '16',
  32: '32'
}

export default function ScalePage() {
  const numOctaves = 3
  const numNotesPerMeasure = 8
  const bpm = 60
  const [scale, setScale] = useState(MAJOR_SCALE)
  const [rootNote, setRootNote] = useState(Note.of('C'))

  const rootIndex = findNoteOnKeyboard(rootNote.withOctave(1))
  const scaleNotesWithoutOctave = _.range(0, numOctaves)
    .flatMap(_ => scale.semitonesFromRoot.map(semi => KEYBOARD[rootIndex + semi]))
    .map(n => n.withOctave(undefined))

  const scaleNotes = placeOnOctave(3, [rootNote, ...scaleNotesWithoutOctave])
  const scaleNotesGoingDown = _.reverse(placeOnOctave(3, [rootNote, ...scaleNotesWithoutOctave]))
  scaleNotes.push(...scaleNotesGoingDown)

  const measureSize = numNotesPerMeasure
  const measures = _.chain(scaleNotes)
    .map(note => notesToStaveNote([note], {duration: NUM_NOTES_EQUAL_DURATION[measureSize]}))
    .chunk(measureSize)
    .map(notesInMeasure => {
      if (notesInMeasure.length !== numNotesPerMeasure) {
        const numNotes = notesInMeasure.length
        const remainingNotes = measureSize - numNotes
        const addRest = (duration: string) => notesInMeasure.push(new StaveNote({keys: ["b/4"], duration}))
        if (numNotes === remainingNotes) addRest('hr')
        else if (remainingNotes === measureSize / 4) addRest('qr')
        else if (remainingNotes === measureSize / 8) addRest('8r')
        else if (remainingNotes === measureSize / 16) addRest('16r')
        else if (remainingNotes === measureSize / 32) addRest('32r')
      }
      return notesInMeasure
    })
    .value()

  function reset(r: ExerciseResult) {
    const noteAndScale = _.sample(SCALES_FOR_ALL_NOTES)!
    setScale(noteAndScale.scale)
    setRootNote(noteAndScale.note)
  }

  return <main className={pageStyles.page}>
    <ScalePicker rootNote={rootNote} scale={scale} onChange={(note, newScale) => {
      setScale(newScale)
      setRootNote(note)
    }}/>
    <NotesExercise key={`${rootNote}-${scale.name}`} inputMeasures={measures} options={{bpm}} onEnd={reset}/>
  </main>
}

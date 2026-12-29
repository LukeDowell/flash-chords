'use client'

import * as React from 'react'
import {NATURAL, Note} from "@/lib/music/Note";
import {MusicKey, notesInKey} from "@/lib/music/Circle";
import {Chord} from "@/lib/music/Chord";
import {cx} from "@/components/ui/cx";
import styles from "./VoicingHistory.module.css";

export interface VoicingResult {
  chord: Chord,
  key: MusicKey,
  validNotes: Note[]
}

interface Props {
  voicingResults: VoicingResult[]
}

const toVoicingComponent = (v: VoicingResult, i: number) => {
  const notes = notesInKey(v.chord.notes(), v.key)
  const prettyNotes = notes.map(n => new Note(n.root, n.accidental))
    .map(n => n.toString().replace(NATURAL.symbol, ''))
    .join(', ')
  const isSuccess = v.validNotes.length > 0
  const chordSymbol = v.chord.toString()

  // Rows share static module classes: creating a styled component per row per render
  // once remounted every row and injected new CSS on each key press
  return <div key={i} className={cx(styles.row, isSuccess ? styles.success : styles.failure)}
              data-testid={isSuccess ? `${chordSymbol}-valid-voicing` : `${chordSymbol}-invalid-voicing`}>
    <span className={styles.chord}>{chordSymbol}</span>
    <span className={styles.notes}>{prettyNotes}</span>
    <span className={styles.result}>{isSuccess ? 'played' : 'missed'}</span>
  </div>
}

// Memoized so key presses, which only change the page's active notes, skip the table
export const VoicingHistory = React.memo(function VoicingHistory({voicingResults}: Props) {
  const newestOnTopResults = [...voicingResults].reverse()

  if (voicingResults.length === 0) return null

  return <div className={styles.root}>
    <div className={styles.header}>
      <span>Chord</span>
      <span>Notes</span>
      <span/>
    </div>
    {newestOnTopResults.map(toVoicingComponent)}
  </div>
})

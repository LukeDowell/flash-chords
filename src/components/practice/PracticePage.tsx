'use client'

import React, {useCallback, useContext, useEffect, useMemo, useState} from 'react';
import {useInstrument, useInterval} from "@/lib/react/hooks";
import {DEFAULT_PRACTICE_SETTINGS, Settings} from "@/components/settings/Settings";
import {PracticeSettings} from "@/components/settings/PracticeSettings";
import {Note} from "@/lib/music/Note";
import _ from "lodash";
import {VoicingHistory, VoicingResult} from "./VoicingHistory";
import {ConnectKeyboardHint} from "@/components/connect-hint/ConnectKeyboardHint";
import {Button} from "@/components/ui/Button";
import {Chip} from "@/components/ui/Chip";
import {Drawer} from "@/components/ui/Drawer";
import {CheckIcon, SettingsIcon} from "@/components/ui/icons";
import styles from "./PracticePage.module.css";
import {
  CIRCLE_OF_FIFTHS,
  diatonicChords,
  getKey,
  isValidVoicingForChord,
  MusicKey,
  notesInKey
} from "@/lib/music/Circle";
import {InteractiveStaff} from "@/components/interactivestaff/InteractiveStaff";
import {Chord} from "@/lib/music/Chord";
import {NoteEvent} from "@/lib/music/MidiPiano";
import {InstrumentContext, MidiInputContext, MidiPianoContext} from "@/lib/react/contexts";
import {usePersistentState} from "@/lib/react/usePersistentState";

export interface Props {
  initialChord?: Chord,
  initialKey?: MusicKey,
  initialSettings?: Partial<Settings>
}

const isChordAllowed = (chord: Chord, settings: Settings): boolean => {
  const accidentalMod = chord.rootNote.accidental?.mod || 0
  if (accidentalMod < 0 && !settings.flatRootsEnabled) return false
  if (accidentalMod > 0 && !settings.sharpRootsEnabled) return false

  switch (chord.seventhQuality) {
    case "Major": // Cmaj7 / Cm(maj7)
      return chord.quality === "Major" ? settings.majorEnabled : settings.minorEnabled
    case "Minor": // C7 / Cm7
      return chord.quality === "Major" ? settings.dominantEnabled : settings.minorEnabled
    case "Half-Diminished":
      return settings.halfDiminishedEnabled
    case "Fully-Diminished":
      return settings.diminishedEnabled
  }

  switch (chord.quality) {
    case "Major":
      return settings.majorEnabled
    case "Minor":
      return settings.minorEnabled
    case "Augmented":
      return settings.augmentedEnabled
    case "Diminished":
      return settings.diminishedEnabled
  }
}

/** How many previous voicings render on the staff; VexFlow redraws every stave
 * on each note event, so an unbounded history lags long practice sessions */
export const STAFF_HISTORY_LIMIT = 8

export const staffHistory = (voicingResults: VoicingResult[]): VoicingResult[] =>
  voicingResults.slice(-STAFF_HISTORY_LIMIT).reverse()

export const generateChordFromSettings = (settings: Settings): [Chord, MusicKey] => {
  const candidates: Array<[Chord, MusicKey]> = CIRCLE_OF_FIFTHS.flatMap(key => {
    const chords: Chord[] = []
    if (settings.triadsEnabled) chords.push(...diatonicChords(key, false))
    if (settings.seventhsEnabled) chords.push(...diatonicChords(key, true))
    return chords.filter(c => isChordAllowed(c, settings)).map((c): [Chord, MusicKey] => [c, key])
  })

  // Overly restrictive settings fall back to any diatonic chord rather than breaking the practice loop
  if (candidates.length === 0) {
    const key = _.sample(CIRCLE_OF_FIFTHS)!!
    return [_.sample(diatonicChords(key))!!, key]
  }
  return _.sample(candidates)!!
}


export default function PracticePage({
                                       initialChord = new Chord('Db', 'Major'),
                                       initialKey = getKey('Db', 'Major'),
                                       initialSettings = {}
                                     }: Props) {
  const piano = useContext(MidiPianoContext)
  const midiInput = useContext(MidiInputContext)
  const sample = useContext(InstrumentContext)
  const instrument = useInstrument(sample, true)
  const [currentChord, setCurrentChord] = useState<Chord>(initialChord)
  const [currentKey, setCurrentKey] = useState<MusicKey>(initialKey)
  const [timeOfLastSuccess, setTimeOfLastSuccess] = useState(() => Date.now())
  const [shouldDisplaySuccess, setShouldDisplaySuccess] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [timerProgress, setTimerProgress] = useState(100)
  // initialSettings seeds first use; what the player saved last time wins after that
  const [defaultSettings] = useState<Settings>(() => ({...DEFAULT_PRACTICE_SETTINGS, ...initialSettings}))
  const [settings, setSettings] = usePersistentState<Settings>('practice-settings', defaultSettings)
  const [voicingResults, setVoicingResults] = useState<VoicingResult[]>([])
  const [activeNotes, setActiveNotes] = useState<Note[]>([])

  // Stable references so the staff, which wipes and redraws its SVG whenever these
  // change, only redraws when the chord or history does and not on every key press
  const staffChords = useMemo(() => [currentChord].concat(staffHistory(voicingResults).map(v => v.chord)), [currentChord, voicingResults])
  const staffVoicings = useMemo(() => staffHistory(voicingResults).map(v => v.validNotes), [voicingResults])

  const generateNewChord = useCallback(() => {
    let [newChord, newKey] = generateChordFromSettings(settings)
    while (_.isEqual(currentChord, newChord)) {
      [newChord, newKey] = generateChordFromSettings(settings)
    }
    setCurrentChord(newChord)
    setCurrentKey(newKey)
  }, [currentChord, settings])

  useEffect(() => {
    const callback = (noteEvent: NoteEvent, currentActiveNotes: Note[]) => {
      if (isValidVoicingForChord(currentActiveNotes, currentChord)) {
        setShouldDisplaySuccess(true)
        setTimeOfLastSuccess(Date.now())
        setVoicingResults([...voicingResults, {
          chord: currentChord,
          key: currentKey,
          validNotes: notesInKey(currentActiveNotes, currentKey)
        }])
        setActiveNotes([])
        generateNewChord()
      } else setActiveNotes(currentActiveNotes.slice())
    };

    const id = _.uniqueId('practice-page-')
    piano.addSubscriber(id, callback)
    return () => piano.removeSubscriber(id)
  }, [currentChord, piano, generateNewChord, voicingResults, currentKey])

  useInterval(() => {
    const inTimeWindow = Date.now() - timeOfLastSuccess <= 1000
    if (!inTimeWindow && shouldDisplaySuccess) {
      setShouldDisplaySuccess(false)
    }
  }, 100)

  useInterval(() => {
    if (!settings?.timerEnabled) return
    const timeLeft = (timeOfLastSuccess + (settings.timerMilliseconds)) - Date.now()
    if (timeLeft <= 0) {
      setVoicingResults([...voicingResults, {chord: currentChord, key: currentKey, validNotes: []}])
      setTimeOfLastSuccess(Date.now())
      generateNewChord()
    } else setTimerProgress(Math.floor((timeLeft / (settings.timerMilliseconds)) * 100))
  }, 100)

  return <div className={styles.root}>
    <Button variant="icon" aria-label="open-settings" className={styles.settingsButton}
            onClick={() => setIsSettingsOpen(true)}>
      <SettingsIcon/>
    </Button>
    <Drawer side="right" label="Practice settings" open={isSettingsOpen} onClose={() => setIsSettingsOpen(false)}>
      <PracticeSettings settings={settings} onSettingsUpdate={setSettings}/>
    </Drawer>
    {!midiInput && <ConnectKeyboardHint/>}
    <div className={styles.prompt}>
      <h2 className={styles.symbol} data-testid="chord-symbol">{currentChord.toString()}</h2>
      {shouldDisplaySuccess && <CheckIcon className={styles.success}/>}
    </div>
    {/* Hidden entirely when practicing from the symbol: held notes would give the answer away */}
    {settings.showChordNotes && <div className={styles.chips}>
      {currentChord.notes().map((chordNote) => {
        const label = notesInKey([chordNote], currentKey)[0].withOctave(undefined).toString()
        const isHeld = activeNotes.some(an => an.equalsWithoutOctave(chordNote))
        return <Chip key={label}
                     data-testid={`note-feedback-${label}-${isHeld ? 'held' : 'missing'}`}
                     label={label}
                     tone={isHeld ? 'held' : 'missing'}/>
      })}
      {_.uniqBy(activeNotes.filter(an => !currentChord.notes().some(cn => an.equalsWithoutOctave(cn))),
        an => an.withOctave(undefined).toString())
        .map(wrongNote => {
          const label = notesInKey([wrongNote], currentKey)[0].withOctave(undefined).toString()
          return <Chip key={label} data-testid={`note-feedback-${label}-wrong`} label={label} tone="wrong"/>
        })}
    </div>}
    <div className={styles.staff}>
      <InteractiveStaff musicKey={currentKey} chords={staffChords} chordVoicings={staffVoicings}
                        hideCurrentNotes={!settings.showChordNotes}/>
    </div>
    {settings?.timerEnabled &&
      <progress className={styles.timer} value={timerProgress} max={100} aria-label="Time left"/>}
    <VoicingHistory voicingResults={voicingResults}/>
  </div>
}

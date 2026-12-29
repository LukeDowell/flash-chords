'use client'

import React from "react";
import {DEFAULT_PRACTICE_SETTINGS, Settings} from "./Settings";
import {Checkbox} from "@/components/ui/Checkbox";
import styles from "./PracticeSettings.module.css";

export interface Props {
  settings?: Settings,
  onSettingsUpdate?: (settings: Settings) => void
}

type Flag = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings]

const CHORD_FLAGS: Array<[Flag, string]> = [
  ['minorEnabled', 'Minor'],
  ['majorEnabled', 'Major'],
  ['augmentedEnabled', 'Augmented'],
  ['diminishedEnabled', 'Diminished'],
  ['halfDiminishedEnabled', 'Half Diminished'],
  ['dominantEnabled', 'Dominant'],
]

export function PracticeSettings({
                                   settings = DEFAULT_PRACTICE_SETTINGS,
                                   onSettingsUpdate = () => {
                                   }
                                 }: Props) {
  const set = (flag: Flag) => (checked: boolean) => onSettingsUpdate({...settings, [flag]: checked})

  return <div className={styles.root}>
    <fieldset className={styles.group}>
      <legend>App Settings</legend>
      <Checkbox label="Show chord notes" checked={settings.showChordNotes} onChange={set('showChordNotes')}/>
      <Checkbox label="Timer Enabled" checked={settings.timerEnabled} onChange={set('timerEnabled')}/>
      <label className={styles.number}>
        <span>Timer countdown (seconds)</span>
        <input type="number" inputMode="numeric" min={1} defaultValue={settings.timerMilliseconds / 1000}
               onChange={e => {
                 const seconds = parseInt(e.target.value)
                 if (Number.isSafeInteger(seconds) && seconds > 0) {
                   onSettingsUpdate({...settings, timerMilliseconds: seconds * 1000})
                 }
               }}/>
      </label>
    </fieldset>
    <fieldset className={styles.group}>
      <legend>Chord Settings</legend>
      {/* At least one of triads and sevenths stays on, so the other is disabled rather than ignoring taps */}
      <Checkbox label="Triads" checked={settings.triadsEnabled} disabled={!settings.seventhsEnabled}
                onChange={set('triadsEnabled')}/>
      <Checkbox label="Sevenths" checked={settings.seventhsEnabled} disabled={!settings.triadsEnabled}
                onChange={set('seventhsEnabled')}/>
      {CHORD_FLAGS.map(([flag, label]) =>
        <Checkbox key={flag} label={label} checked={settings[flag]} onChange={set(flag)}/>)}
    </fieldset>
  </div>
}

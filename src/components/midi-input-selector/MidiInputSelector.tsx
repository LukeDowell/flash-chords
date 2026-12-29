'use client'

import React, {useEffect, useState} from 'react';
import {Select} from "@/components/ui/Select";
import styles from "./MidiInputSelector.module.css";
import {getMidiAccess} from "@/lib/midi/midi-access";
import {loadStored, saveStored} from "@/lib/react/usePersistentState";
import {IOS_BROWSER_MESSAGE, isIOSBrowser} from "@/lib/midi/platform";
import MIDIConnectionEvent = WebMidi.MIDIConnectionEvent;
import MIDIInput = WebMidi.MIDIInput;

interface Props {
  onInputSelected?: (id: string, input: MIDIInput) => any
}

const LAST_INPUT_KEY = 'midi-input'

const MIDI_UNAVAILABLE_MESSAGE = 'Unable to access MIDI devices. Chrome, Edge and Firefox support MIDI keyboards; Safari does not.'

export const MidiInputSelector = ({onInputSelected}: Props) => {
  const [inputs, setInputs] = useState<MIDIInput[]>([])
  const [selectedInput, setSelectedInput] = useState<string>('')
  const [errorMessage, setErrorMessage] = useState<string>('')
  // Bumped on every device change so the inputs are re-read even when clearing the
  // list changes nothing, as when the page loaded with no keyboard connected
  const [deviceChanges, setDeviceChanges] = useState(0)
  // The browser may hold the access request open while it asks for permission; until
  // then "no keyboard found" would be misleading
  const [accessGranted, setAccessGranted] = useState(false)
  // MIDIInputs are complex objects, and the useEffect equality check gets messed up;
  // a joined string of ids is stable across renders with the same devices
  const inputIds = inputs.map(i => i.id).sort().join(',')

  const handleInputSelected = (selectedName: string, availableInputs: MIDIInput[] = inputs, remember = true) => {
    let inputProbably = Array.from(availableInputs).find((input) => input.name === selectedName)
    if (inputProbably === undefined) {
      inputProbably = Array.from(availableInputs).find((input) => input.id === selectedName)
    }
    if (inputProbably === undefined) {
      setErrorMessage('Selected ID that does not exist!')
      return
    }
    setSelectedInput(selectedName)
    setErrorMessage('')
    if (remember) saveStored(LAST_INPUT_KEY, selectedName)
    onInputSelected?.call(onInputSelected, selectedName, inputProbably)
  }

  useEffect(() => {
    const abortController = new AbortController()
    getMidiAccess().then((midiAccess) => {
      midiAccess.addEventListener(
        'statechange',
        (connectionEvent: MIDIConnectionEvent) => {
          setSelectedInput('')
          setInputs([])
          setDeviceChanges(n => n + 1)
        },
        {signal: abortController.signal}
      )
    }).catch(() => setErrorMessage(isIOSBrowser() ? IOS_BROWSER_MESSAGE : MIDI_UNAVAILABLE_MESSAGE))
    return () => abortController.abort('cleanup')
  }, [])

  useEffect(() => {
    getMidiAccess().then((midiAccess) => {
      const tempInputs: MIDIInput[] = []
      for (let [id, input] of midiAccess.inputs) {
        tempInputs.push(input)
      }

      setAccessGranted(true)
      setInputs(tempInputs)
      setErrorMessage('')
      if (selectedInput === '' && tempInputs.length > 0) {
        // Reconnect to the keyboard used last time; otherwise take the first one
        // without remembering it, so an unplugged favourite is still preferred later
        const lastUsed = loadStored(LAST_INPUT_KEY, '')
        const preferred = tempInputs.find(i => lastUsed !== '' && (i.name === lastUsed || i.id === lastUsed))
        const input = preferred ?? tempInputs[0]
        // Pass tempInputs rather than relying on the inputs state, which is
        // still the pre-refresh (possibly empty) list in this render's closure
        handleInputSelected(input.name || input.id, tempInputs, false)
      }
    }).catch(() => setErrorMessage(isIOSBrowser() ? IOS_BROWSER_MESSAGE : MIDI_UNAVAILABLE_MESSAGE))
  }, [inputIds, selectedInput, deviceChanges])

  // With nothing plugged in, a disabled placeholder says so instead of an empty picker
  const options = inputs.length > 0
    ? inputs.map(input => ({value: input.name || input.id, label: input.name || input.id}))
    : [{
      value: '',
      label: errorMessage !== '' ? 'MIDI unavailable' : accessGranted ? 'No MIDI keyboard found' : 'Waiting for MIDI permission…'
    }]
  const noKeyboard = accessGranted && inputs.length === 0 && errorMessage === ''

  return <div className={styles.field}>
    <Select label="MIDI Input" value={selectedInput} options={options} disabled={inputs.length === 0}
            onChange={value => handleInputSelected(value)}/>
    {errorMessage !== '' && <p role="alert" className={styles.error}>{errorMessage}</p>}
    {noKeyboard && <p className={styles.hint}>
      Connected a keyboard just now? Chrome picks it up right away, but Firefox only sees keyboards that were
      connected before it started, so restart Firefox.
    </p>}
  </div>
}

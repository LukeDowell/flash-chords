// Optional: configure or set up a testing framework before each test.
// If you delete this file, remove `setupFilesAfterEnv` from `jest.config.js`

import '@testing-library/jest-dom'
import {render, RenderOptions, RenderResult} from "@testing-library/react";
import {ReactElement} from "react";
import MidiPiano from "@/lib/music/MidiPiano";
import 'whatwg-fetch'
import {MidiPianoContext} from '@/lib/react/contexts';
import {resetMidiAccessCache} from '@/lib/midi/midi-access';

// midi-access caches the web MIDIAccess promise at module level; tests swap
// navigator.requestMIDIAccess per test, so the cache must not leak between them
beforeEach(() => resetMidiAccessCache())

// Saved settings must not leak between tests either
beforeEach(() => localStorage.clear())


// Allows us to ignore audio content in our tests while still using jsdom
declare var window: {
  webkitAudioContext: typeof AudioContext;
  AudioContext: typeof AudioContext
} & Window & typeof globalThis;

window.AudioContext = jest.fn().mockImplementation(() => {
  return {}
})

// vexflow 5 clones its metrics with structuredClone, which the jsdom test
// environment doesn't provide; node's v8 serializer covers the same data
if (typeof globalThis.structuredClone === 'undefined') {
  const v8 = require('v8')
  globalThis.structuredClone = (value: unknown) => v8.deserialize(v8.serialize(value))
}

/*
 This is the 'pre' step for mocking midi access requests, jest spy wont work here because
 we are clearing mocks between tests and also because the property isn't even present
 on jsdom's global.navigator object
 */
Object.defineProperty(global, 'navigator', {
  writable: true,
  value: {
    requestMIDIAccess: jest.fn()
  }
})

type MidiCallback = (e: WebMidi.MIDIMessageEvent) => void

export function midiRender(ui: ReactElement, options?: Omit<RenderOptions, 'queries'>): [MidiPiano, MidiCallback, RenderResult] {
  let midiCallback = (e: WebMidi.MIDIMessageEvent) => {
  }
  const mockedMidiInput: Partial<WebMidi.MIDIInput> = {
    addEventListener: jest.fn().mockImplementation(() => {
    })
  }
  mockedMidiInput.addEventListener = jest.fn().mockImplementation((key: string, callback: (e: WebMidi.MIDIMessageEvent) => void) => {
    midiCallback = callback
  })

  const midiPiano = new MidiPiano(mockedMidiInput as WebMidi.MIDIInput)

  return [
    midiPiano,
    midiCallback,
    render(<MidiPianoContext.Provider value={midiPiano}>{ui}</MidiPianoContext.Provider>, options)
  ]
}

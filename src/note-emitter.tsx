import {findNoteOnKeyboard, Note, standardizeNote} from "@/lib/music/Note";
import {MIDI, MIDI_KEYBOARD_OFFSET} from "@/lib/music/MidiPiano";

/**
 * For tests
 */
export class NoteEmitter {
  private readonly _midiHook: (e: WebMidi.MIDIMessageEvent) => any
  private readonly _queuedActions: Array<() => Promise<any>>

  constructor(midiHook: (e: WebMidi.MIDIMessageEvent) => any) {
    this._midiHook = midiHook
    this._queuedActions = []
  }

  keyDown(notes: Note[] | string[], velocity: number = 50) {
    notes.forEach((n: Note | string) => this._queuedActions.push(
      () => Promise.resolve(this._midiHook(midiMessage(MIDI.KEY_DOWN, n, performance.now(), velocity)))))
    return this
  }

  keyUp(notes: Note[] | string[]) {
    notes.forEach((n: Note | string) => this._queuedActions.push(
      () => Promise.resolve(this._midiHook(midiMessage(MIDI.KEY_UP, n, performance.now(), 0)))))
    return this
  }

  keyPress(notes: Note[] | string[]) {
    this.keyDown(notes)
    this.keyUp(notes)
    return this
  }

  wait(delay: number) {
    const deferred = () => new Promise((resolve) => setTimeout(resolve, delay))
    this._queuedActions.push(deferred)
    return this
  }

  async play() {
    return this._queuedActions.reduce((p, c) => {
      return p.then(async () => await c())
    }, Promise.resolve())
  }
}

/** A synthetic MIDI message as Web MIDI delivers it, with an explicit timestamp */
export const midiMessage = (flag: number, note: Note | string, timeStamp: number, velocity: number = 50): WebMidi.MIDIMessageEvent => {
  const n = typeof note === 'string' ? Note.of(note) : note
  const data = new Uint8Array([flag, MIDI_KEYBOARD_OFFSET + findNoteOnKeyboard(standardizeNote(n)), velocity])
  return {...new Event('midi'), timeStamp, data} as unknown as WebMidi.MIDIMessageEvent
}

import {createJudge} from "@/lib/exercise/judge";
import {defineExercise, ExerciseDefinition, expectedTimeMs} from "@/lib/exercise/model";
import {buildProgression, progressionById} from "@/lib/exercise/progressions";
import {getKey} from "@/lib/music/Circle";
import {findNoteOnKeyboard, Note} from "@/lib/music/Note";
import {MIDI_KEYBOARD_OFFSET, NoteEvent} from "@/lib/music/MidiPiano";

const T0 = 10_000
// ii-V-I in C at 120 bpm: 500ms beats, one count-in bar, chords expected at T0 + 2000, 4000, 6000
const def = (overrides: Partial<ExerciseDefinition> = {}): ExerciseDefinition =>
  defineExercise(buildProgression(progressionById('ii-V-I'), getKey('C'), {sevenths: true}), 120, overrides)

const event = (flag: 'keydown' | 'keyup', symbol: string, time: number): NoteEvent => {
  const note = Note.of(symbol)
  return {note, midiNote: MIDI_KEYBOARD_OFFSET + findNoteOnKeyboard(note), velocity: 80, flag, time}
}
const DM7 = ['D3', 'F3', 'A3', 'C4']
const G7 = ['G3', 'B3', 'D4', 'F4']
const CMAJ7 = ['C3', 'E3', 'G3', 'B3']

/** Strike every note at `at` (+ `rollMs` between notes), release them 300ms later */
const play = (notes: string[], at: number, rollMs = 0): NoteEvent[] => [
  ...notes.map((n, i) => event('keydown', n, at + i * rollMs)),
  ...notes.map(n => event('keyup', n, at + 300)),
]

const run = (d: ExerciseDefinition, events: NoteEvent[]) => {
  const judge = createJudge(d, T0)
  events.sort((a, b) => a.time - b.time).forEach(e => judge.onEvent(e))
  return judge.finish()
}

describe('the judge', () => {
  it('should expect chords after the count-in', () => {
    const d = def()
    expect(d.chords.map(c => expectedTimeMs(d, T0, c))).toEqual([12_000, 14_000, 16_000])
  })

  it('should grade a run played on the beat as clean', () => {
    const r = run(def(), [...play(DM7, 12_000), ...play(G7, 14_000), ...play(CMAJ7, 16_000)])
    expect(r.chords.map(c => [c.grade, c.offsetMs])).toEqual([['good', 0], ['good', 0], ['good', 0]])
    expect(r.clean).toBe(true)
    expect(r.bpm).toBe(120)
  })

  it.each([
    [100, 'good'], [-100, 'good'], [101, 'late'], [-101, 'early'], [200, 'late'], [-200, 'early'],
  ])('should grade an offset of %ims as %s', (offset, grade) => {
    const r = run(def(), play(DM7, 12_000 + offset))
    expect(r.chords[0]).toMatchObject({grade, offsetMs: offset})
  })

  it.each([201, -201])('should miss a chord played %ims off the beat', (offset) => {
    expect(run(def(), play(DM7, 12_000 + offset)).chords[0].grade).toBe('missed')
  })

  it('should not count a run with an early chord as clean', () => {
    const r = run(def(), [...play(DM7, 11_850), ...play(G7, 14_000), ...play(CMAJ7, 16_000)])
    expect(r.clean).toBe(false)
  })

  it('should time a rolled chord from its first note', () => {
    const r = run(def(), play(DM7, 12_010, 25))
    expect(r.chords[0]).toMatchObject({grade: 'good', offsetMs: 10})
  })

  it('should accept any inversion and octave', () => {
    expect(run(def(), play(['F4', 'A4', 'C5', 'D5'], 12_000)).chords[0].grade).toBe('good')
  })

  it('should count held common tones toward the next chord', () => {
    // Hold D and F from Dm7 into G7, striking only G and B on the beat
    const events = [
      ...['D3', 'F3', 'A3', 'C4'].map(n => event('keydown', n, 12_000)),
      event('keyup', 'A3', 13_900), event('keyup', 'C4', 13_900),
      event('keydown', 'G3', 14_000), event('keydown', 'B3', 14_000),
    ]
    expect(run(def(), events).chords[1]).toMatchObject({grade: 'good', offsetMs: 0})
  })

  it('should not count a chord that was only held, never struck in its window', () => {
    const events = G7.map(n => event('keydown', n, 13_500))
    expect(run(def(), events).chords[1].grade).toBe('missed')
  })

  it('should record wrong notes without blocking the chord', () => {
    const r = run(def(), [...play(DM7, 12_000), event('keydown', 'E3', 12_050), event('keyup', 'E3', 12_100)])
    expect(r.chords[0].grade).toBe('good')
    expect(r.chords[0].wrongNotes.map(n => n.toString())).toEqual(['E3'])
    expect(r.clean).toBe(false)
  })

  it('should ignore notes during the count-in', () => {
    const r = run(def(), [...play(['E3'], 10_500), ...play(DM7, 12_000), ...play(G7, 14_000), ...play(CMAJ7, 16_000)])
    expect(r.clean).toBe(true)
  })

  it('should not regrade a chord struck again', () => {
    const r = run(def(), [...play(DM7, 12_000), ...play(DM7, 12_150)])
    expect(r.chords[0]).toMatchObject({grade: 'good', offsetMs: 0})
  })

  it('should miss chords as their windows close', () => {
    const judge = createJudge(def(), T0)
    expect(judge.advance(12_200)).toEqual([])
    expect(judge.advance(12_201)).toEqual([{index: 0, result: {index: 0, grade: 'missed', wrongNotes: []}}])
  })

  it('should report each change as an update', () => {
    const judge = createJudge(def(), T0)
    const updates = play(DM7, 12_040).flatMap(e => judge.onEvent(e))
    expect(updates).toEqual([{index: 0, result: {index: 0, grade: 'good', offsetMs: 40, wrongNotes: []}}])
  })

  it('should subtract the latency offset', () => {
    const r = run(def({latencyOffsetMs: 40}), play(DM7, 12_040))
    expect(r.chords[0]).toMatchObject({grade: 'good', offsetMs: 0})
  })
})

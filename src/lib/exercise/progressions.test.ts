import {buildProgression, progressionById, PROGRESSIONS} from "@/lib/exercise/progressions";
import {getKey} from "@/lib/music/Circle";

// Hand-verified major scale spellings
const SCALES: Record<string, string[]> = {
  'Cb': ['Cb', 'Db', 'Eb', 'Fb', 'Gb', 'Ab', 'Bb'],
  'Gb': ['Gb', 'Ab', 'Bb', 'Cb', 'Db', 'Eb', 'F'],
  'Db': ['Db', 'Eb', 'F', 'Gb', 'Ab', 'Bb', 'C'],
  'Ab': ['Ab', 'Bb', 'C', 'Db', 'Eb', 'F', 'G'],
  'Eb': ['Eb', 'F', 'G', 'Ab', 'Bb', 'C', 'D'],
  'Bb': ['Bb', 'C', 'D', 'Eb', 'F', 'G', 'A'],
  'F': ['F', 'G', 'A', 'Bb', 'C', 'D', 'E'],
  'C': ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
  'G': ['G', 'A', 'B', 'C', 'D', 'E', 'F#'],
  'D': ['D', 'E', 'F#', 'G', 'A', 'B', 'C#'],
  'A': ['A', 'B', 'C#', 'D', 'E', 'F#', 'G#'],
  'E': ['E', 'F#', 'G#', 'A', 'B', 'C#', 'D#'],
  'B': ['B', 'C#', 'D#', 'E', 'F#', 'G#', 'A#'],
  'F#': ['F#', 'G#', 'A#', 'B', 'C#', 'D#', 'E#'],
  'C#': ['C#', 'D#', 'E#', 'F#', 'G#', 'A#', 'B#'],
}
const SEVENTHS = ['maj7', 'm7', 'm7', 'maj7', '7', 'm7', 'ø7']
const TRIADS = ['', 'm', 'm', '', '', 'm', 'dim']

describe('progressions', () => {
  describe.each(Object.keys(SCALES))('in %s major', (root) => {
    const key = getKey(root)
    it.each(PROGRESSIONS.map(p => [p.id, p] as const))('%s spells its seventh chords', (_id, p) => {
      const symbols = buildProgression(p, key, {sevenths: true}).map(c => c.chord.toString())
      expect(symbols).toEqual(p.steps.map(s => SCALES[root][s.degree - 1] + SEVENTHS[s.degree - 1]))
    })
    it.each(PROGRESSIONS.map(p => [p.id, p] as const))('%s spells its triads', (_id, p) => {
      const symbols = buildProgression(p, key, {sevenths: false}).map(c => c.chord.toString())
      expect(symbols).toEqual(p.steps.map(s => SCALES[root][s.degree - 1] + TRIADS[s.degree - 1]))
    })
  })

  it('should place chords on consecutive bars', () => {
    const chords = buildProgression(progressionById('ii-V-I'), getKey('C'), {sevenths: true})
    expect(chords.map(c => [c.index, c.startBeat, c.beats])).toEqual([[0, 0, 4], [1, 4, 4], [2, 8, 4]])
  })

  it('should fall back to the first progression for an unknown id', () => {
    expect(progressionById('nope')).toBe(PROGRESSIONS[0])
  })
})

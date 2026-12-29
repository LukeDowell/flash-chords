import {layoutStaff, MAX_BAR_WIDTH, MIN_BAR_WIDTH} from "@/components/interactivestaff/layout";

describe('layoutStaff', () => {
  it.each([
    // [container width, key signature width, chords]
    [834, 70, 9],   // iPad Pro 11 portrait, 2 flats
    [834, 140, 9],  // iPad Pro 11 portrait, 7 accidentals
    [1194, 140, 9], // iPad Pro 11 landscape
    [744, 140, 9],  // iPad mini portrait
    [390, 140, 9],  // phone
  ])('should never draw wider than the container (%ipx, key %ipx, %i chords)', (width, keySignatureWidth, chordCount) => {
    const {bars, barWidth, scale} = layoutStaff({width, keySignatureWidth, chordCount})
    expect((keySignatureWidth + bars * barWidth) * scale).toBeLessThanOrEqual(width)
  })

  it('should give the key signature the room it measured, so the time signature never collides', () => {
    const {keySignatureWidth} = layoutStaff({width: 834, keySignatureWidth: 140, chordCount: 9})
    expect(keySignatureWidth).toBe(140)
  })

  it('should fit as many bars as the width allows, up to the number of chords', () => {
    expect(layoutStaff({width: 1194, keySignatureWidth: 70, chordCount: 9}).bars).toBe(9)
    expect(layoutStaff({width: 834, keySignatureWidth: 140, chordCount: 9}).bars).toBeLessThan(9)
    expect(layoutStaff({width: 1194, keySignatureWidth: 70, chordCount: 2}).bars).toBe(2)
  })

  it('should keep bars between the minimum and maximum widths when there is room', () => {
    const few = layoutStaff({width: 1194, keySignatureWidth: 70, chordCount: 1})
    expect(few.barWidth).toBe(MAX_BAR_WIDTH)
    const many = layoutStaff({width: 834, keySignatureWidth: 140, chordCount: 9})
    expect(many.barWidth).toBeGreaterThanOrEqual(MIN_BAR_WIDTH)
  })

  it('should always draw the current chord, even on a very narrow screen', () => {
    const {bars, barWidth, scale} = layoutStaff({width: 200, keySignatureWidth: 140, chordCount: 9})
    expect(bars).toBe(1)
    expect((140 + barWidth) * scale).toBeLessThanOrEqual(200)
  })
})

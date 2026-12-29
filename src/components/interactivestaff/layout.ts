/** How much the staff is enlarged for reading at the piano */
export const STAFF_SCALE = 1.3
/** Narrowest bar, before scaling, that still fits a chord with accidentals and its symbol */
export const MIN_BAR_WIDTH = 90
/** Widest bar, so a lone chord doesn't stretch across the whole screen */
export const MAX_BAR_WIDTH = 180

interface Input {
  /** Width of the container, in CSS pixels */
  width: number
  /** Width VexFlow measured for the clef, key signature and time signature, before scaling */
  keySignatureWidth: number
  /** Chords available to draw: the current one first, then history, newest first */
  chordCount: number
}

export interface StaffLayout {
  scale: number
  keySignatureWidth: number
  /** How many chords to draw; the oldest are dropped first */
  bars: number
  /** Width of each chord's bar, before scaling */
  barWidth: number
}

/**
 * Fits the staff to its container: the key signature gets the width it needs, then as
 * many bars as fit at least MIN_BAR_WIDTH each. On screens too narrow for even one bar
 * at full size, the whole staff is drawn smaller instead of clipped.
 */
export function layoutStaff({width, keySignatureWidth, chordCount}: Input): StaffLayout {
  const scale = Math.min(STAFF_SCALE, width / (keySignatureWidth + MIN_BAR_WIDTH))
  const room = width / scale - keySignatureWidth
  const bars = Math.max(1, Math.min(chordCount, Math.floor(room / MIN_BAR_WIDTH)))
  const barWidth = Math.min(MAX_BAR_WIDTH, room / bars)
  return {scale, keySignatureWidth, bars, barWidth}
}

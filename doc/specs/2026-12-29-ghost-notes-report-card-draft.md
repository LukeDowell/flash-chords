# Ghost noteheads, scoring and the report card (draft)

Status: **tentative**, 2026-12-29. The author wants to iterate on scoring and the report card before anything is built. Ghost noteheads on the staff were chosen earlier (over note chips under each chord).

Builds on `doc/specs/2026-12-29-progression-exercise-design.md` (the judge, the model and the `/progression` page) and replaces its Task 4 once settled.

## Settled: what you see during a run

- **Per-note coloring.** When a chord is graded, each written note is colored on its own: green if you played that pitch, red if you missed it. Today the whole chord takes one color.
- **Ghost noteheads.** Just right of the written chord, in the same bar, a grey semi-transparent copy of exactly what you played, at the octaves you played it. Wrong notes in the ghost are red. Comparing positions shows the mistake (a ghost a step above the written note is a misread third).
- **Color is never the only signal.** Position carries the meaning on the staff; the report card spells it out in words.
- **Performance.** The staff still never redraws during a run: each ghost is one small VexFlow note drawn into a placeholder group already in its bar. The perf harness must still show key press to paint within one frame.
- **Scope.** `/progression` only; the chord page already has held, missing and wrong note chips.

## Open: scoring

Today's rules, as a starting point (`src/lib/exercise/judge.ts`):

- A chord counts when the held notes form a valid voicing (any inversion or octave) and at least one was struck inside its window. Held common tones count.
- Its time is the earliest in-window strike. Within ±100 ms is *good*; within ±200 ms *early* or *late*; otherwise *missed*.
- Keys outside the chord struck in its window are *wrong notes*; they don't stop the chord counting.
- A run is *clean* when every chord is good and there are no wrong notes.
- The data change this draft needs either way: the judge records the notes played per chord (held at grading, plus anything struck in the window), and derives missing notes from them.

Questions to settle:

1. **Timing windows and tempo.** Fixed ±100/±200 ms is strict at slow tempos and loose at fast ones (at 160 bpm a beat is 375 ms). Keep fixed, or scale with the beat (for example good within 1/8 of a beat)?
2. **Partial chords.** Missing one note of a seventh chord makes the whole chord *missed*. Keep that, or add a grade like *incomplete* that shows the attempt?
3. **What a clean run means.** Should early/late chords break a clean run, or only misses? Does one wrong note fail the run?
4. **Which voicings count.** Any inversion counts today. Should doubled notes be fine? Should rootless or shell voicings (3rd and 7th only) count for sevenths, as a jazz player would play them?
5. **Holding the chord.** Should releasing before the next chord matter, or only the attack?
6. **Rolled chords.** Timed from the first note today. Is that right, or should it be the moment the voicing is complete?

## Open: the report card

Current proposal: below the staff after each run, one row per chord with symbol, grade, ms early/late and "played D F A · missing C · wrong E" spelled in the key; a summary of chords good out of total, average timing error, and rushing or dragging; and progress toward "4 clean runs in a row at the chosen tempo".

Questions to settle:

1. **What matters most after a run.** Per-chord detail, one headline number, or a short sentence ("You rushed the V chord")?
2. **Where and how long.** Below the staff until the next run, an overlay you dismiss, or folded into the staff itself?
3. **Actions.** Offer "again", "next key" or "faster" buttons after a run, or keep it read-only?
4. **Across runs.** Only the latest run, or a small trend for the session (timing error per run)?
5. **Celebration.** What should meeting the target look like, given the calm-feedback principle?
6. **The target.** Keep "n clean runs in a row at a tempo", or move to a score, stars, or the tempo ladder?

import React from 'react'
import {InteractiveStaff} from "@/components/interactivestaff/InteractiveStaff";
import {render, screen, waitFor} from "@testing-library/react";
import {Chord} from "@/lib/music/Chord";
import {toNote} from "@/lib/music/Note";
import {getKey} from "@/lib/music/Circle";

describe('an interactive staff', () => {
  it('should render', () => {
    render(<InteractiveStaff/>)
  })

  it('should render chord symbols', async () => {
    const chords = [
      new Chord('C', 'Major'),
      new Chord('D', 'Minor'),
      new Chord('G', 'Major'),
      new Chord('C', 'Major'),
    ]

    render(<InteractiveStaff chords={chords}/>)

    await waitFor(() => {
      expect(screen.getByText(/Dm/)).toBeInTheDocument()
      expect(screen.getByText(/G/)).toBeInTheDocument()
      expect(screen.getAllByText(/C/).length).toBe(2)
    })
  })

  it('should render chord voicings on the staff', () => {
    render(
      <InteractiveStaff chords={[new Chord('C', 'Major'), new Chord('Db', 'Major')]}
                        chordVoicings={Array.of(
                          ['C#4', 'E4', 'G4', 'C5'].map(toNote),
                        )}
      />
    )
  })

  it('should fit the staff to its container instead of running off the edge', () => {
    // jsdom has no layout, so the staff falls back to the window width (1024)
    const chords = Array.from({length: 12}, () => new Chord('Db', 'Major'))
    const {container} = render(<InteractiveStaff musicKey={getKey('Db')} chords={chords}/>)

    const svg = container.querySelector('svg')!!
    expect(Number(svg.getAttribute('width'))).toBeLessThanOrEqual(window.innerWidth)
    const drawn = container.querySelectorAll('.vf-stavenote').length
    expect(drawn).toBeGreaterThan(0)
    expect(drawn).toBeLessThan(chords.length)
  })

  it("should hide the current chord's notes but keep its symbol when asked", () => {
    const {container} = render(<InteractiveStaff chords={[new Chord('C', 'Major'), new Chord('D', 'Minor')]} hideCurrentNotes/>)

    const [current, previous] = Array.from(container.querySelectorAll('.vf-stavenote'))
    expect(current).toHaveAttribute('data-hide-notes')
    expect(previous).not.toHaveAttribute('data-hide-notes')
    expect(current.querySelector('.vf-chordsymbol')).toHaveTextContent('C')
  })
})

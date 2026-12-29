import React from 'react'
import {screen} from "@testing-library/react";
import {midiRender} from "../../jest.setup";
import ProgressionPage from "@/app/progression/page";
import {STORAGE_PREFIX} from "@/lib/react/usePersistentState";
import {renderToString} from "react-dom/server";
import MidiPiano from "@/lib/music/MidiPiano";
import {MidiPianoContext} from "@/lib/react/contexts";

describe('the progression page', () => {
  it('should use the saved key after a reload', () => {
    localStorage.setItem(`${STORAGE_PREFIX}progression-setup`,
      JSON.stringify({progressionId: 'ii-V-I', keyRoot: 'C', bpm: 90, sevenths: true}))

    midiRender(<ProgressionPage/>)

    expect(screen.getByRole('heading', {name: 'C major'})).toBeInTheDocument()
    expect(screen.getByText('Dm7')).toBeInTheDocument()
  })

  it('should render the same markup on the server and the client in random mode', () => {
    // Hydration fails if the first render picks its random key differently on each side
    const render = (random: number) => {
      const spy = jest.spyOn(Math, 'random').mockReturnValue(random)
      const html = renderToString(<MidiPianoContext.Provider value={new MidiPiano()}><ProgressionPage/></MidiPianoContext.Provider>)
      spy.mockRestore()
      return html
    }
    expect(render(0.01)).toEqual(render(0.99))
  })
})

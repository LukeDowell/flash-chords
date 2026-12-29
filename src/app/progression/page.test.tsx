import React from 'react'
import {screen} from "@testing-library/react";
import {midiRender} from "../../jest.setup";
import ProgressionPage from "@/app/progression/page";
import {STORAGE_PREFIX} from "@/lib/react/usePersistentState";

describe('the progression page', () => {
  it('should use the saved key after a reload', () => {
    localStorage.setItem(`${STORAGE_PREFIX}progression-setup`,
      JSON.stringify({progressionId: 'ii-V-I', keyRoot: 'C', bpm: 90, sevenths: true}))

    midiRender(<ProgressionPage/>)

    expect(screen.getByRole('heading', {name: 'C major'})).toBeInTheDocument()
    expect(screen.getByText('Dm7')).toBeInTheDocument()
  })
})

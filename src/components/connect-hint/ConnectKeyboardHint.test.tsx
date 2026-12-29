import React from 'react'
import {render, screen} from "@testing-library/react";
import {ConnectKeyboardHint} from "@/components/connect-hint/ConnectKeyboardHint";
import {isIOSBrowser} from "@/lib/midi/platform";

jest.mock('@/lib/midi/platform', () => ({...jest.requireActual('@/lib/midi/platform'), isIOSBrowser: jest.fn()}))

describe('the connect keyboard hint', () => {
  it('should tell players how to connect a keyboard', () => {
    (isIOSBrowser as jest.Mock).mockReturnValue(false)
    render(<ConnectKeyboardHint/>)
    expect(screen.getByRole('status')).toHaveTextContent(/connect a midi keyboard/i)
  })

  it('should explain that iPhone and iPad browsers cannot use MIDI keyboards', () => {
    (isIOSBrowser as jest.Mock).mockReturnValue(true)
    render(<ConnectKeyboardHint/>)
    expect(screen.getByRole('status')).toHaveTextContent(/iPhone and iPad browsers can't connect to MIDI keyboards/)
    expect(screen.getByRole('status')).not.toHaveTextContent(/connect a midi keyboard, then/i)
  })
})

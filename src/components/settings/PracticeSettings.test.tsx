import React from 'react'
import userEvent from "@testing-library/user-event";
import {render, screen} from "@testing-library/react";
import {PracticeSettings} from "./PracticeSettings";
import {DEFAULT_PRACTICE_SETTINGS} from "./Settings";

describe('the practice settings component', () => {
  it('should callback with any settings changes', async () => {
    const mockCallback = jest.fn()
    const user = userEvent.setup()
    const startingSettings = {...DEFAULT_PRACTICE_SETTINGS, timerEnabled: false}
    const expectedSettings = {...DEFAULT_PRACTICE_SETTINGS, timerEnabled: true}
    render(<PracticeSettings settings={startingSettings} onSettingsUpdate={mockCallback}/>)

    await user.click(screen.getByText(/Timer Enabled/))

    expect(mockCallback).toHaveBeenCalledWith(expectedSettings)
  })

  it('should save the timer in milliseconds when given seconds', async () => {
    const mockCallback = jest.fn()
    render(<PracticeSettings settings={DEFAULT_PRACTICE_SETTINGS} onSettingsUpdate={mockCallback}/>)

    const field = screen.getByLabelText('Timer countdown (seconds)')
    await userEvent.clear(field)
    await userEvent.type(field, '5')

    expect(mockCallback).toHaveBeenLastCalledWith({...DEFAULT_PRACTICE_SETTINGS, timerMilliseconds: 5000})
  })

  it('should not let triads and sevenths both be turned off', () => {
    render(<PracticeSettings settings={{...DEFAULT_PRACTICE_SETTINGS, seventhsEnabled: false}}/>)
    expect(screen.getByLabelText('Triads')).toBeDisabled()
    expect(screen.getByLabelText('Sevenths')).toBeEnabled()
  })

  it('should let players hide the chord notes and practice from the symbol alone', async () => {
    const mockCallback = jest.fn()
    render(<PracticeSettings settings={DEFAULT_PRACTICE_SETTINGS} onSettingsUpdate={mockCallback}/>)

    expect(screen.getByLabelText('Show chord notes')).toBeChecked()
    await userEvent.click(screen.getByLabelText('Show chord notes'))

    expect(mockCallback).toHaveBeenCalledWith({...DEFAULT_PRACTICE_SETTINGS, showChordNotes: false})
  })
})

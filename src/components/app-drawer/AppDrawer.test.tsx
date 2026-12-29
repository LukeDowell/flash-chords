import React from 'react';
import {fireEvent, render, screen, waitFor} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AppDrawer from './AppDrawer';
import MIDIInput = WebMidi.MIDIInput;
import {STORAGE_PREFIX} from "@/lib/react/usePersistentState";

describe('the app drawer', () => {
  beforeEach(() => {
    global.navigator.requestMIDIAccess = jest.fn().mockImplementation(() => {
      return new Promise(() => {
      });
    })
  })

  it('should remember the chosen instrument across reloads', async () => {
    const user = userEvent.setup()
    const first = render(<AppDrawer/>)
    await user.click(screen.getByTestId('MenuIcon'))
    await user.selectOptions(screen.getByRole('combobox', {name: /MIDI Instrument/}), 'marimba')
    first.unmount()

    render(<AppDrawer/>)
    await user.click(screen.getByTestId('MenuIcon'))
    expect(screen.getByRole('combobox', {name: /MIDI Instrument/})).toHaveValue('marimba')
  })

  it('should ignore a stored instrument that no longer exists', async () => {
    localStorage.setItem(`${STORAGE_PREFIX}instrument`, JSON.stringify('theremin_9000'))
    const user = userEvent.setup()
    render(<AppDrawer/>)
    await user.click(screen.getByTestId('MenuIcon'))
    expect(screen.getByRole('combobox', {name: /MIDI Instrument/})).toHaveValue('electric_grand_piano')
  })

  it('should render', () => {
    render(<AppDrawer/>)
  })

  it('should pull out the drawer on click', async () => {
    render(<AppDrawer/>)
    const user = userEvent.setup()
    await user.click(screen.getByTestId('MenuIcon'))

    expect(screen.queryByText(/Home/)).toBeInTheDocument()
    expect(screen.queryByText(/Progression/)).toBeInTheDocument()
    expect(screen.queryByText(/Scale/)).toBeInTheDocument()
    expect(screen.queryByText(/Grand Staff/)).toBeInTheDocument()
  })

  it('should stop listening to the previous input when a new input is selected', async () => {
    const makeInput = (name: string) => ({
      name,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn()
    } as unknown as MIDIInput)
    const firstInput = makeInput('piano-1')
    const secondInput = makeInput('piano-2')
    global.navigator.requestMIDIAccess = jest.fn().mockImplementation(() => Promise.resolve({
      addEventListener: jest.fn(),
      inputs: new Map<string, MIDIInput>([["id-1", firstInput], ["id-2", secondInput]])
    }))

    render(<AppDrawer/>)
    const user = userEvent.setup()
    await user.click(screen.getByTestId('MenuIcon'))
    await waitFor(() => expect(firstInput.addEventListener).toHaveBeenCalled())

    const inputSelector = screen.getByRole('combobox', {name: /MIDI Input/})
    await waitFor(() => expect(inputSelector).toHaveValue('piano-1'))
    await user.selectOptions(inputSelector, 'piano-2')

    await waitFor(() => expect(secondInput.addEventListener).toHaveBeenCalled())
    expect(firstInput.removeEventListener).toHaveBeenCalled()
  })

  it('should keep the screen awake once a keyboard is connected', async () => {
    const request = jest.fn().mockResolvedValue({release: jest.fn().mockResolvedValue(undefined)})
    Object.defineProperty(navigator, 'wakeLock', {value: {request}, configurable: true})
    global.navigator.requestMIDIAccess = jest.fn().mockImplementation(() => Promise.resolve({
      addEventListener: jest.fn(),
      inputs: new Map<string, MIDIInput>([["id-1", {name: 'piano', addEventListener: jest.fn()} as unknown as MIDIInput]])
    }))

    render(<AppDrawer/>)

    await waitFor(() => expect(request).toHaveBeenCalledWith('screen'))
  })
})

import React, {useState} from 'react'
import {fireEvent, render, screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {Button} from "@/components/ui/Button";
import {Select} from "@/components/ui/Select";
import {Checkbox} from "@/components/ui/Checkbox";
import {Chip} from "@/components/ui/Chip";
import {Alert} from "@/components/ui/Alert";
import {Drawer} from "@/components/ui/Drawer";
import {CheckIcon, MenuIcon, SettingsIcon} from "@/components/ui/icons";

describe('ui components', () => {
  it('should render buttons that never submit forms by default', () => {
    render(<Button>Start</Button>)
    expect(screen.getByRole('button', {name: 'Start'})).toHaveAttribute('type', 'button')
  })

  it('should label a select and report the chosen value', async () => {
    const onChange = jest.fn()
    render(<Select label="Key" value="C" onChange={onChange}
                   options={[{value: 'C', label: 'C major'}, {value: 'G', label: 'G major'}]}/>)
    await userEvent.selectOptions(screen.getByRole('combobox', {name: 'Key'}), 'G')
    expect(onChange).toHaveBeenCalledWith('G')
  })

  it('should toggle a labelled checkbox', async () => {
    const Toggle = () => {
      const [checked, setChecked] = useState(false)
      return <Checkbox label="Sevenths" checked={checked} onChange={setChecked}/>
    }
    render(<Toggle/>)
    await userEvent.click(screen.getByLabelText('Sevenths'))
    expect(screen.getByLabelText('Sevenths')).toBeChecked()
  })

  it('should mark chip tones with more than color', () => {
    render(<Chip label="E" tone="wrong" data-testid="chip"/>)
    expect(screen.getByTestId('chip')).toHaveAttribute('data-tone', 'wrong')
    expect(screen.getByTestId('chip')).toHaveTextContent('E')
  })

  it('should announce alerts politely', () => {
    render(<Alert>Connect a keyboard</Alert>)
    expect(screen.getByRole('status')).toHaveTextContent('Connect a keyboard')
  })

  it('should open and close a drawer, keeping its children mounted', () => {
    const onClose = jest.fn()
    const {rerender} = render(<Drawer open={false} onClose={onClose} label="Menu"><p>inside</p></Drawer>)
    expect(screen.getByText('inside')).toBeInTheDocument()

    rerender(<Drawer open onClose={onClose} label="Menu"><p>inside</p></Drawer>)
    const dialog = screen.getByRole('dialog', {name: 'Menu', hidden: true})
    expect(dialog).toHaveAttribute('open')

    fireEvent(dialog, new Event('cancel'))
    expect(onClose).toHaveBeenCalledTimes(1)

    fireEvent.click(dialog)
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('should focus the panel, not its first control, when the drawer opens', () => {
    const {rerender} = render(<Drawer open={false} onClose={jest.fn()} label="Menu"><button>Home</button></Drawer>)
    rerender(<Drawer open onClose={jest.fn()} label="Menu"><button>Home</button></Drawer>)
    expect(document.activeElement).toHaveAttribute('data-drawer-panel')
  })

  it('should keep the icon test ids the old MUI icons had', () => {
    render(<><MenuIcon/><SettingsIcon/><CheckIcon/></>)
    ;['MenuIcon', 'SettingsIcon', 'CheckIcon'].forEach(id => expect(screen.getByTestId(id)).toBeInTheDocument())
  })
})

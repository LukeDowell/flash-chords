'use client'

import LogoSvg from "@/components/images/Icon";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {MidiInputSelector} from "@/components/midi-input-selector/MidiInputSelector";
import {DEFAULT_SAMPLE, MidiSoundSelector, SAMPLES} from "@/components/midi-sound-selector/MidiSoundSelector";
import {usePersistentState} from "@/lib/react/usePersistentState";
import React, {useState} from "react";
import MidiPiano from "@/lib/music/MidiPiano";
import {useAudio} from "@/lib/react/hooks";
import {useKeepAwake} from "@/lib/react/useKeepAwake";
import {InstrumentContext, MidiInputContext, MidiPianoContext, WebAudioContext} from "@/lib/react/contexts";
import {Button} from "@/components/ui/Button";
import {Drawer} from "@/components/ui/Drawer";
import {MenuIcon} from "@/components/ui/icons";
import {cx} from "@/components/ui/cx";
import styles from "./AppDrawer.module.css";
import MIDIInput = WebMidi.MIDIInput;

const PAGES: Array<[href: string, label: string]> = [
  ['/', 'Home'],
  ['/progression', 'Progression'],
  ['/scale', 'Scale'],
  ['/altscale', 'Grand Staff'],
]

type Props = {
  children?: React.ReactNode
}

export default function AppDrawer({children}: Props) {
  const [midiPiano, setMidiPiano] = useState<MidiPiano>(new MidiPiano())
  const [midiContext, setMidiContext] = useState<WebMidi.MIDIInput | undefined>(undefined)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [storedSample, setSample] = usePersistentState('instrument', DEFAULT_SAMPLE)
  // A sample name saved by an older version may no longer exist
  const sample = SAMPLES.includes(storedSample) ? storedSample : DEFAULT_SAMPLE
  const audioContext = useAudio()
  // A connected keyboard means someone is at the piano, hands off the screen
  useKeepAwake(midiContext !== undefined)

  function handleInputSelected(id: string, input: MIDIInput) {
    midiPiano.destroy()
    setMidiContext(input)
    setMidiPiano(new MidiPiano(input))
  }

  const pathname = usePathname()
  const close = () => setIsDrawerOpen(false)

  return <>
    <header className={styles.header}>
      <Button variant="icon" aria-label="open-drawer" onClick={() => setIsDrawerOpen(true)}>
        <MenuIcon/>
      </Button>
      <LogoSvg className={styles.logo} aria-hidden="true"/>
    </header>
    <MidiPianoContext.Provider value={midiPiano}>
      <MidiInputContext.Provider value={midiContext}>
        <WebAudioContext.Provider value={audioContext}>
          <InstrumentContext.Provider value={sample}>
            {children}
          </InstrumentContext.Provider>
        </WebAudioContext.Provider>
      </MidiInputContext.Provider>
    </MidiPianoContext.Provider>
    {/* Stays mounted while closed, so the MIDI input selector connects a keyboard on page load */}
    <Drawer open={isDrawerOpen} onClose={close} side="left" label="Menu">
      <nav className={styles.nav}>
        {PAGES.map(([href, label]) =>
          <Link key={href} href={href} onClick={close} aria-current={pathname === href ? 'page' : undefined}
                className={cx(styles.link, pathname === href && styles.current)}>
            {label}
          </Link>)}
      </nav>
      <section className={styles.devices} aria-label="Devices">
        <MidiInputSelector onInputSelected={handleInputSelected}/>
        <MidiSoundSelector value={sample} onSampleSelected={setSample}/>
      </section>
    </Drawer>
  </>
}

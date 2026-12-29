'use client'

import {Button, Stack, SwipeableDrawer} from "@mui/material";
import {Menu} from "@mui/icons-material";
import LogoSvg from "@/components/images/Icon";
import Link from "next/link";
import {MidiInputSelector} from "@/components/midi-input-selector/MidiInputSelector";
import {DEFAULT_SAMPLE, MidiSoundSelector, SAMPLES} from "@/components/midi-sound-selector/MidiSoundSelector";
import {usePersistentState} from "@/lib/react/usePersistentState";
import React, {useState} from "react";
import MidiPiano from "@/lib/music/MidiPiano";
import {useAudio} from "@/lib/react/hooks";
import {styled} from "@mui/system";
import {InstrumentContext, MidiInputContext, MidiPianoContext, WebAudioContext} from "@/lib/react/contexts";
import MIDIInput = WebMidi.MIDIInput;

const AppHeader = styled('div')`
  display: flex;
  flex-direction: row;
  justify-content: flex-start;
  padding: 0 1rem 0 1rem;
  position: absolute;

  .header-image {
    margin-top: 8px;
    width: 3.5rem;
    height: 3.5rem;
  }

  .header-image:hover {
    transition: transform .25s;
    transform: scale(1.1, 1.1);
  }
`

const SwipeDrawer = styled(SwipeableDrawer)`
  text-align: center;
  width: 35vw;
`

const NavButton = styled(Button)`
  font-size: 1.5rem;
  font-weight: bold;
  width: 30vw;
`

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

  function handleInputSelected(id: string, input: MIDIInput) {
    midiPiano.destroy()
    setMidiContext(input)
    setMidiPiano(new MidiPiano(input))
  }

  return <>
    <AppHeader>
      <Button
        aria-label={'open-drawer'}
        onClick={() => setIsDrawerOpen(!isDrawerOpen)}>
        <Menu sx={{width: '3.5rem', height: '3.5rem'}}/>
      </Button>
      <LogoSvg className={'header-image'}/>
    </AppHeader>
    <MidiPianoContext.Provider value={midiPiano}>
      <MidiInputContext.Provider value={midiContext}>
        <WebAudioContext.Provider value={audioContext}>
          <InstrumentContext.Provider value={sample}>
            {children}
          </InstrumentContext.Provider>
        </WebAudioContext.Provider>
      </MidiInputContext.Provider>
    </MidiPianoContext.Provider>
    <SwipeDrawer
      data-testid={'SettingsDrawer'}
      anchor={'left'}
      open={isDrawerOpen}
      onClose={() => setIsDrawerOpen(false)}
      onOpen={() => setIsDrawerOpen(true)}>
      <Stack direction={'column'} spacing={2} sx={{padding: 1}}>
        <Link href={'/'} onClick={() => setIsDrawerOpen(false)}>
          <NavButton variant={'contained'}>Home</NavButton>
        </Link>
        <Link href={'/progression'} onClick={() => setIsDrawerOpen(false)}>
          <NavButton variant={'contained'}>Progression</NavButton>
        </Link>
        <Link href={'/scale'} onClick={() => setIsDrawerOpen(false)}>
          <NavButton variant={'contained'}>Scale</NavButton>
        </Link>
        <Link href={'/altscale'} onClick={() => setIsDrawerOpen(false)}>
          <NavButton variant={'contained'}>Grand Staff</NavButton>
        </Link>
        <MidiInputSelector onInputSelected={handleInputSelected}/>
        <MidiSoundSelector value={sample} onSampleSelected={setSample}/>
      </Stack>
    </SwipeDrawer>
  </>
}

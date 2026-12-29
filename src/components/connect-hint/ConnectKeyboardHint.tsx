'use client'

import React, {useLayoutEffect, useState} from "react";
import {Alert} from "@/components/ui/Alert";
import {IOS_BROWSER_MESSAGE, isIOSBrowser} from "@/lib/midi/platform";

/** Shown while no MIDI keyboard is connected */
export function ConnectKeyboardHint() {
  const iosBrowser = useIsIOSBrowser()
  return <Alert>
    {iosBrowser
      ? IOS_BROWSER_MESSAGE
      : <>Connect a MIDI keyboard, then pick it under &quot;MIDI Input&quot; in the menu (top left) to start playing</>}
  </Alert>
}

// useLayoutEffect warns during server rendering, where there is no navigator anyway
const useClientLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : () => {
}

/** False on the server and the first render so markup hydrates; set before paint */
export function useIsIOSBrowser() {
  const [iosBrowser, setIOSBrowser] = useState(false)
  useClientLayoutEffect(() => setIOSBrowser(isIOSBrowser()), [])
  return iosBrowser
}

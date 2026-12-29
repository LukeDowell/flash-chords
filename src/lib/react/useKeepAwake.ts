'use client'

import {useEffect} from 'react'
import {Capacitor} from '@capacitor/core'
import {KeepAwake} from '@capacitor-community/keep-awake'

type WakeLockSentinel = {release: () => Promise<void>}
type WakeLockApi = {request: (type: 'screen') => Promise<WakeLockSentinel>}

/**
 * Keeps the screen from dimming or locking while `active`: players have their hands on
 * the keys, not the screen. Inside the iOS app this uses the native idle timer, which
 * works on every iPadOS version; in browsers it uses the Screen Wake Lock API (Chrome 84+,
 * Firefox 126+, Safari 16.4+ on macOS and 18.4+ on iOS), which browsers drop whenever the
 * page is hidden, so the lock is taken again when the page is visible. Elsewhere it does
 * nothing.
 */
export function useKeepAwake(active: boolean) {
  useEffect(() => {
    if (!active) return

    if (Capacitor.isNativePlatform()) {
      KeepAwake.keepAwake().catch(() => {
      })
      return () => {
        KeepAwake.allowSleep().catch(() => {
        })
      }
    }

    const wakeLock = (navigator as Navigator & {wakeLock?: WakeLockApi}).wakeLock
    if (!wakeLock) return

    let sentinel: WakeLockSentinel | undefined
    let cancelled = false
    const acquire = () => {
      if (document.visibilityState !== 'visible') return
      wakeLock.request('screen')
        .then(s => {
          if (cancelled) s.release().catch(() => {
          })
          else sentinel = s
        })
        // Refused, for example in low-power mode: the screen just sleeps as usual
        .catch(() => {
        })
    }

    acquire()
    document.addEventListener('visibilitychange', acquire)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', acquire)
      sentinel?.release().catch(() => {
      })
    }
  }, [active])
}

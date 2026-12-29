import {Capacitor} from '@capacitor/core'

/**
 * Shown where a browser can't use MIDI at all. Every iOS browser runs on WebKit, which
 * has no Web MIDI, so suggesting another browser would be wrong advice there.
 */
export const IOS_BROWSER_MESSAGE =
  "iPhone and iPad browsers can't connect to MIDI keyboards. An iPad app is planned; " +
  "until then, use Chrome on a computer or an Android tablet."

/**
 * True in a browser on an iPhone or iPad, including iPadOS Safari, which reports itself as
 * a Mac but has a touch screen. False inside the iOS app, where MIDI comes from the native
 * plugin instead of Web MIDI. Reads navigator, so call it after mount, not during render.
 */
export function isIOSBrowser(nav: Navigator = navigator): boolean {
  if (Capacitor.isNativePlatform()) return false
  if (/iPhone|iPad|iPod/.test(nav.userAgent)) return true
  return /Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1
}

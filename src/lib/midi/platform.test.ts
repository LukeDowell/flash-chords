import {isIOSBrowser} from "@/lib/midi/platform";
import {Capacitor} from "@capacitor/core";

jest.mock('@capacitor/core', () => ({Capacitor: {isNativePlatform: jest.fn()}}))

const nav = (userAgent: string, maxTouchPoints = 0) => ({userAgent, maxTouchPoints}) as Navigator

describe('isIOSBrowser', () => {
  beforeEach(() => (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(false))

  it.each([
    ['iPhone Safari', nav('Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 Version/18.2 Mobile/15E148 Safari/604.1', 5), true],
    ['iPad Chrome', nav('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 CriOS/120.0 Mobile/15E148 Safari/604.1', 5), true],
    ['iPadOS Safari, which reports itself as a Mac', nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.2 Safari/605.1.15', 5), true],
    ['Mac Safari', nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.2 Safari/605.1.15', 0), false],
    ['Android Chrome', nav('Mozilla/5.0 (Linux; Android 14; Pixel Tablet) AppleWebKit/537.36 Chrome/131.0 Safari/537.36', 5), false],
  ])('should detect %s: %s', (_name, navigator, expected) => {
    expect(isIOSBrowser(navigator)).toBe(expected)
  })

  it('should not count the iOS app, where MIDI comes from the native plugin', () => {
    (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(true)
    expect(isIOSBrowser(nav('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)', 5))).toBe(false)
  })
})

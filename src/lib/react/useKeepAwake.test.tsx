import {act, renderHook} from "@testing-library/react";
import {Capacitor} from "@capacitor/core";
import {KeepAwake} from "@capacitor-community/keep-awake";
import {useKeepAwake} from "@/lib/react/useKeepAwake";

jest.mock('@capacitor/core', () => ({Capacitor: {isNativePlatform: jest.fn()}}))
jest.mock('@capacitor-community/keep-awake', () => ({KeepAwake: {keepAwake: jest.fn(), allowSleep: jest.fn()}}))

const flush = () => act(async () => {
  await Promise.resolve()
})

describe('useKeepAwake', () => {
  const release = jest.fn()
  const request = jest.fn()

  beforeEach(() => {
    (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(false)
    // jest.config resets mocks between tests, so the plugin's promises are set up here
    ;(KeepAwake.keepAwake as jest.Mock).mockResolvedValue(undefined)
    ;(KeepAwake.allowSleep as jest.Mock).mockResolvedValue(undefined)
    release.mockResolvedValue(undefined)
    request.mockImplementation(() => Promise.resolve({release, released: false}))
    Object.defineProperty(navigator, 'wakeLock', {value: {request}, configurable: true})
    Object.defineProperty(document, 'visibilityState', {value: 'visible', configurable: true})
  })

  it('should hold a screen wake lock while active and release it when not', async () => {
    const {rerender} = renderHook(({active}) => useKeepAwake(active), {initialProps: {active: true}})
    await flush()
    expect(request).toHaveBeenCalledWith('screen')

    rerender({active: false})
    await flush()
    expect(release).toHaveBeenCalledTimes(1)
  })

  it('should not ask for a wake lock while inactive', async () => {
    renderHook(() => useKeepAwake(false))
    await flush()
    expect(request).not.toHaveBeenCalled()
  })

  it('should take the lock again when the page becomes visible, since browsers drop it when hidden', async () => {
    renderHook(() => useKeepAwake(true))
    await flush()
    expect(request).toHaveBeenCalledTimes(1)

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await flush()
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('should keep going when the browser refuses the lock', async () => {
    request.mockRejectedValue(new Error('NotAllowedError'))
    renderHook(() => useKeepAwake(true))
    await flush()
    expect(request).toHaveBeenCalled()
  })

  it('should use the native plugin inside the iOS app', async () => {
    (Capacitor.isNativePlatform as jest.Mock).mockReturnValue(true)
    const {unmount} = renderHook(() => useKeepAwake(true))
    await flush()
    expect(KeepAwake.keepAwake).toHaveBeenCalled()
    expect(request).not.toHaveBeenCalled()

    unmount()
    await flush()
    expect(KeepAwake.allowSleep).toHaveBeenCalled()
  })
})

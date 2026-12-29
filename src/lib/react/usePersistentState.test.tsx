import {act, renderHook} from "@testing-library/react";
import {STORAGE_PREFIX, usePersistentState} from "@/lib/react/usePersistentState";

const DEFAULTS = {timerEnabled: false, timerMilliseconds: 10_000, majorEnabled: true}

describe('usePersistentState', () => {
  it('should return the default when nothing is stored', () => {
    const {result} = renderHook(() => usePersistentState('settings', DEFAULTS))
    expect(result.current[0]).toEqual(DEFAULTS)
  })

  it('should load stored values merged over the defaults', () => {
    localStorage.setItem(`${STORAGE_PREFIX}settings`, JSON.stringify({timerEnabled: true}))
    const {result} = renderHook(() => usePersistentState('settings', DEFAULTS))
    expect(result.current[0]).toEqual({...DEFAULTS, timerEnabled: true})
  })

  it('should drop stored fields whose type no longer matches the default', () => {
    localStorage.setItem(`${STORAGE_PREFIX}settings`, JSON.stringify({timerMilliseconds: 'soon', majorEnabled: false}))
    const {result} = renderHook(() => usePersistentState('settings', DEFAULTS))
    expect(result.current[0]).toEqual({...DEFAULTS, majorEnabled: false})
  })

  it('should drop stored fields the defaults no longer have', () => {
    localStorage.setItem(`${STORAGE_PREFIX}settings`, JSON.stringify({removedSetting: true}))
    const {result} = renderHook(() => usePersistentState('settings', DEFAULTS))
    expect(result.current[0]).toEqual(DEFAULTS)
  })

  it('should fall back to the default when storage holds invalid JSON', () => {
    localStorage.setItem(`${STORAGE_PREFIX}settings`, '{not json')
    const {result} = renderHook(() => usePersistentState('settings', DEFAULTS))
    expect(result.current[0]).toEqual(DEFAULTS)
  })

  it('should store updates', () => {
    const {result} = renderHook(() => usePersistentState('settings', DEFAULTS))
    act(() => result.current[1]({...DEFAULTS, timerEnabled: true}))

    expect(result.current[0].timerEnabled).toBe(true)
    expect(JSON.parse(localStorage.getItem(`${STORAGE_PREFIX}settings`)!!)).toEqual({...DEFAULTS, timerEnabled: true})
  })

  it('should persist primitive values', () => {
    const {result, unmount} = renderHook(() => usePersistentState('instrument', 'electric_grand_piano'))
    act(() => result.current[1]('marimba'))
    unmount()

    const {result: reloaded} = renderHook(() => usePersistentState('instrument', 'electric_grand_piano'))
    expect(reloaded.current[0]).toBe('marimba')
  })

  it('should keep working when storage throws', () => {
    const setItem = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    const {result} = renderHook(() => usePersistentState('instrument', 'electric_grand_piano'))
    act(() => result.current[1]('marimba'))

    expect(result.current[0]).toBe('marimba')
    setItem.mockRestore()
  })
})

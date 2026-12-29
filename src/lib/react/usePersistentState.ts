'use client'

import {useCallback, useLayoutEffect, useState} from 'react'

export const STORAGE_PREFIX = 'flashchords:'

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** Accepts only what the default's shape allows. Objects keep the default's keys,
 * taking a stored field only when its type matches, so settings added or retyped
 * in later versions fall back to their defaults instead of breaking the page */
function sanitize<T>(stored: unknown, fallback: T): T {
  if (isRecord(fallback)) {
    if (!isRecord(stored)) return fallback
    const merged: Record<string, unknown> = {...fallback}
    for (const key of Object.keys(fallback)) {
      if (key in stored && typeof stored[key] === typeof fallback[key]) merged[key] = stored[key]
    }
    return merged as T
  }
  return typeof stored === typeof fallback ? stored as T : fallback
}

/** Reads a stored value outright, for callers outside render such as async callbacks */
export function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key)
    return raw === null ? fallback : sanitize(JSON.parse(raw), fallback)
  } catch {
    return fallback
  }
}

export function saveStored<T>(key: string, value: T) {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value))
  } catch {
    // Private browsing or a full quota: the setting still applies for this session
  }
}

// useLayoutEffect warns during server rendering, where there is no storage anyway
const useClientLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : () => {
}

/**
 * useState that survives reloads via localStorage. The first render always uses
 * the default so server-rendered markup matches the client; the stored value is
 * applied in a layout effect, before the browser paints.
 */
export function usePersistentState<T>(key: string, defaultValue: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(defaultValue)

  useClientLayoutEffect(() => {
    setValue(loadStored(key, defaultValue))
    // The default is only a fallback for the initial load, so it is not a dependency
  }, [key])

  const update = useCallback((next: T) => {
    setValue(next)
    saveStored(key, next)
  }, [key])

  return [value, update]
}

import { useSyncExternalStore } from 'react'

const QUERY = '(prefers-color-scheme: dark)'

function subscribe(callback) {
  const media = window.matchMedia(QUERY)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}

function getSnapshot() {
  return window.matchMedia(QUERY).matches ? 'dark' : 'light'
}

export function useColorScheme() {
  return useSyncExternalStore(subscribe, getSnapshot)
}
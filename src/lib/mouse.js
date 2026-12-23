// Is there a real mouse (or trackpad)? The site's own cursor and scroll rail are only for that;
// on touch screens the browser's own ways stay.

import { useSyncExternalStore } from 'react'

const query = window.matchMedia('(hover: hover) and (pointer: fine)')
const subscribe = (cb) => {
  query.addEventListener('change', cb)
  return () => query.removeEventListener('change', cb)
}
export const useMouse = () => useSyncExternalStore(subscribe, () => query.matches, () => false)

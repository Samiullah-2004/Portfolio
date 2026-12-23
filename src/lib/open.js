// Has the opening lifted? Content that makes an entrance waits for this.
import { useSyncExternalStore } from 'react'

const listeners = new Set()
let open = false

export const isOpen = () => open
/** `lock` (the opening only): nothing behind it can be clicked or tabbed to. A page change must not
 *  do that, or the pressed link would lose the keyboard's focus. */
export const setOpen = (next, lock = false) => {
  open = next
  document.documentElement.dataset.open = String(next)
  const page = document.getElementById('root')
  if (page) page.inert = !next && lock
  listeners.forEach((l) => l())
}
const subscribe = (cb) => {
  listeners.add(cb)
  return () => listeners.delete(cb)
}
export const useOpen = () => useSyncExternalStore(subscribe, isOpen)

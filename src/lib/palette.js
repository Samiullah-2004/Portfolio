// Lets any button open the search window (components/CommandPalette.jsx).
const listeners = new Set()
export const openPalette = () => listeners.forEach((l) => l())
export const onOpenPalette = (cb) => {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

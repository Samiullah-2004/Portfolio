import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { addSlot, isWallOff, onWallOff, spinGlobe, updateSlot } from '../lib/wall'

/**
 * Reserves a place in the page for the 3D tiles. While this element is the one being looked at,
 * the tiles fly here and take the given shape:
 *   wave    moving cloth of tiles         layers  five floors, `active` slides out
 *   panel   shows `image` on the tiles    globe   the Earth, draggable
 *   word    spells `text`
 * `front`: draw the tiles above the page content (for sticky slots that text scrolls under).
 */
const WallSlot = ({ mode, image, text, active, tilt, front = false, label, className = '', children }) => {
  const ref = useRef(null)
  const slot = useRef(null)
  const noWall = useSyncExternalStore(onWallOff, isWallOff)

  useLayoutEffect(() => {
    slot.current = { el: ref.current, mode, opts: { image, text, active, tilt, front } }
    return addSlot(slot.current)
    // registered once per mount; changes go through updateSlot below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    updateSlot(slot.current, mode, { image, text, active, tilt, front })
  }, [mode, image, text, active, tilt, front])

  // Drag the globe to turn it (sideways only, so the page still scrolls)
  const drag = (e) => {
    if (mode !== 'globe') return
    let x = e.clientX
    const move = (ev) => {
      spinGlobe(ev.clientX - x)
      x = ev.clientX
    }
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  return (
    <div
      ref={ref}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label || children ? undefined : true}
      onPointerDown={drag}
      className={`${mode === 'globe' ? 'cursor-grab touch-pan-y active:cursor-grabbing' : ''} ${className}`}
    >
      {noWall &&
        (image ? (
          <img src={image} alt="" className="cut h-full w-full border border-line object-contain object-center" />
        ) : (
          <div className={`tile-pattern ${{ globe: 'aspect-square h-full w-full rounded-full', wave: 'absolute inset-0 [mask-image:linear-gradient(transparent,black_45%)] sideways:top-[68px] sideways:[mask-image:linear-gradient(100deg,transparent_28%,black_72%)] lg:top-[76px] lg:[mask-image:linear-gradient(100deg,transparent_28%,black_72%)]' }[mode] ?? 'cut h-full w-full'}`} />
        ))}
      {children}
    </div>
  )
}

export default WallSlot

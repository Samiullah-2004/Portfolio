import { useEffect } from 'react'
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { useReducedMotion } from '../lib/motion'

/**
 * A screenshot as a projected pane: it leans towards the pointer, and a new picture is written
 * over the old one by a line of light.
 */
const Hologram = ({ image, label, className = '' }) => {
  const calm = useReducedMotion()
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const x = useSpring(px, { stiffness: 90, damping: 18 })
  const y = useSpring(py, { stiffness: 90, damping: 18 })
  const rotateY = useTransform(x, [-1, 1], [-9, 9])
  const rotateX = useTransform(y, [-1, 1], [6, -6])

  useEffect(() => {
    if (calm) return
    const move = (e) => {
      if (e.pointerType === 'touch') return
      px.set((e.clientX / window.innerWidth) * 2 - 1)
      py.set((e.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [calm, px, py])

  return (
    <div className={`[perspective:1400px] ${className}`}>
      <motion.div role="img" aria-label={label} style={calm ? undefined : { rotateX, rotateY }} className="holo-pane">
        <AnimatePresence initial={false}>
          <motion.img
            key={image}
            src={image}
            alt=""
            initial={{ clipPath: 'inset(0 0 100% 0)' }}
            animate={{ clipPath: 'inset(0 0 0% 0)' }}
            exit={{ opacity: 0.999, transition: { duration: 0.75 } }}
            transition={{ duration: calm ? 0 : 0.7, ease: [0.6, 0, 0.2, 1] }}
          />
        </AnimatePresence>
        {!calm && <span key={image} className="holo-line" />}
      </motion.div>
    </div>
  )
}

export default Hologram

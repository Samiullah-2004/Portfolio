import { Moon, Sun } from 'lucide-react'
import { setReducedMotion, useReducedMotion } from '../lib/motion'
import { setTheme, useTheme } from '../lib/theme'

export const ThemeButton = ({ className = '' }) => {
  const night = useTheme() === 'night'
  const Icon = night ? Sun : Moon
  return (
    <button
      type="button"
      onClick={() => setTheme(night ? 'day' : 'night')}
      aria-label={night ? 'Switch to light' : 'Switch to dark'}
      title={night ? 'Switch to light' : 'Switch to dark'}
      className={`grid h-11 w-11 place-items-center text-ink transition-colors hover:text-lapis ${className}`}
    >
      <Icon className="h-5 w-5" />
    </button>
  )
}

/** On/off switch for the site's animations. The choice is remembered. */
export const MotionToggle = ({ className = '' }) => {
  const reduced = useReducedMotion()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!reduced}
      onClick={() => setReducedMotion(!reduced)}
      className={`inline-flex min-h-11 items-center gap-3 text-[15px] text-soft transition-colors hover:text-ink ${className}`}
    >
      <span className={`relative h-6 w-11 rounded-full transition-colors duration-300 ${reduced ? 'bg-line' : 'bg-[#0f42cf]'}`}>
        <span className={`star absolute top-[3px] h-[18px] w-[18px] transition-all duration-300 ${reduced ? 'left-[3px] bg-soft' : 'left-[23px] rotate-45 bg-saffron'}`} />
      </span>
      Animations {reduced ? 'off' : 'on'}
    </button>
  )
}

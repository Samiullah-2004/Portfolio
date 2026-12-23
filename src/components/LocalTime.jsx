import { useLahoreTime } from '../hooks/useLahoreTime'

/** The time in Lahore, kept in step with the minute, marked like the city on the globe. */
const LocalTime = ({ className = '', ...rest }) => {
  const time = useLahoreTime()
  return (
    <p className={`flex items-center gap-3 text-[1.05rem] ${className}`} {...rest}>
      <span aria-hidden="true" className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-glow/50">
        <span className="h-1.5 w-1.5 rounded-full bg-glow" />
      </span>
      <span>
        It's <time className="font-semibold tabular-nums text-ink">{time}</time> in Lahore right now
      </span>
    </p>
  )
}

export default LocalTime

import { useEffect, useState } from 'react'

const ZONE = 'Asia/Karachi'

const timeFmt = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hour: 'numeric', minute: '2-digit', hour12: true })
const hourFmt = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hour: 'numeric', hourCycle: 'h23' })

const read = () => {
  const now = new Date()
  const parts = timeFmt.formatToParts(now)
  const get = (type) => parts.find((p) => p.type === type)?.value ?? ''
  const hour = Number(hourFmt.format(now))
  return {
    hm: [get('hour'), get('minute')],
    period: get('dayPeriod'),
    iso: now.toISOString(),
    daytime: hour >= 8 && hour < 22,
  }
}

/** The time in Lahore, kept in step with the minute. The star is saffron by day. */
const LocalTime = ({ className = '', ...rest }) => {
  const [t, setT] = useState(read)

  useEffect(() => {
    let timer = 0
    const schedule = () => {
      setT(read())
      timer = setTimeout(schedule, 60_000 - (Date.now() % 60_000) + 50)
    }
    timer = setTimeout(schedule, 60_000 - (Date.now() % 60_000) + 50)
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      clearTimeout(timer)
      schedule()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  const label = `Local time in Lahore, Pakistan: ${t.hm[0]}:${t.hm[1]} ${t.period}`

  return (
    <p className={`flex items-center gap-3 text-[1.05rem] ${className}`} {...rest}>
      <span className={`star h-4 w-4 ${t.daytime ? 'bg-saffron' : 'bg-[#0f42cf]'}`} />
      <span className="sr-only">{label}</span>
      <span aria-hidden="true">
        It's{' '}
        <time dateTime={t.iso} className="font-semibold tabular-nums">
          {t.hm[0]}:{t.hm[1]} {t.period}
        </time>{' '}
        in Lahore right now
      </span>
    </p>
  )
}

export default LocalTime

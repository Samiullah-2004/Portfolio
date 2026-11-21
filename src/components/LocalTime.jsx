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

/**
 * LocalTime — "Lahore, PK · 11:42 PM", the owner's local time (Asia/Karachi via Intl),
 * re-synced on every minute boundary and whenever the tab becomes visible again.
 * The dot is neon during Lahore daytime and dims at night; the colon ticks softly
 * (a CSS animation, which calm mode switches off).
 */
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
    <span
      className={`inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-[12px] text-[#cfcfcf] backdrop-blur-md sm:text-[13px] ${className}`}
      title="Local time in Lahore (PKT, UTC+5)"
      {...rest}
    >
      <span aria-hidden="true" className="relative flex h-2 w-2 items-center justify-center">
        <span className={`h-2 w-2 rounded-full transition-colors duration-700 ${t.daytime ? 'bg-neon' : 'bg-white/35'}`} />
        <span className={`hero-clock-ring absolute inset-[-3px] rounded-full border ${t.daytime ? 'border-neon/40' : 'border-white/20'}`} />
      </span>
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className="whitespace-nowrap">
        Lahore, PK <span className="mx-1 text-white/25">·</span>
        <time dateTime={t.iso} className="tabular-nums text-white">
          {t.hm[0]}
          <span className="hero-clock-colon">:</span>
          {t.hm[1]} <span className="text-muted">{t.period}</span>
        </time>
      </span>
    </span>
  )
}

export default LocalTime

import { useEffect, useState } from 'react'

const TZ = 'Asia/Karachi'
const fmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})
const dayFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short' })

const read = () => {
  const d = new Date()
  const p = Object.fromEntries(fmt.formatToParts(d).map((x) => [x.type, x.value]))
  return { h: Number(p.hour) % 24, m: Number(p.minute), s: Number(p.second), day: dayFmt.format(d) }
}
const pad = (n) => String(n).padStart(2, '0')

/**
 * Live local time in Lahore (Asia/Karachi), ticking once a second on the second boundary.
 * Lives in its own component so only the clock re-renders, never the footer.
 */
const LocalClock = () => {
  const [t, setT] = useState(read)

  useEffect(() => {
    let timer = 0
    const tick = () => {
      setT(read())
      timer = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 8)
    }
    timer = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 8)
    return () => window.clearTimeout(timer)
  }, [])

  const secDeg = t.s * 6
  const minDeg = t.m * 6 + t.s * 0.1
  const hourDeg = (t.h % 12) * 30 + t.m * 0.5
  const label = `${pad(t.h)}:${pad(t.m)}:${pad(t.s)}`

  return (
    <div className="flex items-center gap-4">
      {/* Analog dial */}
      <div aria-hidden="true" className="relative h-14 w-14 shrink-0 rounded-full border border-white/15 bg-white/[0.03]">
        {[0, 90, 180, 270].map((a) => (
          <span
            key={a}
            className="absolute left-1/2 top-1/2 h-[5px] w-px origin-center bg-white/40"
            style={{ transform: `translate(-50%, -50%) rotate(${a}deg) translateY(-22px)` }}
          />
        ))}
        <span
          className="absolute bottom-1/2 left-1/2 h-[14px] w-[2px] origin-bottom rounded-full bg-white"
          style={{ transform: `translateX(-50%) rotate(${hourDeg}deg)` }}
        />
        <span
          className="absolute bottom-1/2 left-1/2 h-[20px] w-[1.5px] origin-bottom rounded-full bg-soft"
          style={{ transform: `translateX(-50%) rotate(${minDeg}deg)` }}
        />
        <span
          className="absolute bottom-1/2 left-1/2 h-[23px] w-px origin-bottom bg-neon"
          style={{ transform: `translateX(-50%) rotate(${secDeg}deg)` }}
        />
        <span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-neon" />
      </div>

      <div>
        <p className="font-anton text-[30px] leading-none tracking-tight text-white tabular-nums">
          <time dateTime={label} aria-label={`${pad(t.h)}:${pad(t.m)} in Lahore`}>
            {pad(t.h)}
            <span className="mx-[0.08em] text-muted">:</span>
            {pad(t.m)}
            <span className="mx-[0.08em] text-muted">:</span>
            <span className="text-neon">{pad(t.s)}</span>
          </time>
        </p>
        <p className="mt-1.5 text-[12px] uppercase tracking-[0.16em] text-muted">
          {t.day} · GMT+5
        </p>
      </div>
    </div>
  )
}

export default LocalClock

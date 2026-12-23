import { useEffect, useState } from 'react'

const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Karachi', hour: 'numeric', minute: '2-digit', hour12: true })
const read = () => fmt.format(new Date())

/** "3:05 PM" in Lahore, in step with the minute. */
export function useLahoreTime() {
  const [time, setTime] = useState(read)
  useEffect(() => {
    let timer = 0
    const next = () => {
      setTime(read())
      timer = setTimeout(next, 60_000 - (Date.now() % 60_000) + 50)
    }
    next()
    const seen = () => {
      if (document.hidden) return
      clearTimeout(timer)
      next()
    }
    document.addEventListener('visibilitychange', seen)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', seen)
    }
  }, [])
  return time
}

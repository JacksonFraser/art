import { useEffect, useState } from 'react'

const MINUTE = 60 * 1000
const DAY = 24 * 60 * MINUTE

/** The last day, second by second. Earlier than that the date will do. */
export function Countdown({ until }: { until: number }) {
  // Empty on the server, whose clock is not the reader's.
  const [now, setNow] = useState<number>()
  useEffect(() => {
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  if (now === undefined || until - now > DAY) return null
  if (until <= now) return <p className="text-lg font-medium">Ending now…</p>

  const seconds = Math.ceil((until - now) / 1000)
  const [h, m, s] = [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ].map((part) => String(part).padStart(2, '0'))
  return (
    <p className="text-lg font-medium tabular-nums">
      {h}:{m}:{s} left
    </p>
  )
}

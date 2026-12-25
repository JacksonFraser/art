import { useEffect, useState } from 'react'
import { Typography } from '#/ui'

const DAY = 24 * 60 * 60 * 1000

/** Time left, second by second. More than a day off, the date will do. */
export function Countdown({
  until,
  to = '',
  over,
}: {
  until: number
  /** What there's time left for, such as ` to pay`. */
  to?: string
  /** What to say once it has run out. */
  over: string
}) {
  // Empty on the server, whose clock is not the reader's.
  const [now, setNow] = useState<number>()
  useEffect(() => {
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  if (now === undefined || until - now > DAY) return null

  const seconds = Math.ceil((until - now) / 1000)
  const [h, m, s] = [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
  const two = (part: number) => String(part).padStart(2, '0')
  return (
    <Typography variant="h3" component="p" sx={{ fontVariantNumeric: 'tabular-nums' }}>
      {seconds <= 0
        ? over
        : `${h ? `${h}:${two(m)}` : m}:${two(s)} left${to}`}
    </Typography>
  )
}

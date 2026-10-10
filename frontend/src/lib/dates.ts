/*
 * The API sends dates as "2026-10-08" and date-times as "2026-10-08T12:04:35", already in Asia/Kolkata and
 * without a zone. Format the parts as they are, so the browser's own timezone can't shift the day.
 */

function parts(value: string) {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number)
  return { y: y ?? 1970, m: m ?? 1, d: d ?? 1 }
}

/** "8 Oct 2026" */
export function formatDate(value: string) {
  const { y, m, d } = parts(value)
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

/** "8 Oct" */
export function formatShortDate(value: string) {
  const { y, m, d } = parts(value)
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

/** The date `days` after `value`, as "2026-10-15". */
export function addDays(value: string, days: number) {
  const { y, m, d } = parts(value)
  const date = new Date(y, m - 1, d + days)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** "Friday, 9 October" */
export function formatLongDate(value: string) {
  const { y, m, d } = parts(value)
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })
}

/** Today in the app timezone (Asia/Kolkata), as "2026-10-09": "today" means the same day as the API's. */
export function todayInAppZone(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now)
}

/** "Today", "Yesterday" or "8 Oct 2026" for an API date. */
export function relativeDay(value: string, today = todayInAppZone()) {
  const day = value.slice(0, 10)
  if (day === today) return 'Today'
  if (day === addDays(today, -1)) return 'Yesterday'
  return formatDate(day)
}

/** "8 min" (rounded), "< 1 min", or null when unknown. */
export function formatDuration(seconds: number | null) {
  if (seconds === null) return null
  if (seconds < 60) return '< 1 min'
  return `${Math.round(seconds / 60)} min`
}

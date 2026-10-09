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

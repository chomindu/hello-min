import type { Hours } from './schema.ts'

function parts(now: Date, timeZone: string): Record<string, string> {
  const format = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  return Object.fromEntries(format.formatToParts(now).map(p => [p.type, p.value]))
}

export function localDate(now: Date, timeZone: string): string {
  const p = parts(now, timeZone)
  return `${p.year}-${p.month}-${p.day}`
}

export function localTime(now: Date, timeZone: string): string {
  const p = parts(now, timeZone)
  return `${p.hour}:${p.minute}`
}

/** HH:mm 시각이 영업시간 안인지. 닫는 시각이 이르면 자정을 넘긴 것으로 본다. */
export function covers(open: string, close: string, at: string): boolean {
  if (open === close) return true
  return open < close ? at >= open && at < close : at >= open || at < close
}

/** HH:mm 시각에 여는지. null은 영업 여부를 모른다는 뜻이다. */
export function openAt(hours: Hours, at: string): boolean | null {
  if (hours.type === 'always') return true
  if (hours.type !== 'daily') return null
  return covers(hours.open, hours.close, at)
}
export const isOpen = (hours: Hours, now: Date, timeZone: string): boolean | null => openAt(hours, localTime(now, timeZone))

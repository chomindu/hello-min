import type { Board } from './flights.ts'

export type Flight = Board['rows'][number]
const fields = [
  ['status','운항 상태'], ['updated','변경/예상 시각'], ['terminal','터미널'],
  ['gate','탑승구'], ['carousel','수하물 벨트'],
] as const

// The screen discards both boards when airport, date, direction or query changes.
export function changes(old: Board, next: Board) {
  if (old.rows.length !== 1 || next.rows.length !== 1 || Date.parse(next.checkedAt) <= Date.parse(old.checkedAt)) return []
  const a = old.rows[0], b = next.rows[0]
  if (!a.city || a.city !== b.city || a.flight !== b.flight || a.scheduled !== b.scheduled ||
      a.operatingFlight !== b.operatingFlight || a.airline !== b.airline) return []
  return fields.flatMap(([key, label]) => (a[key] || '') === (b[key] || '') ? [] :
    [label + ' ' + (a[key] || '미제공') + ' → ' + (b[key] || '미제공')])
}

export function minutesUntil(when: string, today: string, now: string) {
  return (Date.parse(when.replace(' ', 'T') + 'Z') - Date.parse(today + 'T' + now + 'Z')) / 60000
}

function minutes(clock: string) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(clock)
  return match ? Number(match[1]) * 60 + Number(match[2]) : null
}

// Compare evening arrivals only. A post-midnight last train belongs to the following day.
export function lastTrain(arrival: string, last: string) {
  const a = minutes(arrival), b = minutes(last)
  if (a === null || b === null || a < 18 * 60 || (b >= 4 * 60 && b < 18 * 60)) return null
  const gap = b + (b < 240 ? 1440 : 0) - a
  return gap <= 0 ? 'late' : gap <= 60 ? 'tight' : 'check'
}

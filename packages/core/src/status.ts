import type { Checked } from './schema.ts'

export type Shown = 'verified' | 'stale' | 'draft' | 'unverified' | 'absent'

export function shownStatus(item: Checked, maxDays: 90 | 180, today: string): Shown {
  if (item.status !== 'verified') return item.status
  const days = (Date.parse(today) - Date.parse(item.checkedAt ?? '1970-01-01')) / 86_400_000
  return days > maxDays ? 'stale' : 'verified'
}

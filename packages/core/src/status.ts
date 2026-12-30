import type { Checked } from './schema.ts'

export type Shown = 'verified' | 'stale' | 'draft' | 'unverified' | 'absent'

/** 확인 중인 곳은 이름밖에 보여줄 것이 없어, 이름이 같으면 구별되지 않는다. 처음 것 하나로 묶고 몇 곳인지 적는다. */
export function mergeUnknown<T extends Checked>(items: T[], nameOf: (item: T) => string): (T & { count?: number })[] {
  const merged = new Map<string, T & { count?: number }>()
  const out: (T & { count?: number })[] = []
  for (const item of items) {
    const name = nameOf(item)
    const first = item.status === 'unverified' ? merged.get(name) : undefined
    if (first) { first.count = (first.count ?? 1) + 1; continue }
    const copy = { ...item }
    if (item.status === 'unverified') merged.set(name, copy)
    out.push(copy)
  }
  return out
}

export function shownStatus(item: Checked, maxDays: 90 | 180, today: string): Shown {
  if (item.status !== 'verified') return item.status
  const days = (Date.parse(today) - Date.parse(item.checkedAt ?? '1970-01-01')) / 86_400_000
  return days > maxDays ? 'stale' : 'verified'
}

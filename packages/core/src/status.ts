import type { Checked } from './schema.ts'

export type Shown = 'verified' | 'stale' | 'draft' | 'unverified' | 'absent'

type Counted = { places?: number }

/** 항목 하나가 여러 곳을 나타내기도 하므로, 항목 수가 아니라 실제 곳 수를 센다. */
export const countPlaces = (items: Counted[]): number => items.reduce((n, x) => n + (x.places ?? 1), 0)

/** 확인 중인 곳은 이름밖에 보여줄 것이 없어, 이름이 같으면 구별되지 않는다. 처음 것 하나로 묶고 모두 몇 곳인지 적는다. */
export function mergeUnknown<T extends Checked & Counted>(items: T[], nameOf: (item: T) => string): (T & Counted)[] {
  const merged = new Map<string, T & Counted>()
  const out: (T & Counted)[] = []
  for (const item of items) {
    const name = nameOf(item)
    const first = item.status === 'unverified' ? merged.get(name) : undefined
    if (first) { first.places = countPlaces([first, item]); continue }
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

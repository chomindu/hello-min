import type { Checked } from '../../packages/core/src/schema.ts'

type Item = Checked & { id: string }
/** 사람이 확인했는데 새 자료에서 초안으로 돌아갔거나 없어진 것. */
export const lostChecks = <T extends Item>(old: T[], list: T[]): T[] => old.filter(x => x.status === 'verified' && list.find(n => n.id === x.id)?.status !== 'verified')
const sorted = (v: unknown): unknown => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1).map(([k, x]) => [k, sorted(x)])) : v

/** 새로 받은 자료로 바꾸되, 내용이 같으면 사람이 확인한 상태를 지킨다. isAuto가 아닌 것은 직접 넣은 것이라 그대로 둔다. */
export function mergeChecked<T extends Item>(old: T[], next: T[], isAuto: (id: string) => boolean, ignore: string[] = []): { list: T[]; added: string[]; changed: string[]; removed: string[] } {
  const skip = new Set(['status', 'checkedAt', ...ignore])
  const content = (x: T) => JSON.stringify(sorted(Object.fromEntries(Object.entries(x).filter(([k]) => !skip.has(k)))))
  const before = new Map(old.map(x => [x.id, x]))
  const out = { added: [] as string[], changed: [] as string[], removed: old.filter(x => isAuto(x.id) && !next.some(n => n.id === x.id)).map(x => x.id) }
  const fresh = next.toSorted((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true })).map(x => {
    const was = before.get(x.id)
    if (!was) out.added.push(x.id)
    else if (content(was) === content(x)) return { ...x, status: was.status }
    else out.changed.push(x.id)
    return x
  })
  return { list: [...old.filter(x => !isAuto(x.id)), ...fresh], ...out }
}

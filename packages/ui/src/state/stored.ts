import { useCallback, useSyncExternalStore } from 'react'
import { usePlatform } from '../platform.tsx'
import type { Platform } from '../platform.tsx'

type Storage = Platform['storage']
type Entry = { ids: string[] | null; listeners: Set<() => void> }
const EMPTY: string[] = []
/** 같은 목록을 쓰는 화면 조각들이 한 값을 함께 본다. 따로 들고 있으면 나중에 저장한 쪽이 앞의 것을 지운다. */
const stores = new WeakMap<Storage, Map<string, Entry>>()

const parse = (raw: string | null): string[] => {
  try { const v = JSON.parse(raw ?? '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : [] } catch { return [] }
}

function entryFor(storage: Storage, key: string): Entry {
  const lists = stores.get(storage) ?? new Map<string, Entry>()
  stores.set(storage, lists)
  const entry = lists.get(key) ?? { ids: null, listeners: new Set() }
  lists.set(key, entry)
  return entry
}

function update(entry: Entry, ids: string[]) {
  entry.ids = ids
  entry.listeners.forEach(notify => notify())
}

/** 휴대폰에만 저장하는 id 목록. 준비 체크와 즐겨찾기에 쓴다. */
export function useStoredList(key: string): [string[], (id: string, on: boolean) => void] {
  const { storage } = usePlatform()
  const entry = entryFor(storage, key)
  const subscribe = useCallback((notify: () => void) => {
    entry.listeners.add(notify)
    if (entry.ids === null && entry.listeners.size === 1)
      storage.get(key).catch(() => null).then(raw => { if (entry.ids === null) update(entry, parse(raw)) })
    return () => { entry.listeners.delete(notify) }
  }, [entry, key, storage])
  const ids = useSyncExternalStore(subscribe, () => entry.ids, () => null)
  const set = (id: string, on: boolean) => {
    if (!entry.ids) return
    update(entry, on ? [...new Set([...entry.ids, id])] : entry.ids.filter(x => x !== id))
    storage.set(key, JSON.stringify(entry.ids)).catch(() => {}) // 저장이 막혀도 이번 이용에는 지장이 없다
  }
  return [ids ?? EMPTY, set]
}

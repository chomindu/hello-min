import { useEffect, useState } from 'react'
import { usePlatform } from '../platform.tsx'

const parse = (raw: string | null): string[] => {
  try { const v = JSON.parse(raw ?? '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : [] } catch { return [] }
}

/** 휴대폰에만 저장하는 id 목록. 준비 체크와 즐겨찾기에 쓴다. */
export function useStoredList(key: string): [string[], (id: string, on: boolean) => void] {
  const { storage } = usePlatform()
  const [state, setState] = useState<{ key: string; ids: string[] }>({ key: '', ids: [] })
  useEffect(() => {
    let current = true
    storage.get(key).catch(() => null).then(raw => { if (current) setState({ key, ids: parse(raw) }) })
    return () => { current = false }
  }, [key, storage])
  const ready = state.key === key
  const set = (id: string, on: boolean) => {
    if (!ready) return
    const ids = on ? [...new Set([...state.ids, id])] : state.ids.filter(x => x !== id)
    setState({ key, ids })
    storage.set(key, JSON.stringify(ids)).catch(() => {}) // 저장이 막혀도 이번 이용에는 지장이 없다
  }
  return [ready ? state.ids : [], set]
}

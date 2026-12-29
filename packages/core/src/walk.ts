import type { Walk } from './schema.ts'

/** 이곳까지 걷는 시간을 출발하는 곳마다 돌려준다. 시간표에 없으면 짐작하지 않고 비운다. */
export function walkTo(walk: Walk | undefined, to: string): { name: string; minutes: number }[] {
  if (!walk || walk.status === 'unverified' || walk.status === 'absent') return []
  return walk.from.flatMap(f => Object.entries(f.minutes).filter(([place]) => place === to).map(([, minutes]) => ({ name: f.name, minutes })))
}

/** 걸리는 시간이 같은 곳끼리 묶어 가까운 순서로 놓는다. */
export function walkGroups(minutes: Record<string, number>): { minutes: number; places: string[] }[] {
  const entries = Object.entries(minutes)
  return [...new Set(Object.values(minutes))].sort((a, b) => a - b).map(m => ({ minutes: m, places: entries.filter(([, x]) => x === m).map(([place]) => place) }))
}

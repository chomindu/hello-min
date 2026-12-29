import type { Direction } from './schema.ts'

export const SIDES = { left: '왼쪽', right: '오른쪽', front: '정면', back: '뒤쪽' } as const

export function directionFor(directions: Direction[], exitId: string | null, targetId: string): Direction | null {
  return directions.find(d => d.exitId === exitId && d.targetId === targetId) ?? null
}

export function directionText(d: Direction): string {
  return [`출구에서 ${SIDES[d.side]}`, d.floorMove, d.distanceM && `약 ${d.distanceM}m`].filter(Boolean).join(', ')
}

/** 일반구역 먼저, 그 안에서 거리, 출구와 같은 층, 원래 순서. */
export function sortNearest<T extends { id: string; floor?: string; area: 'public' | 'airside' }>(
  items: T[], directions: Direction[], exit: { id: string; floor: string } | null): T[] {
  const rank = (i: T) => [
    i.area === 'public' ? 0 : 1,
    directionFor(directions, exit?.id ?? null, i.id)?.distanceM ?? Number.MAX_SAFE_INTEGER,
    exit && i.floor === exit.floor ? 0 : 1,
  ]
  return items.map(i => ({ i, r: rank(i) })).sort((a, b) => a.r[0] - b.r[0] || a.r[1] - b.r[1] || a.r[2] - b.r[2]).map(x => x.i)
}

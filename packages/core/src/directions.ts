import type { Area, Checked, Direction, Terminal } from './schema.ts'

export const SIDES = { left: '왼쪽', right: '오른쪽', front: '정면', back: '뒤쪽' } as const

export function directionFor(directions: Direction[], exitId: string | null, targetId: string): Direction | null {
  return directions.find(d => d.exitId === exitId && d.targetId === targetId) ?? null
}

export function directionText(d: Direction): string {
  return [`출구에서 ${SIDES[d.side]}`, d.floorMove, d.distanceM && `약 ${d.distanceM}m`].filter(Boolean).join(', ')
}

type Place = Checked & { id: string; terminalId: string; floor?: string; area: Area; door?: number; nearExit?: string }
const known = (x: Checked) => x.status === 'verified' || x.status === 'draft'

/** 출입구 번호 순서로 왼쪽, 정면, 오른쪽을 정한다. 출구와 같은 층의 누구나 가는 곳만 계산하고, 거리는 만들지 않는다. 출구 부근이라고만 알려진 곳은 다른 출구에서 본 왼쪽과 오른쪽만 정한다. */
export function doorDirections(terminals: Terminal[], places: Place[]): Direction[] {
  return terminals.flatMap(({ id, exits, doorMap }) => !doorMap || !known(doorMap) ? [] : places.flatMap(p => {
    const door = p.door ?? doorMap.spans[p.nearExit ?? '']?.[0]
    if (p.terminalId !== id || door === undefined || p.area !== 'public' || !known(p)) return []
    return exits.filter(e => doorMap.spans[e.id] && e.floor === p.floor && (p.door !== undefined || e.id !== p.nearExit)).map(e => {
      const [low, high] = doorMap.spans[e.id]
      const side = door >= low && door <= high ? 'front' : (door < low) === (doorMap.lowSide === 'left') ? 'left' : 'right'
      const status = doorMap.status === 'verified' && p.status === 'verified' ? 'verified' : 'draft'
      return { status, sourceUrl: doorMap.sourceUrl, checkedAt: doorMap.checkedAt, ...(doorMap.sourcePage ? { sourcePage: doorMap.sourcePage } : {}), exitId: e.id, targetId: p.id, side }
    })
  }))
}

/** 일반구역 먼저, 그 안에서 거리, 출구와 같은 층, 원래 순서. */
export function sortNearest<T extends { id: string; floor?: string; area: Area }>(
  items: T[], directions: Direction[], exit: { id: string; floor: string } | null): T[] {
  const rank = (i: T) => [
    i.area === 'public' ? 0 : 1,
    directionFor(directions, exit?.id ?? null, i.id)?.distanceM ?? Number.MAX_SAFE_INTEGER,
    exit && i.floor === exit.floor ? 0 : 1,
  ]
  return items.map(i => ({ i, r: rank(i) })).sort((a, b) => a.r[0] - b.r[0] || a.r[1] - b.r[1] || a.r[2] - b.r[2]).map(x => x.i)
}

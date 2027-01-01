import type { Area, Checked, Direction, Terminal } from './schema.ts'

export const SIDES = { left: '왼쪽', right: '오른쪽', front: '정면', back: '뒤쪽' } as const

export function directionFor(directions: Direction[], exitId: string | null, targetId: string): Direction | null {
  return directions.find(d => d.exitId === exitId && d.targetId === targetId) ?? null
}

// 검토 목록에서는 초안도 찾지만 여행객에게는 확인된 방향만 사용한다.
export function verifiedDirection(directions: Direction[], exitId: string | null, targetId: string): Direction | null {
  const d = directionFor(directions, exitId, targetId)
  return d?.status === 'verified' ? d : null
}

/** nearest: 여러 곳을 하나로 묶어 적은 항목. 방향은 그 가운데 가장 가까운 곳의 것이다. */
export function directionText(d: Direction, nearest = false): string {
  return [`${nearest ? '가장 가까운 곳은 ' : ''}출구에서 ${SIDES[d.side]}`, d.floorMove, d.distanceM && `약 ${d.distanceM}m`].filter(Boolean).join(', ')
}

type Span = [number, number]
type Place = Checked & { id: string; terminalId: string; floor?: string; area: Area; door?: number | Span; nearExit?: string }
const known = (x: Checked) => x.status === 'verified' || x.status === 'draft'

/** 출입구 번호 순서로 왼쪽, 정면, 오른쪽을 정한다. 출구와 같은 층의 누구나 가는 곳만 계산하고, 거리는 만들지 않는다. 출구 부근이라고만 알려진 곳은 다른 출구에서 본 왼쪽과 오른쪽만 정한다. */
export function doorDirections(terminals: Terminal[], places: Place[]): Direction[] {
  return terminals.flatMap(({ id, exits, doorMap }) => !doorMap || !known(doorMap) ? [] : places.flatMap(p => {
    const doors: Span | undefined = typeof p.door === 'number' ? [p.door, p.door] : p.door ?? doorMap.spans[p.nearExit ?? '']
    if (p.terminalId !== id || !doors || p.area !== 'public' || !known(p)) return []
    return exits.flatMap(e => {
      const front = doorMap.spans[e.id]
      const side = front && e.floor === p.floor && (p.door !== undefined || e.id !== p.nearExit) && sideOf(doors, front, doorMap.lowSide)
      if (!side) return []
      const status = doorMap.status === 'verified' && p.status === 'verified' ? 'verified' : 'draft'
      return { status, sourceUrl: doorMap.sourceUrl, checkedAt: doorMap.checkedAt, ...(doorMap.sourcePage ? { sourcePage: doorMap.sourcePage } : {}), exitId: e.id, targetId: p.id, side }
    })
  }))
}

/** 출구 바로 앞 출입구(front)에서 본 쪽. 여러 출입구 앞에 걸친 곳이 바로 앞에서 한쪽으로만 뻗어 있으면 어느 쪽인지 말하지 않는다. */
function sideOf([from, to]: Span, [low, high]: Span, lowSide: 'left' | 'right') {
  if (to < low) return lowSide
  if (from > high) return lowSide === 'left' ? 'right' : 'left'
  return (from >= low && to <= high) || (from <= low && to >= high) ? 'front' : null
}

/** 일반구역 먼저, 그 안에서 거리, 출구와 같은 층, 원래 순서. */
export function sortNearest<T extends { id: string; floor?: string; area: Area }>(
  items: T[], directions: Direction[], exit: { id: string; floor: string } | null): T[] {
  const rank = (i: T) => [
    i.area === 'public' ? 0 : 1,
    verifiedDirection(directions, exit?.id ?? null, i.id)?.distanceM ?? Number.MAX_SAFE_INTEGER,
    exit && i.floor === exit.floor ? 0 : 1,
  ]
  return items.map(i => ({ i, r: rank(i) })).sort((a, b) => a.r[0] - b.r[0] || a.r[1] - b.r[1] || a.r[2] - b.r[2]).map(x => x.i)
}

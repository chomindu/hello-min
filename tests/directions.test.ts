import { directionFor, directionText, sortNearest } from '../packages/core/src/directions.ts'
import type { Direction } from '../packages/core/src/schema.ts'
const d = { status: 'verified', sourceUrl: 'https://example.com', checkedAt: '2026-12-01', targetId: 'x' } as const
const dirs: Direction[] = [{ ...d, exitId: 'N', side: 'right', floorMove: '에스컬레이터로 3층' }, { ...d, exitId: 'S', side: 'left', distanceM: 50 }]
test('출구마다 방향이 다르다', () => {
  expect(directionText(directionFor(dirs, 'N', 'x')!)).toBe('출구에서 오른쪽, 에스컬레이터로 3층')
  expect(directionText(directionFor(dirs, 'S', 'x')!)).toBe('출구에서 왼쪽, 약 50m')
})
test('출구를 안 골랐거나 정보가 없으면 null', () => {
  expect(directionFor(dirs, null, 'x')).toBeNull(); expect(directionFor(dirs, 'N', 'y')).toBeNull()
})
test('일반구역, 거리, 같은 층 순', () => {
  const items = [{ id: 'air', floor: '1층', area: 'airside' }, { id: 'up', floor: '2층', area: 'public' },
    { id: 'same', floor: '1층', area: 'public' }, { id: 'x', floor: '2층', area: 'public' }] as const
  expect(sortNearest([...items], dirs, { id: 'S', floor: '1층' }).map(i => i.id)).toEqual(['x', 'same', 'up', 'air'])
})

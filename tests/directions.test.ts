import { directionFor, directionText, doorDirections, sortNearest } from '../packages/core/src/directions.ts'
import type { Direction, Terminal } from '../packages/core/src/schema.ts'
const d = { status: 'verified', sourceUrl: 'https://example.com', checkedAt: '2026-12-01', targetId: 'x' } as const
const dirs: Direction[] = [{ ...d, exitId: 'N', side: 'right', floorMove: '에스컬레이터로 3층' }, { ...d, exitId: 'S', side: 'left', distanceM: 50 }]
test('출구마다 방향이 다르다', () => {
  expect(directionText(directionFor(dirs, 'N', 'x')!)).toBe('출구에서 오른쪽, 에스컬레이터로 3층')
  expect(directionText(directionFor(dirs, 'S', 'x')!)).toBe('출구에서 왼쪽, 약 50m')
})
test('여러 곳을 나타내면 가장 가까운 곳의 방향이라고 말한다', () => expect(directionText(dirs[1], true)).toBe('가장 가까운 곳은 출구에서 왼쪽, 약 50m'))
test('출구를 안 골랐거나 정보가 없으면 null', () => {
  expect(directionFor(dirs, null, 'x')).toBeNull(); expect(directionFor(dirs, 'N', 'y')).toBeNull()
})
test('일반구역, 거리, 같은 층 순', () => {
  const items = [{ id: 'air', floor: '1층', area: 'airside' }, { id: 'up', floor: '2층', area: 'public' },
    { id: 'same', floor: '1층', area: 'public' }, { id: 'x', floor: '2층', area: 'public' }] as const
  expect(sortNearest([...items], dirs, { id: 'S', floor: '1층' }).map(i => i.id)).toEqual(['x', 'same', 'up', 'air'])
})

const ok = { status: 'verified', sourceUrl: 'https://example.com/map', checkedAt: '2026-12-29' } as const
type DoorMap = NonNullable<Terminal['doorMap']>
const from = (doorMap: DoorMap, patch: object, door: number | [number, number] = 1) => doorDirections(
  [{ id: 'T1', name: '제1터미널', handlesArrivals: true, survey: {}, doorMap, exits: ['B', 'E'].map(id => ({ id, name: id, floor: '1층' })) }],
  [{ ...d, id: 'x', terminalId: 'T1', floor: '1층', area: 'public', door, ...patch }])
const sides = (doorMap: DoorMap, door: number | [number, number]) => Object.fromEntries(from(doorMap, {}, door).map(x => [x.exitId, x.side]))
const map: DoorMap = { ...ok, lowSide: 'left', spans: { B: [3, 4], E: [11, 12] } }

test.each([['B', 1, 'left'], ['B', 4, 'front'], ['B', 9, 'right'], ['E', 9, 'left'], ['E', 12, 'front'], ['E', 14, 'right']] as const)(
  '%s 출구에서 %i번 출입구는 %s', (exit, door, side) => expect(sides(map, door)[exit]).toBe(side))
// 여러 출입구 앞에 걸친 곳(버스 정류장 구역). 바로 앞을 다 덮으면 정면, 한쪽으로만 걸치면 어느 쪽인지 말하지 않는다.
test.each([['B', [5, 7], 'right'], ['B', [1, 2], 'left'], ['B', [3, 5], 'front'], ['B', [2, 4], 'front'], ['B', [4, 7], undefined], ['E', [4, 7], 'left'], ['E', [8, 11], undefined], ['E', [12, 14], undefined], ['E', [13, 14], 'right']] as const)(
  '%s 출구에서 %j번 출입구에 걸친 곳은 %s', (exit, [low, high], side) => expect(sides(map, [low, high])[exit]).toBe(side))
test('어느 출구 부근이라고만 적힌 곳은 그 출구에서 정면이라고 하지 않고, 다른 출구에서만 왼쪽과 오른쪽을 말한다', () => {
  const near = (exit: string) => Object.fromEntries(from(map, { nearExit: exit, door: undefined }).map(x => [x.exitId, x.side]))
  expect(near('B')).toEqual({ E: 'left' }); expect(near('E')).toEqual({ B: 'right' }); expect(near('Z')).toEqual({})
})
test('큰 번호가 왼쪽인 터미널은 반대로 나온다', () => expect(sides({ ...map, lowSide: 'right' }, 9).B).toBe('left'))
test('배치도에 없는 출구의 방향은 만들지 않는다', () => expect(sides({ ...map, spans: { B: [3, 4] } }, 9)).toEqual({ B: 'right' }))
test('다른 층, 보안구역, 확인 중인 곳은 출입구 번호가 있어도 방향을 만들지 않는다', () => {
  for (const patch of [{ floor: '3층' }, { floor: undefined }, { area: 'airside' }, { status: 'unverified' }, { door: undefined }]) expect(from(map, patch)).toEqual([])
  expect(from({ ...map, status: 'unverified' }, {})).toEqual([])
})
test('배치도와 시설이 모두 확인됐을 때만 확인된 방향이다', () => {
  expect(from(map, {})[0]).toEqual({ ...ok, exitId: 'B', targetId: 'x', side: 'left' })
  expect(from({ ...map, status: 'draft' }, {})[0].status).toBe('draft')
  expect(from(map, { status: 'draft' })[0].status).toBe('draft')
})

import { minutesToLast, nightPlaces, parseTime, ridesAt, servicesAt } from '../packages/core/src/arrive.ts'
import type { Route } from '../packages/core/src/schema.ts'
import { detail } from './fixtures/content.ts'

const [rail, bus] = detail.routes
const night = (first: string, last: string, id = 'n1'): Route => ({ ...bus, id, kind: 'nightbus', first, last })

test.each([['23:30', '23:30'], ['2330', '23:30'], ['9:05', '09:05'], ['905', '09:05'], ['24:10', '00:10'], ['23시 30분', '23:30'], ['7시', '07:00'], ['7', '07:00']])('시각 %s을 %s로 읽는다', (text, at) => expect(parseTime(text)).toBe(at))
test.each(['', '25:00', '12:60', '밤', '123456'])('시각이 아닌 "%s"는 추측하지 않는다', text => expect(parseTime(text)).toBeNull())

test('그 시각에 연 곳, 닫은 곳, 모르는 곳을 나눈다', () => {
  const at = (time: string) => servicesAt(detail.facilities, 'T1', time).find(s => s.category === 'exchange')!
  expect([at('12:00').open.map(f => f.id), at('12:00').closed.length]).toEqual([['ex1'], 0])
  expect([at('23:30').open.length, at('23:30').closed.map(f => f.id)]).toEqual([0, ['ex1']])
})
test('보안구역 시설은 도착 계획에 넣지 않는다', () => {
  const inside = detail.facilities.map(f => ({ ...f, area: 'airside' as const }))
  expect(servicesAt(inside, 'T1', '12:00').every(s => !s.open.length && !s.closed.length && !s.unknown.length)).toBe(true)
})

test('첫차와 막차 사이면 다니는 노선, 밖이면 기다리는 노선, 시각이 없으면 모르는 노선이다', () => {
  const ids = (time: string) => { const r = ridesAt(detail.routes, 'T1', time); return [r.running, r.waiting, r.unknown].map(l => l.map(x => x.id)) }
  expect(ids('12:00')).toEqual([['r1'], [], ['r2', 'r3']])
  expect(ids('02:00')).toEqual([[], ['r1'], ['r2', 'r3']])
  expect(ids('23:30')[0]).toEqual(['r1'])
})
test('자정을 넘기는 막차와 심야버스', () => {
  const late = { ...rail, last: '00:20' }
  expect(ridesAt([late], 'T1', '00:10').running).toHaveLength(1); expect(ridesAt([late], 'T1', '00:30').waiting).toHaveLength(1)
  expect(ridesAt([night('00:05', '02:20')], 'T1', '01:00').running).toHaveLength(1); expect(ridesAt([night('00:05', '02:20')], 'T1', '12:00').waiting).toHaveLength(1)
})
test('하루 한 번뿐인 차는 떠나기 두 시간 전부터만 탈 수 있다고 본다', () => {
  const once = [night('01:20', '01:20')]
  expect(ridesAt(once, 'T1', '00:10').running).toHaveLength(1); expect(ridesAt(once, 'T1', '01:20').running).toHaveLength(1)
  expect(ridesAt(once, 'T1', '01:30').waiting).toHaveLength(1); expect(ridesAt(once, 'T1', '12:00').waiting).toHaveLength(1)
})
test('터미널마다 막차가 다르면 그 터미널 시각을 쓴다', () => {
  const split = { ...rail, boardings: [{ ...rail.boardings[0], first: '05:00', last: '22:00' }] }
  expect(ridesAt([split], 'T1', '23:00').waiting).toHaveLength(1); expect(ridesAt([split], 'T2', '23:00').running).toHaveLength(1)
})
test('막차까지 남은 시간', () => {
  expect(minutesToLast(rail, 'T1', '22:50')).toBe(40); expect(minutesToLast({ ...rail, last: '00:20' }, 'T1', '23:50')).toBe(30); expect(minutesToLast(bus, 'T1', '12:00')).toBeNull()
})
test('막차 시각에 설명이 붙어 있어도 읽는다', () => expect(minutesToLast({ ...rail, last: '23:09(이후 보통열차)' }, 'T1', '23:00')).toBe(9))
test('없다고 확인된 노선은 뺀다', () => expect(Object.values(ridesAt([{ ...rail, status: 'absent' }], 'T1', '12:00')).flat()).toEqual([]))
test('밤을 보낼 곳은 로비에서 24시간 여는 곳만 알려 준다', () => expect(nightPlaces(detail.facilities, 'T1').map(f => f.id)).toEqual(['conv1']))

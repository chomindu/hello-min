import { searchAirports, searchDetail } from '../packages/core/src/search.ts'
import { content, detail } from './fixtures/content.ts'
test.each(['KE', 'ke', 'ＫＥ', 'ke 723', '대한항공', 'korean air'])('항공사 %s', q =>
  expect(searchDetail(detail, q)[0]).toMatchObject({ type: 'airline', id: 'KE' }))
test('숫자는 확인된 탑승구 구역에서만 나온다', () => {
  expect(searchDetail(detail, '12').some(h => h.type === 'gate')).toBe(true)
  expect(searchDetail(detail, '99').some(h => h.type === 'gate')).toBe(false)
})
test('빈 검색어는 결과가 없다', () => expect(searchDetail(detail, '  ')).toEqual([]))
test('시설 분류, 시설 이름, 노선, 정류장을 찾는다', () => {
  expect(searchDetail(detail, '환전')[0]).toMatchObject({ type: 'category', id: 'exchange', to: '/facility?category=exchange' })
  expect(searchDetail(detail, '시험은행')[0]).toMatchObject({ type: 'facility', id: 'ex1' })
  expect(searchDetail(detail, '試験空港線')[0]).toMatchObject({ type: 'route', id: 'r1', to: '/transit/route?id=r1' })
  expect(searchDetail(detail, '중간역').find(h => h.type === 'stop')).toMatchObject({ to: `/transit?q=${encodeURIComponent('중간역')}` })
})
test('공항 안 정류장은 가는 방법으로 권하지 않는다', () => expect(searchDetail(detail, '테스트공항역').filter(h => h.type === 'stop')).toEqual([]))
test('같은 정류장은 한 번만 나온다', () => expect(searchDetail(detail, '종점역').filter(h => h.type === 'stop')).toHaveLength(1))
test('국제선 공항이 먼저', () => {
  const [a] = content.airports
  const list = [{ ...a, id: 'D', international: false }, a]
  expect(searchAirports(list, '테스트')[0].international).toBe(true)
  expect(searchAirports(list, 'tst').length).toBe(2)
  expect(searchAirports(list, '')).toHaveLength(2)
})
test.each(['옛대한', 'OZ', 'oz 101'])('합쳐지거나 이름이 바뀐 항공사를 옛 이름과 코드로 찾는다: %s', q => {
  const renamed = { ...detail, airlines: detail.airlines.map(a => a.id === 'KE' ? { ...a, formerly: ['옛대한항공', 'OZ'] } : a) }
  expect(searchDetail(renamed, q)[0]).toMatchObject({ type: 'airline', id: 'KE' })
})

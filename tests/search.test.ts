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
test('별칭으로 공항을 찾고 국제선, 국내선, 정기편 없음 순으로 놓는다', () => {
  expect(searchAirports(content.airports, '옛기본').map(a => a.id)).toEqual(['TBS'])
  expect(searchAirports([...content.airports].reverse(), '').map(a => a.service)).toEqual(['international', 'international', 'domestic', 'none'])
  expect(searchAirports(content.airports, 'tst').map(a => a.id)).toEqual(['TST'])
})
test('같은 묶음에서는 자세한 안내가 있는 공항이 먼저', () => {
  const [a] = content.airports
  expect(searchAirports([{ ...a, id: 'A', hasDetail: false }, a], '').map(x => x.id)).toEqual(['TST', 'A'])
})
test.each(['옛대한', 'OZ', 'oz 101'])('합쳐지거나 이름이 바뀐 항공사를 옛 이름과 코드로 찾는다: %s', q => {
  const renamed = { ...detail, airlines: detail.airlines.map(a => a.id === 'KE' ? { ...a, formerly: ['옛대한항공', 'OZ'] } : a) }
  expect(searchDetail(renamed, q)[0]).toMatchObject({ type: 'airline', id: 'KE' })
})

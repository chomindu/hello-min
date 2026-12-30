import { searchAirports, searchDetail } from '../packages/core/src/search.ts'
import type { Facility } from '../packages/core/src/schema.ts'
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

const withFacilities = (extra: Facility[]) => ({ ...detail, facilities: [...extra, ...detail.facilities] })
const repeat = (name: string, category: Facility['category'], n: number, patch: Partial<Facility> = {}): Facility[] =>
  Array.from({ length: n }, (_, i) => ({ ...detail.facilities[0], id: `${name}${i}`, name, category, ...patch }))
test('같은 이름의 시설은 한 줄로 묶여 다른 결과를 밀어내지 않는다', () => {
  const hits = searchDetail(withFacilities(repeat('시험환전소', 'exchange', 30)), '시험')
  expect(hits.filter(h => h.type === 'facility' && h.label.startsWith('시험환전소'))).toEqual([expect.objectContaining({ label: '시험환전소 30곳', count: 30 })])
  expect(hits.some(h => h.id === 'ex1')).toBe(true)
})
test('검색 결과도 항목 수가 아니라 실제 곳 수를 적는다', () => {
  const label = (list: Facility[]) => searchDetail(withFacilities(list), '여러곳환전').filter(h => h.type === 'facility').map(h => [h.label, h.count])
  expect(label(repeat('여러곳환전', 'exchange', 1, { places: 4 }))).toEqual([['여러곳환전 4곳', 4]])
  expect(label([...repeat('여러곳환전', 'exchange', 1, { places: 4 }), { ...detail.facilities[0], id: 'one', name: '여러곳환전' }])).toEqual([['여러곳환전 5곳', 5]])
})
test('다른 터미널의 시설은 터미널 이름을 붙이고 그 터미널로 연결한다', () => {
  const two = withFacilities([...repeat('둘째환전', 'exchange', 2, { terminalId: 'T2' }), ...repeat('둘째환전 본점', 'exchange', 1)])
  const [mine, other] = searchDetail(two, '둘째환전', { terminalId: 'T1' })
  expect(mine).toMatchObject({ label: '둘째환전 본점', to: '/facility?category=exchange' })
  expect(other).toMatchObject({ label: '둘째환전 2곳 (제2터미널)', to: '/facility?category=exchange&terminal=T2' })
})
test('결과 개수를 정할 수 있다', () => {
  const many = withFacilities(Array.from({ length: 30 }, (_, i) => repeat(`가게${i}`, 'shop', 1)[0]))
  expect(searchDetail(many, '가게')).toHaveLength(20); expect(searchDetail(many, '가게', { limit: Infinity })).toHaveLength(30)
})

test('보안구역 음식점은 그 구역이 열린 화면으로 연결하고, 로비의 같은 가게와 묶지 않는다', () => {
  const food = detail.facilities.find(f => f.id === 'food1')!
  const both = withFacilities([{ ...food, id: 'lobby', name: '두곳식당' }, { ...food, id: 'inside', name: '두곳식당', area: 'airside' }, { ...food, id: 'far', name: '두곳식당', area: 'airside', terminalId: 'T2' }])
  expect(searchDetail(both, '두곳식당', { terminalId: 'T1' }).map(h => [h.label, h.to])).toEqual([
    ['두곳식당', '/food'], ['두곳식당 (출국 심사 후)', '/food?area=airside'], ['두곳식당 (제2터미널, 출국 심사 후)', '/food?terminal=T2&area=airside']])
})
test.each([['KE', ['KE', 'XX', 'UO']], ['ke 723', ['KE', 'XX']]])('코드가 맞는 항공사가 이름에 같은 글자가 든 항공사보다 먼저다: %s', (q, expected) => {
  const ke = detail.airlines.find(a => a.id === 'KE')!
  const express = { ...ke, id: 'UO', code: 'UO', nameKo: '홍콩익스프레스', nameEn: 'HK Express' }
  const old = { ...ke, id: 'XX', code: 'XX', nameKo: '바뀐항공', nameEn: 'Renamed', formerly: ['KE'] }
  expect(searchDetail({ ...detail, airlines: [express, old, ke] }, q).filter(h => h.type === 'airline').map(h => h.id)).toEqual(expected)
})

import { doorDirections } from '../packages/core/src/directions.ts'
import { reviewAirport, reviewAirports, reviewCountry, reviewPhrases } from '../scripts/review-list.ts'
import { content, detail } from './fixtures/content.ts'

const draft = { status: 'draft' as const, sourceUrl: 'https://example.com/a', checkedAt: '2026-12-29' }
const [first, ...rest] = detail.facilities
const airport = { ...detail, facilities: [{ ...first, ...draft }, { ...rest[0], status: 'unverified' as const }, ...rest.slice(1)] }

test('첫 화면만 연결하는 출처는 어느 메뉴인지 함께 적는다', () => {
  const [first] = airport.facilities
  expect(reviewAirport({ ...airport, facilities: [{ ...first, ...draft, sourcePage: '교통·주차 > 렌터카' }] }, '테스트공항')).toContain('[출처](https://example.com/a) 교통·주차 > 렌터카')
})
test('초안만 확인란과 출처가 있는 표에 넣고 개수를 맨 위에 적는다', () => {
  const md = reviewAirport(airport, '테스트공항')
  expect(md).toMatch(/초안 1개/)
  expect(md).toContain('시험은행 환전소'); expect(md).toContain('[출처](https://example.com/a)'); expect(md).toContain('☐')
  expect(md).not.toContain('시험편의점')
  expect(md.indexOf('초안 1개')).toBeLessThan(md.indexOf('시험은행 환전소'))
})
test('위치를 모르는 분류를 터미널마다 적는다', () => {
  const md = reviewAirport({ ...airport, terminals: airport.terminals.map(t => ({ ...t, survey: { pharmacy: 'unknown' as const, exchange: 'present' as const } })) }, '테스트공항')
  expect(md).toMatch(/제1터미널: .*약국/)
  expect(md).not.toMatch(/제1터미널: .*환전/)
})
test('표를 깨뜨리는 글자를 막는다', () => {
  const md = reviewAirport({ ...airport, facilities: [{ ...first, ...draft, name: '가|나\n다' }] }, '테스트공항')
  expect(md).toContain('가\\|나 다')
})
test('나라 자료와 검수할 문장도 목록으로 만든다', () => {
  const c = { ...content, guides: content.guides.map((g, i) => i === 0 ? { ...g, ...draft, countryId: 'JP' as const, title: '확인할 안내' } : g) }
  expect(reviewCountry(c, 'JP')).toContain('확인할 안내')
  expect(reviewPhrases(c)).toContain('걸어서 갈 수 있나요?')
  expect(reviewPhrases(c)).not.toContain('왼쪽이에요')
})
test('공항 기본 정보를 나라별 표로 만들고 비어 있는 것을 맨 위에 센다', () => {
  const [a, ...others] = content.airports.map(x => ({ ...x, ...draft, phone: '1', transitSummary: '버스' }))
  const md = reviewAirports({ ...content, airports: [{ ...a, phone: undefined, transitSummary: undefined }, ...others] })
  expect(md).toMatch(/초안 4곳, 전화가 없는 곳 1곳, 시내 교통이 없는 곳 1곳/)
  expect(md).toContain('## 일본'); expect(md).toContain('## 홍콩')
  expect(md).toMatch(/\| 테스트공항 \| TST \| 국제선 \| 운영 \|.*\[출처\]\(https:\/\/example\.com\/a\) \| ☐ \|/)
  expect(md).toMatch(/\| 중단공항 \| — \| 정기 여객편 없음 \| 중단: /)
})
test('출입구 번호로 계산한 방향은 줄마다 세지 않고 배치도 표 하나로 보여준다', () => {
  const terminals = detail.terminals.map((t, i) => i === 0 ? { ...t, doorMap: { ...draft, lowSide: 'left' as const, spans: { N: [1, 2] as [number, number] } } } : t)
  const facilities = [{ ...first, ...draft, id: 'new1', door: 9 }, ...detail.facilities]
  const directions = [...detail.directions, ...doorDirections(terminals, facilities)]
  const md = reviewAirport({ ...detail, terminals, facilities, directions }, '테스트공항')
  expect(md).toMatch(/초안 2개/)
  expect(md).toMatch(/## 출입구 배치도[\s\S]*\| 제1터미널 \| 북쪽 출구 \| 1–2 \| 왼쪽 \|/)
  expect(md).toMatch(/시험은행 환전소 \| .*9번 출입구.* \| 배치도로 계산 \|/)
})

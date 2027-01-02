import { doorDirections } from '../packages/core/src/directions.ts'
import { buildData, readAll } from '../scripts/build-data.ts'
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
test('여러 곳을 나타내는 항목은 곳 수도 확인하게 한다', () => {
  expect(reviewAirport({ ...airport, facilities: [{ ...first, ...draft, places: 4 }] }, '테스트공항')).toContain('곳 수: 4')
})
test('여러 곳을 나타내는 항목의 방향은 가장 가까운 곳의 방향으로 적는다', () => {
  expect(reviewAirport({ ...airport, facilities: [{ ...first, ...draft, places: 4 }] }, '테스트공항')).toContain('북쪽 출구: 가장 가까운 곳은 출구에서 오른쪽')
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
test('여러 출입구 앞에 걸친 곳은 번호를 범위로 적는다', () => {
  const facilities = [{ ...first, ...draft, id: 'new1', door: [4, 7] as [number, number] }, ...detail.facilities]
  expect(reviewAirport({ ...detail, facilities }, '테스트공항')).toMatch(/시험은행 환전소 \| .*4–7번 출입구/)
})

/** 화면에 글로 나오는 값만 모은다. 번호와 고르는 값은 뺀다. */
const HIDDEN = new Set(['id', 'status', 'checkedAt', 'sourceUrl', 'countryId', 'category', 'terminalId', 'terminalIds', 'area', 'kind', 'kinds', 'serves', 'cards', 'reverse', 'reservation', 'section', 'topic', 'flow', 'when', 'level', 'sector', 'available',
  'cost', 'side', 'exitId', 'nearExit', 'targetId', 'type', 'foodCourtId', 'facilityIds', 'dialogueId', 'phraseId', 'diet', 'korean', 'airlineId', 'use', 'method', 'carrier', 'flights', 'goodFor', 'iphone', 'android', 'possible', 'notApplicable', 'base', 'ink', 'accents', 'shape', 'stores', 'cabin', 'checkedBag', 'services', 'aliases', 'boardings'])
const texts = (v: unknown): string[] => typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(texts) : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => HIDDEN.has(k) ? [] : texts(x)) : []
const real = buildData(readAll(), 'preview')
const plain = (t: string) => t.replace(/\s*\n\s*/g, ' ').replaceAll('|', '\\|')
test.each(real.details.map(d => [d.airportId, d] as const))('%s: 확인하면 공개될 글이 확인 목록에 모두 있다', (id, d) => {
  const md = reviewAirport(d, id)
  const items = [...d.facilities, ...d.counters, ...d.gates, ...d.gates.flatMap(g => g.walk ? [{ ...g.walk, id: g.id }] : []), ...d.terminals.flatMap(t => t.counterWalk ? [{ ...t.counterWalk, id: t.id }] : []), ...d.routes, ...d.routes.flatMap(r => r.fare ? [{ ...r.fare, id: r.id }] : []), ...d.routes.flatMap(r => r.boardings), ...d.airlines.map(a => ({ ...a, status: a.purchase.status }))].filter(x => x.status === 'draft')
  if (id === 'FUK') expect(items).toHaveLength(0)
  else expect(items.length).toBeGreaterThan(0)
  expect(items.flatMap(x => texts(x).filter(t => !md.includes(plain(t))).map(t => `${x.id}: ${t}`))).toEqual([])
})
test.each(['KR', 'JP', 'HK', null] as const)('나라 %s: 확인하면 공개될 글이 확인 목록에 모두 있다', id => {
  const md = reviewCountry(real.content, id), { guides, prep, carry, diseases, cards } = real.content
  const items = [...guides, ...prep, ...carry, ...diseases, ...cards].filter(x => x.countryId === id && x.status === 'draft')
  expect(items.flatMap(x => texts(x).filter(t => !md.includes(plain(t))).map(t => `${x.id}: ${t}`))).toEqual([])
})
test('고르는 값도 말로 풀어서 보여준다', () => {
  const [route] = detail.routes
  const facilities = [{ ...detail.facilities.find(f => f.id === 'food1')!, ...draft }, { ...detail.facilities.find(f => f.id === 'info1')!, ...draft }]
  const gates = [{ ...detail.gates[0], ...draft }]
  const md = reviewAirport({ ...detail, facilities, gates, routes: [{ ...route, ...draft, caution: '심야 할증 20%', boardings: route.boardings.map(b => ({ ...b, ...draft, description: '기둥 옆' })) }] }, '테스트공항')
  for (const text of ['일식', '포장', '마지막 주문', '통역기', '예약 없이 탐', '반대 순서', '심야 할증 20%', '셔틀', '되돌아올 수 없음', '국제선·국내선', '기둥 옆', '급행']) expect(md, text).toContain(text)
})
test('교통카드에 해당 없다고 적은 줄도 말로 풀어서 확인 목록에 나온다', () => {
  const [card] = content.cards
  const cards = [{ ...card, ...draft, buy: { ...card.buy, deposit: undefined }, notApplicable: ['deposit' as const, 'shop' as const] }]
  expect(reviewCountry({ ...content, cards }, 'JP')).toContain('해당 없는 줄: 보증금, 가게에서 쓰기')
})
test('교통카드의 소개, 모습, 순서도 확인 목록에 나오고 그림 색은 나오지 않는다', () => {
  const [card] = content.cards
  const looks = [{ name: '어른용', words: { center: '가운데 글자', topRight: '小' }, base: '#123456', ink: '#FFFFFF', shape: 'ring' as const, accents: ['#ABCDEF'], note: '남색 바탕입니다' }]
  const cards = [{ ...card, ...draft, intro: '한 줄 소개', looks, balance: ['발매기에서 봅니다'], shop: ['이름을 말합니다'], stores: 'charge' as const, buy: { ...card.buy, steps: ['한국어를 누릅니다'] } }]
  const md = reviewCountry({ ...content, cards }, 'JP')
  for (const text of ['소개: 한 줄 소개', '가운데 글자', '小', '남색 바탕입니다', '남은 돈 보기: 발매기에서 봅니다', '가게에서 쓰기: 이름을 말합니다', '순서: 한국어를 누릅니다', '공항 편의점: 충전']) expect(md, text).toContain(text)
  expect(md).not.toMatch(/#123456|#ABCDEF|ring/)
})
test('걷는 시간은 숫자까지 모두 확인 목록에 나온다', () => {
  const walk = (name: string, minutes: Record<string, number>) => ({ ...draft, asOf: '2019-07-11', note: '재는 기준 시험', from: [{ name, minutes }] })
  const gates = [{ ...detail.gates[0], walk: walk('2번 출국장', { 1: 7, 2: 7, 5: 6 }) }]
  const terminals = detail.terminals.map((t, i) => i === 0 ? { ...t, counterWalk: walk('시험공항역', { A: 16, B: 10 }) } : t)
  const md = reviewAirport({ ...detail, gates, terminals }, '테스트공항')
  expect(md).toMatch(/초안 2개/)
  expect(md).toMatch(/## 걷는 시간[\s\S]*\| 제1터미널 북쪽 탑승동 탑승구 \| 2번 출국장 \| 6분: 5 \/ 7분: 1, 2 \| 재는 기준 시험 \| 2019-07-11 \| \[출처\]/)
  expect(md).toMatch(/\| 제1터미널 체크인 카운터 \| 시험공항역 \| 10분: B \/ 16분: A \| 재는 기준 시험 \| 2019-07-11 \|/)
})
test('노선 전체 요금은 요금 자체의 출처와 함께 확인 목록에 나온다', () => {
  const fare = { ...draft, sourceUrl: 'https://example.com/fare', text: '어른 1,500엔(전 구간 요금)' }
  const md = reviewAirport({ ...detail, routes: detail.routes.map((r, i) => i === 0 ? { ...r, fare } : r) }, '테스트공항')
  expect(md).toMatch(/초안 1개/)
  expect(md).toMatch(/## 대중교통 요금[\s\S]*어른 1,500엔\(전 구간 요금\) \| \[출처\]\(https:\/\/example\.com\/fare\) \| ☐/)
})
test('장소를 확인했어도 방향이 초안이면 방향만 따로 적는다', () => {
  const at = (targetId: string) => ({ ...detail, directions: detail.directions.map(x => x.targetId === targetId ? { ...x, ...draft } : x) })
  expect(reviewAirport(at('r1.t1'), '테스트공항')).toMatch(/## 확인한 곳의 방향[^]*\| 시험공항선 \| 제1터미널, 2층, 1번 승강장 \| 북쪽 출구: [^|]+ \| \[출처\]\(https:\/\/example\.com\/a\) \| ☐ \|/)
  expect(reviewAirport(at('ex1'), '테스트공항')).toMatch(/## 확인한 곳의 방향[^]*\| 시험은행 환전소 \|/)
  expect(reviewAirport(detail, '테스트공항')).not.toContain('확인한 곳의 방향')
})

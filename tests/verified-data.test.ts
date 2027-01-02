import { expect, test } from 'vitest'
import { readAll, readContent } from '../scripts/build-data.ts'
import type { AirportDetail } from '../packages/core/src/schema.ts'

const details = readAll().details as AirportDetail[]
const get = (id: string) => details.find(d => d.airportId === id)!
const drafts = (id: string) => get(id).facilities.filter(f => f.status === 'draft')

// 공식 페이지를 자동으로 열 수 없어 아직 맞춰 보지 못한 곳. 맞춰 본 뒤에 줄인다 (2027-01-01)
test('나리타 시설은 공식 자료끼리 층이 다른 도착면세점 말고는 모두 확인됨이다', () => expect(drafts('NRT').map(f => f.id)).toEqual(['NRT.dutyfree.fa-so-la_arrival_duty_free_t3']))
test('하네다에서 확인 전인 시설은 봇 확인이 뜨는 공항 지도와 열리지 않는 매장 페이지가 출처인 41곳뿐이다', () => {
  expect(drafts('HND').length).toBe(41)
  for (const f of drafts('HND')) expect(f.sourceUrl, f.id).toMatch(/platinumaps\.jp|matsukiyococokara-online\.com|jreast\.co\.jp/)
})
test('홍콩에서 확인 전인 시설은 봇 확인이 뜨는 쇼핑 페이지가 출처인 14곳뿐이다', () => {
  expect(drafts('HKG').length).toBe(14)
  for (const f of drafts('HKG')) expect(f.sourceUrl, f.id).toContain('/shop-dine/shopping/')
})
/** 날짜가 적힌 영업 시간을 1월 2일에 다시 맞춰 본 하네다 가게. */
const PASMO_PLACES = ['HND.card.keikyu-t1', 'HND.card.keikyu-t2', 'HND.card.keikyu-t3', 'NRT.card.keisei-t1', 'NRT.card.keisei-t2']
const RECHECKED = new Set(['HND.food.00400', 'HND.food.00028', 'HND.food.00501', 'HND.food.00065', 'HND.dutyfree.00593', ...PASMO_PLACES])
test.each(['NRT', 'HND', 'HKG'])('%s에서 확인됨으로 바꾼 시설은 맞춰 본 날짜와 출처가 있다', id => {
  for (const f of get(id).facilities.filter(f => f.status === 'verified')) { expect(f.checkedAt, f.id).toBe(RECHECKED.has(f.id) ? '2027-01-02' : '2027-01-01'); expect(f.sourceUrl, f.id).toBeTruthy() }
})
test('여행자용 PASMO를 파는 하네다와 나리타의 다섯 곳이 공식 안내와 같다', () => {
  const card = readContent().cards.find((c: { id: string }) => c.id === 'PASMO-TOUR')
  expect(card?.buy.facilityIds).toEqual(PASMO_PLACES)
  const at = (id: string) => get(id.slice(0, 3)).facilities.find(f => f.id === id)!
  for (const id of PASMO_PLACES) expect(at(id), id).toMatchObject({ category: 'card', area: 'public', status: 'verified', terminalId: id.slice(-2).toUpperCase() })
  // 공식 자료끼리 하네다 제1·제2터미널 게이큐선의 층이 달라 층을 적지 않는다
  for (const t of ['t1', 't2']) { expect(at(`HND.card.keikyu-${t}`).floor).toBeUndefined(); expect(at(`HND.card.keikyu-${t}`).description).toMatch(/개찰구 밖.*발매기.*신용카드.*1,000엔.*10,000엔/) }
  expect(at('HND.card.keikyu-t3')).toMatchObject({ floor: '2층', hours: { type: 'text', text: expect.stringMatching(/08:00–22:00/) } })
  for (const t of ['t1', 't2']) expect(at(`NRT.card.keisei-${t}`)).toMatchObject({ floor: '지하 1층', hours: { type: 'daily', open: '07:00', close: '21:00' }, description: expect.stringMatching(/2,000엔/) })
})
test('나리타와 하네다의 방향과 거리는 다시 재기 전까지 확인 전이다', () => { for (const id of ['NRT', 'HND']) expect(get(id).directions.every(x => x.status === 'draft'), id).toBe(true) })
test('하네다 탑승구는 층이 엇갈리는 140–149번 말고는 확인됨이다', () => expect(get('HND').gates.filter(g => g.status !== 'verified').map(g => g.from)).toEqual([140]))
test('하네다 유실물 채팅에 다른 공항의 응대 시간을 적지 않는다', () => { for (const t of ['t1', 't2', 't3']) expect(get('HND').facilities.find(f => f.id === `HND.lost.${t}`)!.description).toMatch(/채팅\(find chat\)으로도 물어볼 수 있습니다/) })
// 교통편과 항공사 (2027-01-01)
const open = (xs: { id: string; status: string }[]) => xs.filter(x => x.status !== 'verified').map(x => x.id)
test.each(['NRT', 'HND', 'HKG'])('%s의 교통편과 요금은 모두 공식 출처와 맞춰 보았다', id => {
  expect(open(get(id).routes)).toEqual([])
  for (const r of get(id).routes) if (r.fare) expect(r.fare.status, r.id).toBe('verified')
})
test('타는 곳에서 확인 전인 것은 공식 자료끼리 층이 다른 하네다 제1·제2터미널 게이큐선뿐이다', () => {
  for (const id of ['NRT', 'HKG']) expect(open(get(id).routes.flatMap(r => r.boardings)), id).toEqual([])
  expect(open(get('HND').routes.flatMap(r => r.boardings)).sort()).toEqual(['keikyu-tokyo', 'keikyu-yokohama', 'nrt-rail'].flatMap(r => [`HND.${r}.t1`, `HND.${r}.t2`]))
})
test.each(['NRT', 'HKG'])('%s의 항공사 터미널과 체크인 카운터는 모두 공식 출처와 맞춰 보았다', id => {
  expect(get(id).airlines.filter(a => a.purchase.status !== 'verified').map(a => a.code)).toEqual([]); expect(open(get(id).counters)).toEqual([])
})
test('하네다에서 확인 전인 항공사는 공항의 그날 출발 편에 없던 곳뿐이다', () => {
  expect(get('HND').airlines.filter(a => a.purchase.status !== 'verified').map(a => a.code).sort()).toEqual(['9C', 'BK', 'D7', 'GS', 'HA', 'HU', 'MF', 'MH', 'VA'])
})
test.each([['BC', 'T1'], ['7G', 'T1'], ['HD', 'T2'], ['6J', 'T2']])('하네다 국내선 항공사 %s은 %s을 쓴다', (code, t) => expect(get('HND').airlines.find(a => a.code === code)!.terminalIds).toEqual([t]))
test.each([['KE', 'T3', 'IJK'], ['JL', 'T3', 'FGHIK'], ['TW', 'T3', 'N'], ['NH', 'T2', 'PQR'], ['NH', 'T3', 'CDE'], ['MM', 'T3', 'C']])('하네다 %s의 %s 국제선 카운터는 %s 구역이다', (code, t, zones) => {
  const c = get('HND').counters.filter(c => c.airlineId === code && c.terminalId === t)
  expect(c.map(x => x.zone).sort().join('')).toBe(zones); for (const x of c) expect([x.status, x.floor]).toEqual(['verified', '3층'])
})
test('홍콩 캐세이퍼시픽은 E 구역도, 세부퍼시픽은 R 구역도 쓴다', () => {
  const z = (id: string) => get('HKG').counters.filter(c => c.airlineId === id).map(c => c.zone).sort().join('')
  expect([z('CX'), z('5J')]).toEqual(['ACDE', 'PR'])
})
test('나리타 저가버스 가운데 밤 요금이 다르다고 안내하는 것은 도쿄역 버스뿐이다', () => expect(get('NRT').routes.filter(r => r.id.startsWith('lcb') && /심야/.test(r.caution ?? '')).map(r => r.id)).toEqual(['lcb-tokyo']))
test.each(['NH', 'JL', 'MM'])('나리타 %s는 국내선 카운터가 1층이라고 알린다', id => expect(get('NRT').counters.find(c => c.airlineId === id)!.description).toMatch(/국내선은.*1층/))
test('하네다에서 나리타로 가는 공항버스 요금을 적는다', () => expect(get('HND').routes.find(r => r.id === 'bus-50')!.stops.at(-1)!.fare).toBe('3,600엔'))

// 나머지 다섯 공항: 공식 출처와 맞춰 본 것만 확인됨이고, 남은 것은 아래 목록과 같다 (2027-01-01)
const ids = (xs: { id: string; status: string }[], id: string) => open(xs).map(x => x.replace(`${id}.`, '')).sort()
const UNSURE = /보안검색 앞인지 뒤인지 아직 확인하지 못했습니다/
test('후쿠오카공항역 첫차 기준 소요 시간과 금요일 연장 운행을 구분한다', () => {
  const subway = get('FUK').routes.find(r => r.id === 'subway-kuko')!
  expect(subway.boardings[0]).toMatchObject({
    first: '05:43', last: '00:00', status: 'verified'
  })
  expect(subway.stops.slice(1).map(s => s.minutes?.all)).toEqual([3, 5, 7, 8, 11, 13, 15, 16, 18, 20, 22, 24])
  expect(subway.caution).toMatch(/평일 시간표.*금요일.*00:15.*00:35/)
})
test('후쿠오카공항 K13에서 출발하는 지하철 편도 보통 운임은 역별 어른·어린이 요금표와 같다', () => {
  const route = get('FUK').routes.find(r => r.id === 'subway-kuko')!
  expect(route.fare).toMatchObject({ status: 'verified', sourceUrl: 'https://subway.city.fukuoka.lg.jp/fare/pdf/renrakuA4Side.pdf' })
  expect(route.stops[0]).toMatchObject({ number: 'K13', terminalId: 'DOM', minutes: { all: 0 } })
  expect(route.stops[0].fare).toBeUndefined()
  const amounts = [[210, 110], [260, 130], [300, 150], [340, 170]]
  const zones = [1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4]
  expect(route.stops.slice(1).map(s => [s.number, s.fare])).toEqual(zones.map((zone, i) => {
    const [adult, child] = amounts[zone - 1]
    return ['K' + String(12 - i).padStart(2, '0'), `어른 ${adult}엔 · 어린이 ${child}엔`]
  }))
})
test('후쿠오카공항에서 하야카켄과 nimoca를 파는 곳이 공식 안내와 같고 지하철에서 쓸 카드에 들어 있다', () => {
  const d = get('FUK'), at = (id: string) => d.facilities.find(f => f.id === id)
  expect(at('FUK.card.hayakaken')).toMatchObject({ category: 'card', terminalId: 'DOM', area: 'public', status: 'verified', sourceUrl: expect.stringMatching(/subway\.city\.fukuoka\.lg\.jp\/hayakaken/), description: expect.stringMatching(/발매기.*한국어/) })
  expect(at('FUK.card.nimoca')).toMatchObject({ category: 'card', terminalId: 'DOM', area: 'public', status: 'verified', sourceUrl: expect.stringMatching(/nimoca\.jp/), description: expect.stringMatching(/북쪽 버스 카운터/) })
  expect(d.routes.find(r => r.id === 'subway-kuko')!.cards).toEqual(expect.arrayContaining(['HAYAKAKEN', 'NIMOCA', 'SUGOCA']))
})
test('후쿠오카 택시 승차장은 터미널별 공식 안내와 같다', () => {
  const taxi = get('FUK').routes.find(r => r.id === 'taxi')!
  expect(taxi.boardings.find(b => b.terminalId === 'DOM')).toMatchObject({
    platform: '일반 3·10번, 프리미엄 4번, 대형 6·11번, 예약 7번', status: 'verified'
  })
  expect(taxi.boardings.find(b => b.terminalId === 'INT')).toMatchObject({
    description: expect.stringContaining('A4 출입구 밖 12번'), status: 'verified'
  })
})
test('후쿠오카는 시설, 항공사, 카운터, 탑승구와 교통 노선을 모두 맞춰 보았다', () => {
  const d = get('FUK')
  expect(ids(d.facilities, 'FUK')).toEqual([]); expect(ids(d.counters, 'FUK')).toEqual([]); expect(ids(d.gates, 'FUK')).toEqual([])
  expect(d.airlines.filter(a => a.purchase.status !== 'verified').map(a => a.code)).toEqual([])
  expect(ids(d.routes, 'FUK')).toEqual([])
})
test('간사이에서 확인 전인 시설은 2025년 1월 보도자료에만 나오는 곳이고, 교통편은 난카이만 남았다', () => {
  const d = get('KIX')
  expect(ids(d.facilities, 'KIX')).toEqual(['dutyfree.north', 'dutyfree.south', 'exchange.kix', 'shop.gacha', 'shop.gowell', 'shop.ovop', 'sim.telecom'])
  expect(ids(d.routes, 'KIX')).toEqual(['nankai']); expect(ids(d.routes.flatMap(r => r.boardings), 'KIX')).toEqual(['nankai'])
})
test('간사이 가네코한노스케는 보안검색 전 2층 푸드코트에서 매일 7시부터 22시까지 연다', () => {
  expect(get('KIX').facilities.find(f => f.id === 'KIX.food.hannosuke')).toMatchObject({
    terminalId: 'T1', floor: '2층', area: 'public', description: expect.stringContaining('Tasty Street'),
    hours: { type: 'daily', open: '07:00', close: '22:00' },
    status: 'verified', checkedAt: '2027-01-02', sourceUrl: 'https://kaneko-hannosuke.com/shop/?id=0020037&top=',
  })
})
test('인천은 항공사 목록, 교통편, 탑승구와 공식 시설 목록에 있는 가게를 맞춰 보았다', () => {
  const d = get('ICN')
  expect(ids(d.facilities, 'ICN')).toEqual(['1207', '1827', '2532', '2559', '2613', '2996'].map(n => `menu.${n}`))
  expect(d.airlines.filter(a => a.purchase.status !== 'verified').map(a => a.code)).toEqual(['RF']); expect(d.airlines.filter(a => !a.terminalIds.length).map(a => a.code)).toEqual([])
  expect(ids(d.gates, 'ICN')).toEqual([]); expect(d.routes.filter(r => r.status === 'draft').map(r => r.id)).toEqual([])
  expect(d.routes.filter(r => r.status === 'verified').flatMap(r => r.boardings).filter(b => b.status === 'draft').map(b => b.id)).toEqual(['ICN.bus.N6002.t2'])
})
test.each(['PUS', 'GMP'])('%s에서 보안검색 앞뒤를 모르는 시설은 확인됨이 아니다', id => { for (const f of get(id).facilities) if (UNSURE.test(f.description ?? '')) expect(f.status, f.id).toBe('draft') })
test('김해와 김포에서 그 밖에 확인 전인 시설', () => {
  const rest = (id: string) => ids(get(id).facilities.filter(f => !UNSURE.test(f.description ?? '')), id)
  expect(rest('PUS')).toEqual(['lounge.int', 'lounge.int-2', 'lounge.int-4', 'ticket.int']); expect(rest('GMP')).toEqual(['lounge.int-2', 'lounge.int-4'])
  expect(get('PUS').facilities.find(f => f.id === 'PUS.lounge.int-3')).toMatchObject({
    status: 'verified', area: 'airside', terminalId: 'INT', floor: '3층', description: expect.stringMatching(/출국심사.*에스컬레이터.*3층/)
  })
})
test('김해는 경전철, 김포는 공항철도와 골드라인 노선을 맞춰 보았다', () => {
  const done = (id: string) => get(id).routes.filter(r => r.status === 'verified').map(r => r.id).sort()
  expect(done('PUS')).toEqual(['bglrt-gaya', 'bglrt-sasang']); expect(done('GMP')).toEqual(['arex-icn', 'arex-seoul', 'goldline'])
  expect(get('PUS').counters.filter(c => c.status === 'verified').map(c => c.airlineId).sort()).toEqual(['7C', 'BX', 'CA', 'FM', 'KE', 'LJ', 'MU'])
})
test('확인됨의 출처는 위키백과나 블로그가 아니다', () => {
  for (const d of details) for (const x of [...d.facilities, ...d.counters, ...d.gates, ...d.routes, ...d.routes.flatMap(r => r.boardings), ...d.airlines.map(a => a.purchase)]) if (x.status === 'verified') expect(x.sourceUrl).not.toMatch(/wikipedia|seesaa/)
})
test.each([['food.dom', '06:30'], ['cafe.dom-6', '토·일·공휴일 07:30'], ['food.dom-26', '토·일·공휴일 10:00'], ['shop.int', '08:00']])('후쿠오카 %s의 시간을 적는다', (id, t) => expect(JSON.stringify(get('FUK').facilities.find(f => f.id === `FUK.${id}`)!.hours)).toContain(t))
test.each([['DOM', '2층', '조키야'], ['DOM', '2층', '로열 스위츠'], ['DOM', '3층', '가이코'], ['DOM', '3층', '하카타 양식당 로열'], ['DOM', '3층', '도리베이'], ['DOM', '3층', '라멘 우나리'], ['DOM', '3층', '하이타이드 스토어']])('후쿠오카 %s %s에 %s가 있다', (t, floor, name) =>
  expect(get('FUK').facilities.filter(f => f.terminalId === t && f.floor === floor && f.area === 'public').map(f => f.name).some(n => n.includes(name))).toBe(true))
test.each([['N6701', '3B 정류장', '20번 정류장'], ['N5700', '9B-2 정류장', '45번 정류장'], ['N8843', '8B-3 정류장', '42번 정류장'], ['N4000', '8A-2 정류장', '36번 정류장']])('인천 심야버스 %s의 정류장은 공항 안내와 같다', (n, ...stops) =>
  expect(get('ICN').routes.find(r => r.number === n)!.boardings.map(b => b.platform)).toEqual(stops))
test('경기도 심야버스는 하루 두 편의 출발 시각을 적는다', () => {
  const r = get('ICN').routes.filter(r => r.kind === 'nightbus' && /^N([4578])/.test(r.number ?? '')); expect(r.length).toBe(10)
  for (const x of r) expect(x.boardings.map(b => `${b.first} ${b.last}`), x.id).toEqual(['00:30 04:10', '00:10 03:50'])
})
test.each([['bus-HM', 'required'], ['bus-TS', 'required'], ['bus-UH', 'none'], ['bus-NS', 'none'], ['bus-WK', 'none']])('간사이 %s의 예약은 %s', (id, v) => expect(get('KIX').routes.find(r => r.id === id)!.reservation).toBe(v))
test('간사이 JR의 첫차는 평일과 주말을 나누어 적는다', () => expect(['jr', 'haruka'].map(id => get('KIX').routes.find(r => r.id === id)!.first)).toEqual(['05:50(주말·공휴일 05:54)', '06:31(주말·공휴일 06:40)']))
test('후쿠오카 공항 버스 안내에 없는 라라포트를 적지 않는다', () => expect(JSON.stringify(get('FUK').routes.find(r => r.id === 'bus-hakata-dom'))).not.toContain('라라포트'))
test('시설 id에 웹 주소가 섞이지 않는다', () => { for (const d of details) for (const f of d.facilities) expect(f.id).not.toMatch(/[:/]/) })

test('간사이 항공사별 공식 터미널과 국제선 체크인 위치를 구분한다', () => {
  const d = get('KIX')
  const checked = d.airlines.filter(a => a.purchase.status === 'verified')
  expect(checked.map(a => [a.code, a.terminalIds.join()])).toEqual([
    ['MM', 'T2'], ['JL', 'T1'], ['NH', 'T1'], ['GK', 'T1'], ['JQ', 'T1'], ['7G', 'T1'], ['CX', 'T1'], ['BR', 'T1'], ['CA', 'T1'], ['MU', 'T1'], ['SQ', 'T1'], ['AY', 'T1']
  ])
  expect(checked.every(a => a.purchase.method === 'unknown')).toBe(true)
  expect(d.airlines.filter(a => a.purchase.status === 'draft')).toHaveLength(53)
  expect(d.facilities.find(f => f.id === 'KIX.selfcheckin.CA')).toMatchObject({
    status: 'verified', terminalId: 'T1', floor: '4층', category: 'selfcheckin', description: expect.stringMatching(/G.*3시간.*1시간/)
  })
  const counter = (code: string) => d.counters.find(c => c.airlineId === code && c.use === 'checkin')
  expect(counter('MU')).toMatchObject({ status: 'verified', terminalId: 'T1', floor: '4층', description: expect.stringMatching(/130분.*전광판/) })
  expect(counter('MU')?.zone).toBeUndefined()
  expect(counter('MM')).toMatchObject({ terminalId: 'T2', floor: '1층', status: 'verified', description: expect.stringContaining('50분') })
  expect(counter('JL')).toMatchObject({ terminalId: 'T1', floor: '4층', status: 'verified', description: expect.stringContaining('C·D·E') })
  expect(counter('CX')).toMatchObject({ terminalId: 'T1', floor: '4층', zone: 'E', status: 'verified', description: expect.stringContaining('60분') })
})

test('간사이 ANA는 국제선과 국내선 층을 구분하고 싱가포르항공은 셀프 체크인 터미널만 확인한다', () => {
  const d = get('KIX')
  for (const code of ['NH', 'SQ']) {
    const airline = d.airlines.find(a => a.code === code)!
    expect(new URL(airline.purchase.sourceUrl!).hostname).toBe(new URL(airline.siteUrl!).hostname)
  }
  const counters = d.counters.filter(c => c.airlineId === 'NH')
  expect(counters).toHaveLength(2)
  for (const [kind, floor] of [['국제선', '4층'], ['국내선', '2층']]) {
    expect(counters.find(c => c.description?.includes(kind))).toMatchObject({
      terminalId: 'T1', floor, use: 'checkin', status: 'verified', sourceUrl: expect.stringMatching(/^https:\/\/www\.ana\.co\.jp\//)
    })
  }
  expect(d.counters.some(c => c.airlineId === 'SQ')).toBe(false)
})

test('간사이 스타플라이어는 1터미널 2층 ANA 카운터에서 수속한다', () => {
  expect(get('KIX').counters.find(c => c.airlineId === '7G')).toMatchObject({
    terminalId: 'T1', floor: '2층', use: 'checkin', status: 'verified', description: expect.stringContaining('ANA')
  })
})

test('김포 국제선은 터미널과 체크인 위치를 따로 확인한다', () => {
  const d = get('GMP')
  const airlines = d.airlines.filter(a => a.purchase.status === 'verified')
  expect(airlines.map(a => a.code).sort()).toEqual(['BR', 'FM', 'JL', 'MM', 'MU', 'NH'])
  for (const a of airlines) {
    expect(a.terminalIds).toEqual(['INT'])
    expect(new URL(a.purchase.sourceUrl!).hostname).toBe(['MU', 'FM'].includes(a.code) ? 'global.ceair.com' : new URL(a.siteUrl!).hostname)
    expect(a.purchase.method).toBe('unknown')
  }
  const counters = d.counters.filter(c => c.status === 'verified')
  expect(counters.map(c => c.airlineId).sort()).toEqual(['BR', 'FM', 'JL', 'MU', 'NH'])
  for (const c of counters) expect(c).toMatchObject({ terminalId: 'INT', floor: '2층', use: 'checkin' })
  const counter = (code: string) => counters.find(c => c.airlineId === code)!
  expect(counter('NH').zone).toBe('D1–D8')
  for (const code of ['MU', 'FM']) expect(counter(code).description).toMatch(/일반석 B8–B10.*B11–B13.*온라인 체크인 B14/)
  expect(counter('JL').zone).toBe('C')
  expect(counter('JL').description).toMatch(/JL090.*06:00.*JL092.*JL094.*60분/)
  expect(counter('BR').description).toMatch(/화·수·금·토.*B2–B6.*40분/)
  expect(d.counters.find(c => c.airlineId === 'MM')?.status).toBe('draft')
})

test('김해 C10–C14는 공식 자료에 기재된 편명에 한정한다', () => {
  for (const [code, flights] of [['MU', 'MU5044·MU2792'], ['FM', 'FM830']]) {
    const c = get('PUS').counters.find(c => c.airlineId === code)!
    expect(c).toMatchObject({ terminalId: 'INT', status: 'verified', description: expect.stringContaining(flights + '편은 C10–C14') })
    expect(c.zone).toBeUndefined()
  }
})

test('인천 두 터미널 공용 구역 안내데스크에서 휠체어와 유모차 대여를 문의할 수 있다', () => {
  const desks = get('ICN').facilities.filter(f => f.category === 'info' && f.desk?.kind === 'airport' && f.area === 'public')
  for(const [terminalId, floor, doors] of [['T1','1층',[5,10]],['T1','3층',[8]],['T2','1층',[2,5]],['T2','3층',[2,7]]] as const) {
    const found = desks.filter(f => f.terminalId === terminalId && f.floor === floor && f.status === 'verified')
    expect(found.map(f => f.description?.split('번 출입구 앞')[0])).toEqual(doors.map(String))
    if (floor === '1층') expect(found.map(f => f.door)).toEqual(doors)
    else expect(found.every(f => f.door === undefined)).toBe(true)
    for(const f of found) expect(f.desk?.topics).toEqual(expect.arrayContaining(['휠체어 대여','유모차 대여']))
  }
})

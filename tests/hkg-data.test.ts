import { findGates } from '../packages/core/src/gates.ts'
import { CATEGORIES } from '../packages/core/src/schema.ts'
import type { AirportDetail, Checked } from '../packages/core/src/schema.ts'
import { routesTo } from '../packages/core/src/transit.ts'
import { buildData, readAll, readContent } from '../scripts/build-data.ts'

const details = buildData(readAll(), 'preview').details
const hkg = details.find(d => d.airportId === 'HKG')!
const others = details.filter(d => d.airportId !== 'HKG')
const everyChecked = (d: AirportDetail): Checked[] => [...d.facilities, ...d.directions, ...d.airlines.map(a => a.purchase), ...d.counters, ...d.gates, ...d.routes, ...d.routes.flatMap(r => r.fare ? [r.fare] : []), ...d.routes.flatMap(r => r.boardings)]
const has = (t: string, c: string) => hkg.facilities.some(f => f.terminalId === t && f.category === c)
const route = (id: string) => hkg.routes.find(r => r.id === id)!

test('제1터미널로 도착하고 제2터미널은 출발만 한다', () => {
  expect(hkg.terminals.map(t => [t.id, t.name, t.handlesArrivals, t.exits.map(e => [e.id, e.name, e.floor])])).toEqual([
    ['T1', '제1터미널', true, [['T1A', 'A 도착홀(Arrivals Hall A)', '5층'], ['T1B', 'B 도착홀(Arrivals Hall B)', '5층']]], ['T2', '제2터미널(출발 전용)', false, []]])
})
test('모든 분류에 조사 상태가 있고, 모든 자료에 출처와 확인 날짜가 있다', () => {
  for (const t of hkg.terminals) expect(Object.keys(t.survey).sort()).toEqual(CATEGORIES.map(c => c.id).sort())
  for (const x of everyChecked(hkg)) if (x.status === 'draft') { expect(x.sourceUrl).toBeTruthy(); expect(x.checkedAt).toBe('2026-12-29') }
})
test('사람이 확인하기 전에는 확인됨이 없다', () => expect(everyChecked(hkg).filter(x => x.status === 'verified')).toEqual([]))
test('홍콩에는 세금 환급이 없다고 알린다', () => { for (const t of hkg.terminals) expect(t.survey.taxrefund, t.id).toBe('absent') })
test('알 수 없는 왼쪽·오른쪽은 적지 않는다', () => {
  expect(hkg.directions).toEqual([])
  for (const f of hkg.facilities) expect(`${f.name} ${f.description ?? ''}`, f.id).not.toMatch(/왼쪽|오른쪽/)
})
test('도착홀에 여행객이 처음 찾는 시설이 있다', () => {
  for (const c of ['exchange', 'atm', 'sim', 'wifi', 'info', 'food', 'cafe', 'convenience', 'card', 'rail', 'bus', 'taxi', 'storage', 'lost', 'nursing', 'meeting'])
    expect(hkg.facilities.some(f => f.terminalId === 'T1' && f.category === c && f.area === 'public') || hkg.terminals[0].survey[c as 'rail'] === 'present', c).toBe(true)
})
test('제2터미널에 환전, 안내소, 푸드코트, 편의점, 버스가 있다', () => { for (const c of ['exchange', 'info', 'food', 'convenience', 'bus', 'prayer', 'nursing']) expect(has('T2', c), c).toBe(true) })
test('자리를 확인하지 못한 약국은 있다고만 알리고 층을 적지 않는다', () => {
  const [pharmacy, ...rest] = hkg.facilities.filter(f => f.category === 'pharmacy')
  expect(rest).toEqual([]); expect(pharmacy.floor).toBeUndefined(); expect(pharmacy.description).toMatch(/안내소/)
})
test('이름에 층과 호수를 적지 않는다', () => { for (const f of hkg.facilities) expect(f.name, f.id).not.toMatch(/\d층|\bL\d|\d[A-Z]\d{3}|게이트|탑승구 \d/) })
test('탑승구 옆 시설은 출국 심사 후이거나 로비로 나오기 전이다', () => { for (const f of hkg.facilities) if (/\d번 탑승구/.test(f.description ?? '')) expect(['airside', 'arrival'], f.id).toContain(f.area) })
test('음식점은 종류와 현지 이름이 있고 시간을 지어내지 않는다', () => {
  const menus = hkg.facilities.filter(f => f.food)
  expect(menus.length).toBeGreaterThanOrEqual(15)
  for (const f of menus) { expect(f.food!.kinds.length, f.id).toBeGreaterThan(0); expect(f.food!.nameLocal, f.id).toBeTruthy() }
})

test.each([['5', 1], ['15', 13], ['24', 22], ['60', 40], ['215', 201], ['520', 511]])('탑승구 %s을 찾는다', (q, from) => expect(findGates(hkg.gates, q).map(g => [g.terminalId, g.from])).toEqual([['T1', from]]))
test.each(['38', '90', '300', '510', '530'])('공식 안내에 없는 탑승구 %s은 추측하지 않는다', q => expect(findGates(hkg.gates, q)).toEqual([]))
test('어느 터미널에서 수속했든 탑승구로 가는 길을 알린다', () => {
  for (const g of hkg.gates) { expect(g.steps[0].noReturn, g.id).toBe(true); expect(g.steps.some(s => /제2터미널/.test(s.text)), g.id).toBe(true) }
  for (const from of [40, 201, 511]) expect(hkg.gates.find(g => g.from === from)!.steps.filter(s => s.shuttle).length, String(from)).toBeGreaterThan(1)
})

test('공식 운항 자료대로 항공사가 두 터미널에 나뉜다', () => {
  const at = (t: string) => hkg.airlines.filter(a => a.terminalIds.includes(t)).map(a => a.code).sort()
  expect(at('T2')).toEqual('5J 6E 7C AK HB HU HX KR OD PG SL UO VJ'.split(' '))
  expect(at('T1')).toEqual(expect.arrayContaining(['CX', 'KE', 'LJ', 'TW', 'ZE', 'BX', 'YP'])); expect(at('T1').length).toBe(61)
})
test('다른 공항에도 있는 항공사는 이름과 주소가 같다', () => {
  const pick = ({ nameKo, nameEn, siteUrl, carrier, alliance, formerly }: (typeof hkg.airlines)[number]) => ({ nameKo, nameEn, siteUrl, carrier, alliance, formerly })
  for (const d of others) for (const a of hkg.airlines) { const k = d.airlines.find(x => x.code === a.code); if (k) expect(pick(a)).toEqual(pick(k)) }
})
test('카운터는 7층 구역까지만 적고 항공편 정보를 담지 않는다', () => {
  for (const c of hkg.counters) {
    expect(c.floor).toBe('7층'); expect(c.zone, c.id).toMatch(c.terminalId === 'T1' ? /^[A-K]$/ : /^[P-W]$/); expect(JSON.stringify(c)).not.toMatch(/\d{2}:\d{2}/)
    expect(hkg.airlines.find(a => a.id === c.airlineId)!.terminalIds, c.id).toEqual([c.terminalId])
  }
  for (const a of hkg.airlines) expect(hkg.counters.some(c => c.airlineId === a.id), a.id).toBe(true)
})

test('공항철도의 역, 시간, 요금', () => {
  expect(route('ael').stops.map(s => [s.nameKo, s.minutes?.all, s.fare])).toEqual([['공항역', 0, undefined],
    ['칭이역', 14, '옥토퍼스·카드 HK$73, QR 승차권 HK$80'], ['구룡역', 22, '옥토퍼스·카드 HK$105, QR 승차권 HK$115'], ['홍콩역', 24, '옥토퍼스·카드 HK$120, QR 승차권 HK$130']])
  expect([route('ael').first, route('ael').last]).toEqual(['05:54', '00:48'])
  expect(route('ael').boardings.map(b => b.terminalId)).toEqual(['T1', 'T2'])
})
test.each([['침사추이', ['bus-A21', 'bus-N21']], ['몽콕', ['bus-A21', 'bus-N21', 'bus-NA20']], ['센트럴', ['ael', 'bus-A11', 'bus-N11']], ['코즈웨이베이', ['bus-A11', 'bus-N11']],
  ['완차이', ['bus-A11']], ['샤틴', ['bus-A41']], ['퉁충역', ['bus-S1']], ['옹핑360', ['bus-S1']], ['오션파크', ['bus-A17']], ['홍콩역', ['ael']]])('%s 가는 노선', (q, ids) =>
  expect(routesTo(hkg.routes, q).filter(w => w.stop).map(w => w.route.id)).toEqual(expect.arrayContaining(ids)))
test('버스 정류장 표는 공항에서 시작하고, 한글 이름과 한자·영어 이름이 있고, 지어낸 시간이 없다', () => {
  const buses = hkg.routes.filter(r => ['bus', 'nightbus'].includes(r.kind)), cards = readContent().cards.map((c: { id: string }) => c.id)
  expect(buses.length).toBeGreaterThanOrEqual(60)
  for (const r of buses) {
    expect(r.stops[0].terminalId, r.id).toBe('T1'); expect(r.stops.length, r.id).toBeGreaterThan(5); expect(r.number, r.id).toBe(r.id.slice(4)); expect(r.boardings.map(b => b.terminalId), r.id).toEqual(['T1'])
    for (const s of r.stops) { expect(s.nameKo, `${r.id} ${s.nameLocal}`).toMatch(/[가-힣]/); expect(s.nameKo, r.id).not.toMatch(/,|\(\)|[a-z]{2}/); expect(s.nameLocal, r.id).toMatch(/[一-鿿].*[A-Za-z]|^NOVO LAND$/); expect(s.minutes, r.id).toBeUndefined() }
    expect([r.first, r.last, r.interval], r.id).toEqual([undefined, undefined, undefined])
    for (const c of r.cards) expect(cards, r.id).toContain(c)
  }
})
test('번호 버스마다 운수국 자료의 전 구간 요금이 있다', () => {
  const buses = hkg.routes.filter(r => r.number)
  expect(buses).toHaveLength(67)
  for (const r of buses) {
    expect(r.fare?.text, r.id).toMatch(/^어른 HK\$\d+(\.\d)?\(전 구간 요금\)$/); expect(r.fare?.sourceUrl, r.id).toBe('https://static.data.gov.hk/td/routes-fares-xml/ROUTE_BUS.xml')
    for (const s of r.stops) expect(s.fare, r.id).toBeUndefined()
  }
  expect(['A21', 'A11', 'A29', 'E33', 'S1', 'N21A', 'NA10'].map(n => route(`bus-${n}`).fare!.text.match(/[\d.]+/)![0])).toEqual(['34.6', '41.9', '44', '12.4', '3.7', '23.8', '60.7'])
})
test('교통카드 설명의 사는 곳이 실제 시설로 이어진다', () => {
  const cards = readContent().cards as { id: string; buy: { facilityIds: string[] } }[], places = new Set(details.flatMap(d => d.facilities.map(f => f.id)))
  expect(cards.find(c => c.id === 'OCTOPUS-TOUR')!.buy.facilityIds).toEqual(['HKG.card.hungfooktong'])
  for (const c of cards) for (const id of c.buy.facilityIds) expect(places.has(id), `${c.id} ${id}`).toBe(true)
})
test('공항으로만 오는 A28X는 싣지 않는다', () => expect(route('bus-A28X')).toBeUndefined())
test('밤에 다니는 노선은 심야버스로 나눈다', () => { for (const r of hkg.routes) if (r.kind === 'bus' || r.kind === 'nightbus') expect(r.kind === 'nightbus', r.id).toBe(/^bus-N/.test(r.id)) })
test('택시는 색깔마다 가는 곳과 요금이 다르다', () => {
  expect(hkg.routes.filter(r => r.kind === 'taxi').map(r => [r.name, r.caution!.match(/기본요금 (HK\$[\d.]+)/)![1]])).toEqual([['빨간 택시(시내 택시)', 'HK$29'], ['초록 택시(신계 택시)', 'HK$25.5'], ['파란 택시(란타우 택시)', 'HK$24']])
  for (const r of hkg.routes.filter(x => x.kind === 'taxi')) { expect(r.boardings.length, r.id).toBeGreaterThan(0); expect(r.caution, r.id).toMatch(/전자결제를 두 가지 이상/); expect(r.officialUrl).toMatch(/taxi\/index\.html$/) }
  expect(route('taxi-nt').toward).toMatch(/샤틴 북쪽/); expect(route('taxi-urban').caution).toMatch(/란타우섬 남쪽/)
})
test('배는 홍콩에 입국하면 탈 수 없다고 알린다', () => { const [ferry] = hkg.routes.filter(r => r.kind === 'ferry'); expect(ferry.caution).toMatch(/입국심사를 받으면/); expect(ferry.boardings[0].area).toBe('arrival') })

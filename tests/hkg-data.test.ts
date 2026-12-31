import { findGates } from '../packages/core/src/gates.ts'
import { CATEGORIES } from '../packages/core/src/schema.ts'
import type { AirportDetail, Checked } from '../packages/core/src/schema.ts'
import { countPlaces } from '../packages/core/src/status.ts'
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
  for (const x of everyChecked(hkg)) if (x.status === 'draft' || x.status === 'verified') { expect(x.sourceUrl).toBeTruthy(); expect(['2026-12-29', '2026-12-31', '2027-01-01']).toContain(x.checkedAt) }
})
test('확인됨은 공식 페이지와 맞춰 본 시설뿐이다', () => { for (const x of everyChecked(hkg)) if (x.status === 'verified') expect(hkg.facilities).toContain(x) })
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
test('공식 안내의 수유실 39곳 가운데 배 터미널 3곳을 뺀 36곳이 모두 있다', () => expect(countPlaces(hkg.facilities.filter(f => f.category === 'nursing'))).toBe(36))
test('입국심사를 받기 전에 쓰는 시설을 따로 알린다', () => {
  for (const c of ['nursing', 'smoking', 'water', 'prayer', 'access', 'charging', 'shower', 'info', 'exchange', 'priority', 'transfer', 'ticket'])
    expect(hkg.facilities.some(f => f.terminalId === 'T1' && f.category === c && f.area === 'arrival'), c).toBe(true)
})
test('탑승구가 없는 제2터미널에서는 제1터미널로 가는 열차를 알린다', () => expect(hkg.facilities.find(f => f.terminalId === 'T2' && f.category === 'shuttle')?.description).toMatch(/탑승구는 모두 제1터미널/))
test('자동심사 등록 사무소는 로비로 나오기 전에 있고, 한국 여권 조건을 알린다', () => {
  const office = hkg.facilities.find(f => f.id === 'HKG.autogate.evisitor')!
  expect([office.area, office.places, office.hours]).toEqual(['arrival', 2, { type: 'daily', open: '07:30', close: '23:00' }]); expect(office.description).toMatch(/한국 여권/)
})
test('배와 환승 버스 매표소는 홍콩에 입국하면 갈 수 없다고 알린다', () => expect(hkg.facilities.find(f => f.id === 'HKG.ticket.ferry')?.description).toMatch(/입국심사를 받거나 짐을 찾으면/))
test('전화 접수만 24시간인 도움 서비스는 24시간 운영이라고 적지 않는다', () => {
  for (const id of ['access.wheel', 'access.wheel.t2', 'access.meet', 'access.minor', 'delivery.porter']) expect(hkg.facilities.find(f => f.id === `HKG.${id}`)?.hours, id).toEqual({ type: 'text', text: '전화 접수 24시간' })
})
test('공식 페이지에 시간이 없는 시설은 24시간이라고 적지 않는다', () => {
  for (const id of ['wifi.t1', 'wifi.t2', 'info.phone', 'info.phone.t2', 'meeting.hall', 'charging.t1', 'customs.arr']) expect(hkg.facilities.find(f => f.id === `HKG.${id}`)?.hours, id).toEqual({ type: 'unknown' })
})
test('다른 층에 있는 탑승구 옆 시설은 그 층을 알린다', () => {
  for (const f of hkg.facilities.filter(x => x.area === 'airside')) {
    if (/13–21번/.test(f.description ?? '')) expect(`${f.floor ?? ''} ${f.description}`, f.id).toMatch(/5층 13–21번|13–21번 탑승구 쪽은 5층/)
    if (/511번/.test(f.description ?? '')) expect(f.description, f.id).toMatch(/4층 511번/)
  }
  const smoking = hkg.facilities.find(f => f.id === 'HKG.smoking.air')!
  expect(smoking.floor).toBeUndefined(); expect(smoking.description).toMatch(/7층 동쪽 홀.*5층 13–21번.*6층 202번과 218번/)
  expect(hkg.facilities.find(f => f.id === 'HKG.exchange.global.air')?.description).toMatch(/5층 11번/)
})
test('무료 환승 투어는 신청하는 곳과 모이는 곳, 조건을 알린다', () => {
  const [apply, meet] = ['HKG.transfer.tour', 'HKG.transfer.tour.meet'].map(id => hkg.facilities.find(f => f.id === id)!)
  expect([apply.area, meet.area, meet.places]).toEqual(['arrival', 'public', 2]); expect(apply.description).toMatch(/7시간/); expect(apply.description).toMatch(/여권이나 비자/)
})
test('얼굴 인식 탑승은 두 터미널에 있고, 한국 여권으로는 출국심사를 따로 받는다고 알린다', () => {
  const token = hkg.facilities.filter(f => /Flight Token/.test(f.name))
  expect(token.map(f => f.terminalId).sort()).toEqual(['T1', 'T2']); for (const f of token) expect(f.description, f.id).toMatch(/출국심사는 따로/)
})
test('아이와 기다리는 곳과 체험 공간은 출국 심사 후에 있다', () => {
  const play = hkg.facilities.filter(f => f.category === 'kids')
  expect(play.length).toBeGreaterThanOrEqual(5); for (const f of play) expect([f.terminalId, f.area], f.id).toEqual(['T1', 'airside'])
})
const at = (category: string, terminalId: string, area: string) => hkg.facilities.filter(f => f.category === category && f.terminalId === terminalId && f.area === area)
test('약국과 편의점이 두 터미널의 출발층에 있고, 편의점은 모두 24시간 연다', () => {
  for (const c of ['pharmacy', 'convenience']) for (const t of ['T1', 'T2']) expect(at(c, t, 'public').some(f => f.floor === '7층'), `${c} ${t}`).toBe(true)
  expect(countPlaces(at('pharmacy', 'T1', 'airside'))).toBe(4)
  expect(countPlaces(hkg.facilities.filter(f => f.category === 'convenience'))).toBe(5); for (const f of hkg.facilities.filter(x => x.category === 'convenience')) expect(f.hours, f.id).toEqual({ type: 'always' })
})
test('자리를 확인하지 못한 면세점은 있다고만 알리고 층을 적지 않는다', () => {
  const shops = hkg.facilities.filter(f => f.category === 'dutyfree')
  expect(shops.length).toBe(2); for (const f of shops) { expect(f.floor, f.id).toBeUndefined(); expect(f.description, f.id).toMatch(/안내소/) }
})
test('현금인출기는 입국심사 전, 짐 찾는 곳, 도착홀, 체크인홀, 출국 심사 후에 모두 있고 24시간 쓴다', () => {
  for (const bank of ['HSBC 현금인출기', '중국은행(홍콩) 현금인출기']) {
    const of = (area: string) => at('atm', 'T1', area).filter(f => f.name === bank)
    expect([countPlaces(of('arrival')), countPlaces(of('public')), countPlaces(of('airside'))], bank).toEqual([2, 3, 2])
    for (const f of hkg.facilities.filter(x => x.name === bank)) expect(f.hours, f.id).toEqual({ type: 'always' })
  }
})
test('은행 창구는 도착홀이 아니라 출국 심사 후에 있다', () => {
  const [branch, ...rest] = hkg.facilities.filter(f => f.category === 'atm' && /지점/.test(f.name))
  expect(rest).toEqual([]); expect([branch.floor, branch.area, branch.hours]).toEqual(['6층', 'airside', { type: 'text', text: '월–금 09:00–19:00, 토·일·공휴일 09:00–15:00' }])
})
test('중국 교통카드를 겸한 관광객용 옥토퍼스는 공항역에서는 HK$170, 가게에서는 충전 없이 HK$42다', () => {
  const text = (id: string) => hkg.facilities.find(f => f.id === `HKG.card.${id}`)!.description!
  expect(text('ael')).toMatch(/HK\$170/); expect(text('ael')).toMatch(/HK\$260/)
  for (const id of ['seven', 'hungfooktong']) { expect(text(id), id).toMatch(/HK\$42/); expect(text(id), id).not.toMatch(/HK\$170/); expect(text(id), id).toMatch(/충전된 돈이 없/) }
})
test('공항철도 고객센터는 A 도착홀과 그리로 나오는 길에 있다', () => {
  for (const id of ['HKG.ticket.ael', 'HKG.card.ael']) { const f = hkg.facilities.find(x => x.id === id)!; expect([f.floor, f.nearExit, f.places], id).toEqual(['5층', 'T1A', 2]); expect(f.description, id).toMatch(/A 도착홀/) }
})
test('이름에 층과 호수를 적지 않는다', () => { for (const f of hkg.facilities) expect(f.name, f.id).not.toMatch(/\d층|\bL\d|\d[A-Z]\d{3}|게이트|탑승구 \d/) })
test('탑승구 옆 시설은 출국 심사 후이거나 로비로 나오기 전이다', () => { for (const f of hkg.facilities) if (/\d번 탑승구/.test(f.description ?? '')) expect(['airside', 'arrival'], f.id).toContain(f.area) })
const DINING = 'https://www.hongkongairport.com/en/shop-dine/dining/'
const branches = hkg.facilities.filter(f => f.sourceUrl?.startsWith(DINING)), brand = (page: string) => branches.filter(f => f.sourceUrl === DINING + page)
test('식당과 카페는 모두 공항 공식 안내에서 가져오고, 현지 이름과 층과 자리가 있다', () => {
  const menus = hkg.facilities.filter(f => f.food || f.category === 'food' || f.category === 'cafe')
  expect(menus.filter(f => !f.sourceUrl?.startsWith('https://www.hongkongairport.com/')).map(f => f.id)).toEqual([])
  // 태국·베트남 음식처럼 맞는 종류가 없으면 종류를 비우고 음식 이름을 적는다
  for (const f of menus) { expect(f.food?.nameLocal, f.id).toBeTruthy(); expect(f.food!.kinds.length + f.food!.dishes.length, f.id).toBeGreaterThan(0); expect(f.floor, f.id).toMatch(/^\d층$/); expect(f.description, f.id).toBeTruthy() }
})
test('공식 식당 안내의 가게 71개, 지점 83곳이 구역마다 모두 있다', () => {
  const count = (t: string, area: string) => branches.filter(f => f.terminalId === t && f.area === area).length
  expect([count('T1', 'public'), count('T1', 'arrival'), count('T1', 'airside'), count('T2', 'public'), branches.length]).toEqual([19, 1, 49, 14, 83])
  expect(new Set(branches.map(f => f.sourceUrl)).size).toBe(71)
})
test('공식 안내에 없는 식당은 싣지 않는다', () => { for (const name of [/텐런/, /바리우마/, /플레인 푸드/, /리버티/]) expect(hkg.facilities.filter(f => name.test(f.name)).map(f => f.id), String(name)).toEqual([]) })
test('지점이 여러 곳인 가게는 이름이 같고 자리는 저마다 다르다', () => {
  expect(['starbucks', 'mcdonalds', 'pret-a-manger', 'one-minute-gourmet', 'a1-bakery-express', 'hana-musubi'].map(p => brand(p).length)).toEqual([6, 3, 3, 2, 2, 2])
  for (const url of new Set(branches.map(f => f.sourceUrl))) {
    const same = branches.filter(f => f.sourceUrl === url)
    expect(new Set(same.map(f => f.name)).size, url).toBe(1); expect(new Set(same.map(f => `${f.terminalId} ${f.floor} ${f.description}`)).size, url).toBe(same.length)
  }
})
test('24시간 여는 식당, 요일마다 다른 시간, 마지막 주문을 공식 안내대로 알린다', () => {
  expect(branches.filter(f => f.hours.type === 'always')).toHaveLength(18); expect(branches.filter(f => f.hours.type === 'unknown')).toEqual([])
  expect([brand('duddells')[0].hours, brand('ryu')[0].hours]).toEqual([{ type: 'text', text: '화–토 24시간, 월 06:00–24:00, 일 00:00–23:15' }, { type: 'text', text: '월–목 07:00–24:00, 금–일 07:00–다음 날 01:00' }])
  expect([brand('emmer-pizza-bar-cafe')[0].hours, brand('yung-kee')[0].food!.lastOrder]).toEqual([{ type: 'daily', open: '07:00', close: '01:30' }, '21:15'])
})
test('할랄이라고 공식 안내에 적힌 식당은 4곳이다', () => expect(branches.filter(f => f.food!.diet?.includes('halal')).map(f => f.sourceUrl!.slice(DINING.length)).sort()).toEqual(['emmer-pizza-bar-cafe', 'gelato-combo', 'oldtown-white-coffee', 'saffron']))
test('제2터미널 푸드코트에 가게 9곳이 있고, 그중 5곳은 24시간 연다', () => {
  const stalls = hkg.facilities.filter(f => f.food?.foodCourtId === 'HKG.food.t2court')
  expect(stalls).toHaveLength(9); expect(stalls.filter(f => f.hours.type === 'always')).toHaveLength(5)
  for (const f of stalls) expect([f.terminalId, f.floor, f.area], f.id).toEqual(['T2', '7층', 'public'])
})
test('통키바오딤은 도착홀이 아니라 제2터미널 코치홀에 있다', () => expect(brand('tong-kee-bao-dim').map(f => [f.id, f.terminalId, f.floor, f.description])).toEqual([['HKG.food.tongkee', 'T2', '3층', '코치홀']]))

test.each([['5', 1], ['15', 13], ['24', 22], ['60', 40], ['215', 201], ['520', 511]])('탑승구 %s을 찾는다', (q, from) => expect(findGates(hkg.gates, q).map(g => [g.terminalId, g.from])).toEqual([['T1', from]]))
test.each(['38', '90', '300', '510', '530'])('공식 안내에 없는 탑승구 %s은 추측하지 않는다', q => expect(findGates(hkg.gates, q)).toEqual([]))
test('어느 터미널에서 수속했든 탑승구로 가는 길을 알린다', () => {
  for (const g of hkg.gates) { expect(g.steps[0].noReturn, g.id).toBe(true); expect(g.steps.some(s => /제2터미널/.test(s.text)), g.id).toBe(true) }
  for (const from of [40, 201, 511]) expect(hkg.gates.find(g => g.from === from)!.steps.filter(s => s.shuttle).length, String(from)).toBeGreaterThan(1)
})

test('공식 운항 자료대로 항공사가 두 터미널에 나뉜다', () => {
  const codes = (t: string) => hkg.airlines.filter(a => a.terminalIds.includes(t)).map(a => a.code).sort()
  expect(codes('T2')).toEqual('5J 6E 7C AK HB HU HX KR OD PG SL UO VJ'.split(' '))
  expect(codes('T1')).toEqual(expect.arrayContaining(['CX', 'KE', 'LJ', 'TW', 'ZE', 'BX', 'YP'])); expect(codes('T1').length).toBe(61)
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

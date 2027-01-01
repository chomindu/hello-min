import { readdirSync, readFileSync } from 'node:fs'
import { findGates } from '../packages/core/src/gates.ts'
import { directionFor, directionText } from '../packages/core/src/directions.ts'
import { CATEGORIES } from '../packages/core/src/schema.ts'
import type { AirportDetail, Checked } from '../packages/core/src/schema.ts'
import { routesTo } from '../packages/core/src/transit.ts'
import { walkTo } from '../packages/core/src/walk.ts'
import { buildData, readAll, readContent } from '../scripts/build-data.ts'
import { EXITS } from '../scripts/icn/facilities.ts'

const details = buildData(readAll(), 'preview').details
const icn = details.find(d => d.airportId === 'ICN')!
/** 공공데이터 인증키로 시설을 받기 전에는 직접 넣은 시설과 음식점만 있다. 받고 나면 아래 검사가 저절로 켜진다. */
const imported = icn?.facilities.some(f => /^ICN\.\d+$/.test(f.id))
const everyChecked = (d: AirportDetail): Checked[] => [...d.facilities, ...d.directions, ...d.terminals.flatMap(t => [t.doorMap ?? [], t.counterWalk ?? []].flat()), ...d.airlines.map(a => a.purchase), ...d.counters, ...d.gates, ...d.gates.flatMap(g => g.walk ?? []), ...d.routes, ...d.routes.flatMap(r => r.boardings)]
const has = (t: string, c: string) => icn.facilities.some(f => f.terminalId === t && f.category === c)

test('터미널과 출구', () => {
  expect(icn.terminals.map(t => [t.id, t.name, t.handlesArrivals, t.exits.length])).toEqual([['T1', '제1여객터미널', true, 6], ['CA', '탑승동', false, 0], ['T2', '제2여객터미널', true, 2]])
  expect(icn.terminals.flatMap(t => t.exits).map(e => [e.id, e.name, e.floor])).toEqual([...'ABCDEF'].map(x => [`T1${x}`, `${x} 입국장`, '1층']).concat([['T2A', 'A 입국장', '1층'], ['T2B', 'B 입국장', '1층']]))
})
test('자료를 바꾸는 규칙이 아는 출구가 배치도의 출구와 같다', () => {
  for (const [building, id] of [['P01', 'T1'], ['P03', 'T2']]) {
    const { spans, lowSide } = icn.terminals.find(t => t.id === id)!.doorMap!
    expect(Object.keys(spans).map(exit => exit.slice(2)).join('')).toBe(EXITS[building]); expect(lowSide).toBe('left')
  }
})
test('입국장 부근이라고만 적힌 가게에는 출입구 번호와 정면을 적지 않는다', () => {
  const near = icn.facilities.filter(f => /입국장/.test(f.description ?? '') && f.area === 'public')
  expect(near.length).toBe(12)
  for (const f of near) {
    expect(f.door, f.id).toBeUndefined(); expect(f.nearExit, f.id).toMatch(/^T[12][A-F]$/)
    expect(icn.directions.filter(d => d.targetId === f.id && (d.side === 'front' || d.exitId === f.nearExit)), f.id).toEqual([])
  }
})
test('모든 분류에 조사 상태가 있고, 모든 자료에 출처와 확인 날짜가 있다', () => {
  for (const t of icn.terminals) expect(Object.keys(t.survey).sort()).toEqual(CATEGORIES.map(c => c.id).sort())
  for (const x of everyChecked(icn)) if (x.status === 'draft') { expect(x.sourceUrl).toBeTruthy(); expect(x.checkedAt).toBeTruthy() }
})
test.each(['T1', 'T2'])('%s에 음식점, 카페, 렌터카, 유실물관리소, 의료센터, 터미널 간 셔틀이 있다', t => {
  for (const c of ['food', 'cafe', 'rental', 'lost', 'clinic', 'shuttle']) expect(has(t, c), c).toBe(true)
})
test.skipIf(!imported)('첫 화면의 시설이 두 터미널에 모두 있다', () => {
  for (const t of ['T1', 'T2']) for (const c of ['exchange', 'atm', 'sim', 'info', 'food', 'cafe', 'convenience', 'pharmacy', 'rental']) expect(has(t, c), `${t} ${c}`).toBe(true)
})
test('1층 출입구가 적힌 시설은 그 터미널의 모든 출구에서 방향이 나온다', () => {
  const near = icn.facilities.filter(f => f.door)
  expect(near.length).toBeGreaterThan(0)
  for (const f of near) for (const e of icn.terminals.find(t => t.id === f.terminalId)!.exits) expect(directionFor(icn.directions, e.id, f.id), `${e.id} ${f.id}`).toBeTruthy()
})
test('방향이 출입구 번호 순서와 맞는다', () => {
  const side = (exit: string, id: string) => directionFor(icn.directions, exit, id)?.side
  expect(['T1A', 'T1E', 'T1F'].map(e => side(e, 'ICN.rental.sk.t1'))).toEqual(['right', 'right', 'front'])
  const donut = icn.facilities.find(f => f.name === '크리스피크림도넛' && f.terminalId === 'T1' && f.area === 'public')!
  expect(donut.door).toBe(10); expect(['T1C', 'T1D', 'T1E'].map(e => side(e, donut.id))).toEqual(['right', 'front', 'left'])
})
test('탑승동 시설은 로비에서 갈 수 있는 곳으로 나오지 않는다', () => { expect(has('CA', 'food')).toBe(true); expect(icn.facilities.filter(f => f.terminalId === 'CA' && f.area === 'public')).toEqual([]) })
test('탑승구 옆 음식점은 출국 심사 후로 표시한다', () => { for (const f of icn.facilities) if (/게이트|탑승구/.test(f.description ?? '')) expect(f.area, f.id).toBe('airside') })
test('음식점 이름에 터미널과 층을 되풀이하지 않고, 시간을 지어내지 않는다', () => {
  const menus = icn.facilities.filter(f => f.id.startsWith('ICN.menu.'))
  for (const f of menus) { expect(f.name).not.toMatch(/T[12]|\dF|GATE|_/); expect(f.hours.type === 'unknown', f.id).toBe(f.status === 'draft'); expect(f.floor, f.id).toBeTruthy() }
  for (const f of menus.filter(x => x.category === 'food')) expect(f.food!.dishes.length, f.name).toBeGreaterThan(0)
  // 메뉴 파일에 위치가 없는 가게는 위치를 공항 식음료 목록에서 옮겼다. 메뉴의 출처는 그대로 남긴다.
  for (const f of menus) expect(`${f.sourceUrl} ${f.sourcePage}`, f.id).toMatch(f.food ? /15178682/ : /15178682|공항시설 > 식음료$/)
})
test.each([
  ['1145', 'T1', '3층', 'C 체크인카운터 부근'], ['1307', 'T1', '3층', 'M 체크인카운터 부근'], ['2667', 'T1', '3층', 'H 체크인카운터 부근'], ['1399', 'T1', '3층', '5번 출입구 부근'],
  ['1387', 'T2', '3층', '11번 출입구 부근. L 체크인카운터 앞'], ['1192', 'T2', '1층', 'B입국장 부근'], ['1980', 'T2', '1층', '중앙'],
  ['1174', 'T1', '3층', '23번 탑승구 부근'], ['1207', 'T1', '3층', '24번 탑승구 부근'], ['1257', 'T2', '3층', '280번 탑승구 부근'], ['2030', 'T2', '3층', '277번 탑승구 부근'], ['2193', 'T2', '3층', '288번 탑승구 부근'],
  ['2990', 'T1', '지하 1층', '교통센터 중앙'], ['2991', 'T1', '지하 1층', '교통센터 중앙'], ['2992', 'T2', '4층', '중앙'], ['2993', 'T2', '4층', '동편'], ['2994', 'T2', '4층', '동편'],
  ...['2995', '2997', '2998', '2999', '3000'].map(n => [n, 'T2', '지하 1층', '교통센터 중앙'])
])('공항 식음료 목록에 적힌 위치: %s %s %s %s', (n, terminalId, floor, description) => {
  const f = icn.facilities.find(x => x.id === `ICN.menu.${n}`)!
  expect([f.terminalId, f.floor, f.description]).toEqual([terminalId, floor, description]); expect(f.sourceUrl).toBe('https://www.airport.kr/'); expect(f.sourcePage).toMatch(/^공항시설 > 식음료/)
})
test('1층 한가운데 있는 가게는 양쪽 출구에서 가운데를 가리킨다', () => {
  const sides = (id: string, exits: string[]) => exits.map(e => directionFor(icn.directions, e, id)?.side)
  expect(sides('ICN.menu.106', [...'ABCDEF'].map(x => `T1${x}`))).toEqual(['right', 'right', 'right', 'left', 'left', 'left'])
  expect(sides('ICN.menu.1980', ['T2A', 'T2B'])).toEqual(['right', 'left'])
  expect(sides('ICN.menu.1192', ['T2A', 'T2B'])).toEqual(['right', undefined])
})
// 공항 누리집의 1층, 3층 지도에서 눈으로 읽은 값. 왼쪽부터 A–F(제2여객터미널은 A, B) 입국장 출구에서 본 방향이고, 바로 위에 있어 한쪽을 말할 수 없으면 '-'이다.
test.each([
  ['ICN.menu.1145', '3층', 'R-LLLL'], ['ICN.menu.1307', '3층', 'RRRRR-'], ['ICN.menu.2667', '3층', 'RRR-LL'], ['ICN.menu.2419', '3층', 'RRR-LL'], ['ICN.menu.1929', '3층', 'RRRLLL'],
  ['ICN.menu.1399', '3층', 'RRFLLL'], ['ICN.menu.2640', '3층', 'RRRFLL'], ['ICN.menu.1723', '3층', 'RRRRFL'], ['ICN.shuttle.t1', '3층', 'RRRLLL'],
  ['ICN.menu.2982', '4층', '---LLL'], ['ICN.menu.2985', '4층', '---LLL'], ['ICN.menu.2986', '4층', 'RRR---'], ['ICN.menu.2989', '4층', 'RRR---'],
  ['ICN.clinic.t1', '지하 1층', '---LLL'], ['ICN.lost.t1', '지하 1층', 'RRR---'],
  ['ICN.menu.529', '3층', 'LL'], ['ICN.menu.85', '3층', 'LL'], ['ICN.menu.310', '3층', 'LL'], ['ICN.menu.198', '3층', 'RL'], ['ICN.menu.1878', '3층', 'RL'], ['ICN.menu.2306', '3층', 'RL'],
  ['ICN.menu.2586', '3층', 'RR'], ['ICN.menu.1387', '3층', 'RR'], ['ICN.shuttle.t2', '3층', 'RL'],
  ['ICN.KE.checkin.A', '3층', 'LL'], ['ICN.KE.checkin.D', '3층', 'LL'], ['ICN.KE.oz.G', '3층', 'RL'], ['ICN.KE.oz.H', '3층', 'R-'], ['ICN.KE.oz.J', '3층', 'R-'],
  ['ICN.menu.2992', '4층', 'RL'], ['ICN.menu.2993', '4층', 'R-'], ['ICN.lost.t2', '지하 1층', 'R-'], ['ICN.clinic.t2', '지하 1층', '-L'], ['ICN.rental.sk.t2', '지하 1층', '-L'],
])('다른 층은 어느 쪽 몇 층인지 알린다: %s %s %s', (id, floor, expected) => {
  const [place] = [...icn.facilities, ...icn.counters].filter(x => x.id === id), exits = icn.terminals.find(t => t.id === place.terminalId)!.exits
  const found = exits.map(e => directionFor(icn.directions, e.id, id))
  expect(found.map(x => x ? { left: 'L', right: 'R', front: 'F', back: 'B' }[x.side] : '-').join('')).toBe(expected)
  for (const x of found) if (x) expect(directionText(x)).toMatch(new RegExp(`^출구에서 (왼쪽|오른쪽|정면), ${floor}으로 이동$`))
})
test('다른 층의 방향은 모두 어느 층으로 가는지 적고, 거리는 지도에 축척이 없어 적지 않는다', () => {
  const places = [...icn.facilities, ...icn.counters, ...icn.routes.flatMap(r => r.boardings)], exits = icn.terminals.flatMap(t => t.exits.map(e => ({ ...e, terminalId: t.id })))
  for (const d of icn.directions) {
    const place = places.find(p => p.id === d.targetId)!, exit = exits.find(e => e.id === d.exitId)!
    expect(place.terminalId, d.targetId).toBe(exit.terminalId); expect(place.area, d.targetId).toBe('public'); expect(d.distanceM, d.targetId).toBeUndefined()
    expect(d.floorMove, d.targetId).toBe(place.floor === exit.floor ? undefined : `${place.floor}으로 이동`)
  }
})
// 지도에 교통센터로 내려가는 승강기가 없다. 어느 쪽으로 가라고 말하지 않고 교통센터가 어디에 있는지만 적는다.
test.each([['arex', 't1', '7번과 8번 출입구'], ['arex-express', 't1', '7번과 8번 출입구'], ['arex', 't2', '5번과 6번 출입구'], ['arex-express', 't2', '5번과 6번 출입구']])('공항철도 타는 곳은 교통센터가 어디인지 적는다: %s.%s', (id, t, doors) => {
  const b = icn.routes.find(r => r.id === id)!.boardings.find(x => x.id === `ICN.${id}.${t}`)!
  expect(b.description).toBe(`교통센터 공항철도역. 교통센터는 여객터미널 가운데 ${doors} 맞은편에 있습니다`)
  expect(icn.directions.filter(d => d.targetId === b.id)).toEqual([])
})
test('인천 홈페이지를 출처로 쓰면 첫 화면으로 연결하고 메뉴를 적는다', () => {
  for (const x of everyChecked(icn)) if (x.sourceUrl?.includes('airport.kr')) { expect(x.sourceUrl).toBe('https://www.airport.kr/'); expect(x.sourcePage).toBeTruthy() }
})
test('공식 안내가 숨겨진 대한항공 카운터와 다시 재지 않은 방향은 확인 전이다', () => expect([...icn.counters, ...icn.directions].filter(x => x.status === 'verified')).toEqual([]))

const kix = details.find(d => d.airportId === 'KIX')!
test.each([['50', 'T1'], ['101', 'CA'], ['132', 'CA'], ['208', 'T2'], ['290', 'T2']])('탑승구 %s은 %s', (q, t) => expect(findGates(icn.gates, q).map(g => g.terminalId)).toEqual([t]))
test.each(['60', '133', '200', '291'])('공식 표에 없는 탑승구 %s은 추측하지 않는다', q => expect(findGates(icn.gates, q)).toEqual([]))
test('탑승동은 셔틀트레인을 타고 되돌아올 수 없다고 알린다', () => {
  const steps = findGates(icn.gates, '110')[0].steps
  expect(steps.some(s => s.shuttle)).toBe(true); expect(steps.some(s => s.noReturn)).toBe(true)
})
test('음식점 옆 탑승구 번호는 그 건물의 탑승구 범위 안에 있다', () => {
  for (const f of icn.facilities) for (const [, n] of (f.description ?? '').matchAll(/(\d+)번 (?:게이트|탑승구)/g)) expect(findGates(icn.gates, n).map(g => g.terminalId), `${f.name} ${n}`).toEqual([f.terminalId])
})
test('공식 안내대로 항공사가 두 터미널에 나뉜다', () => {
  const at = (t: string) => icn.airlines.filter(a => a.terminalIds.includes(t)).map(a => a.code)
  expect(at('T2')).toEqual(expect.arrayContaining(['KE', 'LJ', 'RS', 'BX', 'DL', 'KL', 'AF', 'CI', 'MF', 'GA', 'AM', 'VS', 'SK'])); expect(at('T1')).toEqual(expect.arrayContaining(['7C', 'TW', 'ZE', 'YP', 'WE', 'RF']))
  expect(at('CA')).toEqual([]); expect(icn.airlines.length).toBeGreaterThan(70)
})
test('간사이에도 있는 항공사는 이름과 주소가 같다', () => {
  const pick = ({ nameKo, nameEn, siteUrl, carrier, alliance, formerly }: (typeof icn.airlines)[number]) => ({ nameKo, nameEn, siteUrl, carrier, alliance, formerly })
  for (const a of icn.airlines) { const k = kix.airlines.find(x => x.code === a.code); if (k) expect(pick(a)).toEqual(pick(k)) }
})
test('카운터는 3층 구역까지만 적고 항공편 정보를 담지 않는다', () => {
  expect(icn.counters.length).toBeGreaterThan(0)
  for (const c of icn.counters) { expect(c.floor).toBe('3층'); expect(c.zone).toMatch(/^[A-N]$/); expect(JSON.stringify(c)).not.toMatch(/\d{2}:\d{2}/) }
})
test('국내선 체크인은 3층이 아니라 제1여객터미널 1층이라고 따로 적는다', () =>
  expect(icn.facilities.filter(f => f.category === 'airline')).toEqual([expect.objectContaining({ terminalId: 'T1', floor: '1층', door: 3, name: '국내선 체크인 카운터' })]))

const route = (id: string) => icn.routes.find(r => r.id === id)!
/** 첫 정류장은 시간을 재는 기준(0분)이라 비운다. */
const stopsOf = (id: string) => route(id).stops.map(s => [s.nameKo, s.minutes?.all || undefined])
const listed = () => icn.routes.filter(r => r.stops.length)
test('공항철도 일반열차의 정류장과 시간', () => expect(stopsOf('arex')).toEqual([['인천공항2터미널', undefined], ['인천공항1터미널', 6], ['공항화물청사', 10], ['운서', 14], ['영종', 18],
  ['청라국제도시', 27], ['검암', 31], ['계양', 37], ['김포공항', 44], ['마곡나루', 47], ['디지털미디어시티', 54], ['홍대입구', 58], ['공덕', 62], ['서울역', 66]]))
test('직통열차는 공항 두 곳과 서울역에만 선다', () => expect(stopsOf('arex-express').map(([n]) => n)).toEqual(['인천공항2터미널', '인천공항1터미널', '서울역']))
test('서울 심야버스 네 노선', () => {
  expect(icn.routes.filter(r => r.kind === 'nightbus').map(r => r.number)).toEqual(expect.arrayContaining(['N6000', 'N6002', 'N6701', 'N6703']))
  expect(stopsOf('bus-N6000')).toEqual([['인천공항2터미널', undefined], ['인천공항1터미널', undefined], ['송정역', 40], ['염창역', 50], ['강남고속버스터미널', 70]])
})
test.each([['서울역', ['arex', 'arex-express', 'bus-6001', 'bus-N6701']], ['홍대입구역', ['arex', 'bus-6002', 'bus-N6002']], ['명동', ['bus-6001', 'bus-6015']], ['코엑스', ['bus-6103', 'bus-N6703']], ['수원', ['bus-N4000']]])('%s 가는 노선', (q, ids) =>
  expect(routesTo(icn.routes, q).map(w => w.route.id)).toEqual(expect.arrayContaining(ids)))
test('버스와 택시 타는 곳은 터미널마다 있고 1층은 방향이 나온다', () => {
  for (const r of icn.routes.filter(r => ['bus', 'nightbus', 'taxi'].includes(r.kind))) {
    expect(new Set(r.boardings.map(b => b.terminalId)), r.id).toEqual(new Set(['T1', 'T2']))
    for (const b of r.boardings) if (b.door && b.floor === '1층') expect(directionFor(icn.directions, icn.terminals.find(t => t.id === b.terminalId)!.exits[0].id, b.id), b.id).toBeTruthy()
  }
  for (const r of listed().filter(r => r.kind !== 'rail')) expect(r.boardings.find(b => b.terminalId === 'T1')!.door, r.id).toBeTruthy()
})
test('정류장 표는 공항에서 시작하고, 영문 이름이 있고, 시간이 줄지 않고, 터미널마다 첫차와 막차가 있다', () => {
  const cards = readContent().cards.map((c: { id: string }) => c.id)
  expect(listed().length).toBeGreaterThanOrEqual(11)
  for (const r of listed()) {
    expect(r.stops.length).toBeGreaterThan(1); expect(r.stops.slice(0, 2).map(s => s.terminalId), r.id).toEqual(['T2', 'T1'])
    for (const s of r.stops) { expect(s.nameKo, r.id).not.toMatch(/\(중\)|\//); expect(s.nameLocal, `${r.id} ${s.nameKo}`).toMatch(/^[\x20-\x7e]+$/) }
    const minutes = r.stops.flatMap(s => s.minutes?.all ?? []); expect(minutes, r.id).toEqual([...minutes].sort((a, b) => a - b))
    if (r.kind !== 'rail') for (const b of r.boardings) expect(b.first && b.last, b.id).toBeTruthy()
  }
  for (const r of icn.routes) for (const c of r.cards) expect(cards, r.id).toContain(c)
})
test('제1여객터미널의 버스 구역은 여러 출입구 앞에 걸쳐 있어 구역 전체로 방향을 정한다', () => {
  const at = (id: string) => icn.routes.flatMap(r => r.boardings).find(b => b.id === id)!
  const sides = (id: string) => [...'ABCDEF'].map(x => directionFor(icn.directions, `T1${x}`, id)?.side[0] ?? '-').join('')
  const zones = icn.routes.flatMap(r => r.boardings).filter(b => b.terminalId === 'T1' && / 서울버스 구역/.test(b.description ?? ''))
  expect(zones.length).toBeGreaterThan(20)
  for (const b of zones) { expect(b.door, b.id).toEqual([3, 7]); expect(b.description, b.id).toMatch(/^3–7번 출입구 밖/); expect(sides(b.id), b.id).toBe('rfflll') }
  expect([at('ICN.bus.gyeonggi.t1').door, sides('ICN.bus.gyeonggi.t1')]).toEqual([[7, 11], 'rrrf-l'])
  expect([at('ICN.bus.local.t1').door, sides('ICN.bus.local.t1')]).toEqual([[11, 13], 'rrrrf-'])
})
test('제2여객터미널의 버스는 교통센터 안 어느 구역인지 알린다', () => {
  const at = icn.routes.flatMap(r => r.boardings).filter(b => b.terminalId === 'T2'), text = (id: string) => at.find(b => b.id === id)!.description
  expect(text('ICN.bus.gyeonggi.t2')).toBe('교통센터 동편 경기버스 구역(36–45번 정류장)'); expect(text('ICN.bus.local.t2')).toBe('교통센터 서편 지방버스 구역(1–10번 정류장)')
  expect(text('ICN.bus.6003.t2')).toBe('교통센터 서울버스 구역(11–35번 정류장). 정류장 번호는 표나 전광판에서 확인하세요')
  // 인천 시내버스만 교통센터가 아니라 1층 밖에서 탄다. 두 곳에 나뉘어 있어 방향은 하나로 말하지 않는다
  expect(at.filter(b => b.floor === '1층' && /버스/.test(b.description ?? '')).map(b => [b.id, b.description])).toEqual([['ICN.bus.incheon.t2', '2번 출입구 밖과 8번·9번 출입구 사이 밖 인천버스 구역']])
  expect(icn.directions.filter(d => d.targetId === 'ICN.bus.incheon.t2')).toEqual([])
  expect(icn.facilities.find(f => f.id === 'ICN.ticket.bus.t2')!.description).toMatch(/^교통센터 버스 대합실 가운데\. 무인발권기는 교통센터 동편과 서편에/)
  // 번호를 아는 서울 버스는 모두 지도의 서울버스 구역 번호 안에 있다
  for (const r of icn.routes.filter(r => /^N?6\d{3}$/.test(r.number ?? ''))) for (const b of r.boardings) { const n = b.terminalId === 'T2' && /^(\d+)번/.exec(b.platform ?? '')?.[1]; if (n) { expect(Number(n), b.id).toBeGreaterThanOrEqual(11); expect(Number(n), b.id).toBeLessThanOrEqual(35) } }
})
test('정류장을 확인하지 못한 서울 버스는 번호, 방면, 공식 링크만 싣는다', () => {
  const rest = icn.routes.filter(r => r.kind === 'bus' && r.number && !r.stops.length)
  expect(rest.map(r => r.number)).toEqual(expect.arrayContaining(['6103', '6701', '6020']))
  for (const r of rest) { expect(r.status, r.id).toBe('unverified'); expect([r.first, r.last, r.interval, r.cards.length, r.services.length]).toEqual([undefined, undefined, undefined, 0, 0]) }
})
test('택시 승차장 번호가 공식 표와 같다', () =>
  expect(Object.fromEntries(icn.routes.filter(r => r.kind === 'taxi').map(r => [r.id, r.boardings.map(b => b.platform)]))).toEqual({
    'taxi-seoul': ['5C, 6C, 6D 승차장', '7C 승차장'], 'taxi-gyeonggi': ['5C, 6C, 6D 승차장', '6D 승차장'], 'taxi-incheon': ['5C, 6C, 6D 승차장', '5D 승차장'],
    'taxi-deluxe': ['7C, 8C 승차장', '7D 승차장'], 'taxi-foreign': ['4C 승차장', '3C 승차장'] }))
// 제2여객터미널은 승차장 번호가 출입구 번호와 다르다. 공항의 택시 승차장 지도에서 승차장 앞에 그려진 출입구를 적는다.
test.each([['seoul', '7C', 7, 'rf'], ['gyeonggi', '6D', [5, 6], 'rl'], ['incheon', '5D', 3, 'fl'], ['deluxe', '7D', 8, 'rf'], ['foreign', '3C', 2, 'll']] as const)('제2여객터미널 %s 택시는 %s 승차장, %j번 출입구 앞', (id, stand, door, sides) => {
  const b = route(`taxi-${id}`).boardings.find(x => x.terminalId === 'T2')!
  expect([b.platform, b.door]).toEqual([`${stand} 승차장`, door]); expect(b.buildingExit).toBe(`${[door].flat().map(n => `${n}번`).join('과 ')} 출입구에서 길 건너`)
  expect(['T2A', 'T2B'].map(e => directionFor(icn.directions, e, b.id)!.side[0]).join('')).toBe(sides)
})
test('두 터미널에 버스 표 사는 곳이 있다', () => { for (const t of ['T1', 'T2']) expect(has(t, 'ticket'), t).toBe(true) })
test('상세 자료가 있는 공항은 모두 앱에도 담긴다', () => {
  const source = readFileSync('apps/mobile/src/platform.tsx', 'utf8')
  for (const id of readdirSync('data/airports')) expect(source, id).toContain(`'airports/${id}.json'`)
})

test('탑승구까지 걷는 시간은 공식 표의 117곳뿐이고, 표에 없는 탑승구는 비워 둔다', () => {
  const minutes = (q: string) => findGates(icn.gates, q).flatMap(g => walkTo(g.walk, q))
  expect(icn.gates.map(g => g.walk!.from.reduce((n, f) => n + Object.keys(f.minutes).length, 0))).toEqual([47, 30, 40])
  expect(minutes('12')).toEqual([{ name: '2번 출국장', minutes: 3 }]); expect(minutes('50')).toEqual([{ name: '3번 출국장', minutes: 7 }])
  expect(minutes('101')).toEqual([{ name: '제1여객터미널 2번 출국장', minutes: 19 }]); expect(minutes('118')).toEqual([{ name: '제1여객터미널 3번 출국장', minutes: 12 }])
  expect(minutes('250')).toEqual([{ name: '1번 출국장', minutes: 2 }]); expect(minutes('270')).toEqual([{ name: '2번 출국장', minutes: 5 }])
  for (const q of ['4', '13', '44', '116', '208', '229', '271', '290']) expect(minutes(q), q).toEqual([])
})
test('공항철도역에서 카운터까지 걷는 시간은 초를 올려 적는다', () => {
  const [t1, ca, t2] = icn.terminals.map(t => t.counterWalk)
  expect(ca).toBeUndefined()
  expect(t1!.from).toEqual([{ name: '공항철도 인천공항1터미널역', minutes: { A: 16, B: 15, C: 14, D: 13, E: 12, F: 11, G: 10, H: 11, J: 12, K: 13, L: 14, M: 15, N: 16 } }])
  expect(t2!.from).toEqual([{ name: '공항철도 인천공항2터미널역', minutes: { A: 9, B: 8, C: 7, D: 6, E: 6, F: 7, G: 8, H: 9 } }])
  expect([t1!.asOf, icn.gates[0].walk!.asOf]).toEqual(['2022-07-12', '2019-07-11'])
})
test('철도, 버스, 택시는 두 터미널의 시설 목록에서 있음이다', () => {
  for (const t of icn.terminals.filter(x => x.handlesArrivals)) expect([t.survey.rail, t.survey.bus, t.survey.taxi], t.id).toEqual(['present', 'present', 'present'])
})

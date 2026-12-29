import { findGates } from '../packages/core/src/gates.ts'
import { directionFor } from '../packages/core/src/directions.ts'
import { CATEGORIES } from '../packages/core/src/schema.ts'
import type { AirportDetail, Checked } from '../packages/core/src/schema.ts'
import { buildData, readAll } from '../scripts/build-data.ts'
import { EXIT_DOORS } from '../scripts/icn/facilities.ts'

const details = buildData(readAll(), 'preview').details
const icn = details.find(d => d.airportId === 'ICN')!
/** 공공데이터 인증키로 시설을 받기 전에는 직접 넣은 시설과 음식점만 있다. 받고 나면 아래 검사가 저절로 켜진다. */
const imported = icn?.facilities.some(f => /^ICN\.\d+$/.test(f.id))
const everyChecked = (d: AirportDetail): Checked[] => [...d.facilities, ...d.directions, ...d.terminals.flatMap(t => t.doorMap ?? []), ...d.airlines.map(a => a.purchase), ...d.counters, ...d.gates, ...d.routes, ...d.routes.flatMap(r => r.boardings)]
const has = (t: string, c: string) => icn.facilities.some(f => f.terminalId === t && f.category === c)

test('터미널과 출구', () => {
  expect(icn.terminals.map(t => [t.id, t.name, t.handlesArrivals, t.exits.length])).toEqual([['T1', '제1여객터미널', true, 6], ['CA', '탑승동', false, 0], ['T2', '제2여객터미널', true, 2]])
  expect(icn.terminals.flatMap(t => t.exits).map(e => [e.id, e.name, e.floor])).toEqual([...'ABCDEF'].map(x => [`T1${x}`, `${x} 입국장`, '1층']).concat([['T2A', 'A 입국장', '1층'], ['T2B', 'B 입국장', '1층']]))
})
test('출구 앞 출입구 번호가 자료를 바꾸는 규칙과 같다', () => {
  for (const [building, id] of [['P01', 'T1'], ['P03', 'T2']]) {
    const { spans, lowSide } = icn.terminals.find(t => t.id === id)!.doorMap!
    expect(Object.fromEntries(Object.entries(spans).map(([exit, [low]]) => [exit.slice(2), low]))).toEqual(EXIT_DOORS[building]); expect(lowSide).toBe('left')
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
  for (const f of menus) { expect(f.name).not.toMatch(/T[12]|\dF|GATE|_/); expect(f.hours).toEqual({ type: 'unknown' }); expect(f.floor, f.id).toBeTruthy(); expect(f.sourceUrl).toContain('15178682') }
  for (const f of menus.filter(x => x.category === 'food')) expect(f.food!.dishes.length, f.name).toBeGreaterThan(0)
})
test('인천 홈페이지를 출처로 쓰면 첫 화면으로 연결하고 메뉴를 적는다', () => {
  for (const x of everyChecked(icn)) if (x.sourceUrl?.includes('airport.kr')) { expect(x.sourceUrl).toBe('https://www.airport.kr/'); expect(x.sourcePage).toBeTruthy() }
})
test('사람이 확인하기 전에는 확인됨이 없다', () => expect(everyChecked(icn).filter(x => x.status === 'verified')).toEqual([]))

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

import { gzipSync } from 'node:zlib'
import { findGates } from '../packages/core/src/gates.ts'
import { CATEGORIES } from '../packages/core/src/schema.ts'
import type { AirportDetail, Checked } from '../packages/core/src/schema.ts'
import { examplesFor } from '../packages/ui/src/screens/Home.tsx'
import { nightPlaces, timesFrom } from '../packages/core/src/arrive.ts'
import { isOpen } from '../packages/core/src/time.ts'
import { routesTo, stopsFor } from '../packages/core/src/transit.ts'
import { buildData, readAll, readContent } from '../scripts/build-data.ts'

const details = buildData(readAll(), 'preview').details
const get = (id: string) => details.find(d => d.airportId === id)!
const everyChecked = (d: AirportDetail): Checked[] => [...d.facilities, ...d.directions, ...d.airlines.map(a => a.purchase), ...d.counters, ...d.gates, ...d.routes, ...d.routes.flatMap(r => r.fare ? [r.fare] : []), ...d.routes.flatMap(r => r.boardings)]
const cards = readContent().cards.map((c: { id: string }) => c.id)
const KANA_HANJA = /[぀-ヿ㐀-鿿]/

// 공식 페이지와 맞춰 본 것. 맞춰 보았을 때만 늘린다. 남은 시설은 verified-data.test.ts에 있다 (2027-01-01)
const confirmed = (d: AirportDetail): Checked[] => everyChecked(d).filter(x => !(d.directions as Checked[]).includes(x))
test('나리타 버스의 타는 곳은 모두 확인됨이고, 확인하지 않은 길 설명을 함께 싣지 않는다', () => {
  const stops = get('NRT').routes.filter(r => r.kind === 'bus').flatMap(r => r.boardings)
  expect(stops.length).toBeGreaterThan(70)
  for (const b of stops) { expect(b.status, b.id).toBe('verified'); expect(b.description, b.id).toBeUndefined() }
})
describe.each(['HND', 'NRT', 'FUK', 'PUS', 'GMP'])('%s', code => {
  const d = get(code)
  test('모든 분류에 조사 상태가 있고, 조사한 자료에 출처와 날짜가 있으며, 확인됨은 공식 페이지와 맞춰 본 것뿐이다', () => {
    for (const t of d.terminals) expect(Object.keys(t.survey).sort()).toEqual(CATEGORIES.map(c => c.id).sort())
    for (const x of everyChecked(d)) {
      if (x.status === 'verified') expect(confirmed(d)).toContain(x)
      if (x.status !== 'draft' && x.status !== 'verified') continue
      expect(x.sourceUrl).toBeTruthy()
      if (/pasmo\.co\.jp\/kr\/tourist-pasmo\/$|fukuoka\.lg\.jp\/hayakaken\/|nimoca\.jp\/|information-office0[69]\.html$/.test(x.sourceUrl ?? '') || (code === 'HND' && /tenant_00(400|028|501|065|593)\.html$/.test(x.sourceUrl ?? ''))) {
        expect(x.checkedAt).toBe('2027-01-02')
      } else {
        expect(['2026-12-30', '2026-12-31', '2027-01-01']).toContain(x.checkedAt)
      }
    }
  })
  test('왼쪽·오른쪽, 이름 속 층, 번역하지 않은 글을 싣지 않는다', () => {
    for (const f of d.facilities) {
      expect(`${f.name} ${f.description ?? ''}`, f.id).not.toMatch(/왼쪽|오른쪽|^※/)
      expect(f.name, f.id).not.toMatch(/\d층|\b\dF\b/); expect(`${f.name} ${f.description ?? ''}`, f.id).not.toMatch(KANA_HANJA)
    }
    for (const s of d.routes.flatMap(r => r.stops)) expect(s.nameKo).not.toMatch(KANA_HANJA)
  })
  test('탑승구 옆 시설은 로비 시설로 적지 않는다', () => { for (const f of d.facilities) if (/\d번 (탑승구|게이트)/.test(f.description ?? '')) expect(f.area, f.id).not.toBe('public') })
  test('도착 로비에 여행객이 처음 찾는 시설이 있다', () => {
    const at = d.terminals.find(t => t.exits.length)!.id
    for (const c of ['exchange', 'sim', 'info', 'food', 'storage']) expect(d.facilities.some(f => f.terminalId === at && f.area === 'public' && f.category === c), c).toBe(true)
  })
  test('노선은 공항에서 시작하고, 카드가 실제로 있고, 첫차와 막차는 시각이다', () => {
    for (const r of d.routes) {
      if (r.stops.length) expect(r.stops[0].terminalId, r.id).toBeTruthy()
      for (const c of r.cards) expect(cards, r.id).toContain(c)
      for (const x of [r, ...r.boardings]) for (const t of [x.first, x.last]) if (t) expect(t, r.id).toMatch(/^\d{2}:\d{2}(\(주말·공휴일 \d{2}:\d{2}\))?$/)
    }
  })
  test('다른 공항에도 있는 항공사는 이름과 주소가 같다', () => {
    const pick = ({ nameKo, nameEn, siteUrl, carrier, alliance, formerly }: AirportDetail['airlines'][number]) => ({ nameKo, nameEn, siteUrl, carrier, alliance, formerly })
    for (const o of details) for (const a of d.airlines) { const k = o.airlines.find(x => x.code === a.code); if (k) expect(pick(a), `${o.airportId} ${a.code}`).toEqual(pick(k)) }
  })
})
// 화면이 내려받는 것은 압축한 파일이다. 하네다에 빠진 시설을 넣으면서 압축 전 크기 400KB 대신 압축한 크기로 본다.
test.each(details.map(d => [d.airportId, d] as const))('%s: 상세 자료는 압축해서 100KB를 넘지 않는다', (_, d) => expect(gzipSync(JSON.stringify(d)).length).toBeLessThan(100_000))

test('찾기 칸의 예시는 그 공항에서 실제로 갈 수 있는 곳이다', () => {
  for (const a of readContent().airports as { id: string; countryId: 'KR' | 'JP' | 'HK'; hasDetail: boolean }[]) { const d = get(a.id); if (d) for (const to of examplesFor(a)) expect(routesTo(d.routes, to).length, `${a.id} ${to}`).toBeGreaterThan(0) }
})
test('층을 두 번 적지 않는다', () => { for (const c of ['HND', 'NRT', 'FUK', 'PUS', 'GMP']) for (const f of get(c).facilities) if (f.floor) expect(f.description?.startsWith(f.floor + ' ') ?? false, f.id).toBe(false) })

test('도착 터미널과 층', () => {
  expect(Object.fromEntries(['HND', 'NRT', 'FUK', 'PUS', 'GMP'].map(c => [c, get(c).terminals.flatMap(t => t.exits.map(e => `${t.id} ${e.floor}`))]))).toEqual({
    HND: ['T3 2층', 'T2 2층'], NRT: ['T1 1층', 'T1 1층', 'T2 1층', 'T2 1층', 'T3 1층'], FUK: ['INT 1층'], PUS: ['INT 1층', 'INT 1층'], GMP: ['INT 1층'] })
})
// 공항 버스 표에 "운휴 중"이라고 적힌 노선은 탈 수 없으므로 싣지 않는다. (2027-01-01)
test.each(['후지사와', '도라노몬', '시오도메'])('하네다에서 쉬고 있는 %s행 버스는 싣지 않는다', to =>
  expect(get('HND').routes.filter(r => r.kind === 'bus' && r.toward.includes(to)).map(r => r.id)).toEqual([]))
// 공항 버스 페이지에서 터미널 단추를 누르면 나오는 정류장 번호. [노선, 제1, 제2, 제3터미널] (2027-01-01)
test.each([['lcb-tokyo', '7번', '6번', '4번, 5번'], ['lcb-ikebukuro', '3번', '7번', '6번'], ['lcb-shibuya', '3번', '7번', '6번'], ['lcb-toyosu', '3번', '7번', '6번'], ['lcb-shinkiba', '3번', '7번', '6번'],
  ...['01', '02', '03', '04', '05', '11', '18', '19', '20'].map(n => [`bus-${n}`, '10번', '17번', '9번']), ['bus-06', '11번', '16번', '8번'], ['bus-07', '12번', '15번', '7번'], ['bus-08', '4번', '12번', '10번'], ['bus-09', '8번', '10번', '11번'],
  ['bus-10', '4번', '12번', '10번'], ['bus-12', '12번', '15번', '7번'], ...['13', '14', '15', '21'].map(n => [`bus-${n}`, '8번', '10번', '11번']), ['bus-16', '11번', '16번', '8번'], ['bus-17', '30번', '2번, 3번, 4번']])('나리타 %s 버스의 정류장 번호', (id, ...stops) => {
  const r = get('NRT').routes.find(r => r.id === id)!
  expect(r.boardings.map(b => b.platform)).toEqual(stops.map(n => `${n} 정류장`)); expect(r.boardings.map(b => b.floor)).toEqual(stops.map(() => '1층'))
  for (const b of r.boardings) expect(b.description ?? '').not.toMatch(/정류장 번호/)
})
test.each([['오다이바', 'bus-18'], ['롯폰기', 'bus-19'], ['가부키초', 'bus-20'], ['기사라즈', 'bus-21'], ['신키바', 'bus-05'], ['니시고쿠분지', 'bus-06']])('나리타에서 %s 가는 버스가 있다', (to, id) =>
  expect(routesTo(get('NRT').routes, to).map(w => w.route.id)).toContain(id))
// 요일마다 다른 시간을 첫 줄만 적으면 다른 날에 헛걸음한다. 일본어 페이지의 시간을 모두 적는다.
test.each([['t1-3', '평일 07:00–21:00, 토·일·공휴일 08:00–21:00'], ['t1-6', '월 08:00–23:00, 화–토 06:00–23:00, 일 06:00–21:00'], ['t1-9', '월 08:00–24:00, 화–토 00:00–24:00, 일 00:00–21:00'], ['t2-3', '월 08:00–24:00, 화–토 00:00–24:00, 일 00:00–21:00'],
  ['t3', '월 08:00–24:00, 화–토 00:00–24:00, 일 00:00–21:00'], ['t1-13', '월 07:00–23:00, 화–토 06:00–23:00, 일 06:00–21:00'], ['t2-7', '월 07:00–23:00, 화–토 06:00–23:00, 일 06:00–21:00'], ['t2-6', '평일 07:00–23:00, 토·일·공휴일 07:00–21:00']])('나리타 ATM %s의 시간을 요일마다 적는다', (id, text) =>
  expect(get('NRT').facilities.find(f => f.id === `NRT.atm.${id}`)!.hours).toEqual({ type: 'text', text }))
test('나리타 제1터미널 북쪽윙 3층 세븐은행 ATM의 시간', () => expect(get('NRT').facilities.find(f => f.id === 'NRT.atm.t1')!.hours).toEqual({ type: 'daily', open: '06:00', close: '23:00' }))
// 제2터미널 도착 로비에는 A와 B 두 출구가 100m쯤 떨어져 있어, 왼쪽과 오른쪽이 서로 뒤바뀐다.
test('나리타 제2터미널은 도착 로비 A와 B 출구를 따로 고른다', () =>
  expect(get('NRT').terminals.find(t => t.id === 'T2')!.exits.map(e => [e.id, e.name])).toEqual([['T2A', '도착 로비 A 출구'], ['T2B', '도착 로비 B 출구']]))
// 한국어 페이지는 게이요은행을 지바은행으로 잘못 옮겼다. 일본어 페이지와 공항 지도는 게이요은행이다.
test.each([['atm.t1-9', '지바은행 ATM'], ['atm.t1-11', '게이요은행 ATM'], ['atm.t2-3', '지바은행 ATM'], ['atm.t2-5', '게이요은행 ATM']])('나리타 %s은 %s이다', (id, name) =>
  expect(get('NRT').facilities.find(f => f.id === `NRT.${id}`)!.name).toBe(name))
test.each([['atm.t2-2', '세븐일레븐 안'], ['atm.t2-11', '세븐일레븐 안'], ['atm.t1-5', '미니스톱 안']])('나리타 %s은 %s에 있다고 알린다', (id, text) =>
  expect(get('NRT').facilities.find(f => f.id === `NRT.${id}`)!.description).toContain(text))
test.each([['hotel.t2-2', '지하 1층'], ['shuttle.t2', '1층'], ['shuttle.t3', '1층'], ['dutyfree.fa-so-la_arrival_duty_free_t3', '1층']])('나리타 %s의 층은 공항 지도대로 %s이다', (id, floor) =>
  expect(get('NRT').facilities.find(f => f.id === `NRT.${id}`)!.floor).toBe(floor))
test('나리타 FUKUTOMI는 주차장 건물에 있고 지금은 쉰다고 알린다', () => {
  const f = get('NRT').facilities.find(f => f.id === 'NRT.shop.t1cb01_t0001u')!
  expect(f.name).toBe('FUKUTOMI(임시 휴업 중)'); expect(f.description).toMatch(/P-1 주차장/); expect(f.description).not.toMatch(/중앙빌딩/)
})
test.each([['HND', 'https://platinumaps.jp/d/haneda?culture=ko'], ['NRT', 'https://www.narita-airport.jp/ko/map/']])('%s의 공식 지도를 열 수 있다', (id, url) =>
  expect((readContent().airports as { id: string; mapUrl?: string }[]).find(a => a.id === id)!.mapUrl).toBe(url))
test.each([['HND', '시나가와', 'keikyu-tokyo'], ['HND', '하마마쓰초', 'monorail'], ['HND', '나리타공항', 'nrt-rail'], ['NRT', '우에노', 'skyliner'], ['NRT', '신주쿠', 'nex'], ['NRT', '하네다공항', 'access-express'],
  ['FUK', '하카타역', 'subway-kuko'], ['FUK', '덴진', 'subway-kuko'], ['FUK', '유후인', 'bus-yufuin'], ['FUK', '다자이후', 'bus-dazaifu'], ['PUS', '해운대', 'limo-1'], ['PUS', '서면', 'limo-2'], ['PUS', '사상', 'bglrt-sasang'],
  ['GMP', '홍대', 'arex-seoul'], ['GMP', '여의도', 'line9'], ['GMP', '광화문', 'line5'], ['GMP', '인천공항', 'arex-icn']])('%s에서 %s 가는 노선에 %s가 있다', (code, to, id) => expect(routesTo(get(code).routes, to).map(w => w.route.id)).toContain(id))

test('후쿠오카 지하철은 국내선에서만 탄다고 알린다', () => {
  const subway = get('FUK').routes.find(r => r.id === 'subway-kuko')!
  expect(subway.boardings.map(b => b.terminalId)).toEqual(['DOM']); expect(subway.caution).toMatch(/국내선 터미널에만/)
  expect(get('FUK').facilities.filter(f => f.category === 'shuttle').map(f => f.terminalId).sort()).toEqual(['DOM', 'INT'])
})
// 공항 지도에서 분홍으로 칠한 구역은 보안검사를 지나야 들어간다. 매장 페이지에도 "保安検査通過後エリア"라고 적혀 있다.
test.each(['FUK.shop.int-5', 'FUK.cafe.int-2', 'FUK.shop.int-10', 'FUK.shop.int-11', 'FUK.shop.int-12', 'FUK.nursing.int'])('후쿠오카 %s은 보안검사를 지난 구역에 있다', id => expect(get('FUK').facilities.find(f => f.id === id)!.area).toBe('airside'))
test.each([
  ['INT', 'water', '1층', 2, 1], ['INT', 'water', '3층', 1, 6], ['INT', 'charging', '1층', 2, 1], ['INT', 'charging', '3층', 2, 11], ['INT', 'smoking', '1층', 1, 1], ['INT', 'smoking', '3층', 1, 1], ['INT', 'nursing', '1층', 1, 1], ['INT', 'dutyfree', '3층', 0, 5], ['DOM', 'charging', '2층', 1, 12],
])('후쿠오카 지도의 표지 수대로 적는다: %s %s %s 로비 %i곳, 보안검사 뒤 %i곳', (t, c, floor, lobby, inside) => {
  const count = (open: boolean) => get('FUK').facilities.filter(f => f.terminalId === t && f.category === c && f.floor === floor && (f.area === 'public') === open).reduce((n, f) => n + (f.places ?? 1), 0)
  expect([count(true), count(false)]).toEqual([lobby, inside])
})
test('후쿠오카 국제선 택시는 번호별로 어디서 타는지 알린다', () => {
  const taxi = get('FUK').routes.flatMap(r => r.boardings).find(b => b.id === 'FUK.taxi.int')!
  expect(taxi.platform).toBe('2번, 3번 승차장'); expect(taxi.description).toMatch(/프리미엄 택시는 4번.*예약한 택시는 .*12번/)
})
test('이름이 같은 후쿠오카 국제선 4층 가챠 두 곳은 설명으로 구별한다', () => expect(get('FUK').facilities.filter(f => f.id === 'FUK.shop.int-15' || f.id === 'FUK.shop.int-16').map(f => f.description)).toEqual(['유료 대합실 B 앞', '북쪽 송영 데크 근처']))
test.each([['51', 50], ['52B', 50], ['55', 53], ['503', 501], ['8', 1], ['82', 81]])('후쿠오카 탑승구 %s을 찾는다', (q, from) => expect(findGates(get('FUK').gates, q).map(g => g.from)).toEqual([from]))
test('탑승구 범위를 확인하지 못한 나리타는 비워 둔다', () => expect(get('NRT').gates).toEqual([]))
test.each([['GMP', 34, '왼쪽'], ['PUS', 3, '오른쪽']] as const)('%s 국제선은 확인된 탑승구만 안내한다', (code, number, side) => {
  const gates = get(code).gates
  const found = findGates(gates, String(number))
  expect(found).toHaveLength(1)
  expect(found[0]).toMatchObject({ terminalId: 'INT', flights: 'international', from: number, to: number, status: 'verified' })
  expect(found[0].steps[0].text).toContain(side)
  for (const q of [String(number - 1), code === 'GMP' ? '41' : '4', number + 'A']) expect(findGates(gates, q)).toEqual([])
})
test('김포 국제선 숫자 탑승구와 R 탑승구를 구별한다', () => {
  const gates = get('GMP').gates
  for (const q of ['35', '40', 'r1', 'Ｒ２']) expect(findGates(gates, q)).toHaveLength(1)
  for (const q of ['1', '2', 'R3', 'R34', '1R']) expect(findGates(gates, q)).toHaveLength(0)
})
// 하네다 공식 지도의 탑승구 표시 (2027-01-01)
test.each([['105', 'T3', '3층'], ['108A', 'T3', '3층'], ['114', 'T3', '3층'], ['131', 'T3', '1층'], ['139', 'T3', '1층'], ['140', 'T3', '2층'], ['149', 'T3', '2층'], ['66', 'T2', '2층'], ['73', 'T2', '2층'], ['700', 'T2', '1층'], ['47', 'T2', '2층'], ['51B', 'T2', '2층'], ['65', 'T2', '2층'], ['511', 'T2', '1층'],
  ['5A', 'T1', '2층'], ['22', 'T1', '2층'], ['29', 'T1', '2층'], ['30', 'T1', '1층'], ['91', 'T1', '1층']])('하네다 탑승구 %s은 %s %s', (q, t, f) => expect(findGates(get('HND').gates, q).map(g => [g.terminalId, g.floor])).toEqual([[t, f]]))
test.each(['23', '24', '46', '74', '104', '115', '130', '150', '512', '703'])('하네다 지도에 없는 탑승구 %s은 추측하지 않는다', q => expect(findGates(get('HND').gates, q)).toEqual([]))
test('하네다 제2터미널은 66번부터 국제선이고 앞 번호는 국내선이다', () => {
  const f = (q: string) => findGates(get('HND').gates, q)[0].flights
  expect(['65', '500', '66', '702', '5A', '140'].map(f)).toEqual(['domestic', 'domestic', 'international', 'international', 'domestic', 'international'])
  for (const g of get('HND').gates) expect(g.steps.some(s => s.noReturn), g.id).toBe(g.flights === 'international')
})
test('국제선 시설 설명에 나오는 하네다 탑승구는 그 터미널에 있다', () => {
  for (const f of get('HND').facilities) for (const [, n] of (f.description ?? '').matchAll(/(\d+)번 (?:게이트|탑승구)/g)) expect(findGates(get('HND').gates, n).map(g => g.terminalId), `${f.name} ${n}`).toEqual([f.terminalId])
})
// 철도 회사의 시각표에 적힌 첫차와 막차. 요일마다 다르면 평일 첫차를 적고 다른 날은 주의에 적는다. (2027-01-01)
test.each([['NRT', 'nex', ['07:37 21:44', '07:40 21:47', '07:40 21:47']], ['NRT', 'jr-rapid', ['06:52 22:57', '06:55 23:00', '06:55 23:00']], ['HND', 'monorail', ['05:09 00:10', '05:03 00:05', '05:05 00:06']]] as const)('%s %s의 터미널별 첫차와 막차', (a, id, times) => {
  const r = get(a).routes.find(r => r.id === id)!
  expect(r.boardings.map(b => `${b.first} ${b.last}`)).toEqual(times)
})
test('요일에 따라 다른 첫차와 더 늦은 열차를 함께 알린다', () => {
  const c = (a: string, id: string) => get(a).routes.find(r => r.id === id)!.caution
  expect(c('HND', 'monorail')).toMatch(/토·일·일본 공휴일.*04:30/); expect(c('NRT', 'jr-rapid')).toMatch(/지바.*23:42.*23:44/)
})
test('하네다와 나리타에는 밤새 여는 곳이 로비에 있다', () => { for (const [c, t] of [['HND', 'T3'], ['NRT', 'T2'], ['NRT', 'T3']]) expect(nightPlaces(get(c).facilities, t).length, `${c} ${t}`).toBeGreaterThan(0) })
test('이름에 외국어로 된 휴업 표시를 남기지 않는다', () => {
  const marked = details.flatMap(d => d.facilities).filter(f => /closed|休業|閉店/i.test(`${f.name} ${f.food?.nameLocal ?? ''}`))
  expect(marked.map(f => f.id)).toEqual([])
})
test('공사로 쉬는 하네다 요시노야는 이름만 보아도 휴업 중인 것을 안다', () => {
  const f = get('HND').facilities.find(x => x.id === 'HND.food.00065')!
  expect([f.name, f.food!.nameLocal, f.hours]).toEqual(['Yoshinoya(공사로 휴업 중)', '吉野家', { type: 'text', text: '휴업 중. 2027년 4월 하순에 다시 열 예정' }])
})
test('다시 문을 연 하네다 긴자 라이온은 휴업 표시 없이 평소 시간과 마지막 주문을 알린다', () => {
  const f = get('HND').facilities.find(x => x.id === 'HND.food.00363')!
  expect([f.name, f.hours, f.food!.lastOrder]).toEqual(['GINZA LION HANEDA MARKET PLACE', { type: 'daily', open: '11:00', close: '21:00' }, '20:30'])
})
test('공식 페이지에서 임시 시간이 빠진 ANA 행거베이 키친은 평소 시간만 알린다', () => {
  const f = get('HND').facilities.find(x => x.id === 'HND.food.00501')!
  expect([f.hours, f.food!.lastOrder]).toEqual([{ type: 'daily', open: '14:00', close: '19:30' }, '19:20'])
})
test('여는 시각과 닫는 시각이 같은 영업 시간은 적지 않는다', () => {
  const same = details.flatMap(d => d.facilities).filter(f => f.hours.type === 'daily' && f.hours.open === f.hours.close)
  expect(same.map(f => f.id)).toEqual([])
})
const shop = (id: string) => get('HND').facilities.find(f => f.id === `HND.${id}`)!
// 한국어 페이지가 토요일을 빠뜨리고 옮긴 가게는 일본어 페이지를 출처로 적는다.
test.each([
  ['낮에 쉬는 식당', 'food.00027', '', '평일 11:00–15:00(마지막 주문 14:30), 17:00–21:00(마지막 주문 20:15). 토·일·일본 공휴일 11:00–21:00(마지막 주문 20:15)'],
  ['입장 마감이 따로 있는 식당', 'food.00034', '', '월–금 11:00–20:30(입장 마감 19:30, 마지막 주문 19:45), 토·일·일본 공휴일 10:30–21:00(입장 마감 20:00, 마지막 주문 20:15)'],
  ['격주로 쉬는 식당', 'food.00568', 'ko/', '11:00–15:00(마지막 주문 14:30), 17:00–22:00(마지막 주문 20:30). 둘째·넷째 수요일에는 쉽니다'],
  ['낮에 두 번 닫는 면세점', 'dutyfree.00463', 'ko/', '06:35–다음 날 01:15. 12:15–13:55, 15:25–16:40에는 잠시 닫습니다'],
  ['예약에 맞춰 여는 면세품 인도장', 'dutyfree.00468', 'ko/', '예약한 시간에 맞춰 엽니다'],
  ['주말에 일찍 여는 주점', 'food.00594', 'ko/', '평일 11:00–22:00, 토·일·일본 공휴일 10:00–22:00'],
  ['수요일에 쉬는 카페', 'cafe.00208', 'ko/', '09:00–19:30(마지막 주문 19:00). 수요일에는 쉽니다'],
  ['비행기에 맞춰 여는 도착 면세점', 'dutyfree.00464', 'ko/', '04:30–23:20 사이에 비행기 운항에 맞춰 엽니다'],
  ['닫는 시각이 날마다 다른 편의점', 'convenience.00475', 'ko/', '05:00부터 국내선 마지막 비행기가 도착할 때까지'],
])('하네다 가게의 영업 시간과 출처는 그 가게의 공식 페이지를 따른다: %s', (_, id, lang, text) => {
  expect([shop(id).hours, shop(id).sourceUrl]).toEqual([{ type: 'text', text }, `https://tokyo-haneda.com/${lang}shop_and_dine/detail/tenant_${id.split('.')[1]}.html`])
})
test.each([['food.00049', '02:29', '02:30'], ['food.85218', '00:59', '01:00'], ['food.00067', '01:59', '02:00'], ['food.100132', '01:59', '02:00']])('하네다의 새벽에 닫는 식당 %s: %s에는 열려 있고 %s에는 닫혀 있다', (id, open, closed) => {
  const at = (time: string) => isOpen(shop(id).hours, new Date(`2026-12-31T${time}:00+09:00`), 'Asia/Tokyo')
  expect([at(open), at(closed), at('05:00')]).toEqual([true, false, true])
})
// 마지막 주문 칸은 화면이 영업 시간 뒤에 붙인다. 글에도 적으면 두 번 나온다.
test('마지막 주문은 칸과 글 가운데 한 곳에만 적는다', () => {
  const twice = details.flatMap(d => d.facilities).filter(f => f.food?.lastOrder && f.hours.type === 'text' && f.hours.text.includes('마지막 주문'))
  expect(twice.map(f => f.id)).toEqual([])
})
test.each([
  ['HND.food.00067', { type: 'daily', open: '04:00', close: '02:00' }, '01:50'], ['HND.food.00174', { type: 'daily', open: '11:00', close: '21:30' }, '21:00'],
  // 연말에만 바뀐 시간이 아니라 평소 시간을 적는다
  ['HND.food.00192', { type: 'daily', open: '11:00', close: '20:20' }, '20:00'], ['HND.food.00003', { type: 'daily', open: '05:30', close: '19:00' }, '18:30'], ['HND.food.00374', { type: 'daily', open: '09:00', close: '21:00' }, '20:30'],
  ['FUK.food.int', { type: 'text', text: '07:00부터' }, '20:45'], ['FUK.cafe.int', { type: 'text', text: '07:00부터' }, '21:00'], ['NRT.food.botejyuexpress', { type: 'text', text: '05:00부터' }, '22:00'],
])('%s 음식점은 영업 시간과 마지막 주문을 따로 알린다', (id, hours, lastOrder) => {
  const f = get(id.slice(0, 3)).facilities.find(x => x.id === id)!
  expect([f.hours, f.food!.lastOrder]).toEqual([hours, lastOrder])
})
test('하네다 가게는 모두 영업 시간을 알리고 자기 공식 페이지를 출처로 적는다', () => {
  const shops = get('HND').facilities.filter(f => f.sourcePage === '쇼핑·식사')
  expect(shops.filter(f => f.hours.type === 'unknown').map(f => f.id)).toEqual([])
  const pages = (f: { id: string }) => ['', 'ko/'].map(lang => `https://tokyo-haneda.com/${lang}shop_and_dine/${f.id === 'HND.food.100099' ? 'sorachika' : `detail/tenant_${f.id.split('.')[2]}`}.html`)
  expect(shops.filter(f => !pages(f).includes(f.sourceUrl!)).map(f => f.id)).toEqual([])
})
// 공식 한국어 페이지가 "셋째 월요일"을 "제 3월"로 잘못 옮겨, 일본어 페이지를 출처로 적는다.
test('하네다 제2터미널 유초 은행 ATM은 셋째 월요일에 늦게 여는 것을 알린다', () => {
  expect([shop('atm.t2-3').hours, shop('atm.t2-3').sourceUrl]).toEqual([{ type: 'text', text: '05:00–23:55, 매월 셋째 월요일은 07:00–23:55' }, 'https://tokyo-haneda.com/service/facilities/bank.html'])
})
test('하네다 시설은 모두 그 시설을 안내하는 공식 페이지를 출처로 적는다', () => {
  // 공항이 아니라 철도 회사나 병원, 가게가 스스로 안내하는 곳은 그 누리집을 적는다.
  const own = /^https:\/\/(tokyo-haneda\.com\/(ko\/)?(service\/facilities|shop_and_dine|access|lost)\/|platinumaps\.jp\/d\/haneda|www\.(pasmo\.co\.jp|kdu\.ac\.jp\/hospital\/haneda3|keikyu\.co\.jp|jreast\.co\.jp|kokumin\.co\.jp|matsukiyococokara-online\.com|subway\.co\.jp)\/|map\.mcdonalds\.co\.jp\/)/
  expect(get('HND').facilities.filter(f => !own.test(f.sourceUrl!)).map(f => f.id)).toEqual([])
})
// 구역은 확인 중일 때도 공개 사이트에 나온다. 시설 목록과 다르면 가게 페이지와 공항 지도를 따른다.
test.each([
  ['출국 심사 뒤의 서점 겸 약국', 'airside', ['pharmacy.t3', 'pharmacy.t3-2']],
  ['제2터미널 국제선 탑승구 옆 보험 자동판매기', 'airside', ['insurance.t2-3', 'insurance.t2-4']],
  ['제2터미널 국제선 탑승구 옆 베이비룸', 'airside', ['nursing.t2-8']],
  ['제2터미널 국내선 탑승구 옆 업무 공간', 'domestic', ['business.t2', 'business.t2-2']],
])('하네다 시설은 실제로 있는 구역에 둔다: %s', (_, area, ids) => expect(ids.map(id => shop(id)?.area)).toEqual(ids.map(() => area)))
// 시설 목록에 예전 시간이 남은 약국은 가게마다 있는 자기 페이지를 따른다.
test.each([
  ['공휴일에도 요일을 따르는 ATM', 'atm.t1-5', { type: 'text', text: '월 07:00–23:00, 화–금 06:00–23:00, 토 06:00–22:00, 일 08:00–21:00. 일본 공휴일에는 그 요일의 시간을 따릅니다' }],
  ['평일에만 여는 치과', 'clinic.t1-2', { type: 'text', text: '평일 10:00–13:00(접수는 12:30까지), 14:00–18:00(접수는 17:30까지). 토·일·일본 공휴일에는 쉽니다' }],
  ['주말에 낮에 쉬는 약국', 'pharmacy.t1', { type: 'text', text: '월–금 09:00–17:00. 토·일·일본 공휴일 09:00–12:00, 13:00–17:00' }],
  ['아침 일찍 여는 약국', 'pharmacy.t2', { type: 'daily', open: '07:00', close: '20:00' }],
  ['새벽까지 여는 약국', 'pharmacy.t3', { type: 'daily', open: '06:30', close: '01:00' }],
  ['업무마다 시간이 다른 승차권 창구', 'ticket.t3', { type: 'text', text: 'JR 승차권 07:00–20:00, 관광 승차권·숙소 예약 06:00–23:00' }],
  ['국내선만 있는 터미널의 유실물 문의', 'lost.t1', { type: 'daily', open: '09:00', close: '20:00' }],
  ['국내선과 국제선이 있는 터미널의 유실물 문의', 'lost.t2', { type: 'text', text: '국내선 09:00–20:00, 국제선 24시간' }],
  ['공식 페이지에 시간이 없는 와이파이', 'wifi.t3', { type: 'unknown' }],
])('하네다 시설의 시간은 공식 페이지를 따른다: %s', (_, id, hours) => expect(shop(id).hours).toEqual(hours))
test('하네다 시설은 이름만 보아도 무엇을 하는 곳인지 안다', () => {
  expect(['deck.t2-2', 'storage.t2-4', 'delivery.t3-3', 'delivery.t3-4', 'insurance.t2', 'insurance.t2-2', 'insurance.t3-3'].map(id => shop(id).name)).toEqual([
    "실내 전망층 'FLIGHT DECK TOKYO'", '야마토운수 수하물 보관', '야마토운수(보내는 곳)', '야마토운수(찾는 곳)', '도쿄해상 국내여행보험 카운터', '도쿄해상 해외여행보험 카운터', '도쿄해상 여행보험 자동판매기'])
})
test.each([
  ['짐 보관 요금', 'storage.t1', ['120cm 미만 800엔', '200cm 미만 1,000엔', '300cm까지 2,000엔']], ['짐 포장 요금', 'wrapping.t3', ['160cm 미만 1,500엔', '골프 가방', '2,500엔']],
  ['면세 확인 준비물', 'taxrefund.t3', ['짐을 부치기 전에', '여권']], ['회원 전용 라운지', 'lounge.t3-3', ['프라이어리티 패스 회원만']], ['반려동물 호텔 위치', 'pet.t2', ['P4 주차장']],
  ['제2터미널로 가는 셔틀', 'shuttle.t1', ['첫차 04:55, 막차 01:23']], ['출국 심사 뒤 ATM 한도', 'atm.t3-2', ['30,000엔']],
  ['제1터미널 유모차를 빌릴 수 있는 사람', 'stroller.t1', ['배웅하러 온 사람']], ['제2터미널 유모차를 빌릴 수 있는 사람', 'stroller.t2', ['배웅하러 온 사람']],
])('하네다 시설을 쓰기 전에 알아야 할 것을 알린다: %s', (_, id, parts) => { for (const p of parts) expect(shop(id).description).toContain(p) })
test('하네다 업무 공간의 요금은 가장 싼 값임을 알린다', () => {
  const priced = get('HND').facilities.filter(f => /^(STATION BOOTH|H1TBOX|텔레큐브 서비스)$/.test(f.name))
  expect(priced).toHaveLength(10)
  expect(priced.filter(f => !/요금 15분 \d+엔부터/.test(f.description!)).map(f => f.id)).toEqual([])
})
test('하네다 시설에는 공식 페이지에서 확인하지 못한 말을 적지 않는다', () => {
  expect(['lost.t1', 'lost.t2', 'lost.t3', 'charging.t2-2'].filter(id => /비행기 안|와쿠라바/.test(shop(id).description!))).toEqual([])
})
// 사용자가 출처를 열어 비교할 때 목록 페이지와 다른 값이 틀린 것으로 보이지 않게 한다.
test.each([['business.t2', '구역'], ['business.t2-2', '구역'], ['business.t2-3', '요금'], ['nursing.t2-5', '국제선'], ['insurance.t2-3', '국제선'], ['insurance.t2-4', '국제선']])('하네다 %s: 목록 페이지만 보고 알 수 없는 값(%s)은 확인한 방법을 출처에 적는다', (id, what) => expect(shop(id).sourcePage).toMatch(new RegExp(`\\(.*${what}.*\\)$`)))
test('하네다의 한 가게를 두 번 싣지 않는다', () => {
  const pages = get('HND').facilities.flatMap(f => f.sourceUrl!.match(/tenant_\w+/) ?? []) as string[]
  expect(pages.filter((p, i) => pages.indexOf(p) !== i)).toEqual([])
  expect(shop('pharmacy.t1').name).toBe('아인 약국')
})
// 가게 목록과 시설 목록, 공항 지도와 맞춰 보고 빠졌던 곳. [id, 터미널, 층, 구역, 시간]
const daily = (open: string, close: string) => ({ type: 'daily', open, close }), text = (t: string) => ({ type: 'text', text: t }), always = { type: 'always' }
test.each([
  ['pharmacy.46804', 'T1', '1층', 'public', daily('09:00', '19:00')], ['pharmacy.m491523', 'T1', '지하 1층', 'public', daily('07:00', '20:00')], ['pharmacy.t1-2', 'T1', '2층', 'domestic', daily('06:00', '20:00')],
  ['pharmacy.00467', 'T2', '2층', 'airside', daily('06:30', '01:15')], ['pharmacy.m368043', 'T3', '3층', 'public', daily('08:00', '22:00')],
  ['clinic.t3-2', 'T3', '2층', 'public', text('화–토 10:30–13:00, 14:00–18:30. 일·월·일본 공휴일에는 쉽니다')],
  ['info.t3-7', 'T3', '2층', 'public', daily('08:00', '22:00')], ['ticket.t3-2', 'T3', '2층', 'public', daily('06:45', '20:00')],
  ['storage.t3-7', 'T3', '2층', 'public', daily('07:00', '23:00')], ['delivery.t3-5', 'T3', '2층', 'public', text('맡기기 07:00–16:00, 호텔에서 보낸 짐 찾기 16:00–23:00')], ['delivery.t3-6', 'T3', undefined, 'public', { type: 'unknown' }],
  ['kids.t1-3', 'T1', '3층', 'public', text('07:00–20:00(연장 20:00–23:00)')], ['stroller.t1-2', 'T1', '1층', 'public', daily('10:00', '18:00')], ['access.t1-2', 'T1', '1층', 'public', daily('10:00', '18:00')],
  ['vending.t2-4', 'T2', '1층', 'public', always], ['vending.100120', 'T3', '3층', 'airside', always], ['vending.100121', 'T2', '2층', 'airside', always],
  ['shop.00215', 'T3', '4층', 'public', daily('07:00', '22:00')], ['shop.00091', 'T3', '2층', 'public', daily('07:00', '22:00')], ['shop.00104', 'T3', '5층', 'public', text('09:00–22:50(마지막 계산 22:40)')],
  ['shop.00279', 'T1', '2층', 'domestic', daily('06:00', '20:00')], ['shop.00209', 'T1', '3층', 'public', text('10:00–19:00(접수는 18:30까지)')], ['shop.00211', 'T1', '1층', 'public', text('화–금 09:00–18:00, 월·토 08:30–17:30, 일·일본 공휴일 08:30–17:00')],
  ['shop.100131', 'T2', '3층', 'public', text('10:00–20:00(접수는 19:30까지)')], ['shop.00108', 'T3', '4층', 'public', text('08:00–22:00(접수는 21:00까지)')], ['shop.00372', 'T2', '1층', 'public', text('10:00–21:00(접수는 20:00까지). 화요일에는 쉽니다')],
  ['shop.00369', 'T2', '지하 1층', 'public', text('09:00–19:00. 일요일에는 쉽니다')], ['business.00214', 'T1', '5층', 'public', text('월–금 09:00–18:00. 토·일·일본 공휴일에는 쉽니다')],
  ['food.m692904', 'T3', '3층', 'public', daily('07:30', '22:30')], ['convenience.m368040', 'T3', '3층', 'public', { type: 'unknown' }], ['convenience.m491525', 'T1', '지하 2층', 'public', daily('06:00', '22:00')], ['convenience.m450371', 'T2', '지하 1층', 'public', daily('05:15', '23:30')],
  ['food.m491524', 'T1', '지하 1층', 'public', daily('06:15', '22:45')], ['food.m367995', 'T2', '지하 1층', 'public', daily('06:15', '22:45')], ['food.m491522', 'T1', '지하 1층', 'public', daily('08:00', '22:00')], ['food.m491521', 'T1', '지하 1층', 'public', daily('07:00', '22:00')],
  ['food.m491520', 'T1', '지하 1층', 'public', daily('07:00', '21:00')], ['food.m491517', 'T1', '지하 1층', 'public', daily('07:00', '21:00')], ['food.m491513', 'T1', '지하 1층', 'public', daily('07:30', '19:00')], ['cafe.m491519', 'T1', '지하 1층', 'public', daily('06:30', '21:00')], ['cafe.m491515', 'T1', '지하 1층', 'public', daily('06:15', '20:00')],
  ['shop.m491516', 'T1', '지하 1층', 'public', daily('08:00', '20:00')], ['shop.m368047', 'T1', '2층', 'domestic', daily('08:00', '18:00')], ['shop.m367454', 'T2', '지하 1층', 'public', daily('08:00', '20:00')], ['shop.m368041', 'T2', '지하 1층', 'public', daily('08:00', '20:00')],
  ['shop.m368048', 'T2', '지하 1층', 'public', text('평일 09:00–19:00, 토·일·일본 공휴일 08:00–19:00')], ['shop.m367456', 'T2', '지하 1층', 'public', daily('10:00', '20:00')],
] as const)('빠졌던 하네다 시설 %s: %s %s에 있다', (id, terminalId, floor, area, hours) => {
  const f = shop(id); expect(f, id).toBeTruthy()
  expect([f.terminalId, f.floor, f.area, f.hours]).toEqual([terminalId, floor, area, hours])
})
test.each([
  ['화장실이 짐 찾는 곳에도 있다', 'toilet.t3-10', ['짐 찾는 곳']], ['충전 단자에 맞는 어댑터', 'charging.t3-4', ['USB Type-C', '어댑터']], ['탑승구 앞 카트', 'cart.t3', ['무료', '바꿔 쓸 수 없습니다']],
  ['AED 옆 전화', 'aed.t3', ['SOS']], ['일시 돌봄 예약', 'kids.t1-3', ['2일 전까지', '03-5756-7311']], ['공항 밖에서 쓰는 휠체어', 'access.t1-2', ['공항 밖', '일본어만']],
  ['저절로 가는 휠체어', 'access.t3-2', ['무료', '140cm', '136kg']], ['겉으로 보이지 않는 장애', 'access.t3-4', ['무료', '안내 카운터']], ['치과 예약', 'clinic.t3-2', ['예약', '03-6459-9066']],
  ['짐 맡기는 요금', 'storage.t3-7', ['500엔', '1,000엔', '그날']], ['호텔로 보내는 요금', 'delivery.t3-5', ['도쿄 23구', '1,500엔', '2,000엔', '3,000엔', '13:00']], ['짐꾼 예약', 'delivery.t3-6', ['24시간 전까지', '03-6428-0658']],
  ['여행 가방 바퀴', 'shop.00369', ['바퀴']], ['현금만 받는 자판기', 'vending.100120', ['현금만', '할랄']],
])('빠졌던 하네다 시설을 쓰기 전에 알아야 할 것을 알린다: %s', (_, id, parts) => { for (const p of parts) expect(shop(id).description).toContain(p) })
test('하네다 제3터미널 도착 로비에 한국어 직원이 있는 교통 안내소가 있다', () => expect(shop('info.t3-7').desk).toMatchObject({ kind: 'transit', korean: 'staff' }))
test('파우더룸이 있는 하네다 제1터미널에는 탈의실이 없다고 적지 않는다', () => expect(get('HND').terminals.find(t => t.id === 'T1')!.survey.laundry).not.toBe('absent'))
test('설명과 시간에 끊긴 문장이나 보이지 않는 글자를 남기지 않는다', () => {
  const broken = details.flatMap(d => d.facilities).filter(f => [f.name, f.description, f.hours.type === 'text' ? f.hours.text : ''].some(t => /\.\.|[,(·]$|[\u200B-\u200D\uFEFF]/.test(t ?? '')))
  expect(broken.map(f => f.id)).toEqual([])
})
test('출국 심사 후라고 설명한 시설은 그 구역에, 하네다 도착 면세점은 로비로 나오기 전 구역에 둔다', () => {
  expect(details.flatMap(d => d.facilities).filter(f => f.description?.includes('출국 심사 후') && f.area !== 'airside').map(f => f.id)).toEqual([])
  expect(['dutyfree.00145', 'dutyfree.00464'].map(id => shop(id).area)).toEqual(['arrival', 'arrival'])
})
test('김해공항 국제선은 확충 청사에도 입국장이 있어 나온 출구를 고르게 한다', () => expect(get('PUS').terminals.find(t => t.id === 'INT')!.exits.map(e => e.name)).toEqual(['제1입국장', '제2입국장(확충 청사)']))
// 통신사와 은행이 공식 페이지에 적은 자리. 지도에 이름이 없는 곳은 출입구 번호가 가장 확실한 길잡이다.
test.each([
  ['GMP.sim.int', /^1번 출입구 옆/, '06:30', '23:00', 'globalroaming.kt.com'], ['GMP.sim.int-2', /^1번 출입구 옆/, '06:30', '23:00', 'lguplus.com'], ['GMP.sim.int-3', /^1번, 2번 출입구 옆/, '06:30', '23:00', 'tworld.co.kr'],
  ['GMP.sim.int-4', /^2번 출입구 옆/, '06:00', '21:00', 'wifidosirak.com'], ['PUS.exchange.int', /^4번 출입구 앞/, '06:00', '21:00', 'busanbank.co.kr'], ['PUS.sim.int', /^2번과 3번 출입구 사이/, '06:00', '22:00', 'globalroaming.kt.com'],
  ['PUS.sim.int-2', /^2번과 3번 출입구 사이$/, '06:00', '22:00', 'lguplus.com'], ['PUS.sim.int-3', /^3번 출입구 옆/, '06:00', '22:00', 'tworld.co.kr'], ['PUS.sim.int-4', /^3번 출입구 옆/, '06:00', '22:00', 'wifidosirak.com'],
  ['PUS.sim.int-5', /^이디야커피 맞은편/, '06:00', '21:40', 'globalroaming.kt.com'], ['PUS.sim.int-7', /^2층 3번 출입구 바로 위/, '06:00', '21:30', 'tworld.co.kr'],
])('%s의 자리와 시간을 운영하는 회사의 안내대로 적는다', (id, where, open, close, site) => {
  const f = get(id.slice(0, 3)).facilities.find(x => x.id === id)!
  expect(f.description).toMatch(where); expect(f.hours).toEqual({ type: 'daily', open, close }); expect(f.sourceUrl).toContain(site)
})
test.each(['GMP.pharmacy.int', 'PUS.pharmacy.int', 'PUS.cafe.int-7', 'PUS.sim.int-5', 'PUS.sim.int-7'])('공항 지도에서 보안검색 앞에 있는 %s는 모른다고 적지 않는다', id => {
  const f = get(id.slice(0, 3)).facilities.find(x => x.id === id)!
  expect(f.area).toBe('public'); expect(f.description).toMatch(/보안검색을 받기 전/); expect(f.description).not.toMatch(/아직 확인하지 못했습니다/)
})
test('보안검색 앞뒤를 모르는 한국 공항 시설은 모른다고 적는다', () => {
  for (const c of ['PUS', 'GMP']) expect(get(c).facilities.some(f => /아직 확인하지 못했습니다/.test(f.description ?? '')), c).toBe(true)
})
test('나리타 가게는 없어진 목록 주소 대신 저마다의 공식 페이지를 출처로 둔다', () => {
  const shops = get('NRT').facilities.filter(f => f.sourceUrl?.includes('narita-airport.jp/ko/shop'))
  expect(shops.length).toBe(306)
  expect(shops.filter(f => f.sourceUrl !== `https://www.narita-airport.jp/ko/shop/shop-search/${f.id.split('.').slice(2).join('.')}/`).map(f => f.id)).toEqual([])
})
test.each([
  ['food.t1_starbucks_st2', { type: 'text', text: '07:30부터' }, '21:00'], ['food.t1cb04_t000fv', { type: 'text', text: '평일 09:00부터, 토·일·공휴일 10:00부터' }, '20:30'],
  ['shop.t1nw03_t000bv', { type: 'daily', open: '07:30', close: '20:30' }, undefined], ['shop.t2mn03_t000f9', { type: 'daily', open: '07:30', close: '21:30' }, undefined],
  ['shop.t2mn03_t000fo', { type: 'daily', open: '08:00', close: '20:00' }, undefined], ['dutyfree.fa-so-la_arrival_duty_free_t3', { type: 'text', text: '항공편에 맞춰 열고 22:00에 닫습니다' }, undefined]
] as const)('나리타 %s의 공식 영업시간', (id, hours, last) => {
  const f = get('NRT').facilities.find(f => f.id === `NRT.${id}`)!
  expect(f.hours).toEqual(hours); expect(f.food?.lastOrder).toBe(last)
})
test.each(['dutyfree.fa-so-la_arrival_duty_free_t2south', 'pharmacy.t1cb03_t000b7', 'dutyfree.t1nw03_t0003i'])('쉬고 있는 나리타 %s는 이름만 보아도 휴업 중인 것을 안다', id =>
  expect(get('NRT').facilities.find(f => f.id === `NRT.${id}`)!.name).toMatch(/\(임시 휴업 중\)$/))
test.each([['line5', '05:34', '23:41(주말·공휴일 22:56)'], ['goldline', '05:30', '00:29(주말·공휴일 23:30)']])('김포 %s의 첫차와 막차', (id, first, last) => {
  const r = get('GMP').routes.find(r => r.id === id)!
  for (const t of ['INT', 'DOM']) expect(timesFrom(r, t)).toEqual({ first, last })
})
test('김포 5호선은 중간까지만 가는 늦은 열차를 알리고, 골드라인은 지난 시각표 변경을 알리지 않는다', () => {
  const c = (id: string) => get('GMP').routes.find(r => r.id === id)!.caution
  expect(c('line5')).toMatch(/군자행 23:59.*애오개행 00:19.*화곡행 00:41/); expect(c('goldline')).not.toMatch(/12월 31일/)
})
test('요일마다 여는 시각이 다른 나리타 베니토라', () => {
  const f = get('NRT').facilities.find(f => f.id === 'NRT.food.t3-benitora')!
  expect(f.hours).toEqual({ type: 'text', text: '월·목·금·토·일 05:00부터, 화·수 07:30부터' }); expect(f.food!.lastOrder).toBe('21:00')
})

test('김포공항 서해선 21개 역을 두 방면으로 나누고 능곡과 시흥능곡을 구별한다', () => {
  const rail = get('GMP').routes.find(r => r.id === 'seohae')!
  expect(stopsFor(rail, 'ilsan').some(x => x.stop.nameKo === '원시')).toBe(false)
  expect(stopsFor(rail, 'wonsi').some(x => x.stop.nameKo === '일산')).toBe(false)
  expect(rail.stops).toHaveLength(21)
  const stations = (id: string) => rail.stops.filter(s => s.serves.includes(id)).map(s => s.nameKo)
  expect(stations('ilsan')).toEqual('김포공항 능곡 대곡 곡산 백마 풍산 일산'.split(' '))
  expect(stations('wonsi')).toEqual('김포공항 원종 부천종합운동장 소사 소새울 시흥대야 신천 신현 시흥시청 시흥능곡 달미 선부 초지 시우 원시'.split(' '))
  expect(routesTo([rail], '능곡역')[0].services).toEqual(['ilsan'])
  expect(routesTo([rail], '시흥능곡역')[0].services).toEqual(['wonsi'])
})

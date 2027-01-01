import { directionFor, directionText } from '../packages/core/src/directions.ts'
import { CATEGORIES } from '../packages/core/src/schema.ts'
import type { AirportDetail } from '../packages/core/src/schema.ts'
import { routesTo } from '../packages/core/src/transit.ts'
import { buildData, readAll, readContent } from '../scripts/build-data.ts'

let kix: AirportDetail
beforeAll(() => { kix = buildData(readAll(), 'preview').details.find(d => d.airportId === 'KIX')! })

test('간사이 자료가 검증을 통과한다', () => expect(() => buildData(readAll(), 'preview')).not.toThrow())
test('두 터미널의 모든 분류에 조사 상태가 있다', () => {
  expect(kix.terminals).toHaveLength(2)
  for (const t of kix.terminals) expect(Object.keys(t.survey).sort()).toEqual(CATEGORIES.map(c => c.id).sort())
})
test('"있음"인 분류에는 시설이 하나 이상 있다', () => {
  for (const t of kix.terminals) for (const [c, s] of Object.entries(t.survey))
    if (s === 'present' && !['airline', 'rail', 'bus'].includes(c))
      expect(kix.facilities.some(f => f.terminalId === t.id && f.category === c), `${t.id} ${c}`).toBe(true)
})
test('초안에도 출처와 확인 날짜가 있다', () => {
  for (const x of [...kix.facilities, ...kix.directions]) if (x.status === 'draft') { expect(x.sourceUrl).toBeTruthy(); expect(x.checkedAt).toBeTruthy() }
})
test('다시 재지 않은 방향과, 공식 출처를 찾지 못한 항공사는 확인 전이다', () => {
  expect(kix.directions.filter(x => x.status === 'verified')).toEqual([])
  for (const airline of kix.airlines) {
    const purchase = airline.purchase
    if (purchase.status === 'verified') {
      if (airline.code === 'CA') {
        expect(purchase.sourceUrl).toBe('https://www.airchina.jp/JP/JP/info/self-service-check-in/international-list.html')
      } else if (airline.code === 'MU') {
        expect(purchase.sourceUrl).toBe('https://global.ceair.com/global/static/Announcement/TravelTips/AirportInformation/airportinfo/D_Ariport/')
      } else {
        expect(new URL(purchase.sourceUrl!).hostname, airline.code).toBe(new URL(airline.siteUrl!).hostname)
      }
    } else {
      expect(purchase.status, airline.code).toBe('draft')
    }
  }
})

test('철도 두 회사의 노선이 모두 있다', () =>
  expect(new Set(kix.routes.filter(r => r.kind === 'rail').map(r => r.operator))).toEqual(new Set(['난카이 전철', 'JR 서일본'])))
test('정류장 표가 있는 노선은 공항에서 시작하고 두 곳 이상이다', () => {
  expect(kix.routes.filter(r => r.stops.length).length).toBeGreaterThan(0)
  for (const r of kix.routes.filter(r => r.stops.length)) { expect(r.stops.length).toBeGreaterThan(1); expect(r.stops[0].nameKo).toContain('간사이공항') }
})
test('모든 열차 종류는 두 정류장 이상에 선다', () => {
  for (const r of kix.routes.filter(r => r.stops.length)) for (const s of r.services)
    expect(r.stops.filter(x => x.serves.includes(s.id)).length, `${r.id} ${s.id}`).toBeGreaterThan(1)
})
test('정류장까지 걸리는 시간은 뒤로 갈수록 줄지 않는다', () => {
  for (const r of kix.routes) for (const s of r.services) {
    const minutes = r.stops.flatMap(x => x.minutes?.[s.id] ?? [])
    expect(minutes, `${r.id} ${s.id}`).toEqual([...minutes].sort((a, b) => a - b))
  }
})
test('노선이 쓰는 교통카드는 카드 자료에 있다', () => {
  const ids = readContent().cards.map((c: { id: string }) => c.id)
  for (const r of kix.routes) for (const c of r.cards) expect(ids, r.id).toContain(c)
})
test('한국 노선을 운항하는 항공사가 두 터미널에 나뉘어 있다', () => {
  const at = (t: string) => kix.airlines.filter(a => a.terminalIds.includes(t)).map(a => a.code)
  expect(at('T1')).toEqual(expect.arrayContaining(['KE', 'LJ', 'TW', 'BX', 'RS', 'ZE', 'RF', 'WE'])); expect(at('T2')).toEqual(expect.arrayContaining(['7C', 'MM']))
  expect(kix.airlines.find(a => a.formerly?.includes('OZ'))?.code).toBe('KE')
})
test('같은 터미널의 탑승구 범위는 겹치지 않는다', () => {
  for (const a of kix.gates) for (const b of kix.gates)
    if (a.id < b.id && a.terminalId === b.terminalId && a.flights === b.flights) expect(a.to < b.from || b.to < a.from, `${a.id} ${b.id}`).toBe(true)
})

test.each([['오사카역', ['haruka', 'jr', 'bus-UM']], ['우메다', ['haruka', 'jr', 'bus-UM']], ['난바역', ['nankai', 'bus-OC']], ['교토역', ['haruka', 'bus-KY']], ['USJ', ['bus-NU']], ['덴노지역', ['haruka', 'jr']], ['신오사카역', ['haruka']]])(
  '간사이에서 %s 가는 노선', (q, ids) => expect(routesTo(kix.routes, q).map(w => w.route.id)).toEqual(ids))
test('나라는 JR나라역까지의 시간을 보여준다', () => expect(routesTo(kix.routes, '나라')[0].stop?.nameKo).toBe('JR나라'))
test('두 터미널에 서는 버스는 터미널마다 첫차와 막차가 있다', () => {
  for (const r of kix.routes.filter(r => r.kind === 'bus')) for (const b of r.boardings) expect(b.first && b.last, b.id).toBeTruthy()
})
test('도착 면세점은 출국 심사 후로 표시하지 않는다', () =>
  expect(kix.facilities.filter(f => f.category === 'dutyfree').map(f => f.area)).toEqual(['arrival', 'arrival']))
test('일본에서 살 수 없는 할인표는 그렇다고 요금 옆에 적는다', () => {
  for (const s of kix.routes.find(r => r.id === 'haruka')!.stops) if (s.fare) expect(s.fare).toContain('일본에 가기 전')
})
test('홍콩 자료는 공항에서 살 수 있는 옥토퍼스와 전자담배를 서로 다르게 말하지 않는다', () => {
  const c = readContent()
  expect(c.guides.find((g: { id: string }) => g.id === 'hk.howto.card').steps.join(' ')).not.toContain('공항이나 역에서')
  expect(JSON.stringify(c.prep.find((p: { id: string }) => p.id === 'hk.octopus'))).not.toContain('공항이나 역에서')
  expect(c.carry.find((x: { id: string }) => x.id === 'hk.ecig')).toMatchObject({ cabin: 'no', checkedBag: 'no' })
})

// 세관이 낸 약도에서 도착구를 등지고 로비를 보면 왼쪽이 남쪽, 오른쪽이 북쪽이다. 공항이 북쪽·중앙·남쪽이라고 적은 곳만 알린다.
test.each([['T1N', 'KIX.exchange.trc', '출구에서 왼쪽'], ['T1S', 'KIX.exchange.trc', '출구에서 오른쪽'], ['T1N', 'KIX.info.tour', '출구에서 왼쪽'], ['T1S', 'KIX.sim.gw1', '출구에서 오른쪽']])('%s에서 %s 방향', (exit, id, text) => {
  const found = directionFor(kix.directions, exit, id)
  expect(found && directionText(found)).toBe(text)
})
test.each([['T1N', 'KIX.sim.gw1'], ['T1S', 'KIX.info.tour']])('출구와 같은 쪽에 있어 앞뒤를 알 수 없으면 비워 둔다: %s에서 %s', (exit, id) =>
  expect(directionFor(kix.directions, exit, id)).toBeNull())

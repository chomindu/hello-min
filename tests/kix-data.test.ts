import { CATEGORIES } from '../packages/core/src/schema.ts'
import type { AirportDetail } from '../packages/core/src/schema.ts'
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
test('사람이 확인하기 전에는 확인됨이 없다', () => {
  expect([...kix.facilities, ...kix.directions].filter(x => x.status === 'verified')).toEqual([])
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

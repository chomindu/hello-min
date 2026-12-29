import { CATEGORIES } from '../packages/core/src/schema.ts'
import type { AirportDetail } from '../packages/core/src/schema.ts'
import { buildData, readAll } from '../scripts/build-data.ts'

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

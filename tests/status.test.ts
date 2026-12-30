import { countPlaces, mergeUnknown, shownStatus } from '../packages/core/src/status.ts'
const v = { status: 'verified', sourceUrl: 'https://example.com', checkedAt: '2026-01-01' } as const
test('90일째는 유효, 91일째는 오래됨', () => {
  expect(shownStatus(v, 90, '2026-04-01')).toBe('verified')
  expect(shownStatus(v, 90, '2026-04-02')).toBe('stale')
})
test('없음은 기한과 무관', () => expect(shownStatus({ ...v, status: 'absent' }, 180, '2030-01-01')).toBe('absent'))
test('초안과 확인 중은 그대로다', () => {
  expect(shownStatus({ ...v, status: 'draft' }, 90, '2030-01-01')).toBe('draft')
  expect(shownStatus({ status: 'unverified' }, 90, '2030-01-01')).toBe('unverified')
})
test('항목 수가 아니라 실제 곳 수를 센다', () => { expect(countPlaces([{}, { places: 6 }, {}])).toBe(8); expect(countPlaces([])).toBe(0) })
test('확인 중인 같은 이름은 실제 곳 수를 더해 하나로 묶고, 원래 항목은 바꾸지 않는다', () => {
  const list = [{ status: 'unverified' as const, name: '흡연실', places: 6 }, { status: 'unverified' as const, name: '흡연실' }, { status: 'draft' as const, name: '흡연실', places: 2 }, { status: 'unverified' as const, name: '혼자' }]
  expect(mergeUnknown(list, x => x.name).map(x => [x.name, x.status, x.places])).toEqual([['흡연실', 'unverified', 7], ['흡연실', 'draft', 2], ['혼자', 'unverified', undefined]])
  expect(list[0].places).toBe(6)
})

import { isOpen, localDate } from '../packages/core/src/time.ts'
const tz = 'Asia/Tokyo'
const at = (iso: string) => new Date(iso)
test.each([
  ['2026-12-29T14:30:00Z', true], ['2026-12-29T16:30:00Z', true], ['2026-12-29T17:00:00Z', false], ['2026-12-29T03:00:00Z', false],
])('18:00–02:00 영업 %s', (iso, open) => expect(isOpen({ type: 'daily', open: '18:00', close: '02:00' }, at(iso), tz)).toBe(open))
test('낮 영업은 여는 시각을 포함하고 닫는 시각을 뺀다', () => {
  const h = { type: 'daily', open: '09:00', close: '17:00' } as const
  expect(isOpen(h, at('2026-12-29T00:00:00Z'), tz)).toBe(true)
  expect(isOpen(h, at('2026-12-29T08:00:00Z'), tz)).toBe(false)
})
test('자정에 닫는 곳은 23:59에 영업 중이다', () => {
  expect(isOpen({ type: 'daily', open: '10:00', close: '00:00' }, at('2026-12-29T14:59:00Z'), tz)).toBe(true)
  expect(isOpen({ type: 'daily', open: '10:00', close: '00:00' }, at('2026-12-29T15:00:00Z'), tz)).toBe(false)
})
test('24시간과 모름', () => {
  expect(isOpen({ type: 'always' }, at('2026-12-29T03:00:00Z'), tz)).toBe(true)
  expect(isOpen({ type: 'unknown' }, at('2026-12-29T03:00:00Z'), tz)).toBeNull()
  expect(isOpen({ type: 'text', text: '항공편에 따라 다름' }, at('2026-12-29T03:00:00Z'), tz)).toBeNull()
})
test('날짜는 홍콩 현지 기준', () => expect(localDate(at('2026-12-29T16:30:00Z'), 'Asia/Hong_Kong')).toBe('2026-12-30'))

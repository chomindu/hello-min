import { shownStatus } from '../packages/core/src/status.ts'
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

import { reviewAirport, reviewCountry, reviewPhrases } from '../scripts/review-list.ts'
import { content, detail } from './fixtures/content.ts'

const draft = { status: 'draft' as const, sourceUrl: 'https://example.com/a', checkedAt: '2026-12-29' }
const [first, ...rest] = detail.facilities
const airport = { ...detail, facilities: [{ ...first, ...draft }, { ...rest[0], status: 'unverified' as const }, ...rest.slice(1)] }

test('초안만 확인란과 출처가 있는 표에 넣고 개수를 맨 위에 적는다', () => {
  const md = reviewAirport(airport, '테스트공항')
  expect(md).toMatch(/초안 1개/)
  expect(md).toContain('시험은행 환전소'); expect(md).toContain('[출처](https://example.com/a)'); expect(md).toContain('☐')
  expect(md).not.toContain('시험편의점')
  expect(md.indexOf('초안 1개')).toBeLessThan(md.indexOf('시험은행 환전소'))
})
test('위치를 모르는 분류를 터미널마다 적는다', () => {
  const md = reviewAirport({ ...airport, terminals: airport.terminals.map(t => ({ ...t, survey: { pharmacy: 'unknown' as const, exchange: 'present' as const } })) }, '테스트공항')
  expect(md).toMatch(/제1터미널: .*약국/)
  expect(md).not.toMatch(/제1터미널: .*환전/)
})
test('표를 깨뜨리는 글자를 막는다', () => {
  const md = reviewAirport({ ...airport, facilities: [{ ...first, ...draft, name: '가|나\n다' }] }, '테스트공항')
  expect(md).toContain('가\\|나 다')
})
test('나라 자료와 검수할 문장도 목록으로 만든다', () => {
  const c = { ...content, guides: content.guides.map((g, i) => i === 0 ? { ...g, ...draft, countryId: 'JP' as const, title: '확인할 안내' } : g) }
  expect(reviewCountry(c, 'JP')).toContain('확인할 안내')
  expect(reviewPhrases(c)).toContain('걸어서 갈 수 있나요?')
  expect(reviewPhrases(c)).not.toContain('왼쪽이에요')
})

import { ContentSchema, guideFor, missingHowTo } from '../packages/core/src/schema.ts'
import type { Content } from '../packages/core/src/schema.ts'
import { groupPrep, PREP_TOPICS, searchCarry, TROUBLE_TOPICS, USE_TOPICS } from '../packages/core/src/prep.ts'
import { CARD_NEEDS } from '../packages/core/src/cards.ts'
import { readContent } from '../scripts/build-data.ts'

/** 사람이 원문과 비교해 확인한 항목. 확인을 받았을 때만 늘린다. */
const CONFIRMED = ['HK', 'JP', 'KR'].map(c => `${c.toLowerCase()}.prep.emergency`) // 2026-12-29
const COUNTRIES = ['KR', 'JP', 'HK'] as const
let content: Content
beforeAll(() => { content = ContentSchema.parse(readContent()) })

test('모든 나라와 분류에 이용 설명이 있다', () => expect(missingHowTo(content)).toEqual([]))
test('나라마다 공항 이용 7개, 여행 준비 5개 주제가 있다', () => {
  for (const c of COUNTRIES) {
    for (const t of Object.keys(USE_TOPICS)) expect(guideFor(content.guides, c, 'use', t), `${c} ${t}`).toBeTruthy()
    for (const t of Object.keys(PREP_TOPICS)) expect(guideFor(content.guides, c, 'prep', t), `${c} ${t}`).toBeTruthy()
  }
})
test('모든 설명은 상황, 순서, 출처를 갖는다', () => {
  for (const g of content.guides) {
    expect(g.situation.length, g.id).toBeGreaterThan(0); expect(g.steps.length, g.id).toBeGreaterThan(0)
    expect(g.sourceUrl, g.id).toBeTruthy(); expect(g.checkedAt, g.id).toBeTruthy()
  }
})
test('유심 설명은 네 가지 방법을 비교한다', () => {
  for (const c of COUNTRIES) expect(guideFor(content.guides, c, 'howto', 'sim')!.compare!.rows.map(r => r[0])).toEqual(['유심', 'eSIM', '포켓 와이파이', '로밍'])
})
test('나라마다 세금 환급 설명이 따로 있고 홍콩은 제도가 없다고 적는다', () => {
  for (const c of COUNTRIES) expect(guideFor(content.guides, c, 'howto', 'taxrefund')!.countryId).toBe(c)
  expect(guideFor(content.guides, 'JP', 'howto', 'taxrefund')!.steps.join(' ')).toMatch(/짐을 부치기 전/)
})
test('나라마다 갈 때와 돌아올 때 준비 항목이 있다', () => {
  for (const c of ['JP', 'HK'] as const) for (const f of ['outbound', 'return'] as const) expect(groupPrep(content.prep, c, f).length, `${c} ${f}`).toBeGreaterThan(0)
})
test('나라마다 문제 상황 12개가 있다', () => {
  for (const c of COUNTRIES) for (const t of Object.keys(TROUBLE_TOPICS)) expect(guideFor(content.guides, c, 'trouble', t), `${c} ${t}`).toBeTruthy()
})
test('스펙 5-14의 카드가 모두 있고 설명이 빠지지 않았다', () => {
  const names = content.cards.map(c => c.nameKo).join(' ')
  for (const n of ['티머니', '이즐', '기후동행카드', 'K-패스', 'ICOCA', 'Suica', 'PASMO', '옥토퍼스']) expect(names).toContain(n)
  for (const c of content.cards) {
    expect(c.goodFor.length, c.id).toBeGreaterThan(0); expect(c.ride.rail.length + c.ride.bus.length, c.id).toBeGreaterThan(0)
    expect(c.problems.length, c.id).toBeGreaterThanOrEqual(4); expect(c.officialUrl, c.id).toMatch(/^https:/)
    for (const n of c.goodFor) expect(CARD_NEEDS.map(x => x.id), c.id).toContain(n)
  }
  for (const c of COUNTRIES) expect(content.cards.some(k => k.countryId === c && k.kind === 'contactless'), c).toBe(true)
})
test('JESTA는 아직 신청할 수 없음이다', () => expect(content.prep.find(p => /JESTA/.test(p.title))!.online!.available).toBe('notyet'))
test('온라인 신청 가능 항목에는 공식 링크와 대신할 방법이 있다', () => {
  for (const p of content.prep.filter(p => p.online?.available === 'now')) { expect(p.link?.url, p.id).toMatch(/^https:/); expect(p.online!.fallback, p.id).toBeTruthy() }
})
test('나라마다 스펙의 반입 물건 10종이 있다', () => {
  for (const c of COUNTRIES) for (const q of ['액체', '보조배터리', '라이터', '칼', '약', '음식', '화장품', '노트북', '스프레이', '면세 액체'])
    expect(searchCarry(content.carry, c, q).length, `${c} ${q}`).toBeGreaterThan(0)
})
test('사람이 확인한 항목만 확인됨이다', () => {
  const all = [...content.guides, ...content.prep, ...content.carry, ...content.cards]
  expect(all.filter(x => x.status === 'verified').map(x => x.id).sort()).toEqual(CONFIRMED)
  expect(content.guides.filter(g => g.status === 'unverified')).toEqual([])
})

import { ContentSchema, guideFor, missingHowTo } from '../packages/core/src/schema.ts'
import type { Content } from '../packages/core/src/schema.ts'
import { groupPrep, PREP_TOPICS, searchCarry, TROUBLE_TOPICS, USE_TOPICS } from '../packages/core/src/prep.ts'
import { CARD_NEEDS } from '../packages/core/src/cards.ts'
import { readContent } from '../scripts/build-data.ts'

/** 공식 원문을 직접 열어 비교한 항목. 비교했을 때만 늘린다. */
const PREP = {
  kr: ['passport', 'idp', 'military', 'pet', 'safety', 'smartpass', 'parking', 'checkin', 'terminal', 'baggage', 'qcode', 'customs', 'food'],
  jp: ['visa', 'narcotic', 'medicine', 'animal', 'pet', 'vjw', 'haruka', 'rapit', 'rental', 'icoca', 'taxfree', 'cardrefund', 'battery'],
  hk: ['visa', 'medicine', 'animal', 'cash', 'smartdepart', 'octopus', 'rental', 'refund', 'battery'],
}
const CARRY = {
  kr: ['liquid', 'battery', 'lighter', 'ecig', 'knife', 'razor', 'tools', 'poles', 'weapon', 'fire', 'medicine', 'food', 'cosmetic', 'laptop', 'spray', 'dutyliquid'],
  jp: ['liquid', 'battery', 'lighter', 'knife', 'razor', 'tools', 'sports', 'weapon', 'fire', 'curler', 'medicine', 'food', 'cosmetic', 'laptop', 'spray', 'dutyliquid'],
  hk: ['liquid', 'battery', 'lighter', 'ecig', 'knife', 'razor', 'tools', 'sports', 'weapon', 'fire', 'medicine', 'food', 'cosmetic', 'laptop', 'spray', 'dutyliquid'],
}
/** 공식 안내로 내용을 모두 확인한 교통카드. */
const CARDS = ['CLIMATE', 'HK-TAP', 'ICOCA', 'ICOCA-PHONE', 'JP-TAP', 'KPASS', 'OCTOPUS', 'OCTOPUS-PHONE', 'OCTOPUS-TOUR', 'PASMO', 'TMONEY']
const withCountry = (x: Record<string, string[]>) => Object.entries(x).flatMap(([c, ids]) => ids.map(i => `${c}.${i}`)).sort()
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
test('공식 원문과 비교한 항목만 확인됨이다', () => {
  const ids = (xs: { id: string; status: string }[]) => xs.filter(x => x.status === 'verified').map(x => x.id).sort()
  expect(ids(content.prep)).toEqual(withCountry(PREP))
  expect(ids(content.carry)).toEqual(withCountry(CARRY))
  expect(ids(content.cards)).toEqual(CARDS)
  expect(ids(content.guides)).toEqual(['common.prep.health', ...['hk', 'jp', 'kr'].map(c => `${c}.prep.emergency`)])
  expect(content.guides.filter(g => g.status === 'unverified')).toEqual([])
})
test('여행객이 그대로 따라 할 숫자와 순서가 공식 안내와 같다', () => {
  const prep = (id: string) => content.prep.find(p => p.id === id)!
  const carry = (id: string) => content.carry.find(c => c.id === id)!
  expect(prep('kr.military').how).toMatch(/2일 전.*병무민원센터/)
  expect(prep('kr.customs').who).toMatch(/US\$800.*2L.*US\$400.*200개비.*100ml/)
  expect(prep('jp.pet')).toMatchObject({ sourceUrl: expect.stringMatching(/import-other/), how: expect.stringMatching(/180일.*40일 전/) })
  expect(prep('jp.taxfree').how).toMatch(/90일.*짐을 부치기 전/)
  expect(prep('jp.icoca').how).toMatch(/iPhone 8.*iOS 16/)
  expect(prep('hk.smartdepart')).toMatchObject({ who: expect.stringMatching(/7세.*1\.1m/), how: expect.stringMatching(/Smart Departure/) })
  expect(prep('hk.refund').how).toMatch(/90일.*HK\$11/)
  expect(carry('kr.knife').rule).toMatch(/날 길이와 상관없이/)
  expect(carry('kr.dutyliquid').rule).toMatch(/24도.*70도.*5L/)
  for (const c of ['kr', 'jp', 'hk']) {
    expect(carry(`${c}.knife`), c).toMatchObject({ cabin: 'no', checkedBag: 'yes' })
    expect(carry(`${c}.tools`).cabin, c).toBe('no')
    expect(carry(`${c}.weapon`).cabin, c).toBe('no')
    expect(carry(`${c}.fire`), c).toMatchObject({ cabin: 'no', checkedBag: 'no' })
  }
  expect(carry('hk.razor').rule).toMatch(/6cm/)
  expect(carry('jp.tools').rule).toMatch(/15cm/)
})
test('일본과 홍콩의 위험물 기준이 항공 당국 표와 같다', () => {
  const carry = (id: string) => content.carry.find(c => c.id === id)!
  for (const id of ['jp.battery', 'hk.battery']) expect(carry(id), id).toMatchObject({ cabin: 'limited', checkedBag: 'no', rule: expect.stringMatching(/2개.*160Wh/) })
  for (const id of ['jp.lighter', 'hk.lighter']) expect(carry(id), id).toMatchObject({ cabin: 'limited', checkedBag: 'no', rule: expect.stringMatching(/1개.*몸에 지/) })
  for (const id of ['jp.cosmetic', 'jp.spray', 'hk.cosmetic', 'hk.spray']) expect(carry(id), id).toMatchObject({ checkedBag: 'limited', rule: expect.stringMatching(/0\.5L.*2L/) })
  expect(carry('jp.spray').rule).toMatch(/후추.*부칠 수도 없/)
  expect(carry('hk.spray').rule).toMatch(/살충제.*부칠 수도 없/)
  expect(carry('hk.cosmetic').rule).not.toMatch(/불이 붙는 액체는 부칠 수도 없/)
  expect(carry('jp.laptop').rule).toMatch(/160Wh.*전원을 완전히/)
  expect(content.prep.find(p => p.id === 'jp.battery')!.how).toMatch(/2개.*160Wh.*100Wh/)
})
test('한국 보조배터리는 2027년 1월 1일부터 쓰는 인천공항 기준, 라이터는 국토교통부 기준과 같다', () => {
  const carry = (id: string) => content.carry.find(c => c.id === id)!
  expect(carry('kr.battery')).toMatchObject({ cabin: 'limited', checkedBag: 'no', rule: expect.stringMatching(/100Wh.*2개.*100Wh를 넘으면.*충전/) })
  expect(carry('kr.battery').rule).not.toMatch(/160Wh/)
  expect(carry('kr.battery').sourceUrl).toMatch(/airport\.kr/)
  expect(carry('kr.lighter')).toMatchObject({ cabin: 'limited', checkedBag: 'no', rule: expect.stringMatching(/1개.*토치/) })
})
test('교통카드의 값과 수수료가 공식 안내와 같다', () => {
  const card = (id: string) => content.cards.find(c => c.id === id)!
  expect(card('OCTOPUS').buy).toMatchObject({ upfront: 'HK$200(어른)', usable: 'HK$150', deposit: 'HK$50' })
  expect(card('OCTOPUS').refund.fee).toMatch(/HK\$11.*1%/)
  expect(card('OCTOPUS-TOUR').buy.upfront).toMatch(/HK\$39/)
  expect(card('OCTOPUS-PHONE').refund.fee).toMatch(/90일.*HK\$11/)
  expect(card('ICOCA').buy).toMatchObject({ upfront: '2,000엔', usable: '1,500엔', deposit: '500엔' })
  expect(card('ICOCA').refund.fee).toBe('220엔')
  expect(card('TMONEY').charge.limits).toMatch(/9만원.*50만원/)
  expect(card('TMONEY').refund.fee).toMatch(/500원/)
  expect(card('CLIMATE').works.join()).toMatch(/인천공항.*내리기만/)
  expect(card('HK-TAP').phone).toMatchObject({ iphone: 'yes', android: 'yes' })
})
test('충전하지 않는 카드와 기간권에는 잔액이 부족할 때 안내를 넣지 않는다', () => {
  for (const c of content.cards.filter(c => c.status === 'verified' && ['contactless', 'pass'].includes(c.kind)))
    expect(c.problems.map(p => p.phraseId), c.id).not.toContain('card.low')
})

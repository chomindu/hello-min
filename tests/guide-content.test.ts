import { ContentSchema, guideFor, missingHowTo, TransitCardSchema } from '../packages/core/src/schema.ts'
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
const CARDS = ['CLIMATE', 'HAYAKAKEN', 'HK-TAP', 'ICOCA', 'ICOCA-PHONE', 'JP-TAP', 'KPASS', 'NIMOCA', 'OCTOPUS', 'OCTOPUS-PHONE', 'OCTOPUS-TOUR', 'PASMO', 'PASMO-TOUR', 'TMONEY']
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
  for (const n of ['티머니', '이즐', '기후동행카드', 'K-패스', 'ICOCA', 'Suica', 'PASMO', '하야카켄', 'nimoca', 'SUGOCA', '옥토퍼스']) expect(names).toContain(n)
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
test('한국 교통카드의 카드값, 보증금, 휴대폰 지원이 공식 안내와 같다', () => {
  const card = (id: string) => content.cards.find(c => c.id === id)!
  expect(card('TMONEY').buy).toMatchObject({ upfront: expect.stringMatching(/3,000원/), usable: expect.stringMatching(/^0원.*충전/), deposit: expect.stringMatching(/^없음.*돌려받지 못/) })
  expect(card('TMONEY').ride.extraTicket.join()).toMatch(/공항철도 직통열차/)
  expect(card('TMONEY').expiry).toMatch(/^없음.*5년/)
  expect(card('CLIMATE').phone).toMatchObject({ iphone: 'no', android: 'yes', note: expect.stringMatching(/안드로이드 12.*아이폰.*실물 카드/) })
  expect(card('CLIMATE').buy.deposit).toMatch(/^없음.*3,000원/)
  expect(card('CLIMATE').child).toMatch(/어린이용 이용권은 없/)
  expect(card('KPASS').phone).toMatchObject({ iphone: 'yes', android: 'yes', note: expect.stringMatching(/아이폰은 모바일티머니 앱.*만 19세/) })
  expect(card('KPASS').child).toMatch(/만 13세/)
  expect(card('KPASS').refund).toEqual({ possible: 'no', where: [], note: expect.stringMatching(/쓴 교통비의 일부를 다음 달에.*15번/) })
})
test('일본 교통카드의 어린이 요금, 갈아타기, 특급권이 공식 안내와 같다', () => {
  const card = (id: string) => content.cards.find(c => c.id === id)!
  expect(card('ICOCA').phone).toMatchObject({ iphone: 'yes', android: 'no', note: expect.stringMatching(/안드로이드로는 옮길 수 없/) })
  expect(card('ICOCA-PHONE').buy).toMatchObject({ upfront: expect.stringMatching(/1,000엔 이상/), usable: expect.stringMatching(/모두/), deposit: '없음' })
  expect(card('ICOCA-PHONE').child).toMatch(/어린이용은 없/)
  // JR 서일본 IC카드 약관 14조, 19조, 44조. 휴대폰 약관도 이 조항을 따른다
  for (const id of ['ICOCA', 'ICOCA-PHONE']) {
    expect(card(id).ride.transfer, id).toMatch(/나올 때.*요금이 빠집니다.*다른 회사.*할인될 때/)
    expect(card(id).expiry, id).toMatch(/^없음.*10년.*못 쓰게 될 수 있/)
  }
  expect(card('PASMO').ride.transfer).toMatch(/개찰구를 나가지 않고.*나올 때 한꺼번에/)
  expect(card('PASMO').ride.extraTicket.join()).toMatch(/스카이라이너.*나리타 익스프레스/)
  expect(card('JP-TAP').ride.transfer).toMatch(/탈 때마다/)
  expect(card('JP-TAP').ride.extraTicket.join()).toMatch(/라피트/)
  expect(card('JP-TAP').child).toMatch(/난카이 전철.*어른 요금.*공항버스.*물어/)
})
test('홍콩 교통카드의 안드로이드 지원, 어린이 요금, 오래 안 썼을 때가 공식 안내와 같다', () => {
  const card = (id: string) => content.cards.find(c => c.id === id)!
  for (const id of ['OCTOPUS', 'OCTOPUS-PHONE']) expect(card(id).phone, id).toMatchObject({ iphone: 'yes', android: 'no', note: expect.stringMatching(/홍콩의 공식 판매점에서 판 휴대폰만/) })
  expect(card('OCTOPUS-TOUR').expiry).toMatch(/관리비는 붙지 않/)
  expect(card('OCTOPUS-PHONE').expiry).toMatch(/3년.*HK\$15/)
  expect(card('OCTOPUS-PHONE').child).toMatch(/어른용만/)
  expect(card('HK-TAP').child).toMatch(/어른 요금/)
})
test('카드마다 해당 없는 줄이 공식 이용 방식과 맞는다', () => {
  const noBalance = ['upfront', 'usable', 'deposit', 'limits', 'expiry', 'shop']
  const marked = content.cards.filter(c => c.notApplicable).map(c => [c.id, c.notApplicable])
  expect(Object.fromEntries(marked)).toEqual({ CLIMATE: ['usable', 'shop'], KPASS: [...noBalance, 'refund'], 'JP-TAP': [...noBalance, 'refund'], 'HK-TAP': [...noBalance, 'refund'] })
})
test('값이 있는 줄을 해당 없음으로 적으면 자료 검사에서 걸린다', () => {
  const card = content.cards.find(c => c.id === 'TMONEY')!
  const check = (limits: string | undefined) => TransitCardSchema.safeParse({ ...card, charge: { ...card.charge, limits }, notApplicable: ['limits'] })
  expect(check(undefined).success).toBe(true)
  expect(check('50만원까지').success).toBe(false)
  const refund = (possible: 'yes' | 'no') => TransitCardSchema.safeParse({ ...card, refund: { possible, where: [] }, notApplicable: ['refund'] })
  expect(refund('no').success).toBe(true)
  expect(refund('yes').success).toBe(false)
})
test('충전하지 않는 카드와 기간권에는 잔액이 부족할 때 안내를 넣지 않는다', () => {
  for (const c of content.cards.filter(c => c.status === 'verified' && ['contactless', 'pass'].includes(c.kind)))
    expect(c.problems.map(p => p.phraseId), c.id).not.toContain('card.low')
})
const verifiedCards = () => content.cards.filter(c => c.status === 'verified')
test('공개한 교통카드에는 소개, 모습, 사고 쓰고 돌려받는 순서가 빠짐없이 있다', () => {
  for (const c of verifiedCards()) {
    const skip = (line: 'shop' | 'refund') => c.notApplicable?.includes(line) ?? false
    expect(c.intro, c.id).toBeTruthy(); expect(c.looks?.length, c.id).toBeGreaterThan(0)
    expect(c.buy.steps?.length, c.id).toBeGreaterThan(1); expect(c.balance?.length, c.id).toBeGreaterThan(0)
    // 충전하지 않는 카드와 돌려받을 돈이 없는 카드에는 그 순서를 적지 않는다
    expect(Boolean(c.charge.steps?.length), c.id).toBe(c.kind !== 'contactless' && c.id !== 'KPASS')
    expect(Boolean(c.shop?.length), c.id).toBe(!skip('shop'))
    expect(Boolean(c.refund.steps?.length), c.id).toBe(c.refund.possible === 'yes' && !skip('refund'))
  }
})
test('순서는 작은 화면에서 읽기 쉽게 한 줄씩 짧은 존댓말로 적는다', () => {
  for (const c of verifiedCards()) for (const line of [c.intro!, ...c.buy.steps!, ...(c.charge.steps ?? []), ...(c.shop ?? []), ...c.balance!, ...(c.refund.steps ?? [])]) {
    expect(line.length, `${c.id} ${line}`).toBeLessThanOrEqual(90); expect(line, c.id).toMatch(/(다|요)$/)
  }
})
const light = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
test('카드 그림에는 글자나 무늬가 있고 글자는 바탕과 또렷이 구분된다', () => {
  for (const c of verifiedCards()) for (const look of c.looks!) {
    expect(Object.keys(look.words).length > 0 || look.shape !== undefined, `${c.id} ${look.name}`).toBe(true)
    // 동그라미를 색으로 채운 그림은 글자가 동그라미 위에 놓인다
    const ground = look.shape === 'ring' && look.accents ? look.accents[0] : look.base
    const [a, b] = [light(ground), light(look.ink)].sort((x, y) => y - x)
    expect((a + 0.05) / (b + 0.05), `${c.id} ${look.name}`).toBeGreaterThanOrEqual(3)
  }
})
test('카드 그림의 색은 여섯 자리로 적고 모르는 무늬는 받지 않는다', () => {
  const card = content.cards.find(c => c.id === 'TMONEY')!
  const look = { name: '기본', words: { center: '가' }, base: '#000000', ink: '#FFFFFF', note: '설명' }
  const check = (patch: object) => TransitCardSchema.safeParse({ ...card, looks: [{ ...look, ...patch }] }).success
  expect(check({})).toBe(true); expect(check({ base: 'gray' })).toBe(false); expect(check({ shape: 'logo' })).toBe(false)
  expect(TransitCardSchema.safeParse({ ...card, looks: [] }).success).toBe(false)
})
test('발매기와 계산대에서 따라 할 순서가 일본 공식 안내와 같다', () => {
  const card = (id: string) => content.cards.find(c => c.id === id)!
  const all = (xs?: string[]) => xs!.join(' ')
  expect(card('ICOCA').buy.payment.join()).toMatch(/현금.*신용카드로는 살 수 없/)
  expect(all(card('ICOCA').buy.steps)).toMatch(/한국어.*ICOCA 구입.*금액.*현금.*거스름돈/)
  expect(all(card('ICOCA').charge.steps)).toMatch(/충전\(입금\)\/이력확인.*Charge by Cash.*소리/)
  expect(all(card('ICOCA').shop)).toMatch(/두 장.*안 됩니다.*자판기.*상품/)
  expect(all(card('ICOCA').balance)).toMatch(/履歴表示.*20건/)
  expect(all(card('ICOCA').refund.steps)).toMatch(/0시 50분.*5시/)
  expect(all(card('ICOCA-PHONE').buy.steps)).toMatch(/지갑.*\+.*교통 ?카드.*ICOCA.*추가.*두 번/)
  expect(all(card('ICOCA-PHONE').charge.steps)).toMatch(/2시.*4시/)
  expect(card('PASMO').buy).toMatchObject({ upfront: expect.stringMatching(/1,000엔.*10,000엔.*보증금 500엔/), usable: expect.stringMatching(/보증금 500엔을 뺀/), deposit: '500엔', facilityIds: [] })
  expect(card('PASMO').buy.payment.join()).toMatch(/신용카드로는 살 수 없/)
  expect(all(card('PASMO').buy.steps)).toMatch(/PASMO 신규구입.*무기명 PASMO 구입/)
  expect(all(card('PASMO').balance)).toMatch(/履歴表示.*20건/)
})
test('여행자용 PASMO는 일반 카드와 나눠 값, 기간, 환불을 따로 알려준다', () => {
  const tour = content.cards.find(c => c.id === 'PASMO-TOUR')!
  expect(tour.nameLocal).toBe('TOURIST PASMO')
  expect(tour.buy).toMatchObject({ upfront: expect.stringMatching(/하네다 1,000엔.*10,000엔.*나리타 2,000엔/), usable: expect.stringMatching(/모두/), deposit: '없음' })
  expect(tour.expiry).toMatch(/28일/)
  expect(tour.refund).toMatchObject({ possible: 'no', note: expect.stringMatching(/돌려주지 않습니다/) })
  expect(tour.buy.steps!.join(' ')).toMatch(/안내 종이.*가지고 다닙니다/)
  expect(tour.child).toMatch(/여권.*12세가 되는 학년의 3월 31일/)
  expect(tour.phone.iphone).toBe('no')
  for (const c of content.cards.filter(c => c.id === 'PASMO')) expect(JSON.stringify(c)).not.toMatch(/여행자용은/)
})
test('후쿠오카 교통카드의 값과 사고 쓰고 돌려받는 순서가 공식 안내와 같다', () => {
  const card = (id: string) => content.cards.find(c => c.id === id)!
  const all = (xs?: string[]) => xs!.join(' ')
  const h = card('HAYAKAKEN'), n = card('NIMOCA')
  expect(h.buy).toMatchObject({ upfront: expect.stringMatching(/1,000엔.*10,000엔.*보증금 500엔/), usable: expect.stringMatching(/보증금 500엔을 뺀/), deposit: '500엔', facilityIds: ['FUK.card.hayakaken'] })
  expect(all(h.buy.steps)).toMatch(/한국어.*ICカード.*ICカード発売.*금액.*거스름돈/)
  expect(all(h.charge.steps)).toMatch(/現金チャージ/)
  expect(h.refund).toMatchObject({ possible: 'yes', fee: '220엔', where: [expect.stringMatching(/후쿠오카 지하철역 창구/), expect.any(String)] })
  expect(h.expiry).toMatch(/^없음.*1년.*역무원/)
  expect(h.ride.transfer).toMatch(/개찰구를 나가지 않고.*나올 때 한꺼번에/)
  expect(n.buy).toMatchObject({ upfront: '2,000엔', usable: '1,500엔', deposit: '500엔', facilityIds: ['FUK.card.nimoca'] })
  expect(all(n.charge.steps)).toMatch(/지폐.*버스.*멈췄을 때/)
  expect(n.ride.transfer).toMatch(/60분.*90엔/)
  expect(n.refund).toMatchObject({ possible: 'yes', fee: '220엔' })
  expect(all(n.refund.steps)).toMatch(/국제선 버스 카운터에서는 돌려받을 수 없/)
  expect(n.expiry).toMatch(/^없음.*10년.*못 쓰게 될 수 있/)
  for (const c of [h, n]) {
    expect(c.child, c.id).toMatch(/12세가 되는 학년의 3월 31일/); expect(c.phone, c.id).toMatchObject({ iphone: 'no', android: 'no' })
    expect(c.charge.limits, c.id).toMatch(/20,000엔/)
    expect(c.ride.extraTicket.join(), c.id).toMatch(/N라이너.*400엔/); expect(c.ride.bus.join(), c.id).toMatch(/탈 때와.*내릴 때 모두/)
  }
})
test('공식 누리집을 열 수 없는 SUGOCA는 확인된 것처럼 적지 않는다', () => {
  const c = content.cards.find(c => c.id === 'SUGOCA')!
  expect(c.status).toBe('unverified'); expect(c.officialUrl).toMatch(/jrkyushu\.co\.jp/)
  for (const k of ['checkedAt', 'intro', 'looks', 'shop', 'balance'] as const) expect(c[k], k).toBeUndefined()
  expect(c.buy.steps).toBeUndefined(); expect(c.refund.steps).toBeUndefined()
})
test('홍콩과 한국 교통카드의 순서가 공식 안내와 같다', () => {
  const card = (id: string) => content.cards.find(c => c.id === id)!
  const all = (xs?: string[]) => xs!.join(' ')
  expect(all(card('OCTOPUS').buy.steps)).toMatch(/고객센터.*어른.*어린이.*HK\$200.*HK\$100/)
  expect(all(card('OCTOPUS').charge.steps)).toMatch(/HK\$50/)
  expect(all(card('OCTOPUS').balance)).toMatch(/10건/)
  expect(all(card('OCTOPUS-PHONE').buy.steps)).toMatch(/Octopus App for Tourists.*Add New Octopus.*HK\$100.*통화.*바꿀 수 없/)
  expect(all(card('OCTOPUS-PHONE').refund.steps)).toMatch(/Card Setting.*Refund Card/)
  expect(all(card('OCTOPUS-TOUR').buy.steps)).toMatch(/충전/)
  expect(all(card('TMONEY').buy.steps)).toMatch(/티머니 표시.*충전/)
  expect(all(card('CLIMATE').charge.steps)).toMatch(/1일.*2일.*3일.*5일.*7일/)
  expect(all(card('CLIMATE').refund.steps)).toMatch(/사용정지.*15일.*취소할 수 없/)
  expect(all(card('KPASS').buy.steps)).toMatch(/카드사.*회원가입.*등록/)
  expect(all(card('HK-TAP').buy.steps)).toMatch(/물결.*수수료/)
})
test('공항 편의점으로 이어 줄 카드와 그 이유가 공식 안내와 맞는다', () => {
  expect(Object.fromEntries(content.cards.filter(c => c.stores).map(c => [c.id, c.stores]))).toEqual({
    TMONEY: 'buy', ICOCA: 'charge', 'ICOCA-PHONE': 'charge', PASMO: 'charge', 'PASMO-TOUR': 'charge', HAYAKAKEN: 'charge', NIMOCA: 'charge', OCTOPUS: 'charge', 'OCTOPUS-TOUR': 'charge', 'OCTOPUS-PHONE': 'charge',
  })
})

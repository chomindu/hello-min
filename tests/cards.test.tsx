// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import { recommendCards } from '../packages/core/src/cards.ts'
import type { TransitCard } from '../packages/core/src/schema.ts'
import { buildData, readAll } from '../scripts/build-data.ts'
import { content, detail } from './fixtures/content.ts'
import { renderApp } from './render.tsx'

test('다섯 가지 방법의 비교를 먼저 보여준다', async () => {
  renderApp('/cards')
  const box = within(await screen.findByTestId('methods'))
  expect(box.getAllByRole('heading', { level: 3 }).map(h => h.textContent)).toEqual(['충전식 교통카드', '휴대폰 교통카드', '신용카드 바로 대기', '정기권·패스', '1회권'])
})
test('상황을 고르면 맞는 카드가 먼저 나오고 다른 나라 카드는 섞이지 않는다', () => {
  expect(recommendCards(content.cards, 'JP', 'multi').map(c => c.id)).toEqual(['ALPHA', 'BETA'])
  expect(recommendCards(content.cards, 'JP', 'phone').map(c => c.id)).toEqual(['BETA', 'ALPHA'])
})
test('고른 상황에 맞는 카드끼리는 지금 공항에서 파는 카드가 먼저다', () => {
  const cards = [...content.cards, { ...content.cards[0], id: 'DELTA', buy: { ...content.cards[0].buy, facilityIds: ['here'] } }]
  expect(recommendCards(cards, 'JP', 'multi', ['here']).map(c => c.id)).toEqual(['DELTA', 'ALPHA', 'BETA'])
  expect(recommendCards(cards, 'JP', 'phone', ['here']).map(c => c.id)).toEqual(['BETA', 'DELTA', 'ALPHA'])
})
test('화면에서도 순서가 바뀐다', async () => {
  const { user } = renderApp('/cards')
  const names = () => within(screen.getByTestId('cards')).getAllByRole('heading', { level: 3 }).map(h => h.textContent)
  await screen.findByTestId('cards'); expect(names()[0]).toBe('ALPHA 카드')
  await user.click(screen.getByRole('radio', { name: '휴대폰으로 타고 싶어요' })); expect(names()[0]).toBe('BETA 카드')
})
test('내 휴대폰이 지원되는지 보여준다', async () => {
  const { user } = renderApp('/cards')
  await user.click(await screen.findByRole('radio', { name: '안드로이드' }))
  expect(within(screen.getByTestId('card-BETA')).getByText('안드로이드: 사용할 수 없음')).toBeTruthy()
  expect(within(screen.getByTestId('card-ALPHA')).getByText('안드로이드: 확인 중')).toBeTruthy()
})
test('휴대폰에 넣을 수 없어도 실물 카드는 쓸 수 있다고 알려준다', async () => {
  const cards = content.cards.map(c => c.id === 'ALPHA' ? { ...c, phone: { iphone: 'yes' as const, android: 'no' as const } } : c)
  const { user } = renderApp('/cards', { content: { ...content, cards } })
  await user.click(await screen.findByRole('radio', { name: '안드로이드' }))
  expect(within(screen.getByTestId('card-ALPHA')).getByText('안드로이드: 휴대폰에 넣을 수 없음(실물 카드는 쓸 수 있음)')).toBeTruthy()
})
test('휴대폰으로 타려는데 내 휴대폰이 안 되는 카드는 맞는 카드로 권하지 않는다', async () => {
  const { user } = renderApp('/cards')
  await user.click(await screen.findByRole('radio', { name: '휴대폰으로 타고 싶어요' }))
  const fits = () => within(screen.getByTestId('card-BETA')).queryByText('고른 상황에 맞는 카드')
  await user.click(screen.getByRole('radio', { name: '아이폰' })); expect(fits()).toBeTruthy()
  await user.click(screen.getByRole('radio', { name: '안드로이드' })); expect(fits()).toBeNull()
})
test('카드 상세는 고르기부터 돌려받기까지 순서대로다', async () => {
  renderApp('/cards/detail?id=ALPHA')
  await screen.findByRole('heading', { level: 1, name: 'ALPHA 카드' })
  expect(screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent).slice(0, 7)).toEqual(
    ['1. 고르기', '2. 사기', '3. 충전하기', '4. 타기', '5. 가게에서 쓰기', '6. 돌려받기', '이럴 때는'])
})
test('처음 내는 돈, 실제 쓸 수 있는 돈, 보증금을 따로 보여준다', async () => {
  renderApp('/cards/detail?id=ALPHA')
  for (const t of ['처음 내는 돈: 2,000엔', '바로 쓸 수 있는 돈: 1,500엔', '보증금: 500엔']) expect(await screen.findByText(t)).toBeTruthy()
})
const showCard = async (patch: Partial<TransitCard>) => {
  const [alpha] = content.cards
  const card: TransitCard = { ...alpha, buy: { ...alpha.buy, upfront: undefined, usable: undefined, deposit: undefined }, ...patch }
  renderApp('/cards/detail?id=ALPHA', { content: { ...content, cards: [card] } })
  await screen.findByRole('heading', { level: 1, name: 'ALPHA 카드' })
}
test('카드에 해당하지 않는 줄은 나오지 않는다', async () => {
  await showCard({ notApplicable: ['upfront', 'usable', 'deposit', 'limits', 'expiry'] })
  for (const name of [/처음 내는 돈/, /바로 쓸 수 있는 돈/, /보증금/, /금액 한도/, /유효기간/]) expect(screen.queryByText(name)).toBeNull()
})
test('해당하지만 확인하지 못한 줄은 확인 중으로 남는다', async () => {
  await showCard({ notApplicable: ['deposit'] })
  for (const line of ['처음 내는 돈: 확인 중', '금액 한도: 확인 중', '갈아탈 때: 확인 중', '유효기간: 확인 중', '어린이용: 확인 중']) expect(screen.getByText(line)).toBeTruthy()
})
test('가게에서 쓸 수 없는 카드는 가게 설명을 빼고 번호를 이어서 매긴다', async () => {
  await showCard({ notApplicable: ['shop'] })
  expect(screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent).slice(0, 6)).toEqual(
    ['1. 고르기', '2. 사기', '3. 충전하기', '4. 타기', '5. 돌려받기', '이럴 때는'])
})
test('넣어 둔 돈이 없는 카드는 남은 돈 돌려받기 줄을 빼고 설명만 보여준다', async () => {
  await showCard({ notApplicable: ['refund'], refund: { possible: 'no', where: [], note: '쓴 교통비의 일부를 돌려받습니다' } })
  expect(screen.getByText('쓴 교통비의 일부를 돌려받습니다')).toBeTruthy()
  for (const line of [/돌려받을 수/, /돌려받는 곳/, /수수료/]) expect(screen.queryByText(line)).toBeNull()
})
/** 공식 안내에서 답을 찾지 못해 남겨 둔 줄. 답을 확인했을 때만 지운다. */
const UNANSWERED = ['갈아탈 때: 확인 중', '유효기간: 확인 중']
test('공개한 교통카드에서 확인 중으로 남는 줄은 공식 답을 찾지 못한 네 줄뿐이다', async () => {
  const real = buildData(readAll(), 'public').content, left: Record<string, (string | null)[]> = {}
  for (const c of real.cards.filter(c => c.status === 'verified')) {
    const view = renderApp(`/cards/detail?id=${c.id}`, { content: real })
    await screen.findByRole('heading', { level: 1, name: c.nameKo })
    const lines = screen.queryAllByText(/확인 중/).map(x => x.textContent)
    if (lines.length) left[c.id] = lines
    view.unmount()
  }
  expect(left).toEqual({ ICOCA: UNANSWERED, 'ICOCA-PHONE': UNANSWERED })
})
test('전철과 버스 타는 방법이 나뉘고 추가 표가 필요한 열차가 보인다', async () => {
  renderApp('/cards/detail?id=ALPHA')
  expect(await screen.findByRole('heading', { name: '전철' })).toBeTruthy(); expect(screen.getByRole('heading', { name: '버스' })).toBeTruthy()
  expect(screen.getByRole('heading', { name: '표가 더 필요한 열차' })).toBeTruthy(); expect(screen.getByText('테스트 특급')).toBeTruthy()
})
test('문제 상황을 누르면 할 일과 보여줄 문장이 나온다', async () => {
  const { user } = renderApp('/cards/detail?id=ALPHA')
  await user.click(await screen.findByRole('button', { name: /잔액 부족/ }))
  expect(screen.getByText('정산기에서 충전한다')).toBeTruthy(); expect(screen.getByText('○○はどこですか？')).toBeTruthy()
})
test('사는 곳에는 고른 출구 기준 방향이 나온다', async () => {
  renderApp('/cards/detail?id=ALPHA')
  expect(await screen.findByRole('heading', { name: '역 발매기' })).toBeTruthy(); expect(screen.getByText(/출구에서 정면, 에스컬레이터로 2층/)).toBeTruthy()
})
test('공항을 고르지 않아도 카드 설명이 열린다', async () => {
  renderApp('/cards/detail?id=ALPHA', { selection: null }); expect(await screen.findByRole('heading', { level: 1, name: 'ALPHA 카드' })).toBeTruthy()
})

/** 여행객용 안내를 모두 채운 카드. */
const [alpha] = content.cards
const guided: TransitCard = {
  ...alpha, intro: '시험 지역에서 쓰는 카드입니다',
  looks: [
    { name: '어른용', words: { center: 'ALPHA' }, base: '#000000', ink: '#FFFFFF', note: '검은 바탕에 흰 글씨입니다' },
    { name: '어린이용', words: { center: 'ALPHA', topRight: '小' }, base: '#FFFFFF', ink: '#000000', shape: 'ring', note: '흰 바탕에 검은 글씨입니다' },
  ],
  buy: { ...alpha.buy, steps: ['한국어를 누릅니다', '현금을 넣습니다'] }, charge: { ...alpha.charge, steps: ['카드를 올려놓습니다', '금액을 누릅니다'] },
  shop: ['카드 이름을 말합니다', '기계에 댑니다'], balance: ['발매기에서 봅니다'], refund: { ...alpha.refund, steps: ['창구에 카드를 냅니다'] },
}
const withCard = (card: TransitCard) => ({ ...content, cards: [card, ...content.cards.slice(1)] })
const openCard = async (card: TransitCard, options: Parameters<typeof renderApp>[1] = {}) => {
  const view = renderApp(`/cards/detail?id=${card.id}`, { content: withCard(card), ...options })
  await screen.findByRole('heading', { level: 1, name: card.nameKo })
  return view
}
/** 제목 바로 아래 목록을 번호까지 읽는다. */
const stepsUnder = (title: string) => within(screen.getByRole('heading', { name: title }).parentElement!).getAllByRole('listitem').map(x => x.textContent)
test('카드 그림은 화면 읽기 도구에 숨기고 어떤 모습인지 글로 알려준다', async () => {
  await openCard(guided)
  const pictures = screen.getAllByTestId('card-picture')
  expect(pictures).toHaveLength(2)
  for (const x of pictures) expect(x.closest('[aria-hidden="true"]')).toBeTruthy()
  for (const t of ['어른용', '검은 바탕에 흰 글씨입니다', '어린이용', '흰 바탕에 검은 글씨입니다', /실제 사진은 공식 안내/]) expect(screen.getByText(t)).toBeTruthy()
})
test('번호 순서에 앞서 소개와 처음 내는 돈, 사는 곳, 충전, 남은 돈을 한눈에 보여준다', async () => {
  await openCard(guided)
  const facts = screen.getByTestId('card-facts')
  for (const t of ['처음 내는 돈', '2,000엔', '사는 곳', '역 발매기', '충전', '역 충전기', '남은 돈', '돌려받을 수 있습니다']) expect(within(facts).getByText(t)).toBeTruthy()
  const first = screen.getByRole('heading', { name: '1. 고르기' })
  for (const x of [screen.getByText('시험 지역에서 쓰는 카드입니다'), facts]) expect(x.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})
test('사고 충전하고 쓰고 돌려받는 일을 번호 순서대로 따라 할 수 있다', async () => {
  await openCard(guided)
  expect(stepsUnder('사는 순서')).toEqual(['1.한국어를 누릅니다', '2.현금을 넣습니다'])
  expect(stepsUnder('충전하는 순서')).toEqual(['1.카드를 올려놓습니다', '2.금액을 누릅니다'])
  expect(stepsUnder('5. 가게에서 쓰기')).toEqual(['1.카드 이름을 말합니다', '2.기계에 댑니다'])
  expect(stepsUnder('남은 돈 보기')).toEqual(['•발매기에서 봅니다'])
  expect(stepsUnder('돌려받는 순서')).toEqual(['1.창구에 카드를 냅니다'])
})
test('순서를 아직 적지 않은 카드에는 빈 제목이 나오지 않고 가게 설명은 그대로다', async () => {
  await openCard(alpha)
  for (const name of ['사는 순서', '충전하는 순서', '남은 돈 보기', '돌려받는 순서']) expect(screen.queryByRole('heading', { name })).toBeNull()
  expect(screen.queryByTestId('card-picture')).toBeNull()
  expect(screen.getByText(/카드 이름을 말하고 단말기에 댑니다/)).toBeTruthy()
})
test.each([
  ['신용카드 바로 대기', { kind: 'contactless', notApplicable: ['upfront'] }, '준비하는 순서', '쓴 돈 보기'],
  ['돈을 내지 않고 신청하는 정기권', { kind: 'pass', notApplicable: ['upfront'] }, '준비하는 순서', '쓴 기록 보기'],
  ['사서 쓰는 정기권', { kind: 'pass' }, '사는 순서', '쓴 기록 보기'],
  ['휴대폰 교통카드', { kind: 'mobile' }, '만드는 순서', '남은 돈 보기'],
] as const)('%s에는 하는 일에 맞는 제목을 쓴다', async (_, patch, buy, balance) => {
  await openCard({ ...guided, ...patch } as TransitCard)
  expect(stepsUnder(buy)).toHaveLength(2); expect(stepsUnder(balance)).toHaveLength(1)
})
const say = (key: string, ko: string, local: string) => content.phrases.filter(p => p.id.startsWith('reply.left.')).map(p => ({ ...p, id: p.id.replace('reply.left', key), kind: 'say' as const, ko, local }))
const cardPhrases = [...content.phrases, ...say('card.buy', '교통카드를 사고 싶어요', '買いたい'), ...say('card.topup', '충전해 주세요', '充電'), ...say('card.refund', '환불해 주세요', '返金')]
test('사고 충전하고 돌려받는 자리에서 직원에게 보여 줄 문장을 바로 편다', async () => {
  const { user } = await openCard(guided, { content: { ...withCard(guided), phrases: cardPhrases } })
  for (const [title, local] of [['살 때 보여 줄 문장', '買いたい'], ['충전할 때 보여 줄 문장', '充電'], ['돌려받을 때 보여 줄 문장', '返金']] as const) {
    expect(screen.queryByText(local)).toBeNull()
    await user.click(screen.getByRole('button', { name: new RegExp(title) }))
    expect(screen.getAllByText(local).length).toBeGreaterThan(0)
  }
})
test.each([
  ['한국 카드', { countryId: 'KR' }, ['살 때', '충전할 때', '돌려받을 때']],
  ['따로 사거나 충전하지 않는 카드', { kind: 'contactless', refund: { possible: 'no', where: [] } }, ['살 때', '충전할 때', '돌려받을 때']],
  ['휴대폰에 만드는 카드', { kind: 'mobile', refund: { possible: 'yes', where: [], steps: ['앱에서 합니다'] } }, ['살 때', '돌려받을 때']],
] as const)('%s에는 쓸 일이 없는 문장을 내놓지 않는다', async (_, patch, hidden) => {
  const card = { ...guided, ...patch } as TransitCard
  await openCard(card, { content: { ...withCard(card), phrases: cardPhrases } })
  for (const when of hidden) expect(screen.queryByRole('button', { name: new RegExp(`${when} 보여 줄 문장`) })).toBeNull()
})
test('고른 공항의 편의점과 시내까지 요금으로 이어 주고, 다른 나라에 있으면 잇지 않는다', async () => {
  const links = () => screen.queryAllByRole('link').map(x => x.getAttribute('href')).filter(x => x === '/facility?category=convenience' || x === '/transit')
  const card: TransitCard = { ...guided, stores: 'charge' }
  const here = await openCard(card)
  expect(links()).toEqual(['/facility?category=convenience', '/transit'])
  here.unmount()
  const away = await openCard(card, { selection: { airportId: 'THK', terminalId: 'T1', exitId: 'N' } })
  expect(links()).toEqual([])
  away.unmount()
  await openCard(card, { selection: null })
  expect(links()).toEqual([])
})
test('목록에서도 카드 모습과 소개, 처음 내는 돈을 보고 고른다', async () => {
  renderApp('/cards', { content: withCard(guided) })
  const card = within(await screen.findByTestId('card-ALPHA'))
  expect(card.getAllByTestId('card-picture')).toHaveLength(1)
  for (const t of ['시험 지역에서 쓰는 카드입니다', '처음 내는 돈: 2,000엔']) expect(card.getByText(t)).toBeTruthy()
  expect(card.getAllByRole('heading').map(h => h.textContent)[0]).toBe('ALPHA 카드')
})
const sells = { ...detail, facilities: [...detail.facilities, { ...detail.facilities[0], id: 'sell1', category: 'card' as const, name: '카드 창구' }] }
test('고른 공항에 교통카드 파는 곳이 있으면 목록에서 그 위치로 이어준다', async () => {
  const link = () => screen.queryByRole('link', { name: '이 공항에서 교통카드 사는 곳' })?.getAttribute('href')
  const has = renderApp('/cards', { detail: sells })
  await screen.findByTestId('cards'); expect(link()).toBe('/facility?category=card')
  await has.user.click(screen.getByRole('radio', { name: '홍콩' })); expect(link()).toBeUndefined()
  has.unmount()
  renderApp('/cards')
  await screen.findByTestId('cards'); expect(link()).toBeUndefined()
})
test('고른 공항에서 파는 카드가 목록에서 먼저 나오고 그렇다고 적혀 있다', async () => {
  const only = (id: string, facilityIds: string[]) => ({ ...alpha, id, nameKo: `${id} 카드`, buy: { ...alpha.buy, facilityIds } })
  renderApp('/cards', { detail: sells, content: { ...content, cards: [only('FAR', []), only('NEAR', ['sell1'])] } })
  const cards = await screen.findByTestId('cards')
  expect(within(cards).getAllByRole('heading', { level: 3 }).map(h => h.textContent)).toEqual(['NEAR 카드', 'FAR 카드'])
  expect(within(screen.getByTestId('card-NEAR')).getByText('이 공항에서 팝니다')).toBeTruthy()
  expect(within(screen.getByTestId('card-FAR')).queryByText('이 공항에서 팝니다')).toBeNull()
})

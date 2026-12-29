// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import { recommendCards } from '../packages/core/src/cards.ts'
import { content } from './fixtures/content.ts'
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

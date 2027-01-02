// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { content } from './fixtures/content.ts'
import { renderApp } from './render.tsx'

const sparse = { ...content, prep: [], guides: [], carry: [], cards: content.cards.map(c => ({ ...c, status: 'unverified' as const, works: [], goodFor: [] })) }

test('나라별 준비 자료가 비어도 기본 목록을 체크하고 귀국 방향으로 온라인 안내를 연다', async () => {
  const { user } = renderApp('/prep/checklist', { content: sparse })
  const check = await screen.findByRole('checkbox', { name: '항공권·터미널 확인' })
  await user.click(check)
  expect(check.getAttribute('aria-checked')).toBe('true')
  await user.click(screen.getByRole('radio', { name: '한국으로 돌아올 때' }))
  await user.click(screen.getByRole('link', { name: /온라인.*신청/ }))
  expect((await screen.findByRole('link', { name: /한국 관세청/ })).getAttribute('href')).toBe('https://www.customs.go.kr/kcs/main.do')
  expect(screen.queryByText(/Visit Japan Web/)).toBeNull()
})

test('일본 온라인 신청은 공식 안내로 연결하고 홍콩을 고르면 일본 링크를 숨긴다', async () => {
  const { user } = renderApp('/prep/online', { content: sparse })
  expect((await screen.findByRole('link', { name: /Visit Japan Web/ })).getAttribute('href')).toBe('https://services.digital.go.jp/ko/visit-japan-web/')
  await user.click(screen.getByRole('radio', { name: '홍콩' }))
  expect(screen.queryByText(/Visit Japan Web/)).toBeNull()
  expect(screen.getByRole('link', { name: /홍콩 입경사무처/ })).toBeTruthy()
})

test('반입 자료가 아예 없을 때 검색 결과 없음으로 오해하지 않게 한다', async () => {
  const { user } = renderApp('/prep/carry?from=JP', { content: sparse })
  expect(await screen.findByText(/일본.*반입 기준을 확인 중/)).toBeTruthy()
  expect(screen.queryByLabelText(/물건 이름/)).toBeNull()
  expect(screen.getByRole('link', { name: /공항 공식/ })).toBeTruthy()
  await user.click(screen.getByRole('radio', { name: '홍콩' }))
  expect(screen.queryByRole('link', { name: /공항 공식/ })).toBeNull()
})

test('일부만 공개된 목록은 빠진 항목이 있을 수 있다고 알린다', async () => {
  const list = renderApp('/prep/checklist')
  expect(await screen.findByText(/준비할 일 전체가 아닙니다/)).toBeTruthy()
  expect(screen.getByRole('link', { name: '반입금지' }).getAttribute('href')).toBe('/prep/carry?from=KR')
  list.unmount()
  renderApp('/prep/carry?from=JP')
  expect(await screen.findByText(/목록에 없는 물건은 가져가도 된다는 뜻이 아닙니다/)).toBeTruthy()
})

test('교통카드 비교 근거가 없으면 작동하지 않는 필터 대신 발급사 링크를 보여준다', async () => {
  renderApp('/cards', { content: sparse })
  await screen.findByTestId('cards')
  expect(screen.queryByRole('radio', { name: '아이폰' })).toBeNull()
  expect(screen.getByRole('link', { name: /ALPHA 카드 공식 안내/ })).toBeTruthy()
})

test('교통카드 상세에 확인 중인 항목을 반복하거나 사용법을 단정하지 않는다', async () => {
  renderApp('/cards/detail?id=ALPHA', { content: sparse })
  await screen.findByRole('link', { name: /공식 카드 안내/ })
  expect(screen.queryByText('5. 가게에서 쓰기')).toBeNull()
  expect(screen.getByRole('link', { name: /교통카드 전체 보기/ })).toBeTruthy()
})

test('입국심사 문장이 없으면 기본 도움 요청으로 연결한다', async () => {
  renderApp('/phrases?situation=immigration', { content: { ...sparse, phrases: [] } })
  expect((await screen.findByRole('link', { name: '기본 도움 요청 문장 보기' })).getAttribute('href')).toBe('/phrases?situation=basic')
})

test('환승 절차를 확인 중이면 환승 여부를 선택할 수 있는 여정으로 보낸다', async () => {
  renderApp('/use?topic=transfer', { content: sparse })
  expect((await screen.findByRole('link', { name: /환승 여부 선택/ })).getAttribute('href')).toBe('/use?stage=arrival')
})

test('일본 공항을 저장해도 홍콩 유심 안내에서 대화를 열면 광둥어를 쓴다', async () => {
  const { user } = renderApp('/howto?topic=sim', { content: sparse })
  await user.click(await screen.findByRole('radio', { name: '홍콩' }))
  await user.click(screen.getByRole('link', { name: '직원과 대화하기' }))
  expect(await screen.findByText('sim質問 (yue)')).toBeTruthy()
  expect(screen.queryByText('sim質問')).toBeNull()
})

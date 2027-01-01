// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import { renderApp } from './render.tsx'
import { content } from './fixtures/content.ts'

const button = (name: string) => screen.findByRole('button', { name })
const link = (name: string) => screen.findByRole('link', { name })
const option = async (label: string, name: RegExp) =>
  within(await screen.findByRole('radiogroup', { name: label })).findByRole('radio', { name })

test('왕복 일정은 다시 열어도 남고 여행지 입국과 귀국편 탑승에 각각 다른 공항을 쓴다', async () => {
  const app = renderApp('/', { selection: null })
  await app.user.click(await link('나의 여행 만들기'))
  await app.user.click(await option('가는 편 도착 공항', /^테스트공항/))
  await app.user.click(await option('가는 편 도착 터미널', /제1터미널/))
  await app.user.click(await option('오는 편 출발 공항', /홍콩테스트공항/))
  await app.user.click(await option('오는 편 출발 터미널', /제2터미널/))
  await app.user.type(screen.getByLabelText('가는 편 출발 날짜'), '2027-02-01')
  await app.user.type(screen.getByLabelText('가는 편 항공사'), '여행항공')
  await app.user.click(await button('여행 저장'))
  expect(await screen.findByText(/2027-02-01.*여행항공/)).toBeTruthy()
  app.unmount()
  const next = renderApp('/', { selection: null, store: app.store })
  await next.user.click(await link('여행지 입국'))
  expect(await screen.findByText('테스트공항 · 제1터미널')).toBeTruthy()
  await next.user.click(await link('다음 단계 · 시내 이동'))
  await next.user.click(await link('다음 단계 · 귀국편 탑승'))
  expect(await screen.findByText('홍콩테스트공항 · 제2터미널')).toBeTruthy()
  await next.user.click(await link('여행 수정'))
  expect(screen.getByDisplayValue('여행항공')).toBeTruthy()
  await next.user.click(await button('여행 삭제'))
  await next.user.click(await button('삭제 확인'))
  expect(await link('나의 여행 만들기')).toBeTruthy()
  expect([...app.store.values()].join('')).not.toContain('여행항공')
}, 30000)

test('날짜 오류와 저장 실패를 알리고 입력을 보존한다', async () => {
  const app = renderApp('/use?tool=trip', { platform: { planStorage: { get: async () => null, set: async () => { throw Error() } } } })
  await app.user.click(await option('가는 편 도착 공항', /^테스트공항/))
  const date = screen.getByLabelText('가는 편 출발 날짜')
  await app.user.type(date, '2027-02-29')
  await app.user.click(await button('여행 저장'))
  expect(await screen.findByText(/실제 날짜/)).toBeTruthy()
  await app.user.clear(date)
  await app.user.type(date, '2027-03-01')
  await app.user.type(screen.getByLabelText('오는 편 출발 날짜'), '2027-02-28')
  await app.user.click(await button('여행 저장'))
  expect(await screen.findByText(/오는 편.*빠릅니다/)).toBeTruthy()
  await app.user.clear(screen.getByLabelText('오는 편 출발 날짜'))
  await app.user.click(await button('여행 저장'))
  expect(await screen.findByText(/저장하지 못했습니다/)).toBeTruthy()
  expect(screen.getByDisplayValue('2027-03-01')).toBeTruthy()
})

test('저장한 터미널이 미정이면 이전 공항의 탑승구로 보내지 않는다', async () => {
  const app = renderApp('/use?tool=trip', { content })
  await app.user.click(await option('오는 편 출발 공항', /홍콩테스트공항/))
  await app.user.click(await button('여행 저장'))
  await app.user.click(await link('귀국편 탑승'))
  expect(await screen.findByText(/홍콩테스트공항.*터미널 미정/)).toBeTruthy()
  expect(screen.queryByRole('link', { name: '탑승구 위치 찾기' })).toBeNull()
  expect(await link('출국 순서')).toBeTruthy()
})

test('귀국 공항을 비워 두면 여행지 도착 공항을 귀국 공항으로 간주하지 않는다', async () => {
  const app = renderApp('/use?tool=trip')
  await app.user.click(await option('가는 편 도착 공항', /^테스트공항/))
  await app.user.click(await button('여행 저장'))
  await app.user.click(await link('귀국편 탑승'))
  expect(await screen.findByText('귀국편 출발 공항 미정')).toBeTruthy()
  expect(screen.queryByRole('link', { name: '체크인 카운터 찾기' })).toBeNull()
  expect(await link('이번 단계에서만 공항 선택')).toBeTruthy()
})

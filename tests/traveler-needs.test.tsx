// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { renderApp } from './render.tsx'
import { detail } from './fixtures/content.ts'

const open = () => screen.findByRole('button', { name: /내 상황에 맞는 안내/ })
const check = (name: string) => screen.getByRole('checkbox', { name })

test('가족과 이동 지원을 함께 고르고 해당 터미널 시설과 미확인 경로를 구별한다', async () => {
  const nursing = { ...detail.facilities[0], id: 'nursery', category: 'nursing' as const, name: '아이쉼터', status: 'verified' as const, terminalId: 'T1' }
  const { user } = renderApp('/use?stage=city', { detail: { ...detail, facilities: [nursing] } })
  await user.click(await open())
  await user.click(check('아이와 함께 이동해요'))
  await user.click(check('계단을 피하거나 이동 지원이 필요해요'))
  expect(screen.getByRole('link', { name: /수유실·유아 휴게실/ }).getAttribute('href')).toContain('category=nursing')
  expect(screen.getByText(/계단 없는 경로가 확인되지/)).toBeTruthy()
  expect(screen.getByText(/셔틀/)).toBeTruthy()
  await user.click(screen.getByText('상황 선택 초기화'))
  expect(screen.queryByText(/계단 없는 경로가 확인되지/)).toBeNull()
})

test('첫 여행과 대형 짐은 다음 단계로 이어지고 촉박함은 이어지지 않는다', async () => {
  const { user } = renderApp('/use?stage=prepare', { selection: null })
  await user.click(await open())
  await user.click(check('첫 해외여행이에요'))
  await user.click(check('큰 짐이 있어요'))
  await user.click(check('시간이 촉박해요'))
  expect(screen.getByText(/항공사에 마감 시각/)).toBeTruthy()
  await user.click(screen.getByText('다음 단계 · 한국 출국'))
  expect(await screen.findByText(/대형 수하물 접수 위치/)).toBeTruthy()
  expect(check('첫 해외여행이에요').getAttribute('aria-checked')).toBe('true')
  expect(check('시간이 촉박해요').getAttribute('aria-checked')).toBe('false')
  expect(screen.queryByRole('link', { name: /대형·특수 수하물/ })).toBeNull()
})

test('심야 이동은 막차와 대체편 확인으로 연결한다', async () => {
  const { user } = renderApp('/use?stage=city')
  await user.click(await open())
  await user.click(check('심야·새벽에 이동해요'))
  expect(screen.getByRole('link', { name: '막차와 대체편 확인' }).getAttribute('href')).toBe('/arrive')
})

test('입국 여부가 불명확하거나 환승할 때는 로비 교통편을 권하지 않는다', async () => {
  const { user } = renderApp('/use?stage=arrival')
  await user.click(await open())
  await user.click(check('심야·새벽에 이동해요'))
  const late = () => screen.queryByRole('link', { name: '막차와 대체편 확인' })
  expect(late()).toBeNull()
  await user.click(screen.getByRole('radio', { name: '입국해요' }))
  expect(late()).toBeTruthy()
  await user.click(screen.getByRole('radio', { name: '환승해요' }))
  expect(late()).toBeNull()
  expect(screen.getByText(/로비로 나가지 마세요/)).toBeTruthy()
})

test('홈에서 고른 고령자 동반과 휠체어 안내가 여행 단계로 이어진다',async () => {
  const app = renderApp('/',{selection:null})
  await app.user.click(await open())
  await app.user.click(check('고령자와 함께 이동해요'))
  await app.user.click(check('휠체어를 이용해요'))
  expect(screen.getByText(/휴식 장소와 만날 곳/)).toBeTruthy()
  await app.user.click(screen.getByRole('link',{name:'한국 출국'}))
  expect(await screen.findByText(/휠체어를 맡기고 돌려받을 위치/)).toBeTruthy()
  expect(check('고령자와 함께 이동해요').getAttribute('aria-checked')).toBe('true')
  await app.user.click(screen.getByText('상황 선택 초기화'))
  expect(check('휠체어를 이용해요').getAttribute('aria-checked')).toBe('false')
})

// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { buildData, readAll } from '../scripts/build-data.ts'
import { renderApp } from './render.tsx'

const { content, details } = buildData(readAll(), 'public')
const detail = details.find(d => d.airportId === 'FUK')!
const selection = { airportId: 'FUK', terminalId: 'INT', exitId: 'INTA' }
const options = { content, detail, selection }

test('후쿠오카 국제선에서 지하철까지의 순서를 보고 귀국 방향과 엘리베이터 동선도 확인한다', async () => {
  const { user } = renderApp('/move', options)
  expect(await screen.findByText(/5번 승차장/)).toBeTruthy()
  expect(screen.getByText(/1A·1B/)).toBeTruthy()
  expect(screen.getByText(/첫차 06:18.*막차 23:21/)).toBeTruthy()
  await user.click(screen.getByRole('radio', { name: '지하철역 → 국제선' }))
  expect(screen.getByText(/1A·2A/)).toBeTruthy()
  expect(screen.getByText(/첫차 06:00.*막차 23:19/)).toBeTruthy()
  expect(screen.getByRole('link', { name: /공항 안내소/ }).getAttribute('href')).toBe('/info?terminal=DOM')
  expect(screen.queryByText(/5번 승차장/)).toBeNull()
  await user.click(screen.getByRole('checkbox', { name: '엘리베이터 경로 보기' }))
  expect(screen.getByText(/남 엘리베이터/)).toBeTruthy()
  expect(screen.getByText(/A 출입구.*1번 승차장/)).toBeTruthy()
  expect(screen.queryByText(/1A·2A/)).toBeNull()
  expect(screen.getByRole('radio', { name: '지하철역 → 국제선' }).getAttribute('aria-checked')).toBe('true')
})

test('공항 현지 막차 이후에는 셔틀 탑승을 확정하지 않고 오프라인 대안을 제공한다', async () => {
  renderApp('/move', { ...options, platform: { useOnline: () => false }, now: new Date('2027-01-01T14:22:00Z') })
  expect(await screen.findByText(/시간표상 운행 시간이 아닙니다/)).toBeTruthy()
  expect(screen.getByRole('link', { name: /공항 안내소/ })).toBeTruthy()
  expect(screen.queryByText('영업 중')).toBeNull()
})

test('HEARTS 공항버스는 출발 터미널별 시각과 편도 요금을 구별한다', () => {
  const bus = detail.routes.find(r => r.id === 'bus-hearts')!
  expect(bus.stops.slice(0, 2).map(s => s.terminalId)).toEqual(['DOM', 'INT'])
  expect(bus.boardings.find(b => b.terminalId === 'DOM')).toMatchObject({ first: '08:45', last: '19:30' })
  expect(bus.boardings.find(b => b.terminalId === 'INT')).toMatchObject({ first: '09:00', last: '19:45' })
  expect(bus.reservation).toBe('optional')
  expect(bus.fare?.text).toMatch(/어른 600엔.*어린이 300엔/)
  expect(bus.stops.slice(2).map(s => s.fare)).toEqual(['어른 600엔 · 어린이 300엔', '어른 600엔 · 어린이 300엔'])
  expect(bus.caution).toMatch(/덴진.*후쿠오카시청/)
  expect(bus.caution).toMatch(/H019.*수요일부터 일요일/)
})

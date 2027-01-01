// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { renderApp } from './render.tsx'

test('홈에서 공항을 고르지 않고 귀국일 전날과 당일 출발 시각을 계산한다', async () => {
  const { user } = renderApp('/', { selection: null })
  await user.click(await screen.findByRole('link', { name: '숙소 출발 시각 계산' }))
  const flight = await screen.findByLabelText('비행기 출발 시각')
  await user.type(flight, '0230')
  await user.type(screen.getByLabelText('공항에서 필요한 시간(분)'), '150')
  await user.type(screen.getByLabelText('공항까지 이동 시간(분)'), '45')
  expect(screen.getByText('숙소 출발 전날 23:15')).toBeTruthy()
  expect(screen.getByText('공항 도착 당일 00:00')).toBeTruthy()
  await user.clear(flight)
  await user.type(flight, '12:30')
  expect(screen.getByText('숙소 출발 당일 09:15')).toBeTruthy()
  await user.clear(flight)
  await user.type(flight, '0100')
  expect(screen.getByText('공항 도착 전날 22:30')).toBeTruthy()
  expect(screen.getByText('숙소 출발 전날 21:45')).toBeTruthy()
})

test('잘못된 시각이나 이동 시간에는 계산 결과를 표시하지 않는다', async () => {
  const { user } = renderApp('/use?tool=departureTime')
  const flight = await screen.findByLabelText('비행기 출발 시각')
  await user.type(flight, '25:00')
  await user.type(screen.getByLabelText('공항에서 필요한 시간(분)'), '120')
  await user.type(screen.getByLabelText('공항까지 이동 시간(분)'), '30')
  expect(screen.getByText(/00:00부터 23:59/)).toBeTruthy()
  await user.clear(flight)
  await user.type(flight, '0800')
  await user.type(screen.getByLabelText('공항까지 이동 시간(분)'), '.5')
  expect(screen.getByText(/1분 이상/)).toBeTruthy()
  expect(screen.queryByText(/숙소 출발 당일/)).toBeNull()
})

// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { renderApp } from './render.tsx'

test('정차하는 편별로 도보와 대기를 더하고 입력하지 않은 값은 0으로 계산하지 않는다', async () => {
  const { user } = renderApp('/transit?q=종점')
  await user.click(await screen.findByRole('button', { name: /교통편 비교/ }))
  const name = '시험공항선 급행'
  await user.click(screen.getByRole('button', { name: /시험공항선 급행 입력/ }))
  await user.type(screen.getByLabelText(name + ' 도보(분)'), '8')
  expect(screen.queryByText(/총 약 38분/)).toBeNull()
  await user.type(screen.getByLabelText(name + ' 대기·추가 이동(분)'), '12')
  expect(screen.getByText(/총 약 50분/)).toBeTruthy()
  await user.type(screen.getByLabelText(name + ' 총비용(JPY)'), '950')
  await user.click(screen.getByRole('radio', { name: '비용 낮게' }))
  expect(screen.getAllByTestId('comparison-row')[0].textContent).toContain('950 JPY')
  await user.clear(screen.getByLabelText(/목적지나 역/))
  expect(screen.queryByText(/총 약 50분/)).toBeNull()
})

test('다른 터미널 출발 시간은 자동으로 채우지 않고 귀국 계산기를 연결한다', async () => {
  const { user } = renderApp('/transit?q=종점', { selection: { airportId: 'TST', terminalId: 'T2', exitId: 'M' } })
  await user.click(await screen.findByRole('button', { name: /교통편 비교/ }))
  await user.click(screen.getByRole('button', { name: /시험공항선 급행 입력/ }))
  expect((screen.getByLabelText('시험공항선 급행 승차(분)') as HTMLInputElement).value).toBe('')
  expect(screen.getByRole('link', { name: /숙소 출발 시각 계산/ }).getAttribute('href')).toBe('/use?tool=departureTime')
})

test('노선명만 일치하면 목적지 비교를 제공하지 않는다', async () => {
  renderApp('/transit?q=시험공항선')
  await screen.findByTestId('route-r1')
  expect(screen.queryByRole('button', { name: /교통편 비교/ })).toBeNull()
})

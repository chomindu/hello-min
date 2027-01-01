// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { buildData, readAll } from '../scripts/build-data.ts'
import { renderApp } from './render.tsx'

const { content, details } = buildData(readAll(), 'public')
const detail = details.find(d => d.airportId === 'ICN')!
const options = { content, detail, selection: { airportId: 'ICN', terminalId: 'T1', exitId: 'T1B' } }

test('공식 시간표의 탑승구 117개와 카운터 21개를 공개하되 원본 날짜를 유지한다', () => {
  const gates = detail.gates.flatMap(g => g.walk?.from ?? [])
  const counters = detail.terminals.flatMap(t => t.counterWalk?.from ?? [])
  expect(gates.flatMap(x => Object.keys(x.minutes))).toHaveLength(117)
  expect(counters.flatMap(x => Object.keys(x.minutes))).toHaveLength(21)
  expect(detail.gates.every(g => g.walk?.asOf === '2019-07-11')).toBe(true)
})

test('탑승동은 T1 역 기준으로 확인된 두 구간만 더하고 번호 변경 시 초기화한다', async () => {
  const { user } = renderApp('/gates?q=110', options)
  const field = await screen.findByLabelText(/체크인 카운터 구역/)
  await user.type(field, 'ａ')
  expect(screen.getByText(/인천공항1터미널역.*약 16분/)).toBeTruthy()
  expect(screen.getByText(/제1여객터미널 2번 출국장.*약 16분/)).toBeTruthy()
  expect(screen.getByText(/두 구간 합계 약 32분/)).toBeTruthy()
  expect(screen.getByText(/카운터에서 출국장까지.*대기/)).toBeTruthy()
  expect(screen.getByRole('link', { name: /출발 터미널 안내소/ }).getAttribute('href')).toBe('/info?terminal=T1')
  const gate = screen.getByLabelText(/탑승구 번호/)
  await user.clear(gate)
  await user.type(gate, '250')
  expect(screen.queryByText(/두 구간 합계/)).toBeNull()
  await user.type(screen.getByLabelText(/체크인 카운터 구역/), 'A')
  expect(screen.getByText(/두 구간 합계 약 11분/)).toBeTruthy()
})

test('카운터나 탑승구가 시간표에 없으면 합계를 만들지 않는다', async () => {
  const { user } = renderApp('/gates?q=208', options)
  const field = await screen.findByLabelText(/체크인 카운터 구역/)
  await user.type(field, 'Z')
  expect(screen.getByText(/이 구역의 도보 시간은 확인되지/)).toBeTruthy()
  await user.clear(field)
  await user.type(field, 'A')
  expect(screen.getByText(/인천공항2터미널역.*약 9분/)).toBeTruthy()
  expect(screen.queryByText(/두 구간 합계/)).toBeNull()
})

test('체크인 후 이동 지원은 선택한 터미널의 안내소와 탑승구 찾기를 연결한다', async () => {
  const { user } = renderApp('/airlines', options)
  await user.click(await screen.findByRole('button', { name: /체크인 후 보안검색대까지/ }))
  expect(screen.getByText(/엘리베이터.*큰 짐/)).toBeTruthy()
  expect(screen.getByRole('link', { name: /출발 터미널 안내소/ }).getAttribute('href')).toBe('/info?terminal=T1')
  expect(screen.getByRole('link', { name: /탑승구와 체크인 구역/ }).getAttribute('href')).toBe('/gates')
})

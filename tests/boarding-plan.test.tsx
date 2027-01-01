// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { buildData, readAll } from '../scripts/build-data.ts'
import { renderApp } from './render.tsx'

const { content, details } = buildData(readAll(), 'public')
async function plan(airportId: string, now: string) {
  const detail = details.find(d => d.airportId === airportId)!
  const { user } = renderApp('/gates?q=110', {
    content, detail, now: new Date(now),
    selection: { airportId, terminalId: 'T1', exitId: airportId === 'ICN' ? 'T1B' : 'T1A' },
  })
  await user.click(await screen.findByRole('button', { name: /탑승구로 출발할 시각 계산/ }))
  await user.type(screen.getByLabelText('항공편 출발 날짜'), '2027-01-02')
  await user.type(screen.getByLabelText('항공편 출발 시각'), '00:20')
  await user.type(screen.getByLabelText(/탑승구 도착 기준/), '30')
  await user.type(screen.getByLabelText(/대기와 여유/), '10')
  return user
}

test('인천에서 확인된 도보만 선택해 전날 출발 시각을 구하고 번호 변경 시 결과를 지운다', async () => {
  const user = await plan('ICN', '2027-01-01T14:10:00Z')
  expect(screen.queryByText(/이동 시작 목표/)).toBeNull()
  await user.click(screen.getByRole('button', { name: /2번 출국장.*16분 적용/ }))
  expect(screen.getByText(/이동 시작 목표 2027-01-01 23:24/)).toBeTruthy()
  expect(screen.getByText(/탑승구 도착 목표 2027-01-01 23:50/)).toBeTruthy()
  expect(screen.getByText(/이동 시작까지 14분/)).toBeTruthy()
  await user.clear(screen.getByLabelText('탑승구 번호'))
  expect(screen.queryByText(/이동 시작 목표/)).toBeNull()
}, 15000)

test('홍콩 현지 시각으로 지연 경고를 바꾸고 잘못된 날짜에는 결과를 숨긴다', async () => {
  const user = await plan('HKG', '2027-01-01T15:32:00Z')
  expect(screen.queryByRole('button', { name: /분 적용/ })).toBeNull()
  await user.type(screen.getByLabelText(/남은 이동 시간/), '10')
  expect(screen.getByText(/이동 시작 목표가 지났습니다/)).toBeTruthy()
  const date = screen.getByLabelText('항공편 출발 날짜')
  await user.clear(date)
  await user.type(date, '2027-02-29')
  expect(screen.queryByText(/이동 시작 목표/)).toBeNull()
  expect(screen.getByText(/날짜를 확인/)).toBeTruthy()
}, 15000)

test.each([
  ['GMP','INT',/2층.*3층/], ['PUS','INT',/출발장 입구/], ['HND','T3',/3층.*중앙/],
  ['NRT','T1',/4층.*남쪽/], ['KIX','T1',/4층.*보안검색/], ['FUK','INT',/3층.*보안검색/],
  ['HKG','T2',/e-Security/], ['GMP','DOM',/국내선.*평균/], ['PUS','DOM',/국내선.*평균/],
])('%s %s 출발 경로에 공식 근거가 있다', (airportId, terminalId, expected) => {
  const terminal = details.find(d => d.airportId === airportId)!.terminals.find(t => t.id === terminalId)!
  expect(terminal.departureAccess?.description).toMatch(expected)
  expect(terminal.departureAccess?.status).toBe('verified')
})

test('후쿠오카 역에서 안내소까지의 구간과 홍콩 다리 길이를 전체 탑승구 거리와 구분한다', () => {
  const fuk = details.find(d => d.airportId === 'FUK')!
  const text = (id: string) => fuk.facilities.find(f => f.id === 'FUK.info.' + id)?.description
  expect(text('dom-3')).toMatch(/엘리베이터.*50m/)
  expect(text('dom-4')).toMatch(/엘리베이터.*300m.*5분/)
  expect(text('int-4')).toMatch(/A2.*엘리베이터.*3층/)
  expect(details.find(d => d.airportId === 'HKG')!.gates.find(g => g.from === 13)?.steps.some(s => s.text.includes('200m'))).toBe(true)
})

test.each([['HND', 'T3', /선착장.*10분/], ['KIX', 'T1', /중앙.*2층/], ['NRT', 'T3', /개찰구.*13분/]])('%s 도보 안내의 기준점은 터미널별로 구분한다', (id, terminal, expected) => {
  expect(details.find(d => d.airportId === id)!.terminals.find(t => t.id === terminal)?.landmarkWalk?.description).toMatch(expected)
})

test('도착 목표가 지난 경우 직원 확인을 우선하고 잘못된 분 입력을 거부한다', async () => {
  const user = await plan('ICN', '2027-01-01T14:51:00Z')
  const field = screen.getByLabelText(/남은 이동 시간/)
  await user.type(field, '10')
  expect(screen.getByText(/항공사 직원에게 즉시/)).toBeTruthy()
  expect(screen.getByRole('link', { name: /탑승 관련 요청 문장/ }).getAttribute('href')).toBe('/phrases?situation=boarding')
  await user.type(field, '00.5')
  expect(screen.queryByText(/이동 시작 목표/)).toBeNull()
  expect(screen.getByText(/정수로 입력/)).toBeTruthy()
}, 15000)

test('김포 국제선 체크인에서 보안검색장과 탑승구 시간 계산으로 이어진다', async () => {
  const { user } = renderApp('/airlines', {
    content, detail: details.find(d => d.airportId === 'GMP')!,
    selection: { airportId: 'GMP', terminalId: 'INT', exitId: 'INTA' },
  })
  await user.click(await screen.findByRole('button', { name: /체크인 후 보안검색대까지/ }))
  expect(screen.getByText(/국제선 2층.*3층/)).toBeTruthy()
  expect(screen.getByRole('link', { name: '탑승구 위치와 출발 시각 계산' }).getAttribute('href')).toBe('/gates')
})

test.each([['KIX', 'KIX.hotel.nikko', /간사이공항역.*3분/], ['HKG', 'HKG.hotel.regala', /아시아월드 엑스포.*2분/]])('%s 호텔 도보 시간에는 출발 지점을 함께 표시한다', (airport, id, expected) => {
  expect(details.find(d => d.airportId === airport)!.facilities.find(f => f.id === id)?.description).toMatch(expected)
})

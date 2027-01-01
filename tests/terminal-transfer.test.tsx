// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { buildData, readAll } from '../scripts/build-data.ts'
import { renderApp } from './render.tsx'

const { content, details } = buildData(readAll(), 'public')
const detail = details.find(d => d.airportId === 'FUK')!
const selection = { airportId: 'FUK', terminalId: 'INT', exitId: 'INTA' }
const options = { content, detail, selection }

const haneda = {
  content, detail: details.find(d => d.airportId === 'HND')!,
  selection: { airportId: 'HND', terminalId: 'T3', exitId: 'T3A' },
}

test('하네다 셔틀 여섯 방향은 출발 승차장과 경유 순서에 맞는 시간을 안내한다', async () => {
  const { user } = renderApp('/move', haneda)
  const routes = await screen.findAllByRole('radio')
  expect(routes).toHaveLength(6)
  expect(routes[0].textContent).toContain('T3 →')
  for (const [from, to, stop, minutes] of [
    [3, 1, 0, 7], [3, 2, 0, 10], [1, 3, 8, 5], [1, 2, 8, 3], [2, 1, 9, 3], [2, 3, 9, 8],
  ]) {
    await user.click(screen.getByRole('radio', { name: `T${from} → T${to}` }))
    expect(screen.getByText(new RegExp(`1층.*${stop}번 승차장`))).toBeTruthy()
    expect(screen.getByText(new RegExp(`버스 탑승 약 ${minutes}분`))).toBeTruthy()
    expect(screen.getByRole('link', { name: /출발 터미널 공항 안내소/ }).getAttribute('href')).toBe('/info?terminal=T' + from)
    if (from + to === 5) expect(screen.getByText(/제1터미널에서 내리지/)).toBeTruthy()
    if (from + to === 3) expect(screen.getByText(/400m/)).toBeTruthy()
  }
})

test('하네다 현지 01:25에는 1터미널에서 목적지에 따라 막차 안내가 달라진다', async () => {
  const { user } = renderApp('/move', { ...haneda, now: new Date('2027-01-01T16:25:00Z') })
  await user.click(await screen.findByRole('radio', { name: 'T1 → T2' }))
  expect(screen.getByText(/막차 다음 날 01:23/)).toBeTruthy()
  expect(screen.getByText(/시간표상 운행 시간이 아닙니다/)).toBeTruthy()
  await user.click(screen.getByRole('radio', { name: 'T1 → T3' }))
  expect(screen.getByText(/막차 다음 날 01:32/)).toBeTruthy()
  expect(screen.queryByText(/시간표상 운행 시간이 아닙니다/)).toBeNull()
  expect(screen.getByText(/여권과 항공권/)).toBeTruthy()
})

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

test('나리타 일반구역 셔틀은 여섯 방향의 승차장과 시간, 대안을 구별한다', async () => {
  const { user } = renderApp('/move', {
    content, detail: details.find(d => d.airportId === 'NRT')!,
    selection: { airportId: 'NRT', terminalId: 'T1', exitId: 'T1N' },
    now: new Date('2027-01-01T10:00:00Z'),
  })
  expect(await screen.findAllByRole('radio')).toHaveLength(6)
  for (const [name, stop, minutes, first, last, extra] of [
    ['T1 → T2', '6번', 10, '09:06', '17:01', '23:16'],
    ['T1 → T3', '6번', 14, '05:10', '23:16', '히가시나리타역'],
    ['T2 → T1', '18번', 10, '05:02', '23:35', '23:33'],
    ['T2 → T3', '1번', 6, '05:00', '23:03', '2층 출발 로비'],
    ['T3 → T2', '2번', 3, '05:08', '23:13', '1층 도착 로비'],
    ['T3 → T1', '3번', 13, '05:23', '23:29', 'T2를 거쳐'],
  ] as const) {
    await user.click(screen.getByRole('radio', { name }))
    expect(screen.getByText(new RegExp(stop + ' 승차장'))).toBeTruthy()
    expect(screen.getByText(new RegExp('버스 탑승 약 ' + minutes + '분'))).toBeTruthy()
    expect(screen.getByText(new RegExp('첫차 ' + first + '.*막차 ' + last))).toBeTruthy()
    expect(screen.getByText(new RegExp(extra))).toBeTruthy()
  }
  expect(screen.getByRole('link', { name: /보안검색 후 환승/ })).toBeTruthy()
})

test('나리타 셔틀의 배차 간격은 터미널별 직통과 순환을 구분한다', () => {
  const stops = details.find(d => d.airportId === 'NRT')!.facilities.filter(f => f.category === 'shuttle')
  for (const [id, text] of [['T1', '직통 10분'], ['T2', '17:40'], ['T3', '17:45']]) {
    expect(stops.find(f => f.terminalId === id)?.hours).toMatchObject({ type: 'text', text: expect.stringContaining(text) })
  }
})

test.each([
  ['ICN', 'T1', 'T1B', 'T2', '8번 출입구 앞에서 공항04', '7번 출입구 앞에서 공항03'],
  ['KIX', 'T1', 'T1N', 'T2', '에어로플라자 1층', '에어로플라자에서 내려'],
  ['GMP', 'INT', 'INTA', 'DOM', '오른쪽 5번', '왼쪽 8번'],
  ['PUS', 'INT', 'INTA', 'DOM', '국제선 1번', '국내선 4번'],
  ['HKG', 'T1', 'T1A', 'T2', 'T2 출발층', 'T1 표지'],
])('%s 방향을 바꾸면 승차 지점과 도착지 시설도 함께 바뀐다', async (airportId, terminalId, exitId, to, first, second) => {
  const { user } = renderApp('/move', {
    content, detail: details.find(d => d.airportId === airportId)!,
    selection: { airportId, terminalId, exitId },
  })
  const choices = await screen.findAllByRole('radio')
  expect(choices).toHaveLength(2)
  const target = () => screen.getByRole('link', { name: /도착 후 .*시설 보기/ }).getAttribute('href')
  expect(target()).toBe('/facilities?terminal=' + to)
  expect(screen.getByText(new RegExp(first))).toBeTruthy()
  if (airportId === 'HKG') {
    expect(screen.queryByText(/버스 탑승 약|첫차 05:30/)).toBeNull()
    expect(screen.getByText(/출국심사 후/)).toBeTruthy()
  }
  await user.click(choices[1])
  expect(screen.getByText(new RegExp(second))).toBeTruthy()
  expect(target()).toBe('/facilities?terminal=' + terminalId)
  expect(screen.queryByText(new RegExp(first))).toBeNull()
})

test('8개 공항 모든 이동 방향이 실제 다른 터미널로 연결된다', () => {
  for (const d of details) {
    const ids = d.terminals.map(t => t.id).filter(id => id !== 'CA') // 인천 탑승동은 보안구역 전용
    for (const from of ids) {
      const targets = d.facilities.filter(f => f.terminalId === from && f.shuttleGuide)
        .flatMap(f => [f.shuttleGuide!].flat().map(g => g.destinationId))
      expect(targets.sort(), d.airportId + from).toEqual(ids.filter(id => id !== from).sort())
    }
  }
})

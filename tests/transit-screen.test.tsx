// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import { content, detail } from './fixtures/content.ts'
import { renderApp } from './render.tsx'

const T2 = { airportId: 'TST', terminalId: 'T2', exitId: 'M' }
const card = async (name: string) => within(await screen.findByTestId(`route-${name}`))

test('다른 터미널에서만 타는 노선은 승차 위치와 그 터미널 기준 시각을 함께 안내한다', async () => {
  const rail = detail.routes[0]
  const boarding = { ...rail.boardings[0], description: '무료 셔틀로 이동', first: '05:43', last: '00:00' }
  renderApp('/transit?q=종점', { selection: T2, detail: { ...detail, routes: [{ ...rail, boardings: [boarding] }] } })
  const result = await card('r1')
  expect(result.getByText(/무료 셔틀로 이동/)).toBeTruthy()
  expect(result.getByText(/제1터미널 기준 첫차 05:43, 막차 00:00/)).toBeTruthy()
  expect(result.queryByTestId('arrow')).toBeNull()
})

test('교통 화면에 교통카드 설명으로 가는 링크가 있다', async () => {
  renderApp('/transit')
  expect((await screen.findByRole('link', { name: /교통카드 고르기/ })).getAttribute('href')).toBe('/cards')
})
test('공항에 있는 교통 종류만 묶어서 보여준다', async () => {
  renderApp('/transit')
  expect(await screen.findByRole('heading', { level: 2, name: '철도' })).toBeTruthy()
  expect(screen.getByRole('heading', { level: 2, name: '버스' })).toBeTruthy()
  expect(screen.queryByRole('heading', { level: 2, name: '배(페리)' })).toBeNull()
})
test('목적지로 찾으면 가는 방법을 모두 비교해 보여준다', async () => {
  const { user } = renderApp('/transit')
  await user.type(await screen.findByLabelText(/목적지/), '종점')
  const rail = await card('r1'), bus = await card('r2')
  expect(rail.getByText(/급행 약 30분/)).toBeTruthy(); expect(rail.getByText(/완행 시간 확인 중/)).toBeTruthy()
  expect(rail.getByText(/요금 확인 중/)).toBeTruthy(); expect(rail.getByText(/1번 승강장/)).toBeTruthy()
  expect(bus.getByText(/약 50분/)).toBeTruthy(); expect(bus.getByText(/1,000엔/)).toBeTruthy(); expect(bus.getByText(/3번 정류장/)).toBeTruthy()
  expect(screen.queryByTestId('route-r3')).toBeNull()
})
test('찾는 목적지가 없으면 환승과 공식 안내를 알려 준다', async () => {
  renderApp('/transit?q=없는곳'); expect(await screen.findByText(/바로 가는 노선을 찾지 못했습니다/)).toBeTruthy()
})
test('터미널을 바꾸면 타는 위치가 바뀐다', async () => {
  renderApp('/transit', { selection: T2 })
  const bus = await card('r2')
  expect(bus.getByText(/5번 정류장/)).toBeTruthy(); expect(bus.queryByText(/3번 정류장/)).toBeNull()
})
test('그 터미널에 타는 곳이 없으면 다른 터미널로 가야 한다고 알린다', async () => {
  renderApp('/transit', { selection: T2 }); expect((await card('r1')).getByText('제1터미널에서 탑니다')).toBeTruthy()
})
test('급행을 고르면 통과역에 통과라고 적는다', async () => {
  const { user } = renderApp('/transit/route?id=r1')
  await user.click(await screen.findByRole('radio', { name: '급행' }))
  const rows = within(screen.getByRole('list', { name: '정류장' })).getAllByRole('listitem')
  expect(rows).toHaveLength(3); expect(rows[1].textContent).toContain('통과'); expect(rows[2].textContent).not.toContain('통과')
  expect(rows[2].textContent).toContain('약 30분')
  await user.click(screen.getByRole('radio', { name: '완행' }))
  expect(within(screen.getByRole('list', { name: '정류장' })).queryByText('통과')).toBeNull()
})
test('정류장을 누르면 요금과 환승이 펼쳐지고, 없으면 확인 중이다', async () => {
  const { user } = renderApp('/transit/route?id=r1')
  await user.click(await screen.findByRole('radio', { name: '완행' }))
  const mid = screen.getByRole('button', { name: /중간역/ })
  expect(mid.getAttribute('aria-expanded')).toBe('false')
  await user.click(mid)
  expect(mid.getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByText(/500엔/)).toBeTruthy(); expect(screen.getByText(/시험지하철/)).toBeTruthy()
  const end = screen.getByRole('button', { name: /종점역/ })
  expect(end.textContent).toContain('시간 확인 중')
  await user.click(end); expect(screen.getByText('요금: 확인 중')).toBeTruthy()
})
test('정류장이 없는 노선은 표 대신 공식 링크를 보여준다', async () => {
  renderApp('/transit/route?id=r3')
  expect(await screen.findByText(/정류장 순서를 확인하지 못했습니다/)).toBeTruthy()
  expect(screen.queryByRole('list', { name: '정류장' })).toBeNull()
  expect(screen.getByRole('link', { name: /공식 노선 안내/ })).toBeTruthy()
})
test('돌아올 때 순서를 알려 준다', async () => {
  renderApp('/transit/route?id=r1'); expect(await screen.findByText(/공항으로 돌아올 때는 반대 순서/)).toBeTruthy()
})
test('공항 안 정류장 중 고른 터미널에 aria-current가 붙는다', async () => {
  renderApp('/transit/route?id=r2', { selection: T2 })
  const rows = within(await screen.findByRole('list', { name: '정류장' })).getAllByRole('listitem')
  expect(rows.map(r => r.getAttribute('aria-current'))).toEqual([null, 'location', null])
})
test('노선이 빠졌을 수 있다는 안내와 공식 링크가 있다', async () => {
  renderApp('/transit')
  expect(await screen.findByText(/빠진 노선이 있을 수 있습니다/)).toBeTruthy()
  expect(screen.getByRole('link', { name: /공항 공식 교통 안내/ })).toBeTruthy()
})
test('노선이 하나도 없으면 확인 중으로 보인다', async () => {
  renderApp('/transit', { detail: { ...detail, routes: [] } }); expect(await screen.findByText('노선 확인 중')).toBeTruthy()
})
test('모르는 노선 주소', async () => { renderApp('/transit/route?id=nope'); expect(await screen.findByRole('heading', { name: '없는 노선입니다' })).toBeTruthy() })
test('찾은 노선에 내리는 곳을 적는다', async () => {
  renderApp('/transit?q=종점'); expect((await card('r1')).getByText('내리는 곳: 종점역')).toBeTruthy()
})
const timed = { ...detail, routes: detail.routes.map(r => r.id !== 'r2' ? r : { ...r, first: '06:50', last: '00:15',
  stops: r.stops.map((s, i) => i === 0 ? { ...s, minutes: { all: 0 } } : s),
  boardings: r.boardings.map(b => b.terminalId === 'T2' ? { ...b, first: '09:12', last: '00:02' } : b) }) }
test('첫차와 막차는 고른 터미널의 시간이다', async () => {
  renderApp('/transit?q=종점', { selection: T2, detail: timed })
  const bus = await card('r2')
  expect(bus.getByText(/첫차 09:12, 막차 00:02/)).toBeTruthy(); expect(bus.queryByText(/00:15/)).toBeNull()
  expect(bus.getByText(/제1터미널에서 약 50분/)).toBeTruthy()
})
test('그 터미널의 시간을 모르면 어느 터미널 시간인지 적는다', async () => {
  const unknown = { ...timed, routes: timed.routes.map(r => ({ ...r, boardings: r.boardings.map(b => ({ ...b, first: undefined, last: undefined })) })) }
  renderApp('/transit', { selection: T2, detail: unknown })
  expect((await card('r2')).getByText(/제1터미널 기준 첫차 06:50, 막차 00:15/)).toBeTruthy()
})
const bare = (n: number) => ({ ...detail.routes.find(r => r.id === 'r3')!, id: `b${n}`, number: `90${n}`, name: `표 없는 버스 ${n}` })
test('정류장 표가 없는 번호 버스가 많으면 접어 두고, 찾으면 바로 보인다', async () => {
  const many = { ...detail, routes: [...detail.routes, ...[1, 2, 3, 4].map(bare)] }
  const { user } = renderApp('/transit', { detail: many })
  await card('r2'); expect(screen.getByTestId('route-r3')).toBeTruthy(); expect(screen.queryByTestId('route-b1')).toBeNull()
  await user.click(screen.getByRole('button', { name: /정류장 표가 없는 버스 4개/ })); expect(screen.getByTestId('route-b4')).toBeTruthy()
  await user.type(screen.getByLabelText(/목적지/), '902'); expect(screen.getByTestId('route-b2')).toBeTruthy()
})
const listed = (n: number) => ({ ...detail.routes.find(r => r.id === 'r2')!, id: `s${n}`, number: `A${n}`, name: `표 있는 버스 ${n}` })
test('정류장 표가 있는 버스도 아주 많으면 앞의 8개만 펼치고, 찾은 결과도 그렇게 한다', async () => {
  const { user } = renderApp('/transit', { detail: { ...detail, routes: [...detail.routes, ...Array.from({ length: 12 }, (_, i) => listed(i + 1))] } })
  await card('r2'); expect(screen.getByTestId('route-s6')).toBeTruthy(); expect(screen.queryByTestId('route-s12')).toBeNull()
  await user.click(screen.getByRole('button', { name: /다른 버스 \d+개 노선/ })); expect(screen.getByTestId('route-s12')).toBeTruthy()
  await user.type(screen.getByLabelText(/목적지/), '종점'); expect(screen.queryByTestId('route-s12')).toBeNull()
  await user.click(screen.getByRole('button', { name: /다른 노선 \d+개 더/ })); expect(screen.getByTestId('route-s12')).toBeTruthy()
})
test('표 없는 버스가 몇 개뿐이면 접지 않는다', async () => {
  renderApp('/transit', { detail: { ...detail, routes: [...detail.routes, bare(1), bare(2)] } }); expect(await screen.findByTestId('route-b2')).toBeTruthy()
})
test.each([['JP', '예: 난바, 교토', '예: 환전, KE, 12, 난바'], ['KR', '예: 서울역, 명동', '예: 환전, KE, 12, 서울역']] as const)('찾기 예시는 그 나라의 역 이름이다 (%s)', async (countryId, transit, home) => {
  const there = { ...content, airports: content.airports.map(a => a.id === 'TST' ? { ...a, countryId } : a) }
  renderApp('/transit', { content: there }); expect(await screen.findByPlaceholderText(transit)).toBeTruthy(); cleanup()
  renderApp('/airport', { content: there }); expect(await screen.findByPlaceholderText(home)).toBeTruthy()
})

test('돌아올 때 서는 곳이 다르면 없는 표를 말하지 않고 공식 노선 안내로 연결한다', async () => {
  renderApp('/transit/route?id=r2', { detail: { ...detail, routes: detail.routes.map(r => r.id === 'r2' ? { ...r, reverse: 'separate' as const } : r) } })
  expect(await screen.findByText(/공항으로 돌아올 때는 서는 곳이 다릅니다/)).toBeTruthy(); expect(screen.queryByText(/표를 따로 보세요/)).toBeNull()
  expect(screen.getByRole('link', { name: /공항 방향 정류장/ }).getAttribute('href')).toBe('https://example.com/bus')
})

const priced = { ...detail, routes: detail.routes.map(r => ['r1', 'r2'].includes(r.id) ? { ...r, fare: { status: 'draft' as const, sourceUrl: 'https://example.com/fare', checkedAt: '2026-12-29', text: '어른 1,500엔(전 구간 요금)' } } : r) }
test('노선 전체 요금은 찾지 않아도 카드에 보인다', async () => {
  renderApp('/transit', { detail: priced })
  expect((await card('r1')).getByText('요금: 어른 1,500엔(전 구간 요금)')).toBeTruthy()
  expect((await card('r3')).queryByText(/요금:/)).toBeNull()
})
test('찾은 정류장의 요금을 먼저 쓰고, 없으면 노선 전체 요금을 한 번만 쓴다', async () => {
  renderApp('/transit?q=종점', { detail: priced })
  expect((await card('r1')).getAllByText(/요금/).map(x => x.textContent)).toEqual(['요금: 어른 1,500엔(전 구간 요금)'])
  expect((await card('r2')).getAllByText(/요금/).map(x => x.textContent)).toEqual(['요금: 1,000엔'])
})
test('정류장 표에서도 요금이 없으면 노선 전체 요금을 쓰고 출처를 따로 보여준다', async () => {
  const { user } = renderApp('/transit/route?id=r1', { detail: priced })
  const row = async (name: RegExp) => { await user.click(await screen.findByRole('button', { name })); return within(screen.getByRole('button', { name }).closest('[role=listitem]') as HTMLElement) }
  expect((await row(/종점역/)).getByText('요금: 어른 1,500엔(전 구간 요금)')).toBeTruthy()
  expect((await row(/중간역/)).getByText('요금: 500엔')).toBeTruthy()
  expect(screen.getAllByRole('link', { name: /출처 보기/ }).map(a => a.getAttribute('href'))).toContain('https://example.com/fare')
})
test('떠나는 공항 정류장에는 요금을 적지 않는다', async () => {
  const { user } = renderApp('/transit/route?id=r1', { detail: priced })
  await user.click(within(await screen.findByRole('list', { name: '정류장' })).getAllByRole('button')[0])
  expect(within(screen.getByRole('list', { name: '정류장' })).queryByText(/요금/)).toBeNull()
})

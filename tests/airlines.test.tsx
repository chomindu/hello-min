// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import { detail } from './fixtures/content.ts'
import { renderApp, T1N } from './render.tsx'

const T2 = { airportId: 'TST', terminalId: 'T2', exitId: 'M' }
const result = () => screen.findByTestId('airline-result')

test('구매·변경과 체크인·수하물을 나누어 보여준다', async () => {
  renderApp('/airlines?q=KE')
  const r = within(await result())
  expect(r.getByText('대한항공')).toBeTruthy(); expect(r.getByText('KE')).toBeTruthy()
  expect(r.getByRole('heading', { name: '항공권 구매·변경' })).toBeTruthy()
  expect(r.getByText('공항에서 구매 가능')).toBeTruthy()
  expect(r.getByText(/4층 A 구역/)).toBeTruthy()
  expect(r.getByRole('heading', { name: '체크인·수하물' })).toBeTruthy()
  expect(r.getByText(/4층 B 구역/)).toBeTruthy()
})
test('편명으로 찾아도 항공사가 나온다', async () => {
  const { user } = renderApp('/airlines')
  await user.type(await screen.findByLabelText(/항공사 검색/), 'ke 723')
  expect(within(await result()).getByText('대한항공')).toBeTruthy()
})
test('같은 카운터면 같은 곳이라고 적고 대행사 이름을 보여준다', async () => {
  renderApp('/airlines?q=YY')
  const r = within(await result())
  expect(r.getByText(/같은 곳/)).toBeTruthy(); expect(r.getByText(/시험여행사/)).toBeTruthy()
})
test('판매하지 않는 항공사는 사이트와 전화를 보여준다', async () => {
  renderApp('/airlines?q=ZZ', { selection: T2 })
  const r = within(await result())
  expect(r.getByText('공항에서 판매하지 않음')).toBeTruthy()
  expect(r.getByRole('link', { name: /공식 사이트/ })).toBeTruthy()
  expect(r.getByRole('link', { name: /전화/ }).getAttribute('href')).toMatch(/^tel:/)
})
test('체크인 카운터만 있고 구매 방법을 모르면 확인 중이다', async () => {
  renderApp('/airlines?q=XX')
  expect(within(await result()).getByText('구매 방법 확인 중')).toBeTruthy()
})
test('구매 가능 목록은 고른 터미널의 판매하는 항공사만 나온다', async () => {
  renderApp('/airlines')
  const list = within(await screen.findByTestId('buyable'))
  expect(list.getByText('대한항공')).toBeTruthy(); expect(list.getByText('대행항공')).toBeTruthy()
  expect(list.queryByText('시험저가항공')).toBeNull(); expect(list.queryByText('모름항공')).toBeNull()
})
test('다른 터미널 항공사는 터미널이 다르다고 먼저 알린다', async () => {
  renderApp('/airlines?q=ZZ', { selection: T1N })
  expect(within(await result()).getByRole('status').textContent).toContain('제2터미널')
})
test('항상 당일 확인과 공동운항 안내가 보인다', async () => {
  renderApp('/airlines')
  expect(await screen.findByText(/출발 당일 공항 안내 화면을 확인하세요/)).toBeTruthy()
  expect(screen.getByText(/공동운항/)).toBeTruthy()
})
test('없는 항공사', async () => { renderApp('/airlines?q=QQ'); expect(await screen.findByText(/찾는 항공사가 없습니다/)).toBeTruthy() })
test('옛 이름과 터미널 초안의 출처를 함께 보여준다', async () => {
  const airlines = detail.airlines.map(a => a.id === 'XX' ? { ...a, formerly: ['옛모름항공', 'OX'], purchase: { ...a.purchase, status: 'draft' as const, sourceUrl: 'https://example.com/list', checkedAt: '2026-12-29' } } : a)
  renderApp('/airlines?q=OX', { detail: { ...detail, airlines } })
  const r = within(await result())
  expect(r.getByText('옛 이름: 옛모름항공, OX')).toBeTruthy()
  expect(r.getByText('구매 방법 확인 중')).toBeTruthy()
  expect(r.getAllByRole('link', { name: /출처/ }).map(a => a.getAttribute('href'))).toContain('https://example.com/list')
})
test('구매 방법을 모르면 터미널을 확인한 날짜를 구매 카드에 적지 않는다', async () => {
  const airlines = detail.airlines.map(a => a.id === 'XX' ? { ...a, purchase: { ...a.purchase, status: 'verified' as const, sourceUrl: 'https://example.com/list', checkedAt: '2026-12-29' } } : a)
  renderApp('/airlines?q=XX', { detail: { ...detail, airlines } })
  const r = within(await result())
  const at = (x: HTMLElement) => r.getByRole('heading', { name: '항공권 구매·변경' }).compareDocumentPosition(x)
  expect(at(r.getAllByRole('link', { name: /출처/ }).find(a => a.getAttribute('href') === 'https://example.com/list')!)).toBe(Node.DOCUMENT_POSITION_PRECEDING)
})
test('항공사가 20곳이 넘어도 찾은 것을 모두 보여준다', async () => {
  const airlines = Array.from({ length: 25 }, (_, i) => ({ ...detail.airlines[0], id: `A${i}`, code: `Z${String.fromCharCode(65 + i)}`, nameKo: `묶음항공 ${i}` }))
  renderApp('/airlines?q=묶음항공', { detail: { ...detail, airlines: [...detail.airlines, ...airlines] } })
  expect(await screen.findAllByTestId('airline-result')).toHaveLength(25)
})
test('살 수 있는 항공사 목록에서 구매 위치를 누르면 그 항공사가 나온다', async () => {
  const { user } = renderApp('/airlines')
  await user.click((await screen.findAllByRole('link', { name: /구매 위치 보기$/ }))[0])
  expect(await screen.findByTestId('airline-result')).toBeTruthy()
})
test('터미널을 모르는 항공사는 항공권에 적힌 터미널을 보라고 한다', async () => {
  const [ke, ...rest] = detail.airlines
  renderApp('/airlines?q=KE', { detail: { ...detail, airlines: [{ ...ke, terminalIds: [] }, ...rest] } })
  expect(await screen.findByText('터미널을 아직 확인하지 못했습니다. 항공권에 적힌 터미널을 먼저 확인하세요.')).toBeTruthy()
})
test('항공사와 관계없는 체크인 장소도 보여준다', async () => {
  const domestic = { ...detail.facilities[0], id: 'dom', category: 'airline' as const, name: '국내선 체크인 카운터', description: '국내선 자리' }
  renderApp('/airlines', { detail: { ...detail, facilities: [...detail.facilities, domestic, { ...domestic, id: 'dom2', name: '다른 터미널 카운터', terminalId: 'T2' }] } })
  expect(await screen.findByRole('heading', { name: '국내선 체크인 카운터' })).toBeTruthy(); expect(screen.queryByText('다른 터미널 카운터')).toBeNull()
})

const counterWalk = { status: 'draft' as const, sourceUrl: 'https://example.com/walk', checkedAt: '2026-12-29', asOf: '2022-07-12', from: [{ name: '시험공항역', minutes: { A: 16, B: 10, E: 10 } }] }
const walking = { ...detail, terminals: detail.terminals.map((t, i) => i === 0 ? { ...t, counterWalk } : t) }
test('카운터마다 역에서 걷는 시간을 보여주고, 모르는 구역은 비워 둔다', async () => {
  renderApp('/airlines?q=KE', { detail: walking })
  const r = within(await result())
  expect(r.getByText('시험공항역에서 걸어서 약 16분 (2022년 7월 자료)')).toBeTruthy(); expect(r.getByText('시험공항역에서 걸어서 약 10분 (2022년 7월 자료)')).toBeTruthy()
})
test('시간표에 없는 카운터 구역은 걷는 시간을 짐작하지 않는다', async () => {
  renderApp('/airlines?q=YY', { detail: walking })
  expect(within(await result()).queryByText(/걸어서/)).toBeNull()
})
test('고른 터미널의 역에서 구역마다 걷는 시간을 가까운 순서로 보여준다', async () => {
  renderApp('/airlines', { detail: walking })
  const list = await screen.findByRole('list', { name: '시험공항역에서 체크인 카운터까지' })
  expect(within(list).getAllByRole('listitem').map(i => i.textContent)).toEqual(['B, E 구역약 10분', 'A 구역약 16분'])
  expect(screen.getByText(/2022년 7월 자료/)).toBeTruthy()
  expect(screen.getAllByRole('link', { name: /출처/ }).map(a => a.getAttribute('href'))).toContain('https://example.com/walk')
})
test('시간표가 없는 터미널에는 걷는 시간 표가 없다', async () => {
  renderApp('/airlines', { detail: walking, selection: T2 })
  expect(await screen.findByTestId('buyable')).toBeTruthy(); expect(screen.queryByRole('list', { name: /체크인 카운터까지/ })).toBeNull()
})

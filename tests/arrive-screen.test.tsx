// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import { content, detail } from './fixtures/content.ts'
import { renderApp } from './render.tsx'

const time = () => screen.findByLabelText('로비로 나오는 시각')

test('시각을 적지 않으면 지금을 기준으로 알려 준다', async () => {
  renderApp('/arrive')
  expect(await screen.findByText('12:00 기준')).toBeTruthy()
  expect(within(await screen.findByTestId('service-exchange')).getByText(/시험은행 환전소/)).toBeTruthy()
  expect(screen.queryByRole('heading', { name: /밤에 도착할 때/ })).toBeNull()
})
test('밤늦은 시각을 적으면 닫힌 곳과 끊긴 노선, 밤을 보낼 곳을 알려 준다', async () => {
  const { user } = renderApp('/arrive')
  await user.type(await time(), '0200')
  expect(screen.getByText('02:00 기준')).toBeTruthy()
  expect(within(screen.getByTestId('service-exchange')).getByText(/이 시각에 연 곳이 없습니다/)).toBeTruthy()
  expect(within(screen.getByTestId('rides-waiting')).getByText(/첫차 05:30/)).toBeTruthy()
  expect(screen.getByRole('heading', { name: /밤에 도착할 때/ })).toBeTruthy()
  expect(within(screen.getByTestId('night')).getByText(/시험편의점/)).toBeTruthy()
  expect(screen.getByRole('link', { name: '막차가 끊겼을 때 할 일' }).getAttribute('href')).toBe('/trouble?topic=lasttrain')
})
test('막차가 가까우면 남은 시간을 알린다', async () => {
  const { user } = renderApp('/arrive')
  await user.type(await time(), '22:50')
  expect(within(screen.getByTestId('rides-running')).getByText(/막차 23:30까지 40분/)).toBeTruthy()
})
test('시각이 잘못되면 고쳐 달라고 하고 결과를 지어내지 않는다', async () => {
  const { user } = renderApp('/arrive')
  await user.type(await time(), '99:99')
  expect(screen.getByRole('status').textContent).toMatch(/23:30처럼/); expect(screen.queryByTestId('service-exchange')).toBeNull()
})
test('목적지를 적으면 그곳으로 가는 노선만 남는다', async () => {
  const { user } = renderApp('/arrive')
  await user.type(await screen.findByLabelText('가려는 곳'), '중간역')
  expect(within(screen.getByTestId('rides-running')).getByText('시험공항선')).toBeTruthy(); expect(screen.queryByText('종점 리무진')).toBeNull()
})
test('다른 터미널에서 타는 노선은 그렇다고 알린다', async () => {
  renderApp('/arrive', { selection: { airportId: 'TST', terminalId: 'T2', exitId: 'M' } })
  expect(within(await screen.findByTestId('rides-running')).getByText('제1터미널에서 탑니다')).toBeTruthy()
})

test('이동 화면은 셔틀과 다른 공항으로 가는 길을 보여준다', async () => {
  const shuttle = { ...detail.facilities[0], id: 'sh1', category: 'shuttle' as const, name: '시험 셔틀' }
  const airports = content.airports.map(a => a.id === 'TST' ? { ...a, id: 'HND' } : a.id === 'THK' ? { ...a, id: 'NRT', nameKo: '나리타국제공항' } : a)
  const routes = [{ ...detail.routes[1], id: 'nrt', name: '공항 사이 버스', toward: '나리타공항' }]
  renderApp('/move', { content: { ...content, airports }, detail: { ...detail, airportId: 'HND', facilities: [shuttle], routes }, selection: { airportId: 'HND', terminalId: 'T1', exitId: 'N' } })
  expect(await screen.findByRole('heading', { name: '시험 셔틀' })).toBeTruthy()
  expect(screen.getByRole('heading', { name: '나리타국제공항으로' })).toBeTruthy(); expect(screen.getByText(/공항 사이 버스/)).toBeTruthy()
})
test('셔틀 자료가 없으면 안내소로 보낸다', async () => {
  renderApp('/move'); expect(await screen.findByText(/셔틀을 아직 확인하지 못했습니다/)).toBeTruthy()
  expect(screen.getByRole('link', { name: '내 항공사 터미널 찾기' }).getAttribute('href')).toBe('/airlines')
})

test('시설 목록에서 지금 연 곳만 볼 수 있다', async () => {
  const shops = ['가', '나', '다', '라'].map((n, i) => ({ ...detail.facilities[0], id: `s${i}`, category: 'shop' as const, name: `${n}상점`, ...(i === 0 ? { places: 3 } : {}), hours: i === 0 ? { type: 'unknown' as const } : { type: 'daily' as const, open: i === 1 ? '20:00' : '08:00', close: '22:00' } }))
  const { user } = renderApp('/facility?category=shop', { detail: { ...detail, facilities: shops } })
  await user.click(await screen.findByRole('checkbox', { name: '지금 연 곳만' }))
  expect(screen.queryByRole('heading', { name: '나상점' })).toBeNull(); expect(screen.getByRole('heading', { name: '다상점' })).toBeTruthy()
  expect(screen.getByText('영업 시간을 모르는 3곳은 빠졌습니다.')).toBeTruthy()
})
test('도착 계획은 항목 수가 아니라 실제 곳 수를 적는다', async () => {
  const desk = (id: string, places: number | undefined, always: boolean) => ({ ...detail.facilities.find(f => f.category === 'info')!, id, name: `${id}안내`, floor: '1층', area: 'public' as const, places, hours: always ? { type: 'always' as const } : { type: 'unknown' as const } })
  const facilities = [desk('가', 4, true), desk('나', undefined, true), desk('다', 2, true), desk('라', undefined, true), desk('마', 5, false)]
  renderApp('/arrive', { detail: { ...detail, facilities } })
  const line = within(await screen.findByTestId('service-info'))
  expect(line.getByText('가안내 1층 4곳, 나안내 1층 외 3곳')).toBeTruthy(); expect(line.getByText('영업 시간을 모르는 곳 5곳')).toBeTruthy()
})

test('도착 계획을 저장하고 다시 열어 불러오거나 삭제한다', async () => {
  const app = renderApp('/arrive')
  await app.user.type(await time(), '2310')
  await app.user.type(screen.getByLabelText('가려는 곳'), '중앙역')
  await app.user.click(screen.getByRole('button', { name: '계획 저장' }))
  app.unmount()
  const next = renderApp('/arrive', { store: app.store })
  await next.user.click(await screen.findByRole('button', { name: '저장한 계획 불러오기' }))
  expect(screen.getByDisplayValue('중앙역')).toBeTruthy()
  expect(screen.getByText('23:10 기준')).toBeTruthy()
  await next.user.click(screen.getByRole('button', { name: '저장한 계획 삭제' }))
  expect(screen.queryByRole('button', { name: '저장한 계획 불러오기' })).toBeNull()
  expect([...app.store.values()].join('')).not.toContain('중앙역')
})

test('공유할 때 공항, 터미널, 현지 시각과 목적지를 함께 보낸다', async () => {
  let message = ''
  const { user } = renderApp('/arrive', { platform: { sharePlan: async text => { message = text; return 'copied' } } })
  await user.type(await screen.findByLabelText('가려는 곳'), '중앙역')
  await user.click(screen.getByRole('button', { name: '계획 공유' }))
  for (const part of ['TST', 'T1', '12:00', '중앙역']) expect(message).toContain(part)
  expect(await screen.findByText(/복사했습니다/)).toBeTruthy()
})

test('주말 시간표로 막차를 계산하고 저장한 계획과 공유 문구에 반영한다', async () => {
  let message = ''
  const rail = { ...detail.routes[0], last: '00:29(주말·공휴일 23:30)' }
  const { user } = renderApp('/arrive', {
    detail: { ...detail, routes: [rail] },
    platform: { sharePlan: async text => { message = text; return 'shared' } }
  })
  await user.type(await time(), '2310')
  const weekend = screen.getByRole('radio', { name: '주말·공휴일' })
  await user.click(weekend)
  expect(screen.getByText(/막차 23:30까지 20분/)).toBeTruthy()
  await user.click(screen.getByRole('button', { name: '계획 저장' }))
  await user.click(screen.getByRole('radio', { name: '평일' }))
  expect(screen.queryByText(/막차 23:30까지/)).toBeNull()
  await user.click(screen.getByRole('button', { name: '저장한 계획 불러오기' }))
  expect(weekend.getAttribute('aria-checked')).toBe('true')
  await user.click(screen.getByRole('button', { name: '계획 공유' }))
  expect(message).toContain('주말·공휴일')
  await user.clear(await time())
  await user.type(await time(), '0010')
  expect(screen.getByTestId('rides-waiting')).toBeTruthy()
})

test('터미널별 주말 첫차 전에는 운행 중으로 표시하지 않는다', async () => {
  const rail = detail.routes[0]
  const boardings = rail.boardings.map(b => ({ ...b, first: '05:34(주말·공휴일 05:44)' }))
  const { user } = renderApp('/arrive', { detail: { ...detail, routes: [{ ...rail, boardings }] } })
  await user.type(await time(), '0540')
  expect(screen.getByTestId('rides-running')).toBeTruthy()
  await user.click(screen.getByRole('radio', { name: '주말·공휴일' }))
  expect(within(screen.getByTestId('rides-waiting')).getByText(/첫차 05:44/)).toBeTruthy()
})

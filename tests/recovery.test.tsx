// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import { buildData, readAll } from '../scripts/build-data.ts'
import { renderApp, SELECTION_KEY } from './render.tsx'

const { content, details } = buildData(readAll(), 'public')
const setup = (url: string, airportId = 'NRT', terminalId = 'T1', offline = false) => {
  const detail = details.find(d => d.airportId === airportId)!
  const store = new Map<string, string>()
  const selection = { airportId, terminalId, exitId: detail.terminals.find(t => t.id === terminalId)!.exits[0].id }
  return { ...renderApp(url, { content, detail, selection, store, platform: { useOnline: () => !offline } }), store }
}

test('일반구역에서 실제 터미널을 바꿔 경로를 다시 찾되 저장 위치는 유지한다', async () => {
  const { user, store } = setup('/trouble?issue=terminal')
  expect(await screen.findByText('지금 어느 구역에 계세요?')).toBeTruthy()
  expect(screen.queryByRole('radio', { name: 'T1 → T3' })).toBeNull()
  await user.click(screen.getByRole('radio', { name: '보안검색 전 일반구역' }))
  const from = within(screen.getByRole('radiogroup', { name: '현재 있는 터미널' }))
  await user.click(from.getByRole('radio', { name: '제3터미널' }))
  await user.click(screen.getByRole('radio', { name: 'T3 → T1' }))
  expect(screen.getByText(/3번 승차장에서 T2를 거쳐/)).toBeTruthy()
  await user.click(from.getByRole('radio', { name: '제2터미널' }))
  expect(screen.queryByText(/3번 승차장에서 T2를 거쳐/)).toBeNull()
  expect(screen.getByRole('radio', { name: 'T2 → T3' })).toBeTruthy()
  await user.click(screen.getByRole('radio', { name: '보안검색 후 또는 잘 모르겠어요' }))
  expect(screen.queryByRole('radiogroup', { name: '이동 방향' })).toBeNull()
  expect(screen.getByText(/일반구역으로 나가지/)).toBeTruthy()
  expect(JSON.parse(store.get(SELECTION_KEY)!).terminalId).toBe('T1')
})

test('탑승구를 새로 입력하면 이전 링크가 바뀌고 미확인 번호는 경로를 만들지 않는다', async () => {
  const { user } = setup('/trouble?issue=gate', 'ICN')
  const field = await screen.findByLabelText('변경된 탑승구 번호')
  await user.type(field, '１１０')
  expect(screen.getByRole('link', { name: /새 탑승구 경로/ }).getAttribute('href')).toBe('/gates?q=110')
  await user.clear(field)
  await user.type(field, '999')
  expect(screen.queryByRole('link', { name: /새 탑승구 경로/ })).toBeNull()
  expect(screen.getByText(/번호를 직원에게/)).toBeTruthy()
})

test('짐 미도착에는 수취 구역에서 신고하도록 하고 개인 유실물과 구분한다', async () => {
  const { user } = setup('/trouble?topic=baggage', 'HND', 'T3')
  expect(await screen.findByText(/수취대 번호.*수하물표.*항공사 직원/)).toBeTruthy()
  await user.click(screen.getByRole('radio', { name: '개인 물건 분실' }))
  expect(screen.getByRole('link', { name: /유실물 문의처/ }).getAttribute('href')).toContain('category=lost&terminal=T3')
})

test('오프라인에도 후쿠오카 분실 구역별 전화와 현지어가 열린다', async () => {
  setup('/trouble?topic=lost', 'FUK', 'INT', true)
  expect(await screen.findByText(/인터넷 연결이 끊겨/)).toBeTruthy()
  expect(screen.getByRole('link', { name: /세관.*092-477-0111/ }).getAttribute('href')).toBe('tel:0924770111')
  expect(screen.getByRole('link', { name: /보안방재.*092-483-7009/ })).toBeTruthy()
  expect(screen.getByRole('link', { name: /현지어로 도움 요청/ })).toBeTruthy()
})

test('막차 이후 터미널별 대체 교통과 체크인 마감 문의를 전환한다', async () => {
  const { user } = setup('/trouble?topic=lasttrain', 'ICN')
  expect((await screen.findByRole('link', { name: /택시 승차 위치/ })).getAttribute('href')).toContain('terminal=T1')
  await user.click(screen.getByRole('radio', { name: '체크인 마감 임박' }))
  expect(screen.getByRole('link', { name: /운항사 카운터/ }).getAttribute('href')).toBe('/airlines')
  expect(screen.queryByRole('link', { name: /택시 승차 위치/ })).toBeNull()
})

test('간사이 와이파이 대여소까지의 출발 지점별 시간과 운영사 근거를 공개한다', () => {
  const counter = details.find(d => d.airportId === 'KIX')!.facilities.find(f => f.id === 'KIX.sim.imoto')!
  expect(counter.status).toBe('verified')
  expect(counter.sourceUrl).toContain('imotonowifi.jp')
  expect(counter.description).toMatch(/간사이공항역.*3분.*택시.*4분.*주차장.*8분/)
})

test('후쿠오카 국내선 유실물 시설 화면에도 전화 접수 시간과 전화 걸기를 제공한다', async () => {
  const { user } = setup('/facility?category=lost&terminal=DOM', 'FUK', 'INT')
  const contact = await screen.findByRole('link', { name: /국내선 보안방재과.*08:00.*22:30/ })
  expect(contact.getAttribute('href')).toBe('tel:0926228845')
  await user.click(screen.getByRole('radio', { name: /국제선 여객터미널/ }))
  expect(screen.queryByRole('link', { name: /국내선 보안방재과/ })).toBeNull()
  expect(screen.getByRole('link', { name: /세관.*092-477-0111/ })).toBeTruthy()
})

test('공항을 선택하지 않아도 직원에게 보여줄 문장과 위치 선택을 찾는다', async () => {
  renderApp('/trouble?issue=terminal', { selection: null })
  expect(await screen.findByRole('link', { name: /이용 중인 공항과 터미널 선택/ })).toBeTruthy()
  expect(screen.getByRole('link', { name: /현지어로 도움 요청/ }).getAttribute('href')).toBe('/phrases?situation=where')
})

test('다른 나라를 보면 이전 공항의 이동 경로를 숨긴다', async () => {
  const { user } = setup('/trouble?issue=terminal')
  await user.click(await screen.findByRole('radio', { name: '보안검색 전 일반구역' }))
  await user.click(screen.getByRole('radio', { name: '제3터미널' }))
  await user.click(screen.getByRole('radio', { name: /홍콩/ }))
  expect(screen.queryByRole('radiogroup', { name: '이동 방향' })).toBeNull()
})

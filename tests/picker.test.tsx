// @vitest-environment jsdom
import { act, screen } from '@testing-library/react'
import { content, detail } from './fixtures/content.ts'
import { renderApp, SELECTION_KEY, T1N } from './render.tsx'

const home = () => screen.findByRole('heading', { name: '테스트공항 · 제1터미널' })
const pickAirport = async (user: ReturnType<typeof renderApp>['user']) => {
  await user.click(await screen.findByRole('button', { name: '일본' }))
  await user.click(await screen.findByRole('button', { name: /테스트공항/ }))
}

test('나라, 공항, 터미널을 고르면 시설 화면으로 간다', async () => {
  const { user, store } = renderApp('/airport', { selection: null })
  await pickAirport(user)
  await user.click(await screen.findByRole('button', { name: '제1터미널' }))
  expect(await home()).toBeTruthy()
  expect(JSON.parse(store.get(SELECTION_KEY)!)).toMatchObject({ airportId: 'TST', terminalId: 'T1', exitId: null })
})
test('도착 터미널이 하나면 터미널 선택을 건너뛴다', async () => {
  const { user } = renderApp('/airport', { selection: null, detail: { ...detail, terminals: detail.terminals.map(t => ({ ...t, handlesArrivals: t.id === 'T1' })) } })
  await pickAirport(user)
  expect(await home()).toBeTruthy()
})
test('저장된 선택으로 바로 연다', async () => { renderApp('/airport'); expect(await home()).toBeTruthy() })
test('저장된 공항이 없어졌으면 선택 화면을 보여준다', async () => {
  renderApp('/airport', { selection: { ...T1N, airportId: 'GONE' } })
  expect(await screen.findByRole('heading', { name: '공항을 선택하세요' })).toBeTruthy()
})
test('저장된 출구만 없어졌으면 공항은 유지하고 출구를 비운다', async () => {
  const { store } = renderApp('/airport', { selection: { ...T1N, exitId: 'GONE' } })
  await home()
  expect(screen.getByTestId('exit').textContent).toBe('나온 출구를 고르세요')
  expect(JSON.parse(store.get(SELECTION_KEY)!).airportId).toBe('TST')
})
test('저장된 값이 깨졌으면 선택 화면을 보여준다', async () => {
  renderApp('/airport', { selection: null, store: new Map([[SELECTION_KEY, '{깨짐']]) })
  expect(await screen.findByRole('heading', { name: '공항을 선택하세요' })).toBeTruthy()
})
test('저장소가 예외를 던져도 고를 수 있다', async () => {
  const reject = () => Promise.reject(new Error('막힘'))
  const { user } = renderApp('/airport', { selection: null, platform: { storage: { get: reject, set: reject } } })
  await pickAirport(user)
  await user.click(await screen.findByRole('button', { name: '제1터미널' }))
  expect(await home()).toBeTruthy()
})
test('데이터를 못 받으면 다시 시도할 수 있다', async () => {
  let calls = 0
  const loadJson = async (p: string) => {
    if (calls++ === 0) throw new Error('offline')
    return p === 'content.json' ? content : detail
  }
  const { user } = renderApp('/airport', { platform: { loadJson } })
  expect(await screen.findByText('정보를 불러오지 못했습니다')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: '다시 시도' }))
  expect(await home()).toBeTruthy()
})
test('공항 자료만 못 받아도 다시 시도할 수 있다', async () => {
  let failed = false
  const loadJson = async (p: string) => {
    if (p === 'content.json') return content
    if (!failed) { failed = true; throw new Error('offline') }
    return detail
  }
  const { user } = renderApp('/airport', { platform: { loadJson } })
  await user.click(await screen.findByRole('button', { name: '다시 시도' }))
  expect(await home()).toBeTruthy()
})
test('운영 중단 공항은 상단에 알린다', async () => {
  renderApp('/airport', { content: { ...content, airports: content.airports.map(a => ({ ...a, operating: false, notice: '시설 점검으로 운영 중단' })) } })
  expect((await screen.findByRole('alert')).textContent).toContain('시설 점검으로 운영 중단')
})
test('출구가 하나인 터미널은 출구를 자동으로 고른다', async () => {
  renderApp('/airport', { selection: { airportId: 'TST', terminalId: 'T2', exitId: null } })
  expect((await screen.findByTestId('exit')).textContent).toBe('도착 출구')
})
test('공항 코드로 찾을 수 있다', async () => {
  const { user } = renderApp('/pick', { selection: null })
  await user.type(await screen.findByLabelText('공항 검색'), 'thk')
  expect(screen.getByRole('button', { name: /홍콩테스트공항/ })).toBeTruthy()
  expect(screen.queryByRole('button', { name: /^테스트공항/ })).toBeNull()
})
test('출구를 아직 모르는 터미널에서는 고르라고 하지 않는다', async () => {
  renderApp('/airport', { selection: { ...T1N, exitId: null }, detail: { ...detail, directions: [], terminals: detail.terminals.map(t => t.id === 'T1' ? { ...t, exits: [] } : t) } })
  await home()
  expect(screen.getByTestId('exit').textContent).toBe('출구 이름 확인 중')
  expect(screen.queryByText('나온 출구를 고르세요')).toBeNull()
})
test('자료가 오지 않고 멈춰 있으면 다시 시도할 수 있게 한다', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  try {
    renderApp('/airport', { platform: { loadJson: () => new Promise(() => {}) } })
    await act(async () => { await vi.advanceTimersByTimeAsync(21_000) })
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeTruthy()
  } finally { vi.useRealTimers() }
})

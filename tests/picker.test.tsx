// @vitest-environment jsdom
import { act, screen, within } from '@testing-library/react'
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

describe('공항이 많을 때', () => {
  const [tst] = content.airports
  const jp = (id: string, nameKo: string, patch: object) => ({ ...tst, id, code: id, nameKo, nameLocal: nameKo, city: '여러시', hasDetail: false, ...patch })
  const airports = [...content.airports, jp('D1', '국내하나', { service: 'domestic' }), jp('N2', '빈공항', { service: 'none' }), jp('I2', '국제둘', {}), jp('D2', '국내둘', { service: 'domestic' })]
  const open = () => renderApp('/pick', { selection: null, content: { ...content, airports } })
  const names = (label: string) => within(screen.getByRole('group', { name: label })).getAllByRole('button').map(b => b.textContent)

  test('국제선, 국내선 순으로 나누고 정기편이 없는 공항은 접어 둔다', async () => {
    const { user } = open()
    await user.click(await screen.findByRole('button', { name: '일본' }))
    expect(screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent)).toEqual(['나라', '국제선이 오는 공항', '국내선 공항'])
    expect(names('국제선이 오는 공항')[0]).toContain('테스트공항'); expect(names('국제선이 오는 공항')).toHaveLength(2)
    expect(names('국내선 공항')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: /빈공항/ })).toBeNull()
    await user.click(screen.getByRole('button', { name: /정기 여객편이 없는 공항 2곳/, expanded: false }))
    expect(screen.getByRole('button', { name: /빈공항/ })).toBeTruthy()
  })
  test('공항이 없는 묶음의 제목은 만들지 않는다', async () => {
    const { user } = open()
    await user.click(await screen.findByRole('button', { name: '홍콩' }))
    expect(screen.queryByText('국내선 공항')).toBeNull(); expect(screen.queryByText(/정기 여객편이 없는/)).toBeNull()
  })
  test('자세한 안내가 있는 공항과 쉬는 공항을 표시한다', async () => {
    const { user } = open()
    await user.type(await screen.findByLabelText('공항 검색'), '공항')
    expect(screen.getByRole('button', { name: /^테스트공항/ }).textContent).toContain('자세한 안내')
    expect(screen.getByRole('button', { name: /중단공항/ }).textContent).toContain('운영 중단')
    expect(screen.getByRole('button', { name: /기본공항/ }).textContent).not.toMatch(/자세한 안내|운영 중단/)
  })
  test('없는 공항을 찾으면 다시 찾는 방법을 알려준다', async () => {
    const { user } = open()
    await user.type(await screen.findByLabelText('공항 검색'), '없는공항')
    expect(await screen.findByText('찾는 공항이 없습니다. 도시 이름이나 공항 코드로 찾아보세요.')).toBeTruthy()
  })
})

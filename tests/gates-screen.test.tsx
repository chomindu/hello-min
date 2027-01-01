// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import { detail } from './fixtures/content.ts'
import { renderApp } from './render.tsx'

test('단일 탑승구는 번호를 한 번만 표시한다', async () => {
  const gate = { ...detail.gates[0], from: 34, to: 34, flights: 'international' as const }
  renderApp('/gates?q=34', { detail: { ...detail, gates: [gate] } })
  expect(await screen.findByRole('heading', { name: '제1터미널 34번 (국제선)' })).toBeTruthy()
})

test('단계가 순서대로 나오고 셔틀과 되돌아올 수 없는 구간을 글로 표시한다', async () => {
  const { user } = renderApp('/gates')
  await user.type(await screen.findByLabelText(/탑승구 번호/), '５')
  const list = await screen.findByRole('list', { name: '제1터미널 가는 방법' })
  expect(within(list).getAllByRole('listitem').map(i => i.textContent)).toEqual([
    '1.출국심사 뒤 왼쪽', '2.셔틀 타기셔틀 이용되돌아올 수 없음', '3.2층으로 이동'])
  expect(screen.getByText(/북쪽 탑승동/)).toBeTruthy()
})
test('두 터미널에 같은 번호가 있으면 둘 다 보여준다', async () => {
  renderApp('/gates?q=12')
  expect(await screen.findByRole('heading', { name: /제1터미널/ })).toBeTruthy()
  expect(screen.getByRole('heading', { name: /제2터미널/ })).toBeTruthy()
})
test('없는 번호는 위치를 지어내지 않고 공식 운항 조회를 보여준다', async () => {
  renderApp('/gates?q=99')
  expect(await screen.findByText('확인되지 않은 탑승구입니다')).toBeTruthy()
  expect(screen.queryByRole('list', { name: /가는 방법/ })).toBeNull()
  expect(screen.getByRole('link', { name: /공식 운항 조회/ })).toBeTruthy()
})
test('항상 바뀔 수 있다는 안내가 있다', async () => {
  renderApp('/gates?q=5')
  expect(await screen.findByText('탑승구는 바뀔 수 있으니 공항 안내 화면을 확인하세요')).toBeTruthy()
})

const walk = { status: 'draft' as const, sourceUrl: 'https://example.com/walk', checkedAt: '2026-12-29', asOf: '2019-07-11', note: '보안검색을 기다리는 시간은 빠져 있습니다.', from: [{ name: '2번 출국장', minutes: { 5: 7 } }] }
const walking = { ...detail, gates: detail.gates.map((g, i) => i === 0 ? { ...g, walk } : g) }
test('찾은 탑승구까지 걷는 시간과 자료 날짜, 재는 기준을 보여준다', async () => {
  renderApp('/gates?q=5', { detail: walking })
  expect(await screen.findByText('2번 출국장에서 걸어서 약 7분')).toBeTruthy()
  expect(screen.getByText(/2019년 7월 자료/).textContent).toMatch(/보안검색을 기다리는 시간은 빠져/)
  expect(screen.getAllByRole('link', { name: /출처/ }).map(a => a.getAttribute('href'))).toContain('https://example.com/walk')
})
test('시간표에 없는 탑승구는 걷는 시간을 짐작하지 않는다', async () => {
  renderApp('/gates?q=6', { detail: walking })
  expect(await screen.findByText('걷는 시간 확인 중')).toBeTruthy(); expect(screen.queryByText(/걸어서 약/)).toBeNull()
})
test('시간표가 없는 구역에는 걷는 시간 이야기를 꺼내지 않는다', async () => {
  renderApp('/gates?q=85', { detail: walking })
  expect(await screen.findByRole('heading', { name: /80–90번/ })).toBeTruthy(); expect(screen.queryByText(/걷는 시간|걸어서/)).toBeNull()
})

test('탑승구를 찾지 못하면 공식 지도와 현재 터미널 안내소를 연결한다', async () => {
  renderApp('/gates?q=99')
  expect((await screen.findByRole('link', { name: /공항 공식 지도/ })).getAttribute('href')).toBe('https://example.com/tst/map')
  expect(screen.getByRole('link', { name: /현재 터미널 안내소/ }).getAttribute('href')).toBe('/info')
})

test('탑승구 구간이 전혀 없으면 번호 입력 전에 공식 조회와 안내소부터 보여 준다', async () => {
  const { user } = renderApp('/gates', { detail: { ...detail, gates: [] } })
  expect(await screen.findByText(/탑승구 위치를 확인 중/)).toBeTruthy()
  expect(screen.queryByLabelText('탑승구 번호')).toBeNull()
  expect(screen.getByRole('link', { name: /공식 운항 조회/ })).toBeTruthy()
  expect(screen.getByRole('link', { name: /현재 터미널 안내소/ }).getAttribute('href')).toBe('/info')
  await user.click(screen.getByRole('button', { name: /탑승구로 출발할 시각 계산/ }))
  expect(screen.getByLabelText('남은 이동 시간(분)')).toBeTruthy()
  expect(screen.queryByText(/탑승구 번호를 바꾸면/)).toBeNull()
})

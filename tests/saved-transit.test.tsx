// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import { renderApp } from './render.tsx'
import { detail } from './fixtures/content.ts'

async function savePair() {
  const app = renderApp('/transit?q=종점')
  await app.user.click(await screen.findByRole('button', { name: /교통편 비교/ }))
  const rows = screen.getAllByTestId('comparison-row')
  await app.user.click(await within(rows[0]).findByText('주 교통편으로 저장'))
  await app.user.click(await within(rows[2]).findByText('대체편으로 저장'))
  await screen.findByText(/대체편 · 종점 리무진/)
  app.unmount()
  return app.store
}

test('오프라인 재실행 후에도 두 편과 저장일을 확인하고 개별 삭제한다', async () => {
  const store = await savePair()
  const { user } = renderApp('/transit', { store, platform: { useOnline: () => false } })
  expect(await screen.findByText(/주 교통편 · 시험공항선 급행 → 종점역/)).toBeTruthy()
  expect(screen.getAllByText(/저장일 2026-12-29/)).toHaveLength(2)
  expect(screen.getByText(/오프라인에서는/)).toBeTruthy()
  await user.click(screen.getByText('주 교통편 삭제'))
  expect(screen.queryByText(/주 교통편 ·/)).toBeNull()
  expect(screen.getByText(/대체편 · 종점 리무진/)).toBeTruthy()
})

test('다른 터미널의 저장편을 섞지 않고 사라진 노선은 재확인을 안내한다', async () => {
  const store = await savePair()
  const other = renderApp('/transit', { store, selection: { airportId: 'TST', terminalId: 'T2', exitId: 'M' } })
  await screen.findByText('제1터미널에서 탑니다')
  expect(screen.queryByText(/주 교통편 ·/)).toBeNull()
  other.unmount()
  renderApp('/transit', { store, detail: { ...detail, routes: [] } })
  expect(await screen.findByText(/주 교통편을 현재 자료에서 확인할 수 없습니다/)).toBeTruthy()
})

test('노선보다 승차 위치 확인일이 오래됐으면 따로 알린다', async () => {
  const store = await savePair()
  const routes = detail.routes.map(route => ({ ...route,
    boardings: route.boardings.map(b => ({ ...b, checkedAt: '2025-01-01' })) }))
  renderApp('/transit', { store, detail: { ...detail, routes } })
  expect(await screen.findAllByText(/승차 위치를 현장 표지판에서 다시 확인하세요/)).toHaveLength(2)
})

test('저장 실패를 알리고 저장된 것처럼 표시하지 않는다', async () => {
  const { user } = renderApp('/transit?q=종점', { platform: { planStorage: { get: async () => null, set: async () => { throw Error() } } } })
  await user.click(await screen.findByRole('button', { name: /교통편 비교/ }))
  await user.click((await screen.findAllByText('주 교통편으로 저장'))[0])
  expect(await screen.findByText('교통편을 저장하지 못했습니다.')).toBeTruthy()
  expect(screen.queryByText(/주 교통편 ·/)).toBeNull()
})

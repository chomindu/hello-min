// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import { ROUTES } from '../packages/ui/src/routes.tsx'
import { detail } from './fixtures/content.ts'
import { renderApp } from './render.tsx'

const main = () => screen.findByRole('heading', { level: 1, name: '공항 도착 안내' })
const board = async () => within(await screen.findByRole('navigation', { name: '한눈에 보기' }))
const menu = () => within(screen.getByRole('navigation', { name: '주요 메뉴' }))

test('공항을 고르지 않아도 홈이 열리고 여행 순서대로 나온다', async () => {
  renderApp('/', { selection: null }); await main()
  expect((await board()).getAllByRole('heading', { level: 2 }).map(h => h.textContent)).toEqual(['급할 때', '떠나기 전', '도착해서', '시내로 갈 때', '돌아갈 때'])
  expect(screen.getByRole('link', { name: '공항 고르기' }).getAttribute('href')).toBe('/pick')
})
test('고른 공항과 터미널을 보여주고 바꿀 수 있다', async () => {
  renderApp('/'); await main()
  expect(screen.getByText('테스트공항, 제1터미널')).toBeTruthy()
  expect(screen.getByRole('link', { name: '공항·터미널 바꾸기' }).getAttribute('href')).toBe('/pick')
})
test('홈의 모든 버튼은 내용이 있는 화면으로 간다', async () => {
  const first = renderApp('/'); await main()
  const links = (await board()).getAllByRole('link').map(l => l.getAttribute('href')!)
  first.unmount()
  expect(links.length).toBeGreaterThan(15); expect(new Set(links).size).toBe(links.length)
  for (const to of links) {
    expect(ROUTES[to.split('?')[0]], to).toBeTruthy()
    const view = renderApp(to)
    expect((await screen.findByRole('heading', { level: 1 })).textContent, to).not.toMatch(/^없는|^공항 도착 안내$/)
    if (to.includes('topic=') && !to.startsWith('/howto')) expect(screen.getAllByRole('button', { expanded: true }).length, to).toBeGreaterThan(0)
    view.unmount()
  }
})
test('어느 화면에서든 홈을 한 번 눌러 돌아온다', async () => {
  for (const path of Object.keys(ROUTES).filter(p => p !== '/')) {
    const { user, path: now, unmount } = renderApp(path)
    await screen.findByRole('heading', { level: 1 })
    await user.click(menu().getByRole('link', { name: '홈' }))
    expect(now(), path).toBe('/'); expect(await main()).toBeTruthy()
    unmount()
  }
})
test('아래 메뉴는 지금 있는 곳을 하나만 표시한다', async () => {
  const names = () => menu().getAllByRole('link').map(l => l.getAttribute('aria-label')).filter(Boolean)
  const a = renderApp('/'); await main(); expect(names()).toEqual(['홈, 현재 메뉴']); a.unmount()
  renderApp('/food'); await screen.findByRole('heading', { level: 1 }); expect(names()).toEqual(['시설, 현재 메뉴'])
})
test('공항 없이 환전을 누르면 공항을 고른 뒤 바로 환전 화면이 나온다', async () => {
  const { user, path } = renderApp('/', { selection: null }); await main()
  await user.click((await board()).getByRole('link', { name: '환전' }))
  await user.click(await screen.findByRole('button', { name: '일본' }))
  await user.click(await screen.findByRole('button', { name: /테스트공항/ }))
  await user.click(await screen.findByRole('button', { name: '제1터미널' }))
  expect(await screen.findByRole('heading', { level: 1, name: '환전' })).toBeTruthy()
  expect(path()).toBe('/facility?category=exchange')
})
test('홈에서 공항을 고르면 터미널을 묻고 홈으로 돌아온다', async () => {
  const { user } = renderApp('/', { selection: null }); await main()
  await user.click(screen.getByRole('link', { name: '공항 고르기' }))
  await user.click(await screen.findByRole('button', { name: '일본' }))
  await user.click(await screen.findByRole('button', { name: /테스트공항/ }))
  await user.click(await screen.findByRole('button', { name: '제1터미널' }))
  await main(); expect(screen.getByText('테스트공항, 제1터미널')).toBeTruthy()
})
test('터미널이 하나인 공항은 고르자마자 홈으로 돌아온다', async () => {
  const one = { ...detail, terminals: detail.terminals.map(t => ({ ...t, handlesArrivals: t.id === 'T1' })) }
  const { user } = renderApp('/pick', { selection: null, detail: one })
  await user.click(await screen.findByRole('button', { name: '일본' }))
  await user.click(await screen.findByRole('button', { name: /테스트공항/ }))
  await main(); expect(screen.getByText('테스트공항, 제1터미널')).toBeTruthy()
})
test('홈은 자세한 안내가 있는 공항만 이름을 알려준다', async () => {
  renderApp('/', { selection: null }); await main()
  expect(screen.getByText('시설 위치까지 있는 공항: 테스트공항, 홍콩테스트공항')).toBeTruthy()
})

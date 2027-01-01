// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import { ROUTES } from '../packages/ui/src/routes.tsx'
import { detail } from './fixtures/content.ts'
import { renderApp } from './render.tsx'

const main = () => screen.findByRole('heading', { level: 1, name: '구루무' })
const board = async () => within(await screen.findByRole('navigation', { name: '한눈에 보기' }))
const menu = () => within(screen.getByRole('navigation', { name: '주요 메뉴' }))

test('공항을 고르지 않아도 홈이 열리고 여행 순서대로 나온다', async () => {
  renderApp('/', { selection: null }); await main()
  expect((await board()).getAllByRole('heading', { level: 2 }).map(h => h.textContent)).toEqual(['급할 때', '여행 준비', '체크인·탑승', '입국·출국', '공항 시설', '교통·이동'])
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
    expect((await screen.findByRole('heading', { level: 1 })).textContent, to).not.toMatch(/^없는|^구루무$/)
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

test('공항을 몰라도 왕복 여행을 시작하고 한국 출국 안내를 볼 수 있다', async () => {
  const { user } = renderApp('/', { selection: null })
  const journey = within(await screen.findByRole('navigation', { name: '여행 순서 따라가기' }))
  expect(journey.getAllByRole('link').map(x => x.textContent)).toEqual(['출발 준비', '한국 출국', '여행지 입국', '시내 이동', '귀국편 탑승', '한국 도착'])
  await user.click(journey.getByRole('link', { name: '한국 출국' }))
  await user.click(await screen.findByRole('link', { name: '출국 순서' }))
  expect(await screen.findByText('KR departure 첫 단계')).toBeTruthy()
})

test('귀국한 뒤에는 외국 공항의 교통편을 보여주지 않는다', async () => {
  const { user } = renderApp('/use?stage=home')
  expect(await screen.findByRole('link', { name: '한국 공항 선택' })).toBeTruthy()
  expect(screen.queryByRole('link', { name: '귀가 교통편' })).toBeNull()
  await user.click(screen.getByRole('link', { name: '입국 순서' }))
  expect(await screen.findByText('KR arrival 첫 단계')).toBeTruthy()
})

test('여행지 도착 직후 환승과 수하물 문제를 바로 찾는다', async () => {
  renderApp('/use?stage=arrival')
  expect((await screen.findByRole('link', { name: '환승 안내' })).getAttribute('href')).toBe('/use?topic=transfer')
  expect(screen.getByRole('link', { name: '짐이 안 나와요' }).getAttribute('href')).toBe('/trouble?topic=baggage')
  expect(screen.getByRole('link', { name: '도착 계획' }).getAttribute('href')).toBe('/arrive')
})

test('여행지 공항을 고르는 동안 한국 공항은 검색에서 제외하고 터미널을 고르면 보던 단계로 돌아온다', async () => {
  const { user, path } = renderApp('/use?stage=arrival', { selection: null })
  await user.click(await screen.findByRole('link', { name: '여행지 공항 선택' }))
  const search = await screen.findByLabelText('공항 검색')
  expect(screen.queryByRole('button', { name: '한국' })).toBeNull()
  await user.type(search, '기본공항')
  expect(screen.queryByRole('button', { name: /기본공항/ })).toBeNull()
  await user.clear(search)
  await user.click(screen.getByRole('button', { name: '일본' }))
  await user.click(await screen.findByRole('button', { name: /^테스트공항/ }))
  await user.click(await screen.findByRole('button', { name: '제1터미널' }))
  expect(await screen.findByRole('link', { name: '도착 계획' })).toBeTruthy()
  expect(path()).toBe('/use?stage=arrival')
})

test('홍콩 여행을 준비하면 한국 출국을 거쳐도 홍콩 입국 안내가 이어진다', async () => {
  const { user } = renderApp('/use?stage=prepare', { selection: null })
  await user.click(await screen.findByRole('radio', { name: '홍콩' }))
  await user.click(screen.getByRole('link', { name: '다음 단계 · 한국 출국' }))
  await user.click(await screen.findByRole('link', { name: '다음 단계 · 여행지 입국' }))
  expect((await screen.findByRole('radio', { name: '홍콩' })).getAttribute('aria-checked')).toBe('true')
})

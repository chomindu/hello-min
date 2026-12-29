// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import { content } from './fixtures/content.ts'
import { renderApp, SELECTION_KEY, T1N } from './render.tsx'

const BASIC = { airportId: 'TBS', terminalId: null, exitId: null }
const waiting = () => screen.findByText('상세 안내 준비 중')

test('상세가 없는 공항은 기본 정보를 보여주고 없는 파일을 받지 않는다', async () => {
  const asked: string[] = []
  const loadJson = async (p: string) => { asked.push(p); if (p !== 'content.json') throw new Error('404'); return content }
  renderApp('/airport', { selection: BASIC, platform: { loadJson } })
  expect(await screen.findByRole('heading', { level: 1, name: '기본공항' })).toBeTruthy()
  expect(await waiting()).toBeTruthy()
  for (const text of ['TBS, 기본시', '국내선만', '버스로 시내까지 간다']) expect(screen.getByText(text)).toBeTruthy()
  expect(screen.getByRole('link', { name: '공항 공식 사이트' }).getAttribute('href')).toBe('https://example.com/tbs')
  expect(screen.getByRole('link', { name: '공항 대표 전화 +82-0-2222' }).getAttribute('href')).toBe('tel:+8202222')
  expect(screen.queryByRole('link', { name: /지도|운항 조회/ })).toBeNull()
  expect(asked).toEqual(['content.json'])
})
test.each(['/transit', '/transit/route?id=x', '/food', '/gates', '/airlines', '/info', '/facilities', '/facility?category=exchange'])('%s 도 오류 대신 기본 정보로 간다', async path => {
  renderApp(path, { selection: BASIC }); expect(await waiting()).toBeTruthy()
})
test('기본 정보에서 이 나라의 안내로 간다', async () => {
  const { user, path } = renderApp('/airport', { selection: BASIC }); await waiting()
  await user.click(screen.getByRole('link', { name: '입국 순서' }))
  expect(path()).toBe('/use?topic=arrival'); expect(await screen.findByText('KR arrival 첫 단계')).toBeTruthy()
})
test('나라별 안내는 고른 공항의 나라로 나온다', async () => {
  renderApp('/prep', { selection: BASIC }); expect(await screen.findByRole('radio', { name: '한국', checked: true })).toBeTruthy()
})
test('이용 방법도 고른 공항의 나라로 나온다', async () => {
  renderApp('/howto?topic=sim', { selection: BASIC }); await screen.findByRole('heading', { level: 1 })
  expect(screen.getByRole('radio', { name: '한국', checked: true })).toBeTruthy()
})
test('한국 공항에서는 상세가 없어도 회화 언어를 고를 수 있다', async () => {
  const { user } = renderApp('/phrases', { selection: BASIC })
  const langs = within(await screen.findByRole('radiogroup', { name: '볼 언어' }))
  await user.click(langs.getByRole('radio', { name: /영어/ })); expect(langs.getByRole('radio', { name: /영어/, checked: true })).toBeTruthy()
})
test('공항 없이 한국 안내를 보다가 회화로 가도 언어를 고를 수 있다', async () => {
  const { user } = renderApp('/prep', { selection: null })
  await user.click(await screen.findByRole('radio', { name: '한국' }))
  await user.click(screen.getByRole('link', { name: '회화' }))
  expect(await screen.findByRole('radiogroup', { name: '볼 언어' })).toBeTruthy()
})
test('운영하지 않는 공항은 모든 화면 위에 이유가 나온다', async () => {
  for (const path of ['/', '/airport', '/prep', '/phrases']) {
    const view = renderApp(path, { selection: { ...BASIC, airportId: 'TNO' } })
    expect((await screen.findByRole('alert')).textContent, path).toContain('활주로 공사로 쉽니다'); view.unmount()
  }
})
test('저장해 둔 공항에 상세가 생기면 터미널을 고르게 한다', async () => {
  renderApp('/airport', { selection: { ...T1N, terminalId: null, exitId: null } })
  expect(await screen.findByRole('heading', { name: '터미널을 선택하세요' })).toBeTruthy()
})
test('저장해 둔 공항의 상세가 없어지면 기본 정보가 나오고 옛 터미널은 지운다', async () => {
  const { store } = renderApp('/airport', { selection: { airportId: 'TBS', terminalId: 'T1', exitId: 'N' } }); await waiting()
  expect(JSON.parse(store.get(SELECTION_KEY)!)).toEqual(BASIC)
})
test('상세 공항에서 기본 정보만 있는 공항으로 바꾸면 앞 공항의 시설이 남지 않는다', async () => {
  const { user } = renderApp('/pick')
  await user.click(await screen.findByRole('button', { name: '한국' }))
  await user.click(await screen.findByRole('button', { name: /기본공항/ }))
  expect(await screen.findByRole('heading', { level: 1, name: '공항 도착 안내' })).toBeTruthy()
  expect(screen.getByText('기본공항')).toBeTruthy(); expect(screen.queryByText(/제1터미널/)).toBeNull()
  await user.click(screen.getByRole('link', { name: '기본 정보 보기' })); expect(await waiting()).toBeTruthy()
})
test('오늘 날짜는 고른 공항의 시각으로 정보가 오래됐는지 판단한다', async () => {
  const airports = content.airports.map(a => a.id === 'TBS' ? { ...a, checkedAt: '2026-01-01' } : a)
  renderApp('/airport', { selection: BASIC, content: { ...content, airports } })
  expect(await screen.findByText('오래된 정보일 수 있음')).toBeTruthy()
})
test('운영 중인 공항도 알려둘 것이 있으면 보여준다', async () => {
  const airports = content.airports.map(a => a.id === 'TBS' ? { ...a, notice: '이 노선은 1월부터 3월까지만 다닙니다' } : a)
  renderApp('/airport', { selection: BASIC, platform: { loadJson: async () => ({ ...content, airports }) } })
  expect(await screen.findByText('이 노선은 1월부터 3월까지만 다닙니다')).toBeTruthy()
})

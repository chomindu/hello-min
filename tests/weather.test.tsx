// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { buildData, readAll } from '../scripts/build-data.ts'
import { renderApp } from './render.tsx'

const { content } = buildData(readAll(), 'public')

it('홈 여행 준비의 준비 목록 옆과 하단 여행 준비 탭에서 날씨를 연다', async () => {
  const app = renderApp('/', { content, selection: null })
  const board = await app.findByRole('navigation', { name: '한눈에 보기' })
  const links = Array.from(board.querySelectorAll('a'), a => a.textContent)
  expect(links[links.indexOf('준비 목록') + 1]).toBe('여행지 날씨')
  await app.user.click(app.getByRole('link', { name: '여행 준비' }))
  await app.user.click(await app.findByRole('link', { name: '여행지 날씨' }))
  expect(app.path()).toBe('/prep?tool=weather')
  expect(app.getByRole('link', { name: '여행 준비, 현재 메뉴' })).toBeTruthy()
  expect(app.getByText('예시 날씨 보기')).toBeTruthy()
})

it('홈에서 오프라인으로 8개 도시를 고르고, 예시는 직접 열 때만 보인다', async () => {
  const fetch = vi.spyOn(globalThis, 'fetch')
  try {
    const app = renderApp('/', { content, selection: null, platform: { useOnline: () => false },
      now: new Date('2027-01-01T15:30:00Z') })
    await app.user.click(await app.findByText('여행지 날씨'))
    expect(app.getAllByRole('radio').map(r => r.textContent)).toEqual([
      '인천', '서울', '부산', '도쿄', '나리타', '오사카', '후쿠오카', '홍콩',
    ])
    expect(app.getByText(/실시간 날씨는 준비 중/)).toBeTruthy()
    expect(app.queryByText(/°C/)).toBeNull()
    await app.user.click(app.getByText('홍콩'))
    expect(app.getByText(/01-01 23:30/)).toBeTruthy()
    expect(app.getByText(/한국 시각 .*01-02 00:30/)).toBeTruthy()
    await app.user.click(app.getByText('예시 날씨 보기'))
    expect(app.getByText(/실제 날씨가 아닙니다/)).toBeTruthy()
    expect(app.getByText(/내일 00:00/)).toBeTruthy()
    expect(app.getByText(/체감 .*°C/)).toBeTruthy()
    await app.user.click(app.getByText('3일 예보'))
    expect(app.getByText(/모레 .*01-03/)).toBeTruthy()
    await app.user.click(app.getByText('서울'))
    expect(app.getByText(/01-02 00:30/)).toBeTruthy()
    expect(app.getByText(/모레 .*01-04/)).toBeTruthy()
    await app.user.click(app.getByText('예시 닫기'))
    expect(app.queryByText(/°C/)).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  } finally {
    fetch.mockRestore()
  }
})

it.each([['2026-12-28', '인천', '도쿄'], ['2027-01-02', '도쿄', '인천']])(
  '귀국일이 %s이면 도착지(%s)를 먼저 보여 주고 출발지(%s)와 비교한다', async (date, destination, origin) => {
    const home = { airport: 'ICN', terminal: 'T1' }
    const away = { airport: 'HND', terminal: 'T3' }
    const trip = JSON.stringify({
      outbound: { from: home, to: away, date: '2026-12-25', airline: '' },
      inbound: { from: away, to: home, date, airline: '' },
    })
    const store = new Map([['airport-guide:trip:v1', trip]])
    const app = renderApp('/prep?tool=weather', { content, selection: null, store })
    expect((await app.findByRole('radio', { name: destination })).getAttribute('aria-checked')).toBe('true')
    await app.user.click(app.getByText('예시 날씨 보기'))
    expect(app.getByText(new RegExp(origin + '보다'))).toBeTruthy()
    await app.user.click(app.getByText('부산'))
    expect(app.queryByText(/보다/)).toBeNull()
    expect(store.get('airport-guide:trip:v1')).toBe(trip)
  })

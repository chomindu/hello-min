// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { buildData, readAll } from '../scripts/build-data.ts'
import { renderApp } from './render.tsx'
import { languages, label } from '../packages/core/src/languages.ts'
import { SITUATIONS } from '../packages/core/src/schema.ts'

const { content } = buildData(readAll(), 'public')
const options = { content, selection: null, platform: { useOnline: () => false } }

it('회화에서 영어를 상황과 한국어, 영어로 찾아 크게 보여 준다', async () => {
  const app = renderApp('/phrases', options)
  await app.user.click(await app.findByRole('link', { name: '상황별 공항 영어' }))
  expect(app.getByText("My baggage hasn't come out.")).toBeTruthy()
  expect(app.queryByText('My bag is damaged.')).toBeNull()
  await app.user.click(app.getByRole('radio', { name: '수하물' }))
  expect(app.getByText('My bag is damaged.')).toBeTruthy()
  const field = app.getByLabelText('한국어 또는 영어로 검색')
  await app.user.type(field, 'DAMAGED')
  expect(app.queryByText("My baggage hasn't come out.")).toBeNull()
  await app.user.clear(field)
  await app.user.type(field, '가 방')
  await app.user.click(app.getByRole('button', { name: /가방이 망가졌어요.*크게 보기/ }))
  expect(app.getAllByText('My bag is damaged.').length).toBeGreaterThan(1)
  await app.user.click(app.getByText('닫기'))
  await app.user.type(field, 'xyz')
  expect(app.getByText('검색 결과가 없습니다.')).toBeTruthy()
  await app.user.click(app.getByText('검색 초기화'))
  expect(app.getByText("My baggage hasn't come out.")).toBeTruthy()
  expect(app.opened).toEqual([])
})

it('날씨 비교는 예시 안에서만 열리고 고른 도시의 상세 정보로 이동한다', async () => {
  const app = renderApp('/prep?tool=weather', options)
  await app.user.click(await app.findByText('예시 날씨 보기'))
  await app.user.click(app.getByText('도시별 비교 · 예시'))
  expect(app.getAllByRole('button', { name: /°C.*%/ })).toHaveLength(8)
  await app.user.click(app.getByRole('button', { name: /홍콩.*26°C.*80%/ }))
  expect(app.getByRole('radio', { name: '홍콩' }).getAttribute('aria-checked')).toBe('true')
  expect(app.getByText('체감 29°C')).toBeTruthy()
  await app.user.click(app.getByText('예시 닫기'))
  expect(app.queryByText('도시별 비교 · 예시')).toBeNull()
  expect(app.queryByText(/°C/)).toBeNull()
})

it('영어 화면에서는 기기 번역 없이도 도시와 예보, 항공편 메뉴를 번역한다', async () => {
  const store = new Map([['airport-guide:language','en']])
  const app = renderApp('/prep?tool=weather', { ...options, store })
  await app.user.click(await app.findByRole('radio', { name: 'Tokyo' }))
  await app.user.click(app.getByText('Preview sample weather'))
  expect(app.getByText('Feels like 17°C')).toBeTruthy()
  expect(app.getByText('3-day forecast')).toBeTruthy()
  app.unmount()
  const board = renderApp('/use?tool=flights&board=1', { ...options, store })
  expect(await board.findByText('All flights')).toBeTruthy()
  expect(board.getByText('Arrival')).toBeTruthy()
  expect(board.queryByText('이 공항은 공식 사이트의 운항 안내에서 편명을 검색해 주세요.')).toBeNull()
})

it('16개 언어에 회화 상황과 비교 화면의 공통 문구가 있다', () => {
  for (const { id } of languages) {
    for (const key of [...SITUATIONS.map(s => s.label), '상황별 공항 영어', '도시별 비교 · 예시', '오늘', '내일', '모레', '편명 검색']) {
      expect(label(id, key), id + ' ' + key).toBeTruthy()
    }
  }
})

it('저장한 항공편의 출발과 도착을 바꾸면 나라와 공항을 함께 바꾼다', async () => {
  const from = { airport: 'ICN', terminal: 'T1' }, to = { airport: 'HND', terminal: 'T3' }
  const trip = JSON.stringify({ outbound: { from, to, date: '2026-12-29', airline: '' },
    inbound: { from: to, to: from, date: '2027-01-02', airline: '' } })
  const store = new Map([['airport-guide:trip:v1', trip]])
  const app = renderApp('/use?tool=flights&leg=outbound&direction=arrival', { ...options, store })
  const chosen = (name: RegExp) => app.getByRole('radio', { name }).getAttribute('aria-checked')
  await app.findByText('일본')
  expect(chosen(/^일본$/)).toBe('true')
  expect(chosen(/HND/)).toBe('true')
  await app.user.click(app.getByText('출발'))
  expect(chosen(/ICN/)).toBe('true')
  await app.user.click(app.getByText('도착'))
  expect(chosen(/HND/)).toBe('true')
  expect(store.get('airport-guide:trip:v1')).toBe(trip)
})

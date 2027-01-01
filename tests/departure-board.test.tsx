// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import type { Content } from '../packages/core/src/schema.ts'
import { buildData, readAll } from '../scripts/build-data.ts'
import { renderApp } from './render.tsx'

const official = 'https://www.airport.kr/ap_ko/869/subview.do'
const { content, details } = buildData(readAll(), 'public')
const detail = details.find(d => d.airportId === 'ICN')!
const selection = { airportId: 'ICN', terminalId: 'T1', exitId: null }
const options = { content, detail, selection }

test('공항 정보와 별개로 확인 전인 출발 시간표를 공개 자료에서 거른다', () => {
  const input = readAll()
  const airport = (input.content as Content).airports.find(a => a.id === 'ICN')!
  airport.departureBoard!.status = 'draft'
  const result = buildData(input, 'public')
  expect(result.content.airports.find(a => a.id === 'ICN')?.departureBoard).toBeUndefined()
})

test('인천 공개 자료에서 편명을 외부로 보내지 않고 당일 카운터를 조회하도록 안내한다', async () => {
  renderApp('/airlines?q=KE123', options)
  const link = await screen.findByRole('link', { name: '공식 출발 시간표에서 카운터 확인' })
  expect(link.getAttribute('href')).toBe(official)
  expect(screen.getByText(/편명입력/)).toBeTruthy()
  expect(content.airports.find(a => a.id === 'ICN')?.transitSummary).toBeUndefined()
})

test('오프라인 출국 단계에서 전광판 대안을 알려 준다', async () => {
  renderApp('/use?stage=departure', { ...options, platform: { useOnline: () => false } })
  expect(await screen.findByText(/출발 전광판에서 편명과 목적지/)).toBeTruthy()
  expect(screen.getByRole('link', { name: /공식 출발 시간표.*인터넷 연결 필요/ })).toBeTruthy()
})

test('인천 탑승구 화면은 공항 홈페이지 대신 출발 시간표를 연다', async () => {
  renderApp('/gates', options)
  expect((await screen.findByRole('link', { name: '공항 공식 운항 조회' })).getAttribute('href')).toBe(official)
})

test('별도 확인 자료가 없는 공항에는 인천의 조회 방법을 표시하지 않는다', async () => {
  renderApp('/airlines')
  await screen.findByLabelText('항공사 검색')
  expect(screen.queryByText(/공식 출발 시간표/)).toBeNull()
})

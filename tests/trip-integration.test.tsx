// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { readTrip, TRIP_KEY, tripError } from '../packages/core/src/trip.ts'
import { content } from './fixtures/content.ts'
import { renderApp } from './render.tsx'

const abroad = { airport: 'TST', terminal: 'T1' }
const empty = { airport: '', terminal: '' }
const trip = {
  outbound: { from: empty, to: abroad, airline: '', date: '2027-01-01', city: '시내역' },
  inbound: { from: abroad, to: empty, airline: '테스트항공', date: '2027-01-03',
    flightNo: 'KE123', time: '00:20', checkinLead: '60', gateLead: '30', arrivalDate: '2027-01-03', arrivalTime: '02:40' },
}
const store = () => new Map([[TRIP_KEY, JSON.stringify(trip)]])
const now = new Date('2027-01-02T14:25:00Z')

test('오프라인 귀국편은 전날 체크인 마감과 탑승구 목표를 구분하고 저장값을 계산기에 넘긴다', async () => {
  const { user } = renderApp('/use?stage=return', { store: store(), now, platform: { useOnline: () => false } })
  expect(await screen.findByText(/체크인 마감.*2027-01-02 23:20/)).toBeTruthy()
  expect(screen.getByText(/탑승구 도착 목표.*2027-01-02 23:50/)).toBeTruthy()
  expect(screen.getByText(/체크인 마감 시각이 지났/)).toBeTruthy()
  expect(screen.getByText(/오프라인.*저장한 일정/)).toBeTruthy()
  await user.click(screen.getByRole('link', { name: /저장한 시각으로 탑승구/ }))
  await user.click(await screen.findByRole('button', { name: /탑승구로 출발할 시각 계산/ }))
  expect(screen.getByDisplayValue('2027-01-03')).toBeTruthy()
  expect(screen.getByDisplayValue('00:20')).toBeTruthy()
  expect(screen.getByDisplayValue('30')).toBeTruthy()
})

test('도착 공항에서만 저장한 시내 목적지로 교통편을 검색한다', async () => {
  const { user } = renderApp('/use?stage=city', { store: store() })
  await user.click(await screen.findByRole('link', { name: /시내역 교통편 찾기/ }))
  expect(await screen.findByDisplayValue('시내역')).toBeTruthy()
})

test('공항을 수동으로 바꾸면 저장한 편의 마감과 교통편을 안내하지 않는다', async () => {
  renderApp('/use?stage=return&manual=1', { store: store(), now })
  expect(await screen.findByText(/여행 순서 5/)).toBeTruthy()
  expect(screen.queryByText(/체크인 마감.*23:20/)).toBeNull()
  expect(screen.queryByRole('link', { name: /저장한 시각으로 탑승구/ })).toBeNull()
})

test('편명과 항공권 시각을 수정하고 다시 열어도 유지한다', async () => {
  const saved = store()
  const app = renderApp('/use?tool=trip', { store: saved })
  const time = await screen.findByLabelText('오는 편 출발 시각')
  await app.user.clear(time)
  await app.user.type(time, '25:10')
  await app.user.click(screen.getByRole('button', { name: '여행 저장' }))
  expect(await screen.findByText(/시각을 HH:MM/)).toBeTruthy()
  await app.user.clear(time)
  await app.user.type(time, '01:10')
  await app.user.click(screen.getByRole('button', { name: '여행 저장' }))
  await screen.findByText('나의 여행')
  app.unmount()
  renderApp('/', { store: saved, now })
  expect(await screen.findByText(/KE123.*01:10/)).toBeTruthy()
  expect(screen.getByText(/도착 예정.*02:40/)).toBeTruthy()
  expect(readTrip(saved.get(TRIP_KEY)!, content.airports)?.inbound.flightNo).toBe('KE123')
}, 20000)

test('자정 직후 출발은 전날 마감부터 홈에서 수속으로 이어진다', async () => {
  renderApp('/', { store: store(), now })
  expect((await screen.findByRole('link', { name: '귀국편 출발 전 수속 확인' })).getAttribute('href')).toBe('/use?stage=return')
})

test('귀국편의 숙소 출발 계산에도 직접 입력한 항공편 시각이 이어진다', async () => {
  const { user } = renderApp('/use?stage=return', { store: store(), now })
  await user.click(await screen.findByRole('link', { name: '숙소 출발 시각 계산' }))
  expect(await screen.findByDisplayValue('00:20')).toBeTruthy()
})

test('홍콩과 한국의 시차를 반영해 실제 출발보다 이른 도착만 차단한다', () => {
  const airports = [...content.airports, { ...content.airports[0], id: 'SEO', timeZone: 'Asia/Seoul', countryId: 'KR' as const, hasDetail: true, operating: true }]
  const outbound = { ...trip.outbound, from: { airport: 'SEO', terminal: '' }, to: { airport: 'THK', terminal: '' },
    date: '2027-01-02', time: '00:10', arrivalDate: '2027-01-01', arrivalTime: '23:50' }
  expect(tripError({ ...trip, outbound }, airports)).toBeNull()
  expect(tripError({ ...trip, outbound: { ...outbound, arrivalTime: '23:00' } }, airports)).toMatch(/도착 시각/)
})

// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { renderApp } from './render.tsx'
import { TRIP_KEY } from '../packages/core/src/trip.ts'

const radio = (name: string) => screen.findByRole('radio', { name })
const link = (name: string) => screen.queryByRole('link', { name })

test('탑승권이 있어도 부칠 짐이 있으면 위탁 안내를 유지하고 운항사로 검색한다', async () => {
  const airport = { airport: 'TST', terminal: 'T1' }
  const empty = { airport: '', terminal: '' }
  const trip = {
    outbound: { from: empty, to: airport, date: '', airline: '' },
    inbound: { from: airport, to: empty, date: '', airline: 'KE' },
  }
  const { user } = renderApp('/use?stage=return', { store: new Map([[TRIP_KEY, JSON.stringify(trip)]]) })
  await user.click(await radio('탑승권 있어요'))
  await user.click(await radio('부칠 짐 있어요'))
  expect(link('체크인 카운터 찾기')?.getAttribute('href')).toBe('/airlines?q=KE')
  expect(link('수하물 위탁 장소')).toBeTruthy()
  expect(screen.getByText(/짐표의 최종 목적지/)).toBeTruthy()
  await user.click(await radio('부칠 짐 없어요'))
  expect(link('수하물 위탁 장소')).toBeNull()
  expect(screen.getByText(/서류 확인이 필요한지/)).toBeTruthy()
  await user.click(await radio('체크인 전이에요'))
  expect(link('셀프 체크인 기기')).toBeTruthy()
  expect(link('반입금지')?.getAttribute('href')).toBe('/prep/carry?from=JP')
})

test('한국 출국은 공항을 고르기 전에도 보안검색 전후와 탑승구 변경 시 할 일을 알려 준다', async () => {
  const { user } = renderApp('/use?stage=departure', { selection: null })
  await user.click(await radio('탑승구가 바뀌었어요'))
  expect(screen.getByText(/새 탑승구/)).toBeTruthy()
  expect(link('탑승구 위치 찾기')).toBeNull()
  expect(link('반입금지')?.getAttribute('href')).toBe('/prep/carry?from=KR')
  expect(link('출국 순서')).toBeTruthy()
})

test.each(['환승해요', '잘 모르겠어요'])('%s 선택 시 입국과 시내 이동을 멈추고 연결편을 먼저 확인한다', async choice => {
  const { user } = renderApp('/use?stage=arrival')
  await user.click(await radio(choice))
  expect(link('환승 안내')).toBeTruthy()
  expect(link('환승 안내소 찾기')).toBeTruthy()
  expect(link('입국 순서')).toBeNull()
  expect(link('도착 계획')).toBeNull()
  expect(link('다음 단계 · 시내 이동')).toBeNull()
  await user.click(await radio('입국해요'))
  expect(link('입국 순서')).toBeTruthy()
  expect(link('다음 단계 · 시내 이동')).toBeTruthy()
})

test('수하물 미도착이면 로비 안내를 멈추고 해결 후 다시 연결한다', async () => {
  const { user } = renderApp('/use?stage=arrival')
  await user.click(await radio('짐이 없거나 파손됐어요'))
  expect(link('분실 수하물 창구')).toBeTruthy()
  expect(link('짐이 안 나와요')).toBeTruthy()
  expect(link('다음 단계 · 시내 이동')).toBeNull()
  expect(link('도착 로비 시설 찾기')).toBeNull()
  await user.click(await radio('짐을 찾았어요'))
  expect(link('도착 계획')).toBeTruthy()
  expect(link('입국 신고 확인')).toBeTruthy()
  await user.click(await radio('맡긴 짐 없어요'))
  expect(link('짐이 안 나와요')).toBeNull()
  expect(link('입국 신고 확인')).toBeTruthy()
})

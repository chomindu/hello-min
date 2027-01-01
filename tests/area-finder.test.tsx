// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { renderApp } from './render.tsx'
import { detail } from './fixtures/content.ts'
import { sortNearest } from '../packages/core/src/directions.ts'

const ex = detail.facilities.find(f => f.id === 'ex1')!
const airport = {
  ...detail,
  facilities: [
    ex,
    { ...ex, description: '면세점 옆', id: 'inside', name: '면세구역 환전소', area: 'airside' as const },
    { ...ex, id: 'before', name: '입국장 환전소', area: 'arrival' as const },
    { ...ex, id: 'dom', name: '국내선 환전소', area: 'domestic' as const },
    { ...ex, id: 'draft', name: '미확인 환전소', status: 'draft' as const },
    { ...ex, id: 'second', name: '다른 터미널 환전소', terminalId: 'T2' },
  ],
}
const radio = (name: string) => screen.findByRole('radio', { name })

test('홈에서 구역을 골라 같은 터미널의 확인된 시설만 찾는다', async () => {
  const { user } = renderApp('/', { detail: airport })
  await user.click(await screen.findByRole('link', { name: '구역별 시설 찾기' }))
  expect(await screen.findByText(ex.name)).toBeTruthy()
  expect(screen.queryByText('미확인 환전소')).toBeNull()
  expect(screen.queryByText('다른 터미널 환전소')).toBeNull()
  for (const [area, name] of [['출국심사 후', '면세구역 환전소'], ['입국 로비로 나오기 전', '입국장 환전소'], ['국내선 보안검색 후', '국내선 환전소']]) {
    await user.click(await radio(area))
    expect(screen.getByText(name)).toBeTruthy()
    expect(screen.queryByText(ex.name)).toBeNull()
    expect(screen.queryByTestId('arrow')).toBeNull()
    expect(screen.queryByRole('radiogroup', { name: '나온 출구' })).toBeNull()
  }
})

test('다른 터미널로 바꾸면 원래 출구 기준 길을 표시하지 않는다', async () => {
  const { user } = renderApp('/facilities?mode=area', { detail: airport })
  expect(await screen.findByText('출구에서 오른쪽')).toBeTruthy()
  await user.click(await radio('제2터미널'))
  expect(screen.getByText('다른 터미널 환전소')).toBeTruthy()
  expect(screen.queryByTestId('arrow')).toBeNull()
  expect(screen.getByRole('link', { name: '터미널 이동 방법' })).toBeTruthy()
})

test('미검증 방향과 거리는 미리보기에서도 표시하거나 가까운 순서에 쓰지 않는다', async () => {
  const directions = [{ ...detail.directions[0], exitId: 'N', targetId: ex.id, status: 'draft' as const, distanceM: 5 }]
  renderApp('/facility?category=exchange', { detail: { ...airport, facilities: [ex], directions } })
  expect(await screen.findByText(ex.name)).toBeTruthy()
  expect(screen.queryByTestId('arrow')).toBeNull()
  expect(screen.getByText('방향 확인 중')).toBeTruthy()
  expect(sortNearest([{ ...ex, id: 'other' }, ex], directions, { id: 'N', floor: '1층' })[0].id).toBe('other')
})

test('구역에 맞는 결과가 없으면 없는 시설로 단정하지 않고 다른 구역과 공식 안내를 제공한다', async () => {
  const { user } = renderApp('/facilities?mode=area&area=airside', { detail: airport })
  await user.type(await screen.findByLabelText('시설 이름이나 종류'), '시험은행')
  expect(screen.getByText(/이 구역에서 확인된 검색 결과가 없습니다/)).toBeTruthy()
  expect(screen.getByRole('link', { name: /공항 공식/ })).toBeTruthy()
  await user.click(await radio('일반 구역·로비'))
  expect(screen.getByText(ex.name)).toBeTruthy()
})

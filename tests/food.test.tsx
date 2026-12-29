// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { filterFood } from '../packages/core/src/food.ts'
import type { FoodFilter } from '../packages/core/src/food.ts'
import { detail } from './fixtures/content.ts'
import { NOON, renderApp } from './render.tsx'

const all: FoodFilter = { area: 'public', kinds: [], openNow: false, takeout: false, diet: [] }
const items = detail.facilities.filter(f => f.food)
const ids = (f: Partial<FoodFilter>, iso = NOON.toISOString()) => filterFood(items, { ...all, ...f }, new Date(iso), 'Asia/Tokyo').map(x => x.id)

test('자정을 넘기는 음식점은 01:00에 영업 중이다', () => expect(ids({ openNow: true }, '2026-12-29T16:00:00Z')).toEqual(['food2']))
test('마지막 주문이 지난 곳과 영업 여부를 모르는 곳은 영업 중에서 빠진다', () => {
  expect(ids({ openNow: true }, '2026-12-29T11:29:00Z')).toContain('food1') // 20:29
  expect(ids({ openNow: true }, '2026-12-29T11:30:00Z')).not.toContain('food1') // 20:30
  expect(ids({ openNow: true })).not.toContain('food3')
})
test('자정을 넘긴 뒤의 마지막 주문도 맞게 판단한다', () => {
  const bar = items.map(f => f.id === 'food2' ? { ...f, food: { ...f.food!, lastOrder: '01:30' } } : f)
  const open = (iso: string) => filterFood(bar, { ...all, openNow: true }, new Date(iso), 'Asia/Tokyo').some(f => f.id === 'food2')
  expect([open('2026-12-29T14:00:00Z'), open('2026-12-29T16:00:00Z'), open('2026-12-29T16:45:00Z')]).toEqual([true, true, false])
})
test('종류, 포장, 채식, 심야로 거른다', () => {
  expect(ids({ kinds: ['bar', 'western'] })).toEqual(['food2', 'food3'])
  expect(ids({ takeout: true })).toEqual(['food1'])
  expect(ids({ diet: ['vegetarian'] })).toEqual(['food3'])
  expect(ids({ time: 'late' })).toEqual(['food2'])
  expect(ids({ time: 'allday' })).toEqual([])
})
test('기본은 지금 갈 수 있는 곳만 보이고, 바꾸면 보안구역 음식점이 보인다', async () => {
  const { user } = renderApp('/food')
  expect(await screen.findByRole('heading', { name: '낮 우동' })).toBeTruthy()
  expect(screen.queryByRole('heading', { name: '탑승구 카페' })).toBeNull()
  await user.click(screen.getByRole('radio', { name: '출국 심사 후' }))
  expect(await screen.findByRole('heading', { name: '탑승구 카페' })).toBeTruthy()
  expect(screen.queryByRole('heading', { name: '낮 우동' })).toBeNull()
})
test('푸드코트는 한 줄로 묶이고 누르면 매장이 펼쳐진다', async () => {
  const { user } = renderApp('/food')
  await screen.findByRole('heading', { name: '시험 푸드코트' })
  expect(screen.queryByText('푸드코트 라멘')).toBeNull()
  await user.click(screen.getByRole('button', { name: /매장 1곳/ }))
  expect(screen.getByText('푸드코트 라멘')).toBeTruthy()
})
test('거르기에 맞는 매장이 푸드코트 안에 있으면 푸드코트를 보여준다', async () => {
  const { user } = renderApp('/food')
  await user.click(await screen.findByRole('button', { name: /음식 종류와 조건/ }))
  await user.click(screen.getByRole('checkbox', { name: '일식' }))
  expect(screen.getByRole('heading', { name: '시험 푸드코트' })).toBeTruthy()
  expect(screen.queryByRole('heading', { name: '밤 주점' })).toBeNull()
})
test('문 연 음식점이 없으면 영업 중인 편의점을 보여준다', async () => {
  const { user } = renderApp('/food', { now: new Date('2026-12-29T20:00:00Z') }) // 05:00
  await user.click(await screen.findByRole('checkbox', { name: '지금 영업 중' }))
  expect(await screen.findByText(/확인된 곳 중에는 지금 문 연 음식점이 없습니다/)).toBeTruthy()
  expect(screen.getByRole('heading', { name: '시험편의점' })).toBeTruthy()
  expect(screen.getByRole('heading', { name: '영업 시간을 모르는 곳' })).toBeTruthy(); expect(screen.getByRole('heading', { name: '채식 식당' })).toBeTruthy()
})
test('현지 이름, 대표 음식, 마지막 주문, 알레르기 문구, 식사 대화가 있다', async () => {
  renderApp('/food')
  expect(await screen.findByText('昼うどん')).toBeTruthy()
  expect(screen.getAllByText(/메뉴 예: .*시험 요리/).length).toBeGreaterThan(0)
  expect(screen.getByText(/마지막 주문 20:30/)).toBeTruthy()
  expect(screen.getByText(/알레르기는 매장에 직접 확인하세요/)).toBeTruthy()
  expect(screen.getByRole('link', { name: /주문할 때 쓰는 문장/ }).getAttribute('href')).toBe('/dialogue?id=meal')
})
test('현지 이름이 한글 이름과 같으면 두 번 쓰지 않는다', async () => {
  const facilities = detail.facilities.map(f => f.food ? { ...f, food: { ...f.food, nameLocal: f.name } } : f)
  renderApp('/food', { detail: { ...detail, facilities } })
  expect(await screen.findAllByText('낮 우동')).toHaveLength(1)
})
test('조사한 음식점이 없는 구역은 없다고 하지 않고 확인 중이라고 한다', async () => {
  const { user } = renderApp('/food', { detail: { ...detail, facilities: detail.facilities.filter(f => f.id !== 'food4') } })
  await user.click(await screen.findByRole('radio', { name: '출국 심사 후' }))
  expect(await screen.findByText('확인 중')).toBeTruthy(); expect(screen.queryByText(/조건을 줄여/)).toBeNull()
})

test('찾기에서 보안구역 음식점을 누르면 그 음식점이 보이는 상태로 열린다', async () => {
  renderApp('/food?area=airside')
  expect(await screen.findByRole('heading', { name: '탑승구 카페' })).toBeTruthy(); expect(screen.queryByRole('heading', { name: '낮 우동' })).toBeNull()
})
test('국내선 구역의 음식점도 고를 수 있고, 없는 구역은 고르는 칸에 나오지 않는다', async () => {
  const facilities = detail.facilities.map(f => f.id === 'food3' ? { ...f, area: 'domestic' as const } : f)
  renderApp('/food?area=domestic', { detail: { ...detail, facilities } })
  expect(await screen.findByRole('heading', { name: '채식 식당' })).toBeTruthy(); expect(screen.queryByRole('radio', { name: /로비로 나오기 전/ })).toBeNull()
})
const cafe = { ...detail.facilities.find(f => f.id === 'conv1')!, id: 'cafe1', category: 'cafe' as const, name: '로비 카페' }
test('음식 정보가 없는 카페도 카페·디저트로 거르면 나온다', async () => {
  expect(filterFood([...items, cafe], { ...all, kinds: ['cafe'] }, NOON, 'Asia/Tokyo').map(f => f.id)).toEqual(['cafe1'])
  expect(filterFood([cafe], { ...all, kinds: ['korean'] }, NOON, 'Asia/Tokyo')).toEqual([])
  const { user } = renderApp('/food', { detail: { ...detail, facilities: [...detail.facilities, cafe] } })
  await user.click(await screen.findByRole('button', { name: /음식 종류와 조건/ }))
  await user.click(screen.getByRole('checkbox', { name: '카페·디저트' }))
  expect(screen.getByRole('heading', { name: '로비 카페' })).toBeTruthy(); expect(screen.queryByText(/조건에 맞는 음식점이 없습니다/)).toBeNull()
})

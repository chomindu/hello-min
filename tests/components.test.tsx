// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import type { Facility } from '../packages/core/src/schema.ts'
import { GuideRoot } from '../packages/ui/src/app.tsx'
import { AirlineLabel } from '../packages/ui/src/components/AirlineLabel.tsx'
import { HowTo } from '../packages/ui/src/components/HowTo.tsx'
import { PlaceCard } from '../packages/ui/src/components/PlaceCard.tsx'
import { Ready } from '../packages/ui/src/state/selection.tsx'
import { content, detail } from './fixtures/content.ts'
import { memoryPlatform, NOON, SELECTION_KEY, T1N } from './render.tsx'

const show = (node: ReactNode, exitId: string | null = 'N') => {
  const m = memoryPlatform('/', content, [detail], new Map([[SELECTION_KEY, JSON.stringify({ ...T1N, exitId })]]))
  return render(<GuideRoot platform={m.platform} now={NOON}><Ready>{() => node}</Ready></GuideRoot>)
}
const base = detail.facilities[0]
const card = (patch: Partial<Facility> = {}, targetId = 'ex1') => {
  const item = { ...base, ...patch }
  return <PlaceCard item={item} name={item.name} maxDays={180} targetId={targetId} />
}

test('첫 화면으로만 연결하는 출처는 찾아갈 메뉴를 알려준다', async () => {
  show(card({ sourcePage: '교통·주차 > 버스' })); expect(await screen.findByText('메뉴: 교통·주차 > 버스')).toBeTruthy()
})
test('확인됨: 날짜와 출처, 위치, 방향, 영업시간', async () => {
  show(card())
  expect(await screen.findByText('확인 2026-12-01')).toBeTruthy()
  expect(screen.getByRole('link', { name: /출처 보기/ })).toBeTruthy()
  expect(screen.getByText('출구에서 오른쪽')).toBeTruthy()
  expect(screen.getByTestId('arrow')).toBeTruthy()
  expect(screen.getByText(/07:00–23:00/)).toBeTruthy()
  expect(screen.getByText('영업 중')).toBeTruthy()
})
test('여러 곳을 나타내는 카드는 가장 가까운 곳의 방향이라고 알린다', async () => {
  show(card({ places: 3 })); expect(await screen.findByText('가장 가까운 곳은 출구에서 오른쪽')).toBeTruthy(); expect(screen.queryByText('출구에서 오른쪽')).toBeNull()
})
test('오래됨', async () => { show(card({ checkedAt: '2026-01-01' })); expect(await screen.findByText(/오래된 정보일 수 있음/)).toBeTruthy() })
test('초안', async () => { show(card({ status: 'draft' })); expect(await screen.findByText('확인 전 자료')).toBeTruthy() })
test('확인 중: 공식 사이트와 안내소로 이어진다', async () => {
  show(card({ status: 'unverified', floor: undefined, description: undefined }, 'none'))
  expect(await screen.findByText('확인 중')).toBeTruthy()
  expect(screen.getByRole('link', { name: /공항 공식 사이트/ })).toBeTruthy()
  expect(screen.getByRole('link', { name: '가까운 안내소 보기' })).toBeTruthy()
})
test('없음', async () => { show(card({ status: 'absent' })); expect(await screen.findByText('이 터미널에는 없음')).toBeTruthy() })
test('방향이 없으면 화살표가 없다', async () => {
  show(card({}, 'none'))
  expect(await screen.findByText('방향 확인 중')).toBeTruthy()
  expect(screen.queryByTestId('arrow')).toBeNull()
  expect(screen.getByRole('link', { name: '가까운 안내소 보기' })).toBeTruthy()
})
test('출구를 고르지 않으면 방향 대신 위치만 보인다', async () => {
  show(card(), null)
  expect(await screen.findByText(/시험은행 환전소 위치 설명/)).toBeTruthy()
  expect(screen.queryByTestId('arrow')).toBeNull()
  expect(screen.queryByText('방향 확인 중')).toBeNull()
})
test.each([['arrival', '로비로 나오기 전에만 이용'], ['domestic', '국내선 보안검색 후 이용']] as const)('%s 구역은 출국 심사 후라고 하지 않는다', async (area, text) => {
  show(card({ area })); expect(await screen.findByText(text)).toBeTruthy(); expect(screen.queryByText('출국 심사 후 이용')).toBeNull()
})
test('보안구역 시설은 출국 심사 후 이용을 표시한다', async () => { show(card({ area: 'airside' })); expect(await screen.findByText('출국 심사 후 이용')).toBeTruthy() })
test('항공사 표시에는 코드, 두 이름, 터미널, 저비용 구분이 있다', async () => {
  show(<AirlineLabel airline={detail.airlines[1]} terminals={detail.terminals} />)
  for (const t of ['ZZ', '시험저가항공', 'Test Low']) expect(await screen.findByText(t)).toBeTruthy()
  expect(screen.getByText(/제2터미널/).textContent).toContain('저비용항공사')
})
test('이용 방법은 처음에 접혀 있고 누르면 네 부분이 보인다', async () => {
  show(<HowTo topic="exchange" />)
  const button = await screen.findByRole('button', { name: /환전 이용 방법/ })
  expect(screen.queryByText('이럴 때')).toBeNull()
  await userEvent.click(button)
  for (const t of ['이럴 때', '준비물', '이용 순서', '주의할 점']) expect(screen.getByText(t)).toBeTruthy()
  expect(button.getAttribute('aria-expanded')).toBe('true')
})
test('ui 패키지는 플랫폼 전용 코드를 쓰지 않는다', () => {
  const files = readdirSync('packages/ui/src', { recursive: true, encoding: 'utf8' }).filter(f => /\.tsx?$/.test(f))
  expect(files.length).toBeGreaterThan(5)
  for (const f of files) expect(readFileSync(join('packages/ui/src', f), 'utf8'), f).not.toMatch(/from 'next|from 'expo|\bwindow\.|\bdocument\.|localStorage/)
})

// @vitest-environment jsdom
import { act, screen, within } from '@testing-library/react'
import { searchCarry } from '../packages/core/src/prep.ts'
import { content } from './fixtures/content.ts'
import { renderApp } from './render.tsx'

test('공항의 나라가 먼저 선택되고 바꾸면 그 나라 안내가 나온다', async () => {
  const { user } = renderApp('/use?topic=declareIn')
  expect((await screen.findByRole('radio', { name: '일본' })).getAttribute('aria-checked')).toBe('true')
  expect(screen.getByText('JP declareIn 상황')).toBeTruthy()
  await user.click(screen.getByRole('radio', { name: '한국' })); expect(screen.getByText('KR declareIn 상황')).toBeTruthy()
  await user.click(screen.getByRole('radio', { name: '홍콩' })); expect(screen.getByText('HK declareIn 상황')).toBeTruthy()
})
test('입국 신고와 출국 신고를 따로 보여준다', async () => {
  renderApp('/use'); expect(await screen.findByRole('button', { name: /^입국 신고/ })).toBeTruthy(); expect(screen.getByRole('button', { name: /^출국 신고/ })).toBeTruthy()
})
test('신고 안내에 가짜 사이트 주의와 다시 확인 문구가 있다', async () => {
  renderApp('/use?topic=declareIn')
  expect(await screen.findByText(/비슷한 이름의 가짜 사이트가 있으니 주소를 확인하세요/)).toBeTruthy()
  expect(screen.getByText('출발 전에 공식 안내를 다시 확인하세요')).toBeTruthy()
  expect(screen.queryByText(/신고 비용을 받지 않습니다/)).toBeNull()
})
test('출국 순서에서 보안검색과 탑승구 찾기로 갈 수 있다', async () => {
  renderApp('/use?topic=departure')
  await screen.findByText('JP departure 상황')
  const hrefs = screen.getAllByRole('link').map(l => l.getAttribute('href'))
  expect(hrefs).toContain('/use/security'); expect(hrefs).toContain('/gates')
})
test('보안검색 화면에 현장 직원 우선 문구가 있다', async () => {
  renderApp('/use/security'); expect(await screen.findByText('현장 직원 안내가 우선입니다')).toBeTruthy(); expect(screen.getByText('JP security 첫 단계')).toBeTruthy()
})
test('다른 이름으로 찾아도 나오고 기내와 위탁이 따로 표시된다', async () => {
  const { user } = renderApp('/prep/carry?from=JP')
  await user.type(await screen.findByLabelText(/물건 이름/), '파워뱅크')
  expect(screen.getByRole('heading', { name: '보조배터리' })).toBeTruthy()
  expect(screen.getByText('기내: 조건부')).toBeTruthy(); expect(screen.getByText('위탁: 불가')).toBeTruthy(); expect(screen.getByText('일본 규정')).toBeTruthy()
  await user.click(screen.getByRole('radio', { name: '홍콩' })); expect(screen.getByText('홍콩 규정')).toBeTruthy(); expect(screen.queryByText('일본 규정')).toBeNull()
})
test('없는 물건은 추측하지 않는다', async () => {
  const { user } = renderApp('/prep/carry?from=JP')
  await user.type(await screen.findByLabelText(/물건 이름/), '우주선')
  const box = within(screen.getByTestId('unknown-item'))
  expect(box.getByText('확인되지 않은 물건')).toBeTruthy(); expect(box.getByRole('link', { name: /공식 안내/ })).toBeTruthy()
})
const ban = (id: string, cabin: 'yes' | 'limited' | 'no', checkedBag: 'yes' | 'limited' | 'no', countryId: 'KR' | 'JP' = 'KR') =>
  ({ ...content.carry[0], id, countryId, name: id, aliases: [], cabin, checkedBag, rule: `${id} 규정` })
const mixed = { ...content, carry: [ban('노트북', 'yes', 'yes'), ban('로션', 'limited', 'yes'), ban('식칼', 'no', 'yes'), ban('부탄가스', 'no', 'no'), ban('일본칼', 'no', 'yes', 'JP')] }
test('여행 준비에서 반입금지를 열면 한국 출발 기준으로 금지 물건부터 보인다', async () => {
  const { user } = renderApp('/prep', { content: mixed })
  await user.click(await screen.findByRole('link', { name: '반입금지' }))
  await screen.findByRole('heading', { level: 1, name: '반입금지' })
  expect(screen.getByRole('radio', { name: '한국' }).getAttribute('aria-checked')).toBe('true')
  const titles = screen.getAllByRole('heading').map(h => h.textContent)
  const order = ['들고 타지도, 부치지도 못하는 물건', '부탄가스', '기내에 못 들고 타는 물건', '식칼', '조건을 지키면 들고 타는 물건', '로션', '들고 탈 수 있는 물건', '노트북'].map(t => titles.indexOf(t))
  expect(order).not.toContain(-1); expect(order).toEqual([...order].sort((a, b) => a - b))
  expect(screen.queryByText('일본칼 규정')).toBeNull()
})
test('출발하는 나라를 바꿔도 저장한 여행의 볼 나라는 그대로다', async () => {
  const { user, platform } = renderApp('/prep/carry', { content: mixed })
  await user.click(await screen.findByRole('radio', { name: '홍콩' }))
  act(() => platform.go('/prep'))
  expect((await screen.findByRole('radio', { name: '일본' })).getAttribute('aria-checked')).toBe('true')
})
test('보안검색 화면은 순서만 보여 주고 물건 목록은 한곳으로 보낸다', async () => {
  renderApp('/use/security')
  expect((await screen.findByRole('link', { name: '반입금지' })).getAttribute('href')).toBe('/prep/carry?from=JP')
  expect(screen.queryByText('일본 규정')).toBeNull()
})
test('나라별 반입 규정만 찾는다', () => {
  expect(searchCarry(content.carry, 'HK', ' 파워 뱅크').map(c => c.id)).toEqual(['hk.battery'])
  expect(searchCarry(content.carry, 'KR', '')).toEqual([])
})
test('공항 이용 맨 위에 문제 상황 링크가 있다', async () => {
  renderApp('/use'); await screen.findByRole('heading', { level: 1, name: '공항 이용' })
  expect(within(screen.getByRole('main')).getAllByRole('link')[0].getAttribute('href')).toBe('/trouble')
})
test('문제 상황 12개에 할 일, 찾아갈 곳, 연락할 곳, 보여줄 문장이 있다', async () => {
  const { user } = renderApp('/trouble')
  await screen.findByRole('heading', { level: 1, name: '문제가 생겼어요' })
  const items = within(screen.getByTestId('troubles')).getAllByRole('button'); expect(items).toHaveLength(12)
  await user.click(screen.getByRole('button', { name: /여권을 잃어버렸어요/ }))
  expect(screen.getAllByRole('heading', { level: 3 }).map(h => h.textContent)).toEqual(['지금 할 일', '찾아갈 곳', '알아 둘 점', '연락할 곳', '보여줄 문장'])
})
test('안내가 없는 주제는 확인 중으로 보인다', async () => {
  renderApp('/use?topic=transfer', { content: { ...content, guides: content.guides.filter(g => g.topic !== 'transfer') } })
  expect(await screen.findByText('안내 확인 중')).toBeTruthy()
})
test('공항을 고르지 않아도 열린다', async () => { renderApp('/use', { selection: null }); expect(await screen.findByRole('heading', { level: 1, name: '공항 이용' })).toBeTruthy() })

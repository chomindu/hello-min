// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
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
  const { user } = renderApp('/use/security')
  await user.type(await screen.findByLabelText(/물건 이름/), '파워뱅크')
  expect(screen.getByRole('heading', { name: '보조배터리' })).toBeTruthy()
  expect(screen.getByText('기내: 조건부')).toBeTruthy(); expect(screen.getByText('위탁: 불가')).toBeTruthy(); expect(screen.getByText('일본 규정')).toBeTruthy()
  await user.click(screen.getByRole('radio', { name: '홍콩' })); expect(screen.getByText('홍콩 규정')).toBeTruthy(); expect(screen.queryByText('일본 규정')).toBeNull()
})
test('없는 물건은 추측하지 않는다', async () => {
  const { user } = renderApp('/use/security')
  await user.type(await screen.findByLabelText(/물건 이름/), '우주선')
  const box = within(screen.getByTestId('unknown-item'))
  expect(box.getByText('확인되지 않은 물건')).toBeTruthy(); expect(box.getByRole('link', { name: /공식 안내/ })).toBeTruthy()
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

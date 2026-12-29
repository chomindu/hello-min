// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react'
import { groupPrep, onlineItems } from '../packages/core/src/prep.ts'
import { content } from './fixtures/content.ts'
import { renderApp } from './render.tsx'

const THK = { airportId: 'THK', terminalId: 'T1', exitId: 'N' }
test('준비 목록은 시기 순서로 묶인다', () => {
  expect(groupPrep(content.prep, 'JP', 'outbound').map(g => [g.when, g.items.map(i => i.id)])).toEqual(
    [['month', ['jp.passport', 'jp.eta']], ['week', ['jp.web']], ['days3', ['jp.train']]])
})
test('돌아올 때 목록에는 한국 입국 항목이 들어간다', () => {
  expect(groupPrep(content.prep, 'JP', 'return').flatMap(g => g.items.map(i => i.id))).toEqual(['kr.health', 'jp.refund'])
})
test('한국을 떠나기 전에 할 일은 어느 나라로 가든 들어간다', () => {
  const leave = { ...content.prep[3], id: 'kr.leave', countryId: 'KR' as const }
  expect(groupPrep([leave], 'HK', 'outbound')[0].items).toEqual([leave])
})
test('온라인 신청을 지금 되는 것과 아직 안 되는 것으로 나눈다', () => {
  const r = onlineItems(content.prep, 'JP', 'outbound')
  expect([r.now.map(i => i.id), r.notYet.map(i => i.id)]).toEqual([['jp.web', 'jp.train'], ['jp.eta']])
})
test('필수 구분이 글로 보인다', async () => {
  renderApp('/prep/checklist')
  expect((await screen.findAllByText('꼭 해야 함')).length).toBe(1)
  expect(screen.getByText('해당하는 사람만: 무비자 여행자')).toBeTruthy(); expect(screen.getAllByText('하면 편함')).toHaveLength(2)
})
test('체크는 다시 열어도 남고 다른 나라 목록에는 영향이 없다', async () => {
  const store = new Map<string, string>()
  const first = renderApp('/prep/checklist', { store })
  await first.user.click(await screen.findByRole('checkbox', { name: '여권 확인' })); first.unmount()
  expect(JSON.parse(store.get('airport-guide:prep:JP:outbound')!)).toEqual(['jp.passport'])
  const again = renderApp('/prep/checklist', { store })
  await waitFor(() => expect(screen.getByRole('checkbox', { name: '여권 확인' }).getAttribute('aria-checked')).toBe('true')); again.unmount()
  renderApp('/prep/checklist', { store, selection: THK })
  expect((await screen.findByRole('checkbox', { name: '홍콩 여권 확인' })).getAttribute('aria-checked')).toBe('false')
})
test('망가진 저장 값이 있어도 열린다', async () => {
  renderApp('/prep/checklist', { store: new Map([['airport-guide:prep:JP:outbound', '{oops']]) }); expect(await screen.findByRole('checkbox', { name: '여권 확인' })).toBeTruthy()
})
test('온라인 신청은 정부 절차와 민간 예약으로 나뉜다', async () => {
  renderApp('/prep/online')
  expect(within(await screen.findByTestId('government')).getByText('온라인 입국 신고')).toBeTruthy()
  expect(within(screen.getByTestId('private')).getByText('특급열차 예약')).toBeTruthy()
})
test('시작하지 않은 제도에는 신청 버튼이 없다', async () => {
  renderApp('/prep/online'); const box = within(await screen.findByTestId('notyet'))
  expect(box.getByText('아직 신청할 수 없음')).toBeTruthy(); expect(box.queryByRole('link', { name: /신청/ })).toBeNull()
})
test('대상, 시기, 준비물, 비용, 결과물, 못 했을 때의 방법이 보인다', async () => {
  renderApp('/prep/online'); const box = within(await screen.findByTestId('government'))
  for (const t of ['대상: 모든 여행자', '신청 시작: 언제나', '마감: 확인 중', '준비물: 여권', '비용: 무료', '받는 것: QR', '못 했을 때: 종이로 낸다']) expect(box.getByText(t)).toBeTruthy()
  expect(box.getByRole('link', { name: /공식 신청/ }).getAttribute('href')).toBe('https://example.com/apply')
})
test('온라인 신청 화면에서 체크하면 준비 목록에도 체크된다', async () => {
  const store = new Map<string, string>(); const a = renderApp('/prep/online', { store })
  await a.user.click(await screen.findByRole('checkbox', { name: '온라인 입국 신고 끝냈어요' })); a.unmount()
  renderApp('/prep/checklist', { store }); await waitFor(() => expect(screen.getByRole('checkbox', { name: '온라인 입국 신고' }).getAttribute('aria-checked')).toBe('true'))
})
test('여행 준비에서 목록, 온라인 신청, 카드, 유심, 렌터카, 세금 환급으로 간다', async () => {
  renderApp('/prep'); await screen.findByRole('heading', { level: 1, name: '여행 준비' })
  const hrefs = screen.getAllByRole('link').map(l => l.getAttribute('href'))
  for (const h of ['/prep/checklist', '/prep/online', '/cards', '/howto?topic=sim', '/howto?topic=rental', '/howto?topic=taxrefund']) expect(hrefs).toContain(h)
})
test('긴급 연락처로 바로 열 수 있고, 비자에는 다시 확인 문구가 붙는다', async () => {
  const a = renderApp('/prep?topic=emergency'); expect(await screen.findByText('JP emergency 상황')).toBeTruthy(); a.unmount()
  renderApp('/prep?topic=visa'); expect(await screen.findByText('출발 전에 공식 안내를 다시 확인하세요')).toBeTruthy()
})
test('이용 방법 화면은 고른 나라의 설명을 보여준다', async () => {
  renderApp('/howto?topic=sim'); expect(await screen.findByText('유심·포켓 와이파이·로밍 이용 첫 단계')).toBeTruthy()
})

import { expect, test } from '@playwright/test'

test.beforeEach(({ context }) => context.addInitScript(() => {
  if (!localStorage.getItem('airport-guide:selection')) localStorage.setItem('airport-guide:selection', '{"airportId":"TST","terminalId":"T1","exitId":"N"}')
}))

test('저장이 끝나면 인터넷 없이 네 메뉴가 열린다', async ({ page, context }) => {
  await page.goto('/')
  await expect(page.getByText('오프라인에서도 볼 수 있음')).toBeVisible({ timeout: 20_000 })
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: /테스트공항/ })).toBeVisible()
  for (const [tab, title] of [['공항 이용', '공항 이용'], ['여행 준비', '여행 준비'], ['회화', '회화'], ['시설', '테스트공항 · 제1터미널']]) {
    await page.getByRole('navigation', { name: '주요 메뉴' }).getByRole('link', { name: tab }).click()
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  }
  // ? 뒤에 값이 붙은 주소를 바로 열어도 된다
  await page.goto('/facility/?category=exchange')
  await expect(page.getByRole('heading', { name: '시험은행 환전소' })).toBeVisible()
})

test('저장 도중 끊기면 완료 표시가 없다', async ({ page, context }) => {
  let blocked = 0
  await context.route('**/data/airports/*.json*', r => { if (r.request().serviceWorker()) { blocked++; return r.abort() } return r.continue() })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: /테스트공항/ })).toBeVisible()
  await page.waitForTimeout(5000)
  expect(blocked).toBeGreaterThan(0)
  await expect(page.getByText('오프라인에서도 볼 수 있음')).toHaveCount(0)
})

test('오프라인에서는 외부 링크에 안내가 붙는다', async ({ page, context }) => {
  await page.goto('/gates')
  await expect(page.getByRole('link', { name: '공항 공식 운항 조회' })).toBeVisible()
  await context.setOffline(true)
  await expect(page.getByRole('link', { name: /공항 공식 운항 조회 \(인터넷 연결 필요\)/ })).toBeVisible()
})

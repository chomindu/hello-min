import { expect, test } from '@playwright/test'

test.beforeEach(({ context }) => context.addInitScript(() => {
  if (!localStorage.getItem('airport-guide:selection')) localStorage.setItem('airport-guide:selection', '{"airportId":"TST","terminalId":"T1","exitId":"N"}')
}))

test('저장이 끝나면 인터넷 없이 모든 메뉴가 열린다', async ({ page, context }) => {
  await page.goto('/')
  await expect(page.getByText('오프라인에서도 볼 수 있음')).toBeVisible({ timeout: 20_000 })
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: '공항 도착 안내' })).toBeVisible()
  for (const [tab, title] of [['공항 이용', '공항 이용'], ['여행 준비', '여행 준비'], ['회화', '회화'], ['시설', '테스트공항 · 제1터미널'], ['홈', '공항 도착 안내']]) {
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
  await expect(page.getByText('테스트공항, 제1터미널')).toBeVisible()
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

test('기본 정보만 있는 공항도 고를 수 있고 인터넷 없이 다시 열린다', async ({ page, context }) => {
  await page.goto('/airport')
  await expect(page.getByText('오프라인에서도 볼 수 있음')).toBeVisible({ timeout: 20_000 })
  await page.goto('/pick')
  await page.getByRole('button', { name: '한국' }).click()
  await page.getByRole('button', { name: /기본공항/ }).click()
  await page.getByRole('navigation', { name: '주요 메뉴' }).getByRole('link', { name: '홈' }).click()
  await page.getByRole('navigation', { name: '한눈에 보기' }).getByRole('link', { name: '대중교통' }).click()
  await expect(page.getByRole('heading', { level: 1, name: '기본공항' })).toBeVisible()
  await expect(page.getByText('버스로 시내까지 간다')).toBeVisible()
  await context.setOffline(true); await page.reload()
  await expect(page.getByText('버스로 시내까지 간다')).toBeVisible()
})

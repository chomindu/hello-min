import { expect, test } from '@playwright/test'
import type { BrowserContext, Page } from '@playwright/test'

test.beforeEach(({ context }) => context.addInitScript(() => {
  if (!localStorage.getItem('airport-guide:selection')) localStorage.setItem('airport-guide:selection', '{"airportId":"TST","terminalId":"T1","exitId":"N"}')
}))

test('저장이 끝나면 인터넷 없이 모든 메뉴가 열린다', async ({ page, context }) => {
  await page.goto('/')
  await expect(page.getByText('오프라인에서도 볼 수 있음')).toBeVisible({ timeout: 20_000 })
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: '구루무' })).toBeVisible()
  for (const [tab, title] of [['공항 이용', '공항 이용'], ['여행 준비', '여행 준비'], ['회화', '회화'], ['시설', '테스트공항 · 제1터미널'], ['홈', '구루무']]) {
    await page.getByRole('navigation', { name: '주요 메뉴' }).getByRole('link', { name: tab }).click()
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  }
  // ? 뒤에 값이 붙은 주소를 바로 열어도 된다
  await page.goto('/facility/?category=exchange')
  await expect(page.getByRole('heading', { name: '시험은행 환전소' })).toBeVisible()
})

test('오프라인에서 저장한 주 교통편과 대체편을 다시 열고 정류장을 확인한다', async ({ page, context }) => {
  await page.goto('/transit/?q=종점')
  await expect(page.getByText('오프라인에서도 볼 수 있음')).toBeVisible({ timeout: 20_000 })
  await context.setOffline(true)
  await page.getByRole('button', { name: /교통편 비교/ }).click()
  const rows = page.getByTestId('comparison-row')
  await rows.first().getByText('주 교통편으로 저장').click()
  await rows.last().getByText('대체편으로 저장').click()
  await expect(page.getByText('대체편 저장 완료')).toBeVisible()
  await page.goto('/transit/')
  await expect(page.getByText(/주 교통편 · 시험공항선 급행/)).toBeVisible()
  await expect(page.getByText(/대체편 · 종점 리무진/)).toBeVisible()
  await page.getByRole('link', { name: /주 교통편 정류장/ }).click()
  await expect(page.getByRole('list', { name: '정류장' })).toContainText('종점역')
})

test('저장 도중 끊기면 완료 대신 실패를 알린다', async ({ page, context }) => {
  let blocked = 0
  await context.route('**/data/airports/*.json*', r => { if (r.request().serviceWorker()) { blocked++; return r.abort() } return r.continue() })
  await page.goto('/')
  await expect(page.getByText('테스트공항, 제1터미널')).toBeVisible()
  await expect(page.getByText('오프라인 저장을 끝내지 못함')).toBeVisible({ timeout: 20_000 })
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
  await page.getByRole('button', { name: '한국', exact: true }).click()
  await page.getByRole('button', { name: /기본공항/ }).click()
  await page.getByRole('navigation', { name: '주요 메뉴' }).getByRole('link', { name: '홈' }).click()
  await page.getByRole('navigation', { name: '한눈에 보기' }).getByRole('link', { name: '대중교통' }).click()
  await expect(page.getByRole('heading', { level: 1, name: '기본공항' })).toBeVisible()
  await expect(page.getByText('버스로 시내까지 간다')).toBeVisible()
  await context.setOffline(true); await page.reload()
  await expect(page.getByText('버스로 시내까지 간다')).toBeVisible()
})

/** sw.js 끝에 붙는 글자를 바꿔 새 버전이 배포된 것처럼 만든다. */
async function deployable(context: BrowserContext) {
  let version = 1
  await context.route('**/sw.js', async r => { const res = await r.fetch(); await r.fulfill({ response: res, body: `${await res.text()}\n// v${version}` }) })
  return () => { version++ }
}

test('업데이트 직후 옛 자료가 저장돼 있어도 새 메뉴에 내용이 나온다', async ({ page }) => {
  // 옛 서비스 워커가 새 메뉴를 모르는 옛 자료를 내주는 상황
  await page.route('**/data/content.json', async r => { const { diseases: _, version: __, ...old } = await (await r.fetch()).json(); await r.fulfill({ json: old }) })
  await page.goto('/prep/disease/')
  await expect(page.getByRole('heading', { level: 2, name: '지금 주의할 감염병' })).toBeVisible()
  await expect(page.getByText('새 자료를 아직 받지 못했습니다.')).toHaveCount(0)
})

const mark = (page: Page) => page.evaluate(() => { (window as { mark?: boolean }).mark = true })
const marked = (page: Page) => page.evaluate(() => Boolean((window as { mark?: boolean }).mark)).catch(() => true)
const update = (page: Page) => page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())?.update() })

test('첫 저장 때는 화면을 새로 열지 않는다', async ({ page }) => {
  await page.goto('/')
  await mark(page)
  await expect(page.getByText('오프라인에서도 볼 수 있음')).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(1000)
  expect(await marked(page)).toBe(true)
})

test('방금 연 화면은 새 버전으로 저절로 바뀐다', async ({ page, context }) => {
  const deploy = await deployable(context)
  await page.goto('/')
  await expect(page.getByText('오프라인에서도 볼 수 있음')).toBeVisible({ timeout: 20_000 })
  await page.reload()
  await mark(page)
  deploy(); await update(page)
  await expect.poll(() => marked(page), { timeout: 20_000 }).toBe(false)
  await expect(page.getByRole('heading', { level: 1, name: '구루무' })).toBeVisible()
})

test('적던 것은 지우지 않고 다음 화면으로 옮길 때 새 버전으로 바뀐다', async ({ page, context }) => {
  const deploy = await deployable(context)
  await page.goto('/arrive')
  await expect(page.getByText('오프라인에서도 볼 수 있음')).toBeVisible({ timeout: 20_000 })
  await page.getByLabel('로비로 나오는 시각').click()
  await page.keyboard.type('2330')
  await mark(page)
  deploy(); await update(page)
  await expect(page.getByRole('button', { name: '새 정보가 있습니다. 새로고침' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByLabel('로비로 나오는 시각')).toHaveValue('2330')
  expect(await marked(page)).toBe(true)
  await page.getByRole('navigation', { name: '주요 메뉴' }).getByRole('link', { name: '회화' }).click()
  await expect.poll(() => marked(page), { timeout: 20_000 }).toBe(false)
  await expect(page.getByRole('heading', { level: 1, name: '회화' })).toBeVisible()
  await expect(page.getByRole('button', { name: '새 정보가 있습니다. 새로고침' })).toHaveCount(0)
})

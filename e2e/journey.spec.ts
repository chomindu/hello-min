import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const pick = async (page: Page) => {
  await page.goto('/airport')
  await page.getByRole('button', { name: '일본' }).click()
  await page.getByRole('button', { name: /테스트공항/ }).click()
  await page.getByRole('button', { name: '제1터미널' }).click()
  await expect(page.getByRole('heading', { level: 1, name: '테스트공항 · 제1터미널' })).toBeVisible()
}
const tab = (page: Page, name: string) => page.getByRole('navigation', { name: '주요 메뉴' }).getByRole('link', { name }).click()

test('공항 선택 후 두 번 안에 환전 위치를 본다', async ({ page }) => {
  await pick(page)
  await page.getByRole('radio', { name: '북쪽 출구' }).or(page.getByRole('button', { name: '북쪽 출구' })).click()
  await page.getByRole('navigation', { name: '시설 찾기' }).getByRole('link', { name: '환전' }).click()
  await expect(page.getByRole('heading', { name: '시험은행 환전소' })).toBeVisible()
  await expect(page.getByText(/출구에서 오른쪽/).first()).toBeVisible()
})

test('홈에서 공항을 고르고, 안내를 본 뒤 한 번에 홈으로 돌아온다', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: '공항 도착 안내' })).toBeVisible()
  await page.getByRole('link', { name: '공항 고르기' }).click()
  await page.getByRole('button', { name: '일본' }).click()
  await page.getByRole('button', { name: /테스트공항/ }).click()
  await page.getByRole('button', { name: '제1터미널' }).click()
  await expect(page.getByText('테스트공항, 제1터미널')).toBeVisible()
  for (const [link, title] of [['환전', '환전'], ['대중교통', '대중교통'], ['긴급 연락처', '여행 준비'], ['공항 회화', '회화']]) {
    await page.getByRole('navigation', { name: '한눈에 보기' }).getByRole('link', { name: link }).click()
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    await tab(page, '홈')
    await expect(page.getByRole('heading', { level: 1, name: '공항 도착 안내' })).toBeVisible()
  }
})

test('목적지 검색에서 정류장 표까지 간다', async ({ page }) => {
  await pick(page)
  await page.getByRole('navigation', { name: '시설 찾기' }).getByRole('link', { name: '대중교통' }).click()
  await page.getByLabel(/목적지나 역 이름/).fill('종점')
  await page.getByRole('link', { name: '시험공항선 정류장 표 보기' }).click()
  await expect(page.getByRole('list', { name: '정류장' }).getByRole('listitem')).toHaveCount(3)
})

test('여행의 모든 단계에서 해당 화면으로 갈 수 있다', async ({ page }) => {
  await pick(page)
  // 스펙 5-23의 순서. [메뉴, 누를 링크, 나올 제목]
  const steps: [string, string, string | RegExp][] = [
    ['여행 준비', '오기 전 준비 목록', '준비 목록'], ['여행 준비', '온라인으로 미리 신청하기', /온라인/], ['여행 준비', '교통카드', /교통카드/],
    ['시설', '항공권 구매', /항공권 구매/], ['시설', '비행기 탑승구 찾기', /탑승구/], ['시설', '전체 시설', '전체 시설'], ['시설', '안내소', /안내소/], ['시설', '약국', /약국/],
    ['시설', '식당', /식당|음식/], ['시설', '대중교통', '대중교통'], ['시설', '렌터카', /렌터카/], ['시설', '문제가 생겼어요', '문제가 생겼어요'],
  ]
  for (const [menu, link, title] of steps) await test.step(`${menu} → ${link}`, async () => {
    await tab(page, menu)
    await page.getByRole('main').getByRole('link', { name: link, exact: true }).first().click()
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  })
  // 입국, 신고, 출국, 보안검색, 환승은 공항 이용 메뉴에서 펼쳐 본다
  await tab(page, '공항 이용')
  for (const topic of ['입국 순서', '입국 신고', '출국 순서', '출국 신고', '환승', '보안검색']) await page.getByRole('main').getByRole('button', { name: topic }).click()
  await expect(page.getByText('안내 확인 중')).toHaveCount(0)
  await page.getByRole('link', { name: '물건별 반입 여부 찾기' }).click()
  await expect(page.getByRole('heading', { level: 1, name: /보안검색/ })).toBeVisible()
  await tab(page, '회화')
  await expect(page.getByRole('heading', { level: 1, name: '회화' })).toBeVisible()
})

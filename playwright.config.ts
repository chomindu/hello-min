import { defineConfig } from '@playwright/test'

// 보통은 가짜 자료로 검사한다. E2E_REAL=1이면 실제 자료로 화면 넘침과 접근성만 검사한다.
// 두 경우 모두 apps/web/out을 새로 만든다. 가짜 자료로 검사한 뒤 실제 자료로 보려면 npm run build:preview를 다시 실행한다.
const real = Boolean(process.env.E2E_REAL)
export default defineConfig({
  testDir: 'e2e', testMatch: real ? /a11y/ : undefined, fullyParallel: true, workers: 4, retries: 0, reporter: 'line', timeout: 30_000,
  use: { baseURL: process.env.E2E_URL ?? 'http://localhost:4174', viewport: { width: 360, height: 740 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' },
  // E2E_URL이 있으면 이미 띄운 결과물을 검사한다
  webServer: process.env.E2E_URL ? undefined : { command: 'npm run build:preview && npx serve apps/web/out -l 4174', url: 'http://localhost:4174', timeout: 180_000, reuseExistingServer: false, env: real ? {} : { E2E_FIXTURE: '1' } },
})

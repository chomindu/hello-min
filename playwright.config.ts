import { defineConfig } from '@playwright/test'

// 가짜 자료로 만든 결과물을 검사한다. 실제 자료로 보려면 끝난 뒤 npm run build:preview를 다시 실행한다.
export default defineConfig({
  testDir: 'e2e', fullyParallel: true, workers: 4, retries: 0, reporter: 'line', timeout: 30_000,
  use: { baseURL: 'http://localhost:4174', viewport: { width: 360, height: 740 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' },
  webServer: { command: 'npm run build:preview && npx serve apps/web/out -l 4174', url: 'http://localhost:4174', timeout: 180_000, reuseExistingServer: false, env: { E2E_FIXTURE: '1' } },
})

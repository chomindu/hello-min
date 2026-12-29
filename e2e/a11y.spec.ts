import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const real = Boolean(process.env.E2E_REAL)
const selection = real ? { airportId: 'KIX', terminalId: 'T1', exitId: 'T1N' } : { airportId: 'TST', terminalId: 'T1', exitId: 'N' }
const PATHS = [
  '/', '/airport', '/pick', '/facilities', '/facility?category=exchange', '/facility?category=pharmacy', '/facility?category=card', '/food', '/info', '/gates', '/gates?q=12', '/transit', '/transit?q=난바',
  `/transit/route?id=${real ? 'nankai' : 'r1'}`, '/airlines', '/airlines?q=KE', '/use', '/use?topic=arrival', '/use/security', '/howto?topic=sim', '/trouble', '/trouble?topic=passport',
  '/prep', '/prep?topic=visa', '/prep/checklist', '/prep/online', '/cards', `/cards/detail?id=${real ? 'ICOCA' : 'ALPHA'}`, '/phrases', '/dialogue?id=exchange',
]

test.beforeEach(({ context }) => context.addInitScript(s => localStorage.setItem('airport-guide:selection', s), JSON.stringify(selection)))

for (const path of PATHS) test(`${path} 화면이 넘치지 않고 누구나 쓸 수 있다`, async ({ page }) => {
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('heading', { name: /^없는/ })).toHaveCount(0)
  // 접힌 설명까지 펼쳐서 본다
  for (const fold of await page.getByRole('main').locator('[aria-expanded="false"]').all()) if (await fold.isVisible()) await fold.click()

  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => `${v.id}: ${v.nodes[0].html.slice(0, 160)}`)).toEqual([])

  const small = await page.locator('a, button, input, [role=button], [role=radio], [role=checkbox], [role=tab]').evaluateAll(all => all
    .map(e => ({ r: e.getBoundingClientRect(), t: (e.getAttribute('aria-label') ?? e.textContent ?? '').slice(0, 40), on: e.checkVisibility() }))
    .filter(x => x.on && x.r.width > 0 && (x.r.width < 44 || x.r.height < 44)).map(x => `${x.t} ${Math.round(x.r.width)}×${Math.round(x.r.height)}`))
  expect(small).toEqual([])

  for (const size of ['100%', '200%']) {
    await page.evaluate(v => { document.documentElement.style.fontSize = v }, size)
    const over = await page.evaluate(() => {
      const width = document.documentElement.clientWidth
      return { by: document.documentElement.scrollWidth - width, who: [...document.querySelectorAll('main *')].filter(e => e.getBoundingClientRect().right > width + 1).slice(-3).map(e => e.textContent?.slice(0, 50)) }
    })
    expect(over, size).toEqual({ by: 0, who: [] })
  }
})

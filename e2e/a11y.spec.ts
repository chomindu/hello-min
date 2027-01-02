import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const real = Boolean(process.env.E2E_REAL)
const paths = ({ to, route, card, gate = '12' }: { to: string; route: string; card: string; gate?: string }) => [
  '/', '/use?tool=trip', '/use?stage=prepare', '/use?stage=departure', '/use?stage=arrival', '/use?stage=city', '/use?stage=return', '/use?stage=home',
  '/airport', '/pick', '/arrive', '/move', '/facilities', '/facilities?mode=area', '/facilities?mode=area&area=airside', '/facility?category=exchange', '/facility?category=pharmacy', '/facility?category=card', '/facility?category=taxi', '/food', '/info', '/gates', `/gates?q=${gate}`, '/transit', `/transit?q=${to}`,
  `/transit/route?id=${route}`, '/airlines', '/airlines?q=KE', '/use', '/use?tool=departureTime', '/use?topic=arrival', '/use/security', '/howto?topic=sim', '/trouble', '/trouble?topic=passport',
  '/prep', '/prep?topic=visa', '/prep/checklist', '/prep/carry', '/prep/disease', '/prep/online', '/cards', `/cards/detail?id=${card}`, '/phrases', '/dialogue?id=exchange',
]
// 상세가 있는 공항과, 기본 정보만 있는 공항
const AIRPORTS = real ? [
  { selection: { airportId: 'KIX', terminalId: 'T1', exitId: 'T1N' }, list: paths({ to: '난바', route: 'nankai', card: 'ICOCA' }) },
  { selection: { airportId: 'ICN', terminalId: 'T1', exitId: 'T1B' }, list: paths({ to: '홍대', route: 'arex', card: 'TMONEY', gate: '110' }) },
  { selection: { airportId: 'HKG', terminalId: 'T1', exitId: 'T1A' }, list: paths({ to: '침사추이', route: 'bus-A21', card: 'OCTOPUS', gate: '215' }) },
  { selection: { airportId: 'HND', terminalId: 'T3', exitId: 'T3A' }, list: paths({ to: '시나가와', route: 'keikyu-tokyo', card: 'PASMO-TOUR' }) },
  { selection: { airportId: 'NRT', terminalId: 'T1', exitId: 'T1N' }, list: paths({ to: '우에노', route: 'skyliner', card: 'PASMO' }) },
  { selection: { airportId: 'FUK', terminalId: 'INT', exitId: 'INTA' }, list: paths({ to: '하카타', route: 'subway-kuko', card: 'NIMOCA', gate: '55' }) },
  { selection: { airportId: 'GMP', terminalId: 'INT', exitId: 'INTA' }, list: [...paths({ to: '홍대', route: 'arex-seoul', card: 'TMONEY', gate: '34' }), '/gates?q=R1'] },
  { selection: { airportId: 'PUS', terminalId: 'INT', exitId: 'INTA' }, list: paths({ to: '해운대', route: 'limo-1', card: 'EZL', gate: '3' }) },
  { selection: { airportId: 'CJU', terminalId: null, exitId: null }, list: ['/', '/airport', '/pick', '/transit', '/facilities', '/facilities?mode=area', '/facilities?mode=area&area=airside', '/use', '/prep', '/cards'] },
] : [{ selection: { airportId: 'TST', terminalId: 'T1', exitId: 'N' }, list: paths({ to: '난바', route: 'r1', card: 'ALPHA' }) }]

for (const { selection, list } of AIRPORTS) for (const path of list) test(`${selection.airportId} ${path} 화면이 넘치지 않고 누구나 쓸 수 있다`, async ({ page, context }) => {
  await context.addInitScript(s => localStorage.setItem('airport-guide:selection', s), JSON.stringify(selection))
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('heading', { name: /^없는/ })).toHaveCount(0)
  if (real && path === '/trouble' && selection.airportId === 'NRT') {
    const choose = (name: string) => page.getByRole('radio', { name, exact: true }).click()
    await choose('터미널 착오')
    await choose('보안검색 전 일반구역')
    await choose('제3터미널')
    await choose('T3 → T1')
    await expect(page.getByText(/3번 승차장에서 T2를 거쳐/)).toBeVisible()
    await choose('보안검색 후 또는 잘 모르겠어요')
    await expect(page.getByRole('radiogroup', { name: '이동 방향' })).toHaveCount(0)
  }
  if (real && path === '/airlines') {
    await page.getByRole('button', { name: /체크인 후 보안검색대까지/ }).click()
    if (!['ICN', 'HKG'].includes(selection.airportId)) {
      await expect(page.getByRole('link', { name: /공식 출발 안내 확인/ })).toBeVisible()
    }
  }
  if (real && selection.airportId === 'ICN' && path === '/gates?q=110') {
    await page.getByLabel('체크인 카운터 구역').fill('A')
    await expect(page.getByText(/두 구간 합계 약 32분/)).toBeVisible()
    await page.getByRole('button', { name: /탑승구로 출발할 시각 계산/ }).click()
    await page.getByLabel('항공편 출발 날짜').fill('2027-01-02')
    await page.getByLabel('항공편 출발 시각').fill('00:20')
    await page.getByLabel(/탑승구 도착 기준/).fill('30')
    await page.getByLabel(/대기와 여유/).fill('10')
    await page.getByRole('button', { name: /2번 출국장.*16분 적용/ }).click()
    await expect(page.getByText(/이동 시작 목표 2027-01-01 23:24/)).toBeVisible()
    await page.getByLabel('탑승구 번호').fill('250')
    await expect(page.getByText(/이동 시작 목표 2027/)).toHaveCount(0)
    await expect(page.getByLabel('체크인 카운터 구역')).toHaveValue('')
    await expect(page.getByText(/두 구간 합계/)).toHaveCount(0)
  }
  if (real && ['GMP', 'PUS'].includes(selection.airportId) && path.startsWith('/gates?q=')) {
    const number = path === '/gates?q=R1' ? 'R1–R2' : selection.airportId === 'GMP' ? 34 : 3
    await expect(page.getByRole('heading', { name: `국제선 청사 ${number}번 (국제선)` })).toBeVisible()
  }
  if (real && selection.airportId === 'ICN' && ['/airlines?q=KE', '/use?stage=departure', '/gates'].includes(path)) {
    const name = path === '/gates' ? '공항 공식 운항 조회' : '공식 출발 시간표에서 카운터 확인'
    await expect(page.getByRole('link', { name })).toHaveAttribute('href', 'https://www.airport.kr/ap_ko/869/subview.do')
  }
  if (real && path === '/use?stage=city' && selection.airportId === 'FUK') {
    await page.getByRole('button', { name: /내 상황에 맞는 안내/ }).click()
    for (const label of ['아이와 함께 이동해요', '계단을 피하거나 이동 지원이 필요해요', '큰 짐이 있어요', '심야·새벽에 이동해요']) {
      await page.getByRole('checkbox', { name: label }).click()
    }
    await expect(page.getByRole('link', { name: '막차와 대체편 확인' })).toBeVisible()
  }
  if (real && path === '/move') {
    const facilities = page.getByRole('link', { name: /도착 후 .*시설 보기/ })
    await expect(facilities).toHaveAttribute('href', /facilities\/?\?terminal=/)
    const destination = (await facilities.innerText()).replace(/^도착 후 | 시설 보기$/g, '')
    await facilities.click()
    await expect(page.getByRole('radio', { name: destination, exact: true })).toHaveAttribute('aria-checked', 'true')
    await page.goto(path)
    await expect(facilities).toBeVisible()
  }
  if (real && selection.airportId === 'NRT' && path === '/move') {
    await page.getByRole('radio', { name: 'T2 → T3' }).click()
    await expect(page.getByText(/도보|연결 통로/).filter({ hasText: '2층 출발 로비' })).toBeVisible()
    await page.getByRole('radio', { name: 'T3 → T1' }).click()
    await expect(page.getByText(/3번 승차장에서 T2를 거쳐/)).toBeVisible()
  }
  if (real && selection.airportId === 'HND' && path === '/move') {
    await page.getByRole('radio', { name: 'T3 → T2' }).click()
    await expect(page.getByText(/제1터미널에서 내리지/)).toBeVisible()
    await expect(page.getByText(/버스 탑승 약 10분/)).toBeVisible()
    await page.getByRole('radio', { name: 'T1 → T3' }).click()
    await expect(page.getByText(/막차 다음 날 01:32/)).toBeVisible()
    await expect(page.getByRole('link', { name: /출발 터미널 공항 안내소/ })).toHaveAttribute('href', /terminal=T1/)
  }
  if (real && selection.airportId === 'FUK' && path === '/move') {
    await expect(page.getByText(/5번 승차장/)).toBeVisible()
    await page.getByRole('radio', { name: '지하철역 → 국제선' }).click()
    await page.getByRole('checkbox', { name: '엘리베이터 경로 보기' }).click()
    await expect(page.getByText(/남 엘리베이터/)).toBeVisible()
    await expect(page.getByRole('link', { name: /출발 터미널 공항 안내소/ })).toHaveAttribute('href', /terminal=DOM/)
  }
  if (real && selection.airportId === 'FUK' && path === '/transit?q=하카타') {
    const bus = page.getByTestId('route-bus-hearts')
    await expect(bus).toContainText('어른 600엔 · 어린이 300엔')
    await expect(bus).toContainText('첫차 09:00, 막차 19:45')
    const metro = page.getByTestId('route-subway-kuko')
    await expect(metro).toContainText('어른 260엔 · 어린이 130엔')
    await expect(metro).toContainText('5번 승차장에서 무료 셔틀버스')
    await expect(metro).toContainText('국내선 여객터미널 기준 첫차 05:43, 막차 00:00')
  }
  if (real && path === '/transit?q=난바') {
    await page.getByRole('button', { name: /교통편 비교/ }).click()
    await page.getByTestId('comparison-row').first().getByRole('button', { name: /입력/ }).click()
    await page.getByLabel(/도보\(분\)/).fill('8')
    await page.getByRole('radio', { name: '적게 걷기' }).click()
    await expect(page.getByTestId('comparison-row').first()).toContainText('도보 8분')
  }
  if (path === '/use?tool=departureTime') {
    await page.getByLabel('비행기 출발 시각').fill('0230')
    await page.getByLabel('공항에서 필요한 시간(분)').fill('150')
    await page.getByLabel('공항까지 이동 시간(분)').fill('45')
    await expect(page.getByText('숙소 출발 전날 23:15')).toBeVisible()
    await expect(page.getByText('공항 도착 당일 00:00')).toBeVisible()
  }
  if (path === '/arrive') {
    await page.getByLabel('로비로 나오는 시각').fill('2310')
    await page.getByLabel('가려는 곳').fill('중앙역')
    await page.getByRole('button', { name: '계획 저장', exact: true }).click()
    await expect(page.getByText('계획을 저장했습니다.')).toBeVisible()
    await page.reload()
    await page.getByRole('button', { name: '저장한 계획 불러오기' }).click()
    await expect(page.getByLabel('가려는 곳')).toHaveValue('중앙역')
    await expect(page.getByText('23:10 기준')).toBeVisible()
  }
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

if (real) test('왕복 여행을 저장한 뒤 인천·하네다·나리타·김포로 자동 전환한다', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: '나의 여행 만들기' }).click()
  for (const [label, airport, terminal] of [
    ['가는 편 출발', 'ICN', '제1여객터미널'], ['가는 편 도착', 'HND', '제3터미널'],
    ['오는 편 출발', 'NRT', '제2터미널'], ['오는 편 도착', 'GMP', '국제선 청사'],
  ]) {
    await page.getByRole('radiogroup', { name: label + ' 공항' }).getByRole('radio', { name: new RegExp(airport) }).click()
    await page.getByRole('radiogroup', { name: label + ' 터미널' }).getByRole('radio', { name: new RegExp(terminal) }).click()
  }
  await page.getByLabel('가는 편 출발 날짜').fill('2027-05-03')
  await page.getByLabel('오는 편 출발 날짜').fill('2027-05-06')
  await page.getByLabel('오는 편 편명').fill('ke123')
  await page.getByLabel('오는 편 출발 시각').fill('00:20')
  await page.getByLabel('오는 편 체크인 마감(출발 전 분)').fill('60')
  await page.getByLabel('가는 편 도착 후 목적지').fill('시나가와')
  await expect(page.getByText(/여행지 도착 공항과 귀국편 출발 공항이 다릅니다/)).toBeVisible()
  await page.getByRole('button', { name: '여행 저장' }).click()
  await expect(page.getByText(/가는 편.*인천국제공항.*하네다공항/)).toBeVisible()
  // 홈으로 옮기는 중에 새로고침하면 편집 화면이 다시 열린다.
  await page.waitForURL(url => url.pathname === '/')
  await page.reload()
  for (const [step, place] of [
    ['한국 출국', '인천국제공항 · 제1여객터미널'], ['다음 단계 · 여행지 입국', '하네다공항 · 제3터미널'],
    ['다음 단계 · 시내 이동', '하네다공항 · 제3터미널'], ['다음 단계 · 귀국편 탑승', '나리타국제공항 · 제2터미널'],
    ['다음 단계 · 한국 도착', '김포국제공항 · 국제선 청사'],
  ]) {
    await page.getByRole('link', { name: step, exact: true }).click()
    await expect(page.getByText(place)).toBeVisible()
    if (step.endsWith('귀국편 탑승')) await expect(page.getByText(/체크인 마감.*2027-05-05 23:20/)).toBeVisible()
    if (step.endsWith('시내 이동')) await expect(page.getByRole('link', { name: '시나가와 교통편 찾기' })).toBeVisible()
  }
})

if (real) test('환승을 확인하고 수하물 도움말에서 돌아와 접수를 마친다', async ({ page, context }) => {
  await context.addInitScript(() => localStorage.setItem('airport-guide:selection', JSON.stringify({ airportId: 'HND', terminalId: 'T3', exitId: 'T3A' })))
  await page.goto('/use?stage=arrival')
  const radio = (name: string) => page.getByRole('radio', { name, exact: true })
  const onward = page.getByRole('link', { name: '다음 단계 · 시내 이동' })
  await radio('환승해요').click()
  await expect(onward).toHaveCount(0)
  await expect(page.getByRole('link', { name: '환승 안내소 찾기' })).toBeVisible()
  await radio('입국해요').click()
  await radio('짐이 없거나 파손됐어요').click()
  await page.getByRole('link', { name: '짐이 안 나와요' }).click()
  await expect(page.getByRole('heading', { name: '문제가 생겼어요' })).toBeVisible()
  await page.getByRole('button', { name: '이전 화면으로' }).click()
  await expect(radio('짐이 없거나 파손됐어요')).toBeChecked()
  await expect(onward).toHaveCount(0)
  await page.getByRole('button', { name: '접수를 마쳤어요' }).click()
  await expect(onward).toBeVisible()
})

if (real) test('항공편 조회 결과와 공식 사이트 전환', async ({ page }) => {
  await page.route('**/api/flights/**', route => route.fulfill({ json: {
    checkedAt: new Date().toISOString(), rows: [{ flight: 'KE123', scheduled: '10:05', updated: '10:25', status: '지연' }],
  }}))
  await page.goto('/')
  await page.getByRole('link', { name: '항공편 출발·도착 조회' }).click()
  await page.getByLabel('편명', { exact: true }).fill('ke 123')
  await page.getByRole('button', { name: '운항 정보 조회' }).click()
  await expect(page.getByText(/10:05.*10:25/)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole('radio', { name: '일본' }).click()
  await page.getByRole('radio', { name: /HND/ }).click()
  await expect(page.getByText(/10:05.*10:25/)).toHaveCount(0)
  await expect(page.getByRole('link', { name: /공식 전광판 보기/ })).toBeVisible()
})

if (real) test('운항 변경 알림은 동의한 동안만 갱신한다', async ({ page }) => {
  let count = 0
  const start = Date.parse('2027-01-02T03:00:00Z')
  await page.clock.install({ time: new Date(start) })
  await page.route('**/api/flights/**', route => {
    count++
    return route.fulfill({ json: {
      checkedAt: new Date(start + (count - 1) * 120000).toISOString(),
      rows: [{flight:'KE123', city:'도쿄', scheduled:'13:00', gate:count === 1 ? '12' : '30'}],
    } })
  })
  await page.goto('/use/?tool=flights')
  await page.getByLabel('편명', { exact:true }).fill('KE123')
  await page.getByRole('button',{name:'운항 정보 조회'}).click()
  const watch = page.getByRole('checkbox',{name:/변경 알림/})
  await expect(watch).not.toBeChecked()
  await watch.click()
  await expect(watch).toBeChecked()
  await page.clock.fastForward(121000)
  await expect(page.getByText('탑승구 12 → 30')).toBeVisible()
  await watch.click()
  await expect(watch).not.toBeChecked()
  await page.clock.fastForward(121000)
  await expect(page.getByText(/조회 후 2분/)).toBeVisible()
  expect(count).toBe(2)
})

if (real) test('여행 대시보드에서 체크한 뒤 출국 안내를 보고 홈으로 돌아온다', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-01T02:30:00Z'))
  await page.addInitScript(() => {
    if (localStorage.getItem('airport-guide:trip:v1')) return
    const home = { airport:'ICN', terminal:'T1' }
    const away = { airport:'HKG', terminal:'T1' }
    localStorage.setItem('airport-guide:trip:v1', JSON.stringify({
      outbound:{ from:home, to:away, date:'2027-01-01', time:'12:00', airline:'', flightNo:'KE123' },
      inbound:{ from:away, to:home, date:'2027-01-04', airline:'' },
    }))
  })
  await page.goto('/')
  await expect(page.getByText('출발 예정까지 30분')).toBeVisible()
  const check = page.getByRole('checkbox',{name:'여권·탑승권 확인'})
  await check.click()
  await expect(check).toBeChecked()
  await expect(page.getByText(/준비 확인 1.*기기에 저장됨/)).toBeVisible()
  await page.reload()
  await expect(check).toBeChecked()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole('link',{name:'한국 출국 안내 열기'}).click()
  await expect(page.getByText(/여행 순서 2/)).toBeVisible()
  await page.getByRole('link',{name:'홈',exact:true}).click()
  await expect(check).toBeChecked()
})

if (real) test('공항 안 길찾기에서 출국장 도보 시간과 계산기를 연결한다', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('airport-guide:selection',JSON.stringify({airportId:'ICN',terminalId:'T1',exitId:'T1A'})))
  await page.goto('/')
  await page.getByRole('link',{name:'공항 안 길찾기'}).click()
  await page.getByLabel('탑승구 번호').fill('110')
  await expect(page.getByText(/걸어서 약 16분/)).toBeVisible()
  await page.getByText('탑승구로 출발할 시각 계산').click()
  await expect(page.getByLabel('남은 이동 시간(분)')).toBeVisible()
  await page.getByRole('radio',{name:'출국심사 후'}).click()
  await page.getByRole('radio',{name:'다른 터미널로 이동'}).click()
  await expect(page.getByText(/일반구역 셔틀을 이용하기 전에/)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

if (real) test('휠체어 선택이 후쿠오카 길찾기와 대여 시설에 반영된다', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('airport-guide:selection', JSON.stringify({airportId:'FUK', terminalId:'INT', exitId:'INTA'})))
  await page.goto('/')
  await page.getByRole('button',{name:/내 상황에 맞는 안내/}).click()
  await page.getByRole('checkbox',{name:'휠체어를 이용해요'}).click()
  await page.getByRole('link',{name:'공항 안 길찾기'}).click()
  await page.getByRole('radio',{name:'다른 터미널로 이동'}).click()
  await expect(page.getByRole('checkbox',{name:'엘리베이터 경로 보기'})).toBeChecked()
  await page.getByRole('radio',{name:'편의시설 찾기'}).click()
  await page.getByRole('checkbox',{name:'맞춤 시설만 보기'}).click()
  await expect(page.getByRole('heading',{name:/휠체어 대여/})).toHaveCount(2)
  await page.getByRole('radio',{name:'출국심사 후'}).click()
  await expect(page.getByRole('heading',{name:/휠체어 대여/})).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

if (real) test('홍콩 막차 회화를 오프라인에서 크게 보여 준다', async ({ page, context }) => {
  await context.addInitScript(() => {
    localStorage.setItem('airport-guide:selection', JSON.stringify({ airportId: 'HKG', terminalId: 'T1', exitId: 'T1A' }))
    Object.defineProperty(window, 'speechSynthesis', { value: undefined })
  })
  await page.goto('/trouble?issue=lasttrain')
  await page.getByRole('link', { name: /현지어로 도움 요청/ }).click()
  await expect(page.getByText('막차를 놓쳤어요', { exact: true })).toBeVisible()
  await context.setOffline(true)
  await expect(page.getByText(/오프라인에서도 문장을/)).toBeVisible()
  await page.getByRole('button', { name: /막차를 놓쳤어요.*광둥어로 크게 보기/ }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('我趕唔切尾班車')).toBeVisible()
  expect(await dialog.evaluate(d => d.scrollWidth <= d.clientWidth)).toBeTruthy()
})

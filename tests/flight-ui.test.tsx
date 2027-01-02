// @vitest-environment jsdom
import { buildData, readAll } from '../scripts/build-data.ts'
import { renderApp, NOON } from './render.tsx'
const { content } = buildData(readAll(),'public')
afterEach(() => vi.unstubAllGlobals())
it('나라별 공항과 전광판 범용 항목을 표시한다', async () => {
  const app = renderApp('/use?tool=flights&board=1', { content, selection:null, platform:{flightOrigin:''} })
  expect(await app.findByLabelText('나라')).toBeTruthy()
  await app.user.click(app.getByRole('radio', { name: '전체 항공편' }))
  expect(app.getByText(/오늘 전체 출발 항공편/)).toBeTruthy()
  expect(app.getByText(/터미널·탑승구·수하물 벨트/)).toBeTruthy()
  expect(app.getByText(/전체 전광판 API 연결 전/)).toBeTruthy()
})

it('홈에서 열면 인천·김포·김해는 편명 검색, 앱에서 조회할 수 없는 공항은 공식 전광판이 먼저 나온다', async () => {
  const app = renderApp('/', { content, selection:null, platform:{flightOrigin:''} })
  await app.user.click(await app.findByText('항공편 출발·도착 조회'))
  const chosen = (name: string) => app.getByRole('radio', { name }).getAttribute('aria-checked')
  for (const code of ['ICN', 'GMP', 'PUS']) {
    await app.user.click(await app.findByRole('radio', { name: new RegExp(code) }))
    expect(chosen('편명 검색'), code).toBe('true')
    expect(app.getByLabelText('편명'), code).toBeTruthy()
    expect(app.queryByText(/API 연결 전/), code).toBeNull()
  }
  await app.user.click(app.getByRole('radio', { name: '일본' }))
  expect(chosen('전체 항공편')).toBe('true')
  expect(app.getByText(/공식 전광판 보기/)).toBeTruthy()
  await app.user.click(app.getByRole('radio', { name: '한국' }))
  expect(chosen('편명 검색')).toBe('true')
  await app.user.click(app.getByRole('radio', { name: '전체 항공편' }))
  await app.user.click(app.getByRole('radio', { name: /GMP/ }))
  expect(chosen('전체 항공편')).toBe('true')
})

it('공항 선택 없이 홈에서 편명을 검색하고 조건 변경 시 옛 결과를 숨긴다', async () => {
  const fn = vi.fn(async (_url: string) => Response.json({ checkedAt: NOON.toISOString(), rows: [{ flight: 'KE123', scheduled: '09:10', status: '결항' }] }))
  vi.stubGlobal('fetch',fn)
  const app = renderApp('/', { content, selection:null, platform:{flightOrigin:''} })
  await app.user.click(await app.findByText('항공편 출발·도착 조회'))
  await app.user.type(await app.findByLabelText('편명'), 'ke 123')
  await app.user.click(app.getByText('운항 정보 조회'))
  expect(await app.findByText(/결항/)).toBeTruthy()
  expect(fn.mock.calls[0][0]).toContain('flight=KE123')
  await app.user.click(app.getByText('도착'))
  expect(app.queryByText(/결항/)).toBeNull()
})

it('날짜를 타이핑하지 않고 내일 도착편을 찾을 수 있다', async () => {
  const app = renderApp('/use?tool=flights', { content, selection:null, platform:{flightOrigin:''} })
  await app.user.click(await app.findByRole('radio', { name: '편명 검색' }))
  await app.user.click(await app.findByText('도착'))
  await app.user.click(app.getByText('내일'))
  expect((app.getByLabelText('공항 현지 날짜') as HTMLInputElement).value).toBe('2026-12-30')
})

it('저장된 귀국편에서 도착을 누르면 도착 공항과 다음 날 날짜가 선택된다', async () => {
  const home = { airport:'ICN',terminal:'T1' }
  const abroad = { airport:'HND',terminal:'T3' }
  const trip = JSON.stringify({
    outbound:{from:home,to:abroad,date:'2026-12-25',airline:''},
    inbound:{from:abroad,to:home,date:'2026-12-29',airline:'',flightNo:'KE123',arrivalDate:'2026-12-30'},
  })
  const store = new Map([['airport-guide:trip:v1',trip]])
  const app = renderApp('/', { content, selection:null, store, platform:{ flightOrigin:'', useOnline:()=>false } })
  await app.user.click(await app.findByText('오는 편 운항 조회'))
  await app.user.click(await app.findByText('도착'))
  expect(app.getByRole('radio',{name:/ICN/}).getAttribute('aria-checked')).toBe('true')
  expect((app.getByLabelText('공항 현지 날짜') as HTMLInputElement).value).toBe('2026-12-30')
  expect((app.getByLabelText('편명') as HTMLInputElement).value).toBe('KE123')
  expect(app.queryByText('운항 정보 조회')).toBeNull()
  expect(store.get('airport-guide:trip:v1')).toBe(trip)
})

it('동의 후 같은 편의 변경을 안내하고 편명을 수정하면 알림을 해제한다', async () => {
  let calls = 0
  vi.stubGlobal('fetch',async () => {
    calls++
    return Response.json({checkedAt:new Date(NOON.getTime() - (calls === 1 ? 90000 : 0)).toISOString(),
      rows:[{flight:'KE123',scheduled:'12:30',city:'도쿄',gate:calls === 1 ? '12' : '22',status:'정상'}]})
  })
  const app = renderApp('/use?tool=flights', { content, selection:null, platform:{flightOrigin:''} })
  await app.user.click(await app.findByRole('radio', { name: '편명 검색' }))
  await app.user.type(await app.findByLabelText('편명'),'KE123')
  await app.user.click(app.getByText('운항 정보 조회'))
  const toggle = await app.findByRole('checkbox',{name:/변경 알림/})
  expect(toggle.getAttribute('aria-checked')).toBe('false')
  await app.user.click(toggle)
  await app.user.click(app.getByText('다시 조회'))
  expect(await app.findByText(/탑승구 12 → 22/)).toBeTruthy()
  expect(app.getByText(/출발 예정까지 30분/)).toBeTruthy()
  await app.user.clear(app.getByLabelText('편명'))
  expect(app.queryByRole('checkbox',{name:/변경 알림/})).toBeNull()
})

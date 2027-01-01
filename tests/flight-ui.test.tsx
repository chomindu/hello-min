// @vitest-environment jsdom
import { buildData, readAll } from '../scripts/build-data.ts'
import { renderApp, NOON } from './render.tsx'
const { content } = buildData(readAll(),'public')
afterEach(() => vi.unstubAllGlobals())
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

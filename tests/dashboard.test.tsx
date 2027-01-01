// @vitest-environment jsdom
import { buildData, readAll } from '../scripts/build-data.ts'
import { renderApp } from './render.tsx'
import { recommend } from '../packages/core/src/dashboard.ts'
import { TRIP_KEY } from '../packages/core/src/trip.ts'
const { content } = buildData(readAll(),'public')
const home = { airport:'ICN', terminal:'T1' }
const away = { airport:'HKG', terminal:'T1' }
const trip = {
  outbound:{ from:home,to:away,date:'2027-01-01',time:'12:00',arrivalDate:'2027-01-01',arrivalTime:'15:00',airline:'',flightNo:'KE123' },
  inbound:{ from:away,to:home,date:'2027-01-04',time:'00:20',checkinLead:'60',arrivalDate:'2027-01-04',arrivalTime:'05:00',airline:'' },
}
const store = () => new Map([[TRIP_KEY,JSON.stringify(trip)]])
it('현지 날짜와 전날 마감 기준으로 추천하고 도착 완료를 단정하지 않는다', () => {
  const at = (time:string) => recommend(trip,content.airports,new Date(time+'Z')).stage
  expect(at('2026-12-30T03:00')).toBe('prepare')
  expect(at('2027-01-01T02:00')).toBe('departure')
  expect(at('2027-01-01T04:00')).toBe('arrival')
  expect(at('2027-01-02T03:00')).toBe('city')
  expect(at('2027-01-03T15:25')).toBe('return')
  expect(at('2027-01-03T17:00')).toBe('home')
  expect(at('2027-01-05T03:00')).toBe('finished')
})
it('오프라인에서도 출발까지 남은 시간과 체크리스트를 제공한다', async () => {
  const app = renderApp('/',{content,store:store(),selection:null,now:new Date('2027-01-01T02:30Z'),platform:{useOnline:()=>false}})
  expect(await app.findByText(/출발 예정까지 30분/)).toBeTruthy()
  await app.user.click(app.getByRole('checkbox',{name:'여권·탑승권 확인'}))
  expect(app.getByText(/준비 확인 1\/3/)).toBeTruthy()
  expect(app.getByText(/오프라인 · 저장한 일정/)).toBeTruthy()
})
it('저장한 편을 조회한 뒤 홈에서 결항 안내를 우선한다', async () => {
  const now = new Date('2027-01-01T02:30Z')
  vi.stubGlobal('fetch',async () => Response.json({checkedAt:now.toISOString(),rows:[{flight:'KE123',scheduled:'12:00',status:'결항',gate:'22'}]}))
  const app = renderApp('/',{content,store:store(),selection:null,now,platform:{flightOrigin:''}})
  await app.user.click(await app.findByText('가는 편 운항 조회'))
  await app.user.click(await app.findByText('운항 정보 조회'))
  await app.findByText('결항')
  await app.user.click(app.getAllByRole('link',{name:'홈'})[0])
  expect(await app.findByText(/결항 · 대체편/)).toBeTruthy()
  expect(app.queryByText(/출발 예정까지/)).toBeNull()
})
afterEach(()=>vi.unstubAllGlobals())

it('예정 시각 이후에도 최근 조회한 출발 지연을 우선한다', async () => {
  const now = new Date('2027-01-01T03:15Z')
  vi.stubGlobal('fetch',async () => Response.json({checkedAt:now.toISOString(),rows:[{flight:'KE123',scheduled:'12:00',status:'지연',updated:'13:10'}]}))
  const app = renderApp('/',{content,store:store(),selection:null,now,platform:{flightOrigin:''}})
  await app.user.click(await app.findByText('가는 편 운항 조회'))
  await app.user.click(await app.findByText('운항 정보 조회'))
  await app.findByText('지연')
  await app.user.click(app.getByRole('link',{name:'홈'}))
  expect(await app.findByText('지금 추천 · 한국 출국')).toBeTruthy()
  expect(app.getByText(/지연.*예상 13:10/)).toBeTruthy()
})
it('귀국 당일이라도 가는 편의 도착 예정 전이면 입국 안내를 유지한다', () => {
  const inbound = {...trip.inbound,date:'2027-01-01',time:'22:30'}
  expect(recommend({...trip,inbound},content.airports,new Date('2027-01-01T04:00Z')).stage).toBe('arrival')
})

it('앱을 다시 열면 기기에 저장한 진행 상태를 복원하고 여행 변경 시 지운다', async () => {
  const opts = {content,store:store(),selection:null,now:new Date('2027-01-01T02:30Z')}
  const app = renderApp('/',opts)
  await app.user.click(await app.findByRole('checkbox',{name:'여권·탑승권 확인'}))
  await app.user.click(app.getByRole('checkbox',{name:'전광판에서 탑승구 확인'}))
  app.unmount()
  const restored = renderApp('/',opts)
  expect(await restored.findByText(/준비 확인 2\/3/)).toBeTruthy()
  await restored.user.click(restored.getByText('여행 수정'))
  await restored.user.type(await restored.findByLabelText('가는 편 도착 후 목적지'),'홍콩')
  await restored.user.click(restored.getByText('여행 저장'))
  expect(await restored.findByText(/준비 확인 0\/3/)).toBeTruthy()
})
it('저장 실패 시 화면 체크는 유지하고 재시도를 제공한다', async () => {
  const saved = store()
  const set = vi.fn(async (k:string,v:string)=>{saved.set(k,v)}).mockRejectedValueOnce(Error())
  const app = renderApp('/',{content,selection:null,now:new Date('2027-01-01T02:30Z'),
    platform:{planStorage:{get:async k=>saved.get(k)??null,set}}})
  await app.user.click(await app.findByRole('checkbox',{name:'여권·탑승권 확인'}))
  await app.user.click(await app.findByText('진행 상태 다시 저장'))
  expect(await app.findByText(/준비 확인 1\/3 · 기기에 저장됨/)).toBeTruthy()
})

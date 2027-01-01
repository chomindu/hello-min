// @vitest-environment jsdom
import { buildData, readAll } from '../scripts/build-data.ts'
import { renderApp } from './render.tsx'
const { content, details } = buildData(readAll(),'public')
const detail = details.find(d=>d.airportId==='ICN')!
const open = () => renderApp('/use?tool=indoor',{content,detail,selection:{airportId:'ICN',terminalId:'T1',exitId:'T1A'}})
it('인천 110번의 검증된 도보 시간과 계산기를 연결하고 다른 터미널 경로는 보류한다', async () => {
  const app = open()
  await app.user.click(await app.findByText('탑승구로 이동'))
  const input = app.getByLabelText('탑승구 번호')
  await app.user.type(input,'110')
  expect(app.getByText(/걸어서 약 16분/)).toBeTruthy()
  expect(app.getByText('탑승구로 출발할 시각 계산')).toBeTruthy()
  await app.user.clear(input)
  await app.user.type(input,'230')
  expect(app.getByText(/선택한 터미널과 다릅니다/)).toBeTruthy()
  expect(app.queryByText('탑승구로 출발할 시각 계산')).toBeNull()
})
it('심사 후에는 일반구역 셔틀과 로비 시설을 경로로 제시하지 않는다', async () => {
  const app = open()
  await app.user.click(await app.findByText('편의시설 찾기'))
  await app.user.type(app.getByLabelText('시설 이름 또는 종류'),'SK렌터카')
  expect(app.getByText('SK렌터카')).toBeTruthy()
  await app.user.click(app.getByText('출국심사 후'))
  expect(app.queryByText('SK렌터카')).toBeNull()
  await app.user.click(app.getByText('다른 터미널로 이동'))
  expect(app.getByText(/일반구역 셔틀을 이용하기 전에/)).toBeTruthy()
  expect(app.queryByRole('radiogroup',{name:'이동 방향'})).toBeNull()
})
it('공항을 선택하지 않았으면 선택 안내를 제공한다', async () => {
  const app = renderApp('/',{content,selection:null})
  await app.user.click(await app.findByText('공항 안 길찾기'))
  expect(await app.findByText('현재 공항과 터미널 선택')).toBeTruthy()
})

it('출국심사를 마친 인천 1터미널에서도 탑승동 셔틀을 확인할 수 있다',async () => {
  const app = open()
  await app.user.click(await app.findByText('출국심사 후'))
  await app.user.type(app.getByLabelText('탑승구 번호'),'110')
  expect(app.getByText(/셔틀트레인을 타고/)).toBeTruthy()
  expect(app.queryByLabelText('체크인 카운터 구역')).toBeNull()
})
it('후쿠오카 국제선에서 제공하는 엘리베이터 경로 선택', async () => {
  const app = renderApp('/use?tool=indoor',{content,detail:details.find(d=>d.airportId==='FUK')!,selection:{airportId:'FUK',terminalId:'INT',exitId:'INTA'}})
  await app.user.click(await app.findByText('다른 터미널로 이동'))
  const check = app.getByRole('checkbox',{name:'엘리베이터 경로 보기'})
  await app.user.click(check)
  expect(check.getAttribute('aria-checked')).toBe('true')
})

it('후쿠오카 국제선 대여 위치와 보안검색 제한을 표시하고 이동 지원 선택을 반영한다',async () => {
  const fuk = details.find(d=>d.airportId==='FUK')!
  for (const category of ['access','stroller']) {
    const rentals = fuk.facilities.filter(f=>f.category===category && f.name.includes('대여') && f.terminalId==='INT')
    expect(rentals.map(f=>f.floor).sort()).toEqual(['1층','3층'])
    for(const item of rentals) {
      expect(item.status).toBe('verified')
      expect(item.area).toBe('public')
      expect(item.description).toContain('보안검색')
      expect(item.sourceUrl).toContain('information-office')
    }
  }
  const app = renderApp('/',{content,detail:fuk,selection:{airportId:'FUK',terminalId:'INT',exitId:'INTA'}})
  await app.user.click(await app.findByRole('button',{name:/내 상황에 맞는 안내/}))
  await app.user.click(app.getByRole('checkbox',{name:'휠체어를 이용해요'}))
  await app.user.click(app.getByText('공항 안 길찾기'))
  await app.user.click(app.getByText('다른 터미널로 이동'))
  expect(app.getByRole('checkbox',{name:'엘리베이터 경로 보기'}).getAttribute('aria-checked')).toBe('true')
  await app.user.click(app.getByText('편의시설 찾기'))
  await app.user.click(app.getByText('맞춤 시설만 보기'))
  expect(app.getAllByText(/휠체어 대여/).length).toBeGreaterThanOrEqual(2)
  await app.user.click(app.getByText('출국심사 후'))
  expect(app.queryByText(/휠체어 대여/)).toBeNull()
})

it('맞춤 시설 링크는 추천 목록을 바로 열고 인천 대여 안내데스크를 보여준다',async () => {
  const app = renderApp('/use?stage=departure',{content,detail,selection:{airportId:'ICN',terminalId:'T1',exitId:'T1A'}})
  await app.user.click(await app.findByRole('button',{name:/내 상황에 맞는 안내/}))
  await app.user.click(app.getByRole('checkbox',{name:'아이와 함께 이동해요'}))
  await app.user.click(app.getByText('현재 구역의 맞춤 시설 찾기'))
  expect((await app.findByRole('checkbox',{name:'맞춤 시설만 보기'})).getAttribute('aria-checked')).toBe('true')
  expect(app.getByText(/5번 출입구 앞.*유모차 대여/)).toBeTruthy()
})

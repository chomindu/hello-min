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

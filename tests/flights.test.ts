import api from '../api/flights.ts'
const query = 'airport=ICN&direction=departure&date=2027-01-01&flight=KE123'
const call = (q = query) => api.fetch(new Request('https://example.org/api/flights/?' + q))
beforeEach(() => {
  vi.useFakeTimers().setSystemTime(new Date('2026-12-31T16:00Z'))
  vi.stubEnv('ICN_SERVICE_KEY', 'secret')
  vi.stubEnv('KAC_SERVICE_KEY', 'other')
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })
function feed(item: object) {
  const fn = vi.fn(async (_url: URL) => Response.json({ response: {
    header: { resultCode: '00' }, body: { items: { item }, totalCount: 1 }
  }}))
  vi.stubGlobal('fetch', fn)
  return fn
}
it('인천 출발 편명, 자정 변경, 중복 조회와 키 보호', async () => {
  const fn = feed({ flightId: 'KE 123', scheduleDateTime: '202701012355', estimatedDateTime: '202701020010', remark: '지연' })
  const r = await call()
  expect(await r.json()).toMatchObject({ rows: [{ flight: 'KE123', scheduled: '2027-01-01 23:55', updated: '2027-01-02 00:10', status: '지연' }] })
  expect(await (await call()).text()).not.toContain('secret')
  expect(fn).toHaveBeenCalledTimes(1)
  expect(fn.mock.calls[0][0].searchParams.get('flight_id')).toBe('KE123')
})
it('김해 국제선 도착, 다른 편 제외', async () => {
  const fn = feed([{ airFln: 'KE123', std: '0930', boardingKor: '도쿄' }, { airFln: 'KE124', std: '1240' }])
  const r = await call(query.replace('ICN','PUS').replace('departure','arrival'))
  expect((await r.json()).rows).toEqual([expect.objectContaining({ scheduled: '09:30', city: '도쿄' })])
  expect(fn.mock.calls[0][0].searchParams.get('schIOType')).toBe('I')
})
it('미지원 공항과 날짜, 편명 오류는 외부 호출 차단', async () => {
  const fn = feed({})
  for (const q of ['HND','GMP'].map(a => query.replace('ICN',a).replace('01-01','01-02')).concat(query.replace('KE123','123'))) {
    expect((await call(q)).status).toBe(400)
  }
  expect(fn).not.toHaveBeenCalled()
})
it('인증 실패를 검색 결과 없음으로 표시하지 않는다', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ header: {resultCode:'30',resultMsg:'secret'} }))
  const r = await call(query.replace('departure','arrival'))
  expect(r.status).toBe(502)
  expect(await r.text()).not.toContain('secret')
})

it('공항이 다른 방향의 편을 반환하면 제외한다', async () => {
  feed({ airFln:'KE123', std:'2330', io:'I' })
  const r = await call(query.replace('ICN','GMP'))
  expect((await r.json()).rows).toEqual([])
})
it('인천 도착은 마지막 페이지까지 확인하고 중복 운항 건을 제거한다', async () => {
  const item = { fid:'abc', flightId:'KE125', scheduleDateTime:'0920', carousel:'4' }
  const fn = vi.fn(async () => Response.json({ header:{resultCode:'00'},body:{totalCount:'2',items:[item]} }))
  vi.stubGlobal('fetch',fn)
  const r = await call(query.replace('KE123','KE125').replace('departure','arrival'))
  expect(fn).toHaveBeenCalledTimes(2)
  expect((await r.json()).rows).toEqual([expect.objectContaining({carousel:'4'})])
})
it('키가 없으면 외부 요청 없이 중단한다', async () => {
  vi.stubEnv('ICN_SERVICE_KEY','')
  const fn = feed({})
  expect((await call()).status).toBe(503)
  expect(fn).not.toHaveBeenCalled()
})

import { spawnSync } from 'node:child_process'
import { FacilitySchema } from '../packages/core/src/schema.ts'
import type { Airline, Counter, Facility } from '../packages/core/src/schema.ts'
import { fetchAll } from '../scripts/icn/api.ts'
import { applyImport } from '../scripts/icn/apply.ts'
import { mergeAirlines, summarize, toDeparture } from '../scripts/icn/departures.ts'
import { carryMenus, mergeFacilities, tooFew, toFacility } from '../scripts/icn/facilities.ts'
import { detail } from './fixtures/content.ts'
import { body, dep, items, reply, row } from './fixtures/icn.ts'

const today = '2026-12-29'
const one = (patch: Parameters<typeof row>[0], en?: Parameters<typeof row>[0]) => toFacility(row(patch), en && row(en), today) as Facility

test.each([['시험은행 환전소', 'exchange'], ['시험은행 ATM', 'atm'], ['시험은행', 'atm'], ['시험통신 로밍센터', 'sim'], ['AED(T1 F4)', 'aed'], ['시험약국', 'pharmacy'],
  ['여행자보험 시험화재', 'insurance'], ['시험라운지(서편)', 'lounge'], ['기도실', 'prayer'], ['유아휴게실', 'nursing'], ['종합안내데스크', 'info'], ['면세품 인도장', 'dutyfree'],
  ['교통카드 판매기', 'card'], ['리무진 버스 매표소', 'ticket'], ['시험렌터카', 'rental'], ['수하물보관소', 'storage'], ['수하물 포장', 'wrapping'], ['외투보관 서비스', 'coat'],
  ['동식물검역실', 'bioquarantine'], ['검역소', 'quarantine'], ['유모차 대여', 'stroller'], ['세금환급 창구', 'taxrefund'], ['우체국', 'post'], ['유실물관리소', 'lost']])('이름 %s → %s', (facilitynm, category) =>
  expect(one({ facilitynm })).toMatchObject({ category }))
test.each([[{ facilitynm: '은행골', scategorynm: '일식' }, 'food'], [{ facilitynm: '시험마트', scategorynm: '편의점/포장식품' }, 'convenience'], [{ facilitynm: '[시험면세점] 화장품', lcategorynm: '면세점쇼핑' }, 'dutyfree'],
  [{ facilitynm: '시험문고', lcategorynm: '일반쇼핑' }, 'shop'], [{ facilitynm: '시험로스터스', mcategorynm: '카페/디저트' }, 'cafe'], [{ facilitynm: '시험식당', lcategorynm: '식음료' }, 'food']])('이름으로 모르면 분류를 본다 %o', (patch, category) =>
  expect(one(patch)).toMatchObject({ category }))
test('위치 글에서 층, 구역, 출입구를 나누고 되풀이되는 말을 뺀다', () => {
  const f = one({ lcnm: '제1여객터미널 1층 일반지역 4번 출입구 부근', floorinfo: '1F', lcduty: 'N', terminalid: 'P01' })
  expect(f).toEqual({ id: 'ICN.1', category: 'exchange', name: '시험은행 환전소', terminalId: 'T1', floor: '1층', area: 'public', door: 4, description: '4번 출입구 부근',
    hours: { type: 'daily', open: '06:00', close: '22:00' }, status: 'draft', sourceUrl: 'https://www.data.go.kr/data/15095064/openapi.do', checkedAt: today })
  expect(() => FacilitySchema.parse(f)).not.toThrow()
})
test('전화번호가 있으면 위치 뒤에 적는다', () => expect(one({ tel: '032-000-0000' }).description).toBe('4번 출입구 부근. 전화 032-000-0000'))
test.each([['제1여객터미널 1층 일반지역 13-14번 출입구 사이', 'P01', 13], ['제1여객터미널 1층 일반지역 2번,3번 출입구 사이', 'P01', 2], ['제1여객터미널 1층 일반지역 중앙', 'P01', undefined]])('%s → 출입구 %s %s', (lcnm, terminalid, door) =>
  expect(one({ lcnm, terminalid }).door).toBe(door))
test.each([['제1여객터미널 1층 서편 F 입국장 부근', 'P01', 'T1F'], ['제1여객터미널 1층 일반지역 B입국장 부근', 'P01', 'T1B'], ['제2여객터미널 1층 일반지역 B 입국장 부근', 'P03', 'T2B'],
  ['제2여객터미널 1층 일반지역 C 입국장 부근', 'P03', undefined], ['제1여객터미널 1층 일반지역 4번 출입구, B입국장 부근', 'P01', undefined]])('%s: 출입구 번호를 짐작하지 않고 가까운 출구 %s %s만 적는다', (lcnm, terminalid, nearExit) => {
  const f = one({ lcnm, terminalid }); expect(f.nearExit).toBe(nearExit); expect(f.door).toBe(/4번/.test(lcnm) ? 4 : undefined)
})
test('3층 출입구 번호는 door로 옮기지 않는다', () => expect(one({ lcnm: '제1여객터미널 3층 일반지역 11번 출입구 부근', floorinfo: '3F' })).not.toHaveProperty('door'))
test.each([['P01', 'T1'], ['G02', 'T1'], ['P03', 'T2'], ['G03', 'T2'], ['G01', 'CA'], ['P02', 'CA']])('건물 %s → %s', (terminalid, id) => expect(one({ terminalid, lcnm: '중앙' }).terminalId).toBe(id))
test('교통센터는 건물 이름을 남기고 출입구 번호를 옮기지 않는다', () => {
  const f = one({ terminalid: 'G02', lcnm: '제1여객터미널 1층 일반지역 4번 출입구 부근' })
  expect(f.description).toBe('교통센터 4번 출입구 부근'); expect(f).not.toHaveProperty('door')
  expect(one({ terminalid: 'G03', lcnm: '제2여객터미널 교통센터 지하1층 중앙', floorinfo: '1B' })).toMatchObject({ floor: '지하 1층', description: '교통센터 중앙' })
})
test.each([['제1여객터미널 3층 면세지역 27번 게이트 부근', 'airside'], ['제1여객터미널 2층 면세지역 B입국장 부근', 'arrival'], ['제1여객터미널 1층 5번 수하물수취대 부근', 'arrival'],
  ['제1여객터미널 1층 면세지역 수화물수취구역', 'arrival'], ['제1여객터미널 1층 국내선 탑승구역', 'domestic']])('보안구역 %s → %s', (lcnm, area) => expect(one({ lcnm, lcduty: 'Y' }).area).toBe(area))
test.each([['00:00 ~ 24:00', { type: 'always' }], ['24시간', { type: 'always' }], ['06:00 ~ 22:00', { type: 'daily', open: '06:00', close: '22:00' }], ['6:30~24:00', { type: 'daily', open: '06:30', close: '00:00' }],
  ['07:00 ~ 07:00', { type: 'unknown' }], ['', { type: 'unknown' }], ['항공편에 따라 다름', { type: 'text', text: '항공편에 따라 다름' }], ['05:00 ~ 26:00', { type: 'text', text: '05:00 ~ 26:00' }]])('시간 %s', (servicetime, hours) => expect(one({ servicetime }).hours).toEqual(hours))
test('음식점에는 종류와 영문 이름을 넣고, 영문 이름이 없으면 한글 이름을 쓴다', () => {
  const food = { facilitynm: '시험한식당', scategorynm: '한식', lcategorynm: '식음료' }
  expect(one(food, { facilitynm: 'Test Korean Kitchen' }).food).toEqual({ nameLocal: 'Test Korean Kitchen', kinds: ['korean'], dishes: [] })
  expect(one(food).food?.nameLocal).toBe('시험한식당')
})
test('안내소에는 안내 종류와 전화를 넣는다', () => {
  expect(one({ facilitynm: '종합안내데스크', tel: '032-000-0000' }).desk).toEqual({ kind: 'airport', topics: ['공항 안내'], korean: 'staff', phone: '032-000-0000' })
  expect(one({ facilitynm: '관광안내소' }).desk).toMatchObject({ kind: 'tourism' })
})
test.each([['분류를 모르는 곳', { facilitynm: '알 수 없는 곳', lcategorynm: '없는분류' }], ['구역이 비어 있는 곳', { facilitynm: '알 수 없는 곳 환전', lcduty: '' }], ['건물을 모르는 곳', { facilitynm: '알 수 없는 곳 환전', terminalid: 'X9' }]])(
  '%s은 싣지 않고 이름을 알려준다', (_, patch) => expect(toFacility(row(patch), undefined, today)).toEqual({ skipped: expect.stringContaining('알 수 없는 곳') }))

const same = one({})
const verified: Facility = { ...same, status: 'verified', checkedAt: '2026-12-01' }
test('확인된 시설이 그대로면 확인됨을 지킨다', () => {
  const out = mergeFacilities([verified], [same])
  expect(out).toEqual({ list: [{ ...verified, checkedAt: today }], added: [], changed: [], removed: [] })
})
test('확인된 시설의 위치가 바뀌면 초안으로 돌아가고 바뀐 목록에 나온다', () => {
  const out = mergeFacilities([verified], [{ ...same, floor: '3층' }])
  expect(out.list[0]).toMatchObject({ status: 'draft', floor: '3층' }); expect(out.changed).toEqual([verified.id])
})
test('직접 넣은 시설은 남고, 없어진 시설은 빠지면서 목록에 나온다', () => {
  const out = mergeFacilities([{ ...same, id: 'ICN.rental.sk' }, verified], [])
  expect(out.list.map(f => f.id)).toEqual(['ICN.rental.sk']); expect(out.removed).toEqual([verified.id])
})
test('새 자료는 번호 순서로 놓고 더한 것을 알려준다', () => {
  const out = mergeFacilities([same], [{ ...same, id: 'ICN.10' }, { ...same, id: 'ICN.2' }, same])
  expect(out.list.map(f => f.id)).toEqual(['ICN.1', 'ICN.2', 'ICN.10']); expect(out.added).toEqual(['ICN.2', 'ICN.10'])
})
test('자동으로 받은 것이 전보다 절반 아래로 줄면 쓰지 않는다', () => {
  const old = [...[1, 2, 3, 4, 5].map(n => ({ ...same, id: `ICN.${n}` })), { ...same, id: 'ICN.rental.sk' }]
  expect(tooFew(old, old.slice(0, 2))).toBe(true); expect(tooFew(old, old.slice(0, 3))).toBe(false); expect(tooFew([], [])).toBe(true)
})

const menuShop = (patch: Partial<Facility>): Facility => ({ ...same, id: 'ICN.menu.7', name: '시험 분식', category: 'food', food: { nameLocal: '시험 분식', kinds: ['light'], dishes: ['시험 떡볶이'] }, ...patch })
const fromApi = (patch: Partial<Facility> = {}): Facility => ({ ...menuShop({}), id: 'ICN.7', name: '시험분식(동편)', food: { nameLocal: 'Test Snack', kinds: [], dishes: [] }, ...patch })
test('시설 자료를 받으면 짝이 맞는 메뉴 파일의 가게는 빠지고 메뉴와 종류만 옮긴다', () => {
  const out = carryMenus([menuShop({}), { ...same, id: 'ICN.rental.sk' }], [fromApi(), same])
  expect(out.next).toEqual([fromApi({ food: { nameLocal: 'Test Snack', kinds: ['light'], dishes: ['시험 떡볶이'] } }), same])
  expect(out.old.map(f => f.id)).toEqual(['ICN.rental.sk']); expect(out.unmatched).toEqual([])
})
test('짝이 없는 메뉴 파일의 가게는 메뉴를 옮기지 않고 그대로 두며 알려준다', () => {
  const out = carryMenus([menuShop({ floor: '3층' })], [fromApi()])
  expect(out.next).toEqual([fromApi()]); expect(out.old).toEqual([menuShop({ floor: '3층' })]); expect(out.unmatched).toEqual(['T1 3층 시험 분식'])
})
test('다시 받아도 전에 옮긴 메뉴가 남는다', () => {
  const before = fromApi({ food: { nameLocal: 'Test Snack', kinds: ['light'], dishes: ['시험 떡볶이'] } })
  expect(carryMenus([before], [fromApi()]).next).toEqual([before])
})

test('여러 쪽을 모두 받아 합친다', async () => {
  const fetch = reply(body({ list: items(10), totalCount: 12 }), body({ list: items(2, 11), totalCount: 12 }))
  expect(await fetchAll('/x/y', { lang: 'K' }, { key: 'a+b/c=', fetch })).toHaveLength(12)
  const [first, second] = fetch.urls.map(u => new URL(u))
  expect(first.origin + first.pathname).toBe('https://apis.data.go.kr/B551177/x/y')
  expect(Object.fromEntries(first.searchParams)).toMatchObject({ serviceKey: 'a+b/c=', type: 'json', lang: 'K', pageNo: '1' }); expect(second.searchParams.get('pageNo')).toBe('2')
})
test('이미 바꾼 인증키를 넣어도 두 번 바꾸지 않는다', async () => {
  const fetch = reply(body()); await fetchAll('/x', {}, { key: 'a%2Bb%3D', fetch })
  expect(new URL(fetch.urls[0]).searchParams.get('serviceKey')).toBe('a+b=')
})
test.each([['item 하나', { item: row() }, 1], ['item 목록', { item: items(3) }, 3], ['빈 결과', '', 0]])('%s로 와도 읽는다', async (_, list, n) => {
  expect(await fetchAll('/x', {}, { key: 'k', fetch: reply(body({ list, totalCount: n })) })).toHaveLength(n)
})
test.each([['오류 문서', '<OpenAPI_ServiceResponse><returnAuthMsg>SERVICE_KEY_IS_NOT_REGISTERED_ERROR</returnAuthMsg><x>SECRET-KEY</x></OpenAPI_ServiceResponse>'], ['실패 코드', body({ resultCode: '30' })],
  ['일부만 온 응답', body({ totalCount: 50 }).replace('TEST', 'SECRET-KEY')], ['모양이 다른 응답', '{}']])('%s면 멈추고 인증키를 말하지 않는다', async (_, text) => {
  const error = await fetchAll('/x', {}, { key: 'SECRET-KEY', fetch: reply(text, body({ totalCount: 50, list: [] })) }).catch(e => e)
  expect(error).toBeInstanceOf(Error); expect(String(error) + JSON.stringify(error) + String(error.cause)).not.toContain('SECRET-KEY')
})
test('연결이 안 될 때의 오류에도 인증키가 없다', async () => {
  const fetch = (async (url: string) => { throw new Error(`Failed ${url}`) }) as unknown as typeof globalThis.fetch
  const error = await fetchAll('/x', {}, { key: 'SECRET-KEY', fetch }).catch(e => e)
  expect(error).toBeInstanceOf(Error); expect(`${error} ${error.cause} ${error.stack}`).not.toContain('SECRET-KEY')
})
test('등록되지 않은 키라는 답은 이유를 알려준다', async () => {
  await expect(fetchAll('/x', {}, { key: 'k', fetch: reply('<a><returnAuthMsg>SERVICE_KEY_IS_NOT_REGISTERED_ERROR</returnAuthMsg></a>') })).rejects.toThrow('SERVICE_KEY_IS_NOT_REGISTERED_ERROR')
})

test('출발편 자료를 읽는다', () => expect(toDeparture({ flightId: 'XX123', airline: '시험항공', codeshare: 'Slave', masterFlightId: 'YY1', terminalId: 'P02', chkinRange: 'A01-A18', gateNumber: '110', scheduleDatetime: '202612291000' }))
  .toEqual({ code: 'XX', airline: '시험항공', codeshare: true, terminalId: 'CA', counters: 'A01-A18' }))
test('공동운항을 빼고 항공사별 터미널과 자주 쓰는 카운터 구역만 남긴다', () =>
  expect(summarize([dep('XX', 'T1', 'A01-A18'), dep('XX', 'T1', 'A05-A10'), dep('XX', 'T1', 'C01-C04'), dep('YY', 'T2', 'B01', true)])).toEqual([{ code: 'XX', airline: expect.any(String), terminalIds: ['T1'], zones: ['A', 'C'] }]))
test('탑승동에서 타는 항공사도 체크인은 제1터미널이다', () => expect(summarize([dep('XX', 'CA', 'K01-K10')])[0]).toMatchObject({ terminalIds: ['T1'], zones: ['K'] }))
test('두 구역에 걸친 카운터는 둘 다 적고, 열 번에 한 번도 안 쓴 구역은 뺀다', () => {
  expect(summarize([dep('XX', 'T1', 'B20-C05')])[0].zones).toEqual(['B', 'C'])
  expect(summarize([...Array.from({ length: 19 }, () => dep('XX', 'T1', 'A01-A02')), dep('XX', 'T1', 'N01'), dep('XX', 'T1', '')])[0].zones).toEqual(['A'])
})
test('아는 항공사에만 터미널과 카운터를 넣고, 모르는 항공사는 알려준다', () => {
  const [ke] = detail.airlines
  const manual = { ...detail.counters[0], id: 'ICN.manual', airlineId: ke.id }
  const old = { airlines: [{ ...ke, terminalIds: ['T1'] }], counters: [manual, { ...manual, id: `ICN.checkin.${ke.code}.T1.Z`, use: 'checkin' as const }] }
  const out = mergeAirlines(old, [dep(ke.code, 'T2', 'B01-B09'), dep('QQ', 'T1', 'A01')], today)
  expect(out.airlines).toEqual([{ ...ke, terminalIds: ['T2'], purchase: { ...ke.purchase, status: 'draft' } }]); expect(out.unknown).toEqual(['QQ QQ항공'])
  expect(out.counters).toEqual([manual, { id: `ICN.checkin.${ke.code}.T2.B`, airlineId: ke.id, use: 'checkin', terminalId: 'T2', floor: '3층', area: 'public', zone: 'B', hours: { type: 'unknown' },
    description: '2026-12-29부터 7일 동안 쓴 구역', status: 'draft', sourceUrl: 'https://www.data.go.kr/data/15140153/openapi.do', checkedAt: today }])
})
test('직접 적은 체크인 카운터와 같은 구역은 다시 더하지 않는다', () => {
  const [ke] = detail.airlines
  const manual = { ...detail.counters[0], id: 'ICN.manual', airlineId: ke.id, use: 'checkin' as const, terminalId: 'T2', zone: 'B' }
  expect(mergeAirlines({ airlines: [ke], counters: [manual] }, [dep(ke.code, 'T2', 'B01-C09')], today).counters.map(c => c.zone)).toEqual(['B', 'C'])
})
test('확인된 카운터는 조회 기간만 바뀌었으면 확인됨을 지킨다', () => {
  const [ke] = detail.airlines
  const first = mergeAirlines({ airlines: [ke], counters: [] }, [dep(ke.code, 'T2', 'B01')], '2026-12-01').counters.map(c => ({ ...c, status: 'verified' as const }))
  expect(mergeAirlines({ airlines: [ke], counters: first }, [dep(ke.code, 'T2', 'B01')], today).counters).toEqual([{ ...first[0], description: '2026-12-29부터 7일 동안 쓴 구역', checkedAt: today }])
})
test('인증키가 없으면 신청 방법을 알려주고 끝난다', () => {
  const env = { ...process.env, DATA_GO_KR_KEY: '', ICN_ENV_FILE: 'tests/no-such-file' }
  const run = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/icn/import.ts'], { env, encoding: 'utf8' })
  expect(run.status).toBe(1); expect(run.stdout + run.stderr).toMatch(/15095064[\s\S]*15140153[\s\S]*\.env\.local/)
}, 20_000)

const shops = (n: number) => Array.from({ length: n }, (_, i) => menuShop({ id: `ICN.menu.${i}`, name: `가게${i}` }))
const shopRow = (i: number, patch = {}) => row({ sn: String(100 + i), facilitynm: `가게${i}`, scategorynm: '분식', ...patch })
const [korean] = detail.airlines
const carrier: Airline = { ...korean, terminalIds: ['T1'] }
const flight = (code: string, terminalId: string, chkinRange: string) => ({ flightId: `${code}123`, airline: `${code}항공`, codeshare: 'Master', terminalId, chkinRange, typeOfFlight: 'I' })
const week = (...day: Record<string, string>[]) => Array.from({ length: 7 }, () => day)
const run = ({ rows = Array.from({ length: 10 }, (_, i) => shopRow(i)), days = week(flight(korean.code, 'P01', 'A01-A05')), facilities = shops(10), airlines = [carrier], counters = [] as Counter[] } = {}) =>
  applyImport({ ko: rows, en: [], days }, { facilities, air: { airlines, counters } }, today)
const said = (out: ReturnType<typeof run>, title: string) => out.report.find(([t]) => t.includes(title))![1]

test('메뉴 파일로 넣은 음식점까지 세어, 받은 음식점이 절반 아래면 쓰지 않는다', () => {
  expect(() => run({ rows: [shopRow(0)] })).toThrow(/음식점.*10곳.*1곳/)
  expect(run({ rows: Array.from({ length: 6 }, (_, i) => shopRow(i)) }).facilities.filter(f => f.food)).toHaveLength(10)
})
test('분류 항목의 이름이 달라 음식점을 못 읽으면 쓰지 않고 이유를 보여준다', () =>
  expect(() => run({ rows: [row(), ...Array.from({ length: 10 }, (_, i) => shopRow(i, { scategorynm: '' }))] })).toThrow(/음식점.*0곳[\s\S]*가게0/))
test('출발편이 하나도 없는 날이 있으면 쓰지 않는다', () => expect(() => run({ days: [...week(flight(korean.code, 'P01', 'A01')).slice(1), []] })).toThrow(/출발편이 없는 날/))
test('카운터가 전보다 절반 아래로 줄면 쓰지 않는다', () => {
  const counters = run({ days: week(flight(korean.code, 'P01', 'A01-D05')) }).air.counters
  expect(counters).toHaveLength(4)
  expect(() => run({ counters })).toThrow(/카운터.*4곳.*1곳/)
})
test('확인 표시가 풀리거나 사라진 것을 따로 알려준다', () => {
  const facilities = shops(10).map((f, i) => i === 3 ? { ...f, status: 'verified' as const } : f)
  const out = run({ facilities, airlines: [{ ...carrier, terminalIds: ['T2'] }] })
  expect(said(out, '다시 확인')).toEqual([expect.stringContaining('가게3'), expect.stringContaining(korean.nameKo)])
  expect(said(run(), '다시 확인')).toEqual([])
})
test('확인된 항공사의 터미널이 바뀌면 초안으로 돌아가고 바뀐 목록에 나온다', () => {
  const out = mergeAirlines({ airlines: [carrier], counters: [] }, [dep(korean.code, 'T2', 'B01')], today)
  expect(out.airlines[0]).toMatchObject({ terminalIds: ['T2'], purchase: { status: 'draft' } }); expect(out.moved).toEqual([`${korean.nameKo}: T1 → T2`])
  const same = mergeAirlines({ airlines: [carrier], counters: [] }, [dep(korean.code, 'T1', 'B01')], today)
  expect(same.airlines[0].purchase.status).toBe('verified'); expect(same.moved).toEqual([])
})

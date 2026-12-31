import { buildData, readAll } from '../scripts/build-data.ts'
import { CATEGORIES, missingHowTo } from '../packages/core/src/schema.ts'
import { content, detail } from './fixtures/content.ts'

const withFacility = (patch: object) => ({ ...detail, facilities: detail.facilities.map((f, i) => i === 0 ? { ...f, ...patch } : f) })
const withAirport = (id: string, patch: object) => ({ content: { ...content, airports: content.airports.map(a => a.id === id ? { ...a, ...patch } : a) }, details: [detail] })

test('상세 자료가 있는 공항만 hasDetail이 켜진다', () => {
  const input = withAirport('TBS', { hasDetail: true })
  const { airports } = buildData({ ...input, details: [detail, { ...detail, airportId: 'THK' }] }, 'preview').content
  expect(Object.fromEntries(airports.map(a => [a.id, a.hasDetail]))).toEqual({ TST: true, THK: true, TBS: false, TNO: false })
})
test('운영하지 않는 공항에 안내가 없으면 빌드가 실패한다', () =>
  expect(() => buildData(withAirport('TNO', { notice: undefined }), 'preview')).toThrow(/TNO.*notice/))
test('공개용은 확인 전 공항의 이름과 공식 사이트만 남기고 운영 중단은 숨기지 않는다', () => {
  const a = buildData(withAirport('TNO', { status: 'draft', phone: '+81-1', mapUrl: 'https://example.com/m', transitSummary: '버스' }), 'public').content.airports.find(x => x.id === 'TNO')!
  expect(a).toMatchObject({ nameKo: '중단공항', operating: false, status: 'unverified', siteUrl: 'https://example.com/tno' })
  expect([a.notice, a.phone, a.transitSummary, a.mapUrl, a.flightStatusUrl]).toEqual([undefined, undefined, undefined, undefined, undefined])
})
test('시설이 있는 분류는 조사표에 없어도 있음이 되고, 나머지는 확인 중이 된다', () => {
  const terminals = detail.terminals.map(t => ({ ...t, survey: { shower: 'absent' } }))
  const t = buildData({ content, details: [{ ...detail, terminals }] }, 'preview').details[0].terminals[0]
  expect([t.survey.exchange, t.survey.laundry, t.survey.shower]).toEqual(['present', 'unknown', 'absent'])
  expect(Object.keys(t.survey)).toHaveLength(CATEGORIES.length)
})

test('출처 없는 확인됨 항목은 거부한다', () => {
  expect(() => buildData({ content, details: [withFacility({ status: 'verified', sourceUrl: undefined })] }, 'public')).toThrow(/sourceUrl/)
})
test('확인 날짜 없는 확인됨 항목은 거부한다', () => {
  expect(() => buildData({ content, details: [withFacility({ status: 'verified', checkedAt: undefined })] }, 'public')).toThrow(/checkedAt/)
})
test('공개용은 초안의 위치를 내보내지 않는다', () => {
  const f = buildData({ content, details: [withFacility({ status: 'draft', floor: '1층', description: '비밀' })] }, 'public').details[0].facilities[0]
  expect(f.status).toBe('unverified'); expect(f.floor).toBeUndefined(); expect(f.description).toBeUndefined()
})
test('공개용에도 실제 곳 수는 남아 카드의 수가 맞는다', () => {
  const f = (patch: object) => buildData({ content, details: [withFacility({ status: 'draft', ...patch })] }, 'public').details[0].facilities[0]
  expect(f({ places: 6 }).places).toBe(6); expect('places' in f({})).toBe(false)
})
test('곳 수는 두 곳 이상일 때만 적는다', () => { for (const places of [0, 1, 1.5]) expect(() => buildData({ content, details: [withFacility({ places })] }, 'preview')).toThrow(/places/) })
test('미리보기는 초안을 그대로 둔다', () => {
  expect(buildData({ content, details: [withFacility({ status: 'draft', floor: '1층' })] }, 'preview').details[0].facilities[0].floor).toBe('1층')
})
test('공개용은 검수 전 민감 문장만 뺀다', () => {
  const p = content.phrases[0]
  const phrases = [{ ...p, id: 'a.ja', sensitive: true, reviewed: false }, { ...p, id: 'b.ja', sensitive: false, reviewed: false }]
  expect(buildData({ content: { ...content, phrases, dialogues: [], cards: [] }, details: [] }, 'public').content.phrases.map(x => x.id)).toEqual(['b.ja'])
})
test('이용 설명이 빠진 분류를 찾아낸다', () => {
  const without = (id: string) => ({ ...content, guides: content.guides.filter(g => g.topic !== id) })
  expect(missingHowTo(content)).toEqual([])
  expect(missingHowTo(without('pharmacy'))).toContain('JP.pharmacy')
})
test('첫 화면 분류는 공통 글로 대신할 수 없다', () => {
  const guides = content.guides.map(g => g.section === 'howto' && g.topic === 'rental' ? { ...g, countryId: null } : g)
  expect(missingHowTo({ ...content, guides })).toContain('JP.rental')
})
test('일부만 해당하는 준비 항목에는 대상이 있어야 한다', () =>
  expect(() => buildData({ content: { ...content, prep: [{ ...content.prep[0], level: 'conditional', who: undefined }] }, details: [] }, 'public')).toThrow(/who/))
test('없는 시설을 가리키는 방향은 거부한다', () => {
  expect(() => buildData({ content, details: [{ ...detail, directions: [{ ...detail.directions[0], targetId: 'nope' }] }] }, 'public')).toThrow(/nope/)
})
test('같은 id가 두 번 나오면 거부한다', () => {
  expect(() => buildData({ content, details: [{ ...detail, facilities: [detail.facilities[0], ...detail.facilities] }] }, 'public')).toThrow(/ex1/)
})
test('없는 문장을 가리키는 대화는 거부한다', () => {
  expect(() => buildData({ content: { ...content, dialogues: [{ id: 'd', title: 'd', ask: ['nope.ask'], replies: [], follow: [] }] }, details: [] }, 'public')).toThrow(/nope.ask/)
})
test('공개용은 초안 노선의 정류장과 초안 안내를 내보내지 않는다', () => {
  const routes = [{ ...detail.routes[0], status: 'draft' }]
  const guides = content.guides.map((g, i) => i === 0 ? { ...g, status: 'draft' } : g)
  const out = buildData({ content: { ...content, guides }, details: [{ ...detail, routes, directions: [] }] }, 'public')
  expect(out.details[0].routes[0].stops).toEqual([])
  expect(out.details[0].routes[0].first).toBeUndefined()
  expect(out.content.guides.some(g => g.id === content.guides[0].id)).toBe(false)
})
test('공개용은 확인 전 항공사의 터미널을 내보내지 않는다', () => {
  const airlines = detail.airlines.map((a, i) => i === 0 ? { ...a, purchase: { ...a.purchase, status: 'draft' as const } } : a)
  const out = buildData({ content, details: [{ ...detail, airlines }] }, 'public').details[0].airlines
  expect(out[0].terminalIds).toEqual([]); expect(out[1].terminalIds).toEqual(detail.airlines[1].terminalIds)
})
test('공개용은 원문을 확인하지 못한 카드와 방향의 내용도 내보내지 않는다', () => {
  const cards = content.cards.map((c, i) => i === 0 ? { ...c, status: 'unverified' as const } : c)
  const directions = detail.directions.map((d, i) => i === 0 ? { ...d, status: 'unverified' as const } : d)
  const out = buildData({ content: { ...content, cards }, details: [{ ...detail, directions }] }, 'public')
  expect(out.content.cards[0].buy.where).toEqual([]); expect(out.content.cards[0].problems).toEqual([])
  expect(out.details[0].directions).toHaveLength(detail.directions.length - 1)
})
test('공개용 조사표에는 확인된 시설만 있음으로 나온다', () => {
  const facilities = detail.facilities.map(f => f.category === 'exchange' ? { ...f, status: 'draft' as const } : f)
  const survey = buildData({ content, details: [{ ...detail, facilities }] }, 'public').details[0].terminals[0].survey
  expect(survey.exchange).toBe('unknown'); expect(survey.sim).toBe('present'); expect(survey.shower).toBe('unknown')
})

const mapped = { status: 'verified', sourceUrl: 'https://example.com/map', checkedAt: '2026-12-29', lowSide: 'left' }
const withDoors = (spans: object, status = 'verified') => ({
  content, details: [{
    ...detail, terminals: detail.terminals.map((t, i) => i === 0 ? { ...t, doorMap: { ...mapped, status, spans } } : t),
    facilities: detail.facilities.map(f => ['ex1', 'sim1'].includes(f.id) ? { ...f, door: 9 } : f),
  }],
})
test('출입구 번호로 계산한 방향을 더하되, 직접 적은 방향이 먼저다', () => {
  const { directions } = buildData(withDoors({ N: [1, 2], S: [9, 10] }), 'public').details[0]
  const side = (exitId: string, targetId: string) => directions.filter(d => d.exitId === exitId && d.targetId === targetId)
  expect(side('N', 'ex1')).toEqual([detail.directions[0]])
  expect(side('N', 'sim1').map(d => d.side)).toEqual(['right']); expect(side('S', 'sim1').map(d => d.side)).toEqual(['front'])
})
test('확인 전 배치도로 계산한 방향과 배치도는 공개용에 나오지 않는다', () => {
  const d = buildData(withDoors({ N: [1, 2] }, 'draft'), 'public').details[0]
  expect(d.directions.filter(x => x.targetId === 'sim1')).toEqual([]); expect(d.terminals[0].doorMap).toBeUndefined()
  expect(buildData(withDoors({ N: [1, 2] }, 'draft'), 'preview').details[0].directions.filter(x => x.targetId === 'sim1')).toHaveLength(1)
})
test('배치도에 없는 출구나 거꾸로 된 번호를 적으면 빌드가 실패한다', () => {
  expect(() => buildData(withDoors({ 없음: [1, 2] }), 'preview')).toThrow(/없는 출구 없음/)
  expect(() => buildData(withDoors({ M: [1, 2] }), 'preview')).toThrow(/없는 출구 M/)
  expect(() => buildData(withDoors({ N: [4, 3] }), 'preview')).toThrow(/출입구 범위가 거꾸로/)
  const facilities = detail.facilities.map((f, i) => i === 0 ? { ...f, door: [7, 4] } : f)
  expect(() => buildData({ content, details: [{ ...detail, facilities }] }, 'preview')).toThrow(/출입구 범위가 거꾸로/)
})

test('시설 이름에 층이나 출입구 번호를 넣지 않는다. 이름은 확인 전에도 공개된다', () => {
  for (const d of buildData(readAll(), 'preview').details) for (const f of d.facilities) expect(f.name, f.id).not.toMatch(/\d\s*번|\d\s*층|\dF|출입구/)
})

const boardingAt = (status: string, kind = 'taxi') => ({
  ...detail, routes: [...detail.routes, { ...detail.routes[1], id: 'cab', kind, status: 'verified', stops: [], services: [], boardings: [{ ...detail.routes[1].boardings[0], id: 'cab.t1', status }] }],
})
test('타는 곳이 있는 교통편은 시설 목록에서도 있음이 된다', () => {
  const survey = (d: object, mode: 'public' | 'preview' = 'preview') => buildData({ content, details: [d] }, mode).details[0].terminals.map(t => t.survey)
  const [t1, t2] = survey(boardingAt('draft'))
  expect([t1.rail, t1.bus, t1.taxi]).toEqual(['present', 'present', 'present'])
  expect([t2.rail, t2.bus, t2.taxi]).toEqual(['unknown', 'present', 'unknown'])
  expect(survey(boardingAt('unverified'))[0].taxi).toBe('unknown'); expect(survey(boardingAt('absent'))[0].taxi).toBe('unknown')
  expect(survey({ ...detail, directions: [], routes: boardingAt('draft', 'nightbus').routes.filter(r => r.id === 'cab') })[0].bus).toBe('present')
  // 공개용에는 노선과 타는 곳이 모두 확인된 것만 있음으로 나온다
  expect(survey(boardingAt('verified'), 'public')[0].taxi).toBe('present'); expect(survey(boardingAt('draft'), 'public')[0].taxi).toBe('unknown')
})

const walk = (status: string, minutes: object) => ({ status, sourceUrl: 'https://example.com/walk', checkedAt: '2026-12-29', asOf: '2019-07-11', from: [{ name: '2번 출국장', minutes }] })
const withWalks = (status: string, gate = '5') => ({ content, details: [{
  ...detail, gates: detail.gates.map((g, i) => i === 0 ? { ...g, walk: walk(status, { [gate]: 7 }) } : g),
  terminals: detail.terminals.map((t, i) => i === 0 ? { ...t, counterWalk: walk(status, { A: 9 }) } : t),
}] })
test('공개용은 확인 전 걷는 시간을 내보내지 않는다', () => {
  const walks = (status: string, mode: 'public' | 'preview') => { const d = buildData(withWalks(status), mode).details[0]; return [d.gates[0].walk, d.terminals[0].counterWalk].map(w => w?.from[0].name) }
  expect(walks('draft', 'preview')).toEqual(['2번 출국장', '2번 출국장'])
  expect(walks('verified', 'public')).toEqual(['2번 출국장', '2번 출국장'])
  expect(walks('draft', 'public')).toEqual([undefined, undefined])
  expect(buildData(withWalks('draft'), 'public').details[0].gates[0].steps).toHaveLength(3)
})
test('구역 밖의 탑승구에 걷는 시간을 적으면 빌드가 실패한다', () => expect(() => buildData(withWalks('draft', '16'), 'preview')).toThrow(/g1.*탑승구 16/))

const withFare = (status: string) => ({ content, details: [{ ...detail, routes: detail.routes.map((r, i) => i === 0 ? { ...r, status: 'verified', fare: { status, sourceUrl: 'https://example.com/fare', checkedAt: '2026-12-29', text: '어른 1,500엔(전 구간 요금)' } } : r) }] })
test('공개용은 노선을 확인했어도 확인 전 요금은 내보내지 않는다', () => {
  const fare = (status: string, mode: 'public' | 'preview') => buildData(withFare(status), mode).details[0].routes[0].fare?.text
  expect(fare('draft', 'preview')).toBe('어른 1,500엔(전 구간 요금)')
  expect(fare('verified', 'public')).toBe('어른 1,500엔(전 구간 요금)')
  expect(fare('draft', 'public')).toBeUndefined()
  expect(buildData(withFare('draft'), 'public').details[0].routes[0].stops.length).toBeGreaterThan(0)
})

const withStops = (...statuses: string[]) => ({ content, details: [{ ...detail, directions: [], routes: detail.routes.map((r, i) => i === 0 ? { ...r, status: 'draft', sourceUrl: 'https://example.com/bus', checkedAt: '2027-01-01', ticketPlace: '1층 매표소', boardings: statuses.map((status, n) => ({ id: `b${n}`, terminalId: detail.terminals[n].id, area: 'public', floor: '1층', platform: `${n + 1}번 정류장`, status, sourceUrl: 'https://example.com/stop', checkedAt: '2027-01-01' })) } : r) }] })
test('공개용은 노선을 확인하기 전이라도 확인한 타는 곳은 내보낸다', () => {
  const route = (...s: string[]) => buildData(withStops(...s), 'public').details[0].routes[0]
  expect(route('verified', 'verified').boardings.map(b => b.platform)).toEqual(['1번 정류장', '2번 정류장'])
  // 확인하지 않은 터미널을 빼 버리면 화면이 그 터미널에서는 타지 못한다고 안내한다
  expect(route('verified', 'draft').boardings.map(b => [b.id, b.platform])).toEqual([['b0', '1번 정류장'], ['b1', undefined]])
  expect(route('draft', 'draft').boardings).toEqual([])
  const { status, ticketPlace, stops, services, cards } = route('verified', 'verified')
  expect({ status, ticketPlace, stops, services, cards }).toEqual({ status: 'unverified', ticketPlace: undefined, stops: [], services: [], cards: [] })
})

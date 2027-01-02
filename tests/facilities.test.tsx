// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import type { AirportDetail, Facility } from '../packages/core/src/schema.ts'
import { content, detail } from './fixtures/content.ts'
import { renderApp, SELECTION_KEY, T1N } from './render.tsx'

const before = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
const LATE = new Date('2026-12-29T14:30:00Z') // 도쿄 23:30

test('시설 화면 버튼은 11개 분류와 전체 보기다', async () => {
  renderApp('/airport')
  const nav = await screen.findByRole('navigation', { name: '시설 찾기' })
  expect(within(nav).getAllByRole('link').map(l => l.textContent)).toEqual(
    ['환전', '유심', '화장실', '렌터카', '대중교통', '매표소', '식당', '편의점', '항공권 구매', '안내소', '약국', '전체 시설'])
})
test('환전을 한 번 누르면 위치가 보인다', async () => {
  const { user } = renderApp('/airport')
  await user.click(await screen.findByRole('link', { name: '환전' }))
  expect(await screen.findByText('1층 시험은행 환전소 위치 설명')).toBeTruthy()
})
test.each(['exchange', 'sim', 'toilet', 'pharmacy', 'shower'])('%s 화면에 위치 다음으로 이용 방법이 있다', async category => {
  renderApp(`/facility?category=${category}`)
  const place = await screen.findByTestId('places')
  expect(before(place, screen.getByRole('button', { name: /이용 방법/ }))).toBe(true)
})
test('출구를 바꾸면 방향 글이 바뀐다', async () => {
  const { user } = renderApp('/facility?category=exchange')
  expect(await screen.findByText('출구에서 오른쪽')).toBeTruthy()
  await user.click(screen.getByRole('radio', { name: '남쪽 출구' }))
  expect(await screen.findByText('출구에서 왼쪽')).toBeTruthy()
  expect(screen.queryByText('출구에서 오른쪽')).toBeNull()
})
test('출구를 고르지 않으면 층과 설명만 보인다', async () => {
  renderApp('/facility?category=exchange', { selection: { ...T1N, exitId: null } })
  expect(await screen.findByText(/^1층 시험은행/)).toBeTruthy()
  expect(screen.queryByTestId('arrow')).toBeNull()
})
test('방향 기준 문구가 보인다', async () => {
  renderApp('/facility?category=exchange')
  expect(await screen.findByText(/입국장 출구를 등지고 로비를 바라본 방향/)).toBeTruthy()
})
test('방향 기준 옆에서 공항 공식 지도를 열 수 있고, 지도 주소를 모르는 공항에는 없다', async () => {
  renderApp('/facility?category=exchange')
  expect((await screen.findByRole('link', { name: /공항 공식 지도/ })).getAttribute('href')).toBe('https://example.com/tst/map')
  cleanup(); renderApp('/facility?category=exchange', { content: { ...content, airports: content.airports.map(a => ({ ...a, mapUrl: undefined })) } })
  await screen.findByText(/입국장 출구를 등지고/); expect(screen.queryByRole('link', { name: /공항 공식 지도/ })).toBeNull()
})
test('다른 터미널의 시설은 섞이지 않고, 조사하지 않은 분류는 확인 중이다', async () => {
  renderApp('/facility?category=exchange', { selection: { airportId: 'TST', terminalId: 'T2', exitId: 'M' } })
  expect(await screen.findByText('확인 중')).toBeTruthy()
  expect(screen.queryByText('시험은행 환전소')).toBeNull()
})
test('없는 것으로 확인된 분류', async () => { renderApp('/facility?category=shower'); expect(await screen.findByText('이 터미널에는 없음')).toBeTruthy() })
test('모르는 분류 주소는 전체 시설로 안내한다', async () => {
  renderApp('/facility?category=nope'); expect(await screen.findByRole('link', { name: '전체 시설 보기' })).toBeTruthy()
})
test('약국이 닫혔으면 병원, 의약품 파는 가게, 안내소 순으로 안내한다', async () => {
  renderApp('/facility?category=pharmacy', { now: LATE })
  const none = await screen.findByText('지금 문 연 약국이 없습니다')
  const [clinic, shop, info] = ['시험의원', '시험상점'].map(n => screen.getByRole('heading', { name: n })).concat(screen.getByRole('link', { name: '안내소에 물어보기' }))
  expect(before(none, clinic) && before(clinic, shop) && before(shop, info)).toBe(true)
})
test('약국이 아예 없어도 대신 갈 곳을 안내한다', async () => {
  renderApp('/facility?category=pharmacy', { detail: { ...detail, facilities: detail.facilities.filter(f => f.category !== 'pharmacy') } })
  expect(await screen.findByRole('heading', { name: '시험의원' })).toBeTruthy()
  // 모르는 것을 닫혔다고 말하지 않는다
  expect(screen.queryByText('지금 문 연 약국이 없습니다')).toBeNull()
  expect(screen.getByText('문 연 약국을 확인하지 못했습니다. 아래 병원이나 안내소에 먼저 물어보세요.')).toBeTruthy()
})
test('약국 화면에서 문장, 긴급 연락처, 약 반입으로 갈 수 있다', async () => {
  renderApp('/facility?category=pharmacy')
  const hrefs = (await screen.findAllByRole('link')).map(l => l.getAttribute('href'))
  for (const to of ['/phrases?situation=emergency', '/prep?topic=emergency', '/prep/carry?from=JP&q=약']) expect(hrefs).toContain(to)
  expect(screen.queryByText('지금 문 연 약국이 없습니다')).toBeNull()
})
test('전체 시설은 9개 묶음으로 나오고 조사 상태를 표시한다', async () => {
  renderApp('/facilities')
  await screen.findByRole('heading', { level: 1, name: '전체 시설' })
  expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(9)
  expect(screen.getByRole('link', { name: '환전 있음' })).toBeTruthy()
  expect(screen.getByRole('link', { name: '샤워실 없음' })).toBeTruthy()
  expect(screen.getByRole('link', { name: '라운지 확인 중' })).toBeTruthy()
})
test('검색창에서 항공사를 찾으면 항공사 화면으로 간다', async () => {
  const { user, path } = renderApp('/airport')
  await user.type(await screen.findByLabelText(/검색/), 'ke')
  await user.click(await screen.findByRole('link', { name: /대한항공/ }))
  expect(path()).toBe('/airlines?q=KE')
})
test('검색 결과가 없으면 다음 할 일을 알려 준다', async () => {
  const { user } = renderApp('/airport')
  await user.type(await screen.findByLabelText(/검색/), '없는말')
  expect(await screen.findByText(/찾는 결과가 없습니다/)).toBeTruthy()
})
test('안내소는 출구를 바꾸면 순서가 바뀐다', async () => {
  const { user } = renderApp('/info')
  const order = () => screen.getAllByRole('heading', { level: 3 }).map(h => h.textContent).filter(t => /안내소$/.test(t ?? ''))
  await screen.findByRole('heading', { name: '종합 안내소' })
  expect(order()).toEqual(['종합 안내소', '관광 안내소'])
  await user.click(screen.getByRole('radio', { name: '남쪽 출구' }))
  expect(order()).toEqual(['관광 안내소', '종합 안내소'])
})
test('영업이 끝난 안내소가 있으면 대표 전화와 무인 안내기를 보여준다', async () => {
  renderApp('/info', { now: LATE })
  const box = await screen.findByTestId('after-hours')
  expect(within(box).getByRole('link', { name: /대표 전화/ }).getAttribute('href')).toBe('tel:+81000000000')
  expect(within(box).getByText('터치 안내기')).toBeTruthy()
})
test('안내소가 열려 있으면 영업 종료 안내가 없다', async () => {
  renderApp('/info'); await screen.findByRole('heading', { name: '종합 안내소' })
  expect(screen.queryByTestId('after-hours')).toBeNull()
})
test('한국어 응대 구분과 길 묻기 대화가 있다', async () => {
  renderApp('/info')
  expect(await screen.findByText('한국어: 통역기·전화 통역')).toBeTruthy()
  expect(screen.getByRole('link', { name: /물어볼 문장/ }).getAttribute('href')).toBe('/dialogue?id=where')
})
test('위치를 확인하지 못한 시설만 있으면 있음이라고 하지 않는다', async () => {
  const facilities = detail.facilities.map(f => f.category === 'sim' ? { ...f, status: 'unverified' as const } : f)
  renderApp('/facilities', { detail: { ...detail, facilities } })
  expect(await screen.findByRole('link', { name: '유심·포켓 와이파이·로밍 확인 중' })).toBeTruthy()
})

const [bank] = detail.facilities
const put = (id: string, patch: Partial<Facility>): Facility => ({ ...bank, id, name: id, ...patch })
const wide: AirportDetail = {
  ...detail,
  terminals: [...detail.terminals, { id: 'CA', name: '탑승동', handlesArrivals: false, exits: [], survey: {} }],
  facilities: [...detail.facilities, put('탑승동환전', { terminalId: 'CA', area: 'airside', floor: '3층' }), put('탑승동식당', { category: 'food', terminalId: 'CA', area: 'airside', food: { nameLocal: 'CA', kinds: ['korean'], dishes: [] } }),
    put('탑승동안내소', { category: 'info', terminalId: 'CA', area: 'airside' }), ...[1, 2, 3].map(n => put(`안쪽환전${n}`, { area: 'airside' })), put('도착환전', { area: 'arrival' }), put('안쪽라운지', { category: 'lounge', area: 'airside' })],
}
const names = () => within(screen.getByTestId('places')).getAllByRole('heading', { level: 3 }).map(h => h.textContent)
test('탑승동처럼 도착하지 않는 건물의 시설도 볼 수 있고, 고른 터미널은 그대로다', async () => {
  const { user, store } = renderApp('/facility?category=exchange', { detail: wide })
  await user.click(within(await screen.findByRole('radiogroup', { name: '볼 터미널' })).getByRole('radio', { name: '탑승동' }))
  expect(names()).toEqual(['탑승동환전']); expect(screen.queryByTestId('arrow')).toBeNull()
  expect(screen.queryByText(/화살표는 입국장 출구를/)).toBeNull(); expect(screen.queryByText(/나온 출구/)).toBeNull()
  expect(JSON.parse(store.get(SELECTION_KEY)!).terminalId).toBe('T1')
})
test('주소에 적힌 터미널을 먼저 보여준다', async () => {
  renderApp('/facility?category=exchange&terminal=CA', { detail: wide })
  expect(await screen.findByRole('radio', { name: '탑승동', checked: true })).toBeTruthy(); expect(names()).toEqual(['탑승동환전'])
})
test.each([['/food', '탑승동식당'], ['/info', '탑승동안내소']])('%s 도 볼 터미널을 고를 수 있다', async (path, name) => {
  const { user } = renderApp(path, { detail: wide })
  await user.click(await screen.findByRole('radio', { name: '탑승동' }))
  expect(await screen.findByRole('heading', { name })).toBeTruthy()
})
test('터미널이 하나면 볼 터미널 선택이 없다', async () => {
  renderApp('/facility?category=exchange', { detail: { ...detail, terminals: [detail.terminals[0]], airlines: [], counters: [], gates: [], routes: [] } })
  await screen.findByTestId('places'); expect(screen.queryByRole('radiogroup', { name: '볼 터미널' })).toBeNull()
})
test('지금 갈 수 있는 곳만 펼치고 나머지는 구역별로 접는다', async () => {
  const { user } = renderApp('/facility?category=exchange', { detail: wide })
  const inside = await screen.findByRole('button', { name: /^출국 심사 후 이용 3곳/, expanded: false })
  expect(screen.getByRole('button', { name: /^로비로 나오기 전에만 이용 1곳/, expanded: false })).toBeTruthy()
  expect(names()).toEqual(['시험은행 환전소'])
  await user.click(inside); expect(names()).toContain('안쪽환전2')
})
test('로비에 없고 보안구역에만 있으면 펼쳐서 보여준다', async () => {
  renderApp('/facility?category=lounge', { detail: wide })
  expect(await screen.findByRole('button', { name: /^출국 심사 후 이용 1곳/, expanded: true })).toBeTruthy(); expect(names()).toEqual(['안쪽라운지'])
})
test('전체 시설에서 다른 터미널을 보다가 분류로 가면 그 터미널이 이어진다', async () => {
  const { user } = renderApp('/facilities', { detail: wide })
  await user.click(await screen.findByRole('radio', { name: '탑승동' }))
  expect(screen.getByRole('link', { name: '환전 있음' }).getAttribute('href')).toBe('/facility?category=exchange&terminal=CA')
  expect(screen.getByRole('link', { name: /^식당/ }).getAttribute('href')).toBe('/food?terminal=CA')
  await user.click(screen.getByRole('link', { name: '환전 있음' })); expect(names()).toEqual(['탑승동환전'])
})
test('홈 검색 결과가 스무 개를 넘으면 더 있다고 알려준다', async () => {
  const many = Array.from({ length: 21 }, (_, i) => put(`가게${i}`, { category: 'shop' }))
  const { user } = renderApp('/airport', { detail: { ...detail, facilities: [...detail.facilities, ...many] } })
  const box = await screen.findByLabelText(/검색/)
  await user.type(box, '가게'); expect(await screen.findByText('결과가 더 있습니다. 더 긴 낱말로 찾아보세요.')).toBeTruthy()
  expect(screen.getAllByRole('link', { name: /^가게/ })).toHaveLength(20)
  await user.type(box, '1'); expect(screen.queryByText(/결과가 더 있습니다/)).toBeNull()
})
test('보안구역 약국만 열려 있으면 로비에서 갈 수 있는 곳을 대신 안내한다', async () => {
  const inside = put('안쪽약국', { category: 'pharmacy', area: 'airside', hours: { type: 'always' } })
  renderApp('/facility?category=pharmacy', { detail: { ...detail, facilities: [...detail.facilities, inside] }, now: LATE })
  expect(await screen.findByText('로비에는 지금 문 연 약국이 없습니다')).toBeTruthy(); expect(screen.getByRole('heading', { name: '시험의원' })).toBeTruthy()
})

test('안내소를 모르는 공항에서는 자기 화면으로 다시 보내지 않고 공항 전화를 보여준다', async () => {
  const noDesk = { ...detail, facilities: detail.facilities.filter(f => f.category !== 'info') }
  renderApp('/info', { detail: noDesk })
  expect(await screen.findByText('확인 중')).toBeTruthy(); expect(screen.queryByRole('link', { name: '가까운 안내소 보기' })).toBeNull()
  expect(screen.getByRole('link', { name: /공항 대표 전화/ })).toBeTruthy()
})

const cab: AirportDetail['routes'][number] = { ...detail.routes[2], id: 'cab', kind: 'taxi', name: '시험택시', toward: '시내', boardings: [
  { ...detail.routes[1].boardings[0], id: 'cab.t1', platform: '4번 승차장' }, { ...detail.routes[1].boardings[1], id: 'cab.t2', platform: '8번 승차장' }] }
const withCab: AirportDetail = { ...detail, routes: [...detail.routes, cab], terminals: detail.terminals.map(t => ({ ...t, survey: { ...t.survey, taxi: 'present' } })) }
test('시설로 적지 않은 택시도 타는 곳을 바로 보여준다', async () => {
  renderApp('/facility?category=taxi', { detail: withCab })
  expect(await screen.findByRole('heading', { name: '시험택시' })).toBeTruthy()
  expect(screen.getByText('타는 곳: 1층, 4번 승차장')).toBeTruthy()
  expect(within(screen.getByTestId('places')).queryByText('이 시설의 위치는 아직 확인하지 못했습니다.')).toBeNull()
})
test('다른 터미널을 보면 그 터미널의 타는 곳이 나온다', async () => {
  renderApp('/facility?category=taxi&terminal=T2', { detail: withCab })
  expect(await screen.findByText('타는 곳: 1층, 8번 승차장')).toBeTruthy(); expect(screen.queryByText(/4번 승차장/)).toBeNull()
})
test('노선도 없는 교통편은 확인 중으로 둔다', async () => {
  renderApp('/facility?category=taxi')
  expect(await screen.findByText('이 시설의 위치는 아직 확인하지 못했습니다.')).toBeTruthy()
})

const same = (n: number, patch: Partial<Facility>): Facility[] =>
  Array.from({ length: n }, (_, i) => ({ ...detail.facilities.find(f => f.category === 'exchange')!, id: `same${i}`, name: '같은이름', ...patch }))
const bare: Partial<Facility> = { status: 'unverified', floor: undefined, description: undefined, hours: { type: 'unknown' } }
test('확인 중이고 이름이 같은 곳은 카드 하나로 묶는다', async () => {
  renderApp('/facility?category=exchange', { detail: { ...detail, facilities: same(3, bare) } })
  expect(await screen.findByRole('heading', { name: '같은이름 3곳' })).toBeTruthy()
  expect(screen.getAllByRole('heading', { name: /같은이름/ })).toHaveLength(1)
})
test('위치를 아는 곳은 이름이 같아도 따로 보여준다', async () => {
  renderApp('/facility?category=exchange', { detail: { ...detail, facilities: same(2, {}) } })
  expect(await screen.findAllByRole('heading', { name: '같은이름' })).toHaveLength(2)
})
test('한 항목이 여러 곳이면 카드와 접힌 목록 제목이 실제 곳 수를 보여준다', async () => {
  const inside = same(2, { ...bare, area: 'airside', places: 6 }).map(f => ({ ...f, id: `in.${f.id}` }))
  const { user } = renderApp('/facility?category=exchange', { detail: { ...detail, facilities: [...same(1, { ...bare, places: 4 }), ...inside, { ...same(1, { area: 'airside', name: '위치를 아는 곳', places: 3 })[0], id: 'known' }] } })
  expect(await screen.findByRole('heading', { name: '같은이름 4곳' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: /^출국 심사 후 이용 15곳/, expanded: false }))
  expect(screen.getByRole('heading', { name: '같은이름 12곳' })).toBeTruthy(); expect(screen.getByRole('heading', { name: '위치를 아는 곳 3곳' })).toBeTruthy()
})
test('터미널 이동 화면도 확인 중인 같은 셔틀을 묶는다', async () => {
  renderApp('/move', { detail: { ...detail, facilities: same(3, { ...bare, category: 'shuttle' }) } })
  expect(await screen.findByRole('heading', { name: '같은이름 3곳' })).toBeTruthy()
})

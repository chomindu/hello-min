import { findGates } from '../packages/core/src/gates.ts'
import { CATEGORIES } from '../packages/core/src/schema.ts'
import type { AirportDetail, Checked } from '../packages/core/src/schema.ts'
import { examplesFor } from '../packages/ui/src/screens/Home.tsx'
import { nightPlaces } from '../packages/core/src/arrive.ts'
import { isOpen } from '../packages/core/src/time.ts'
import { routesTo } from '../packages/core/src/transit.ts'
import { buildData, readAll, readContent } from '../scripts/build-data.ts'

const details = buildData(readAll(), 'preview').details
const get = (id: string) => details.find(d => d.airportId === id)!
const everyChecked = (d: AirportDetail): Checked[] => [...d.facilities, ...d.directions, ...d.airlines.map(a => a.purchase), ...d.counters, ...d.gates, ...d.routes, ...d.routes.flatMap(r => r.fare ? [r.fare] : []), ...d.routes.flatMap(r => r.boardings)]
const cards = readContent().cards.map((c: { id: string }) => c.id)
const KANA_HANJA = /[぀-ヿ㐀-鿿]/

describe.each(['HND', 'NRT', 'FUK', 'PUS', 'GMP'])('%s', code => {
  const d = get(code)
  test('모든 분류에 조사 상태가 있고, 조사한 자료에 출처와 날짜가 있으며, 확인됨은 없다', () => {
    for (const t of d.terminals) expect(Object.keys(t.survey).sort()).toEqual(CATEGORIES.map(c => c.id).sort())
    for (const x of everyChecked(d)) { expect(x.status).not.toBe('verified'); if (x.status === 'draft') { expect(x.sourceUrl).toBeTruthy(); expect(['2026-12-30', '2026-12-31']).toContain(x.checkedAt) } }
  })
  test('왼쪽·오른쪽, 이름 속 층, 번역하지 않은 글을 싣지 않는다', () => {
    expect(d.directions).toEqual([])
    for (const f of d.facilities) {
      expect(`${f.name} ${f.description ?? ''}`, f.id).not.toMatch(/왼쪽|오른쪽|^※/)
      expect(f.name, f.id).not.toMatch(/\d층|\b\dF\b/); expect(`${f.name} ${f.description ?? ''}`, f.id).not.toMatch(KANA_HANJA)
    }
    for (const s of d.routes.flatMap(r => r.stops)) expect(s.nameKo).not.toMatch(KANA_HANJA)
  })
  test('탑승구 옆 시설은 로비 시설로 적지 않는다', () => { for (const f of d.facilities) if (/\d번 (탑승구|게이트)/.test(f.description ?? '')) expect(f.area, f.id).not.toBe('public') })
  test('도착 로비에 여행객이 처음 찾는 시설이 있다', () => {
    const at = d.terminals.find(t => t.exits.length)!.id
    for (const c of ['exchange', 'sim', 'info', 'food', 'storage']) expect(d.facilities.some(f => f.terminalId === at && f.area === 'public' && f.category === c), c).toBe(true)
  })
  test('노선은 공항에서 시작하고, 카드가 실제로 있고, 첫차와 막차는 시각이다', () => {
    for (const r of d.routes) {
      if (r.stops.length) expect(r.stops[0].terminalId, r.id).toBeTruthy()
      for (const c of r.cards) expect(cards, r.id).toContain(c)
      for (const x of [r, ...r.boardings]) for (const t of [x.first, x.last]) if (t) expect(t, r.id).toMatch(/^\d{2}:\d{2}$/)
    }
  })
  test('다른 공항에도 있는 항공사는 이름과 주소가 같다', () => {
    const pick = ({ nameKo, nameEn, siteUrl, carrier, alliance, formerly }: AirportDetail['airlines'][number]) => ({ nameKo, nameEn, siteUrl, carrier, alliance, formerly })
    for (const o of details) for (const a of d.airlines) { const k = o.airlines.find(x => x.code === a.code); if (k) expect(pick(a), `${o.airportId} ${a.code}`).toEqual(pick(k)) }
  })
  test('상세 자료 파일은 400KB를 넘지 않는다', () => expect(Buffer.byteLength(JSON.stringify(d))).toBeLessThan(400_000))
})

test('찾기 칸의 예시는 그 공항에서 실제로 갈 수 있는 곳이다', () => {
  for (const a of readContent().airports as { id: string; countryId: 'KR' | 'JP' | 'HK'; hasDetail: boolean }[]) { const d = get(a.id); if (d) for (const to of examplesFor(a)) expect(routesTo(d.routes, to).length, `${a.id} ${to}`).toBeGreaterThan(0) }
})
test('층을 두 번 적지 않는다', () => { for (const c of ['HND', 'NRT', 'FUK', 'PUS', 'GMP']) for (const f of get(c).facilities) if (f.floor) expect(f.description?.startsWith(f.floor + ' ') ?? false, f.id).toBe(false) })

test('도착 터미널과 층', () => {
  expect(Object.fromEntries(['HND', 'NRT', 'FUK', 'PUS', 'GMP'].map(c => [c, get(c).terminals.flatMap(t => t.exits.map(e => `${t.id} ${e.floor}`))]))).toEqual({
    HND: ['T3 2층', 'T2 2층'], NRT: ['T1 1층', 'T1 1층', 'T2 1층', 'T3 1층'], FUK: ['INT 1층'], PUS: ['INT 1층'], GMP: ['INT 1층'] })
})
test.each([['HND', '시나가와', 'keikyu-tokyo'], ['HND', '하마마쓰초', 'monorail'], ['HND', '나리타공항', 'nrt-rail'], ['NRT', '우에노', 'skyliner'], ['NRT', '신주쿠', 'nex'], ['NRT', '하네다공항', 'access-express'],
  ['FUK', '하카타역', 'subway-kuko'], ['FUK', '덴진', 'subway-kuko'], ['FUK', '유후인', 'bus-yufuin'], ['FUK', '다자이후', 'bus-dazaifu'], ['PUS', '해운대', 'limo-1'], ['PUS', '서면', 'limo-2'], ['PUS', '사상', 'bglrt-sasang'],
  ['GMP', '홍대', 'arex-seoul'], ['GMP', '여의도', 'line9'], ['GMP', '광화문', 'line5'], ['GMP', '인천공항', 'arex-icn']])('%s에서 %s 가는 노선에 %s가 있다', (code, to, id) => expect(routesTo(get(code).routes, to).map(w => w.route.id)).toContain(id))

test('후쿠오카 지하철은 국내선에서만 탄다고 알린다', () => {
  const subway = get('FUK').routes.find(r => r.id === 'subway-kuko')!
  expect(subway.boardings.map(b => b.terminalId)).toEqual(['DOM']); expect(subway.caution).toMatch(/국내선 터미널에만/)
  expect(get('FUK').facilities.filter(f => f.category === 'shuttle').map(f => f.terminalId).sort()).toEqual(['DOM', 'INT'])
})
test.each([['51', 50], ['52B', 50], ['55', 53], ['503', 501], ['8', 1], ['82', 81]])('후쿠오카 탑승구 %s을 찾는다', (q, from) => expect(findGates(get('FUK').gates, q).map(g => g.from)).toEqual([from]))
test('탑승구 범위를 확인하지 못한 공항은 비워 둔다', () => { for (const c of ['HND', 'NRT', 'PUS', 'GMP']) expect(get(c).gates, c).toEqual([]) })
test('하네다와 나리타에는 밤새 여는 곳이 로비에 있다', () => { for (const [c, t] of [['HND', 'T3'], ['NRT', 'T2'], ['NRT', 'T3']]) expect(nightPlaces(get(c).facilities, t).length, `${c} ${t}`).toBeGreaterThan(0) })
test('이름에 외국어로 된 휴업 표시를 남기지 않는다', () => {
  const marked = details.flatMap(d => d.facilities).filter(f => /closed|休業|閉店/i.test(`${f.name} ${f.food?.nameLocal ?? ''}`))
  expect(marked.map(f => f.id)).toEqual([])
})
test('공사로 쉬는 하네다 요시노야는 이름만 보아도 휴업 중인 것을 안다', () => {
  const f = get('HND').facilities.find(x => x.id === 'HND.food.00065')!
  expect([f.name, f.food!.nameLocal, f.hours]).toEqual(['Yoshinoya(공사로 휴업 중)', '吉野家', { type: 'text', text: '휴업 중. 2027년 4월 하순에 다시 열 예정' }])
})
test('다시 문을 연 하네다 긴자 라이온은 휴업 표시 없이 평소 시간과 마지막 주문을 알린다', () => {
  const f = get('HND').facilities.find(x => x.id === 'HND.food.00363')!
  expect([f.name, f.hours, f.food!.lastOrder]).toEqual(['GINZA LION HANEDA MARKET PLACE', { type: 'daily', open: '11:00', close: '21:00' }, '20:30'])
})
test('여는 시각과 닫는 시각이 같은 영업 시간은 적지 않는다', () => {
  const same = details.flatMap(d => d.facilities).filter(f => f.hours.type === 'daily' && f.hours.open === f.hours.close)
  expect(same.map(f => f.id)).toEqual([])
})
const shop = (id: string) => get('HND').facilities.find(f => f.id === `HND.${id}`)!
// 한국어 페이지가 토요일을 빠뜨리고 옮긴 가게는 일본어 페이지를 출처로 적는다.
test.each([
  ['낮에 쉬는 식당', 'food.00027', '', '평일 11:00–15:00(마지막 주문 14:30), 17:00–21:00(마지막 주문 20:15). 토·일·일본 공휴일 11:00–21:00(마지막 주문 20:15)'],
  ['입장 마감이 따로 있는 식당', 'food.00034', '', '월–금 11:00–20:30(입장 마감 19:30, 마지막 주문 19:45), 토·일·일본 공휴일 10:30–21:00(입장 마감 20:00, 마지막 주문 20:15)'],
  ['격주로 쉬는 식당', 'food.00568', 'ko/', '11:00–15:00(마지막 주문 14:30), 17:00–22:00(마지막 주문 20:30). 둘째·넷째 수요일에는 쉽니다'],
  ['낮에 두 번 닫는 면세점', 'dutyfree.00463', 'ko/', '06:35–다음 날 01:15. 12:15–13:55, 15:25–16:40에는 잠시 닫습니다'],
  ['예약에 맞춰 여는 면세품 인도장', 'dutyfree.00468', 'ko/', '예약한 시간에 맞춰 엽니다'],
  ['주말에 일찍 여는 주점', 'food.00594', 'ko/', '평일 11:00–22:00, 토·일·일본 공휴일 10:00–22:00'],
  ['수요일에 쉬는 카페', 'cafe.00208', 'ko/', '09:00–19:30(마지막 주문 19:00). 수요일에는 쉽니다'],
  ['비행기에 맞춰 여는 도착 면세점', 'dutyfree.00464', 'ko/', '04:30–23:20 사이에 비행기 운항에 맞춰 엽니다'],
  ['닫는 시각이 날마다 다른 편의점', 'convenience.00475', 'ko/', '05:00부터 국내선 마지막 비행기가 도착할 때까지'],
])('하네다 가게의 영업 시간과 출처는 그 가게의 공식 페이지를 따른다: %s', (_, id, lang, text) => {
  expect([shop(id).hours, shop(id).sourceUrl]).toEqual([{ type: 'text', text }, `https://tokyo-haneda.com/${lang}shop_and_dine/detail/tenant_${id.split('.')[1]}.html`])
})
test.each([['food.00049', '02:29', '02:30'], ['food.85218', '00:59', '01:00'], ['food.00067', '01:59', '02:00'], ['food.100132', '01:59', '02:00']])('하네다의 새벽에 닫는 식당 %s: %s에는 열려 있고 %s에는 닫혀 있다', (id, open, closed) => {
  const at = (time: string) => isOpen(shop(id).hours, new Date(`2026-12-31T${time}:00+09:00`), 'Asia/Tokyo')
  expect([at(open), at(closed), at('05:00')]).toEqual([true, false, true])
})
// 마지막 주문 칸은 화면이 영업 시간 뒤에 붙인다. 글에도 적으면 두 번 나온다.
test('마지막 주문은 칸과 글 가운데 한 곳에만 적는다', () => {
  const twice = details.flatMap(d => d.facilities).filter(f => f.food?.lastOrder && f.hours.type === 'text' && f.hours.text.includes('마지막 주문'))
  expect(twice.map(f => f.id)).toEqual([])
})
test.each([
  ['HND.food.00067', { type: 'daily', open: '04:00', close: '02:00' }, '01:50'], ['HND.food.00174', { type: 'daily', open: '11:00', close: '21:30' }, '21:00'],
  // 연말에만 바뀐 시간이 아니라 평소 시간을 적는다
  ['HND.food.00192', { type: 'daily', open: '11:00', close: '20:20' }, '20:00'], ['HND.food.00003', { type: 'daily', open: '05:30', close: '19:00' }, '18:30'], ['HND.food.00374', { type: 'daily', open: '09:00', close: '21:00' }, '20:30'],
  ['FUK.food.int', { type: 'text', text: '07:00부터' }, '20:45'], ['FUK.cafe.int', { type: 'text', text: '07:00부터' }, '21:00'], ['NRT.food.botejyuexpress', { type: 'text', text: '05:00부터' }, '22:00'],
])('%s 음식점은 영업 시간과 마지막 주문을 따로 알린다', (id, hours, lastOrder) => {
  const f = get(id.slice(0, 3)).facilities.find(x => x.id === id)!
  expect([f.hours, f.food!.lastOrder]).toEqual([hours, lastOrder])
})
test('하네다 가게는 모두 영업 시간을 알리고 자기 공식 페이지를 출처로 적는다', () => {
  const shops = get('HND').facilities.filter(f => f.sourcePage === '쇼핑·식사')
  expect(shops.filter(f => f.hours.type === 'unknown').map(f => f.id)).toEqual([])
  const pages = (f: { id: string }) => ['', 'ko/'].map(lang => `https://tokyo-haneda.com/${lang}shop_and_dine/${f.id === 'HND.food.100099' ? 'sorachika' : `detail/tenant_${f.id.split('.')[2]}`}.html`)
  expect(shops.filter(f => !pages(f).includes(f.sourceUrl!)).map(f => f.id)).toEqual([])
})
// 공식 한국어 페이지가 "셋째 월요일"을 "제 3월"로 잘못 옮겨, 일본어 페이지를 출처로 적는다.
test('하네다 제2터미널 유초 은행 ATM은 셋째 월요일에 늦게 여는 것을 알린다', () => {
  expect([shop('atm.t2-3').hours, shop('atm.t2-3').sourceUrl]).toEqual([{ type: 'text', text: '05:00–23:55, 매월 셋째 월요일은 07:00–23:55' }, 'https://tokyo-haneda.com/service/facilities/bank.html'])
})
test('출국 심사 후라고 설명한 시설은 그 구역에, 하네다 도착 면세점은 로비로 나오기 전 구역에 둔다', () => {
  expect(details.flatMap(d => d.facilities).filter(f => f.description?.includes('출국 심사 후') && f.area !== 'airside').map(f => f.id)).toEqual([])
  expect(['dutyfree.00145', 'dutyfree.00464'].map(id => shop(id).area)).toEqual(['arrival', 'arrival'])
})
test('보안검색 앞뒤를 모르는 한국 공항 시설은 모른다고 적는다', () => {
  for (const c of ['PUS', 'GMP']) expect(get(c).facilities.some(f => /아직 확인하지 못했습니다/.test(f.description ?? '')), c).toBe(true)
})

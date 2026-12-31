import { directionFor, directionText } from '../packages/core/src/directions.ts'
import type { AirportDetail } from '../packages/core/src/schema.ts'
import { buildData, readAll } from '../scripts/build-data.ts'

const details = buildData(readAll(), 'preview').details
const get = (id: string) => details.find(d => d.airportId === id)!
const places = (d: AirportDetail) => [...d.facilities, ...d.counters, ...d.routes.flatMap(r => r.boardings)]
/** 화면에 나오는 방향 글. 방향이 없으면 null. */
const say = (exit: string, id: string) => {
  const d = get(id.slice(0, 3)), found = directionFor(d.directions, exit, id)
  return found && directionText(found, !!d.facilities.find(f => f.id === id)?.places)
}
const FLOOR = '(?:(?:지하 )?\\d층(?: \\d+번 승강장)?|지하)'
const MOVE = new RegExp(`^(?:엘리베이터|에스컬레이터|계단)로 ${FLOOR}(?:, (?:갈아타고|엘리베이터로|에스컬레이터로|계단으로) ${FLOOR})*$`)

// 공항이 공개한 지도에서 읽은 방향. 인천은 출입구 번호로 계산하므로 여기서 보지 않는다.
// 김해 제2입국장은 2024년에 생겼고, 그 출구가 그려진 공항 지도를 아직 찾지 못했다. 다른 출구의 방향을 대신 보여 주지 않도록 비워 둔다.
const NO_MAP = ['INTB']
describe.each(['HND', 'NRT', 'FUK', 'GMP', 'PUS'])('%s의 방향', code => {
  const d = get(code), exits = d.terminals.flatMap(t => t.exits.map(e => ({ ...e, terminalId: t.id })))
  const rows = d.directions.map(x => ({ x, key: `${x.exitId} ${x.targetId}`, exit: exits.find(e => e.id === x.exitId)!, place: places(d).find(p => p.id === x.targetId)! }))
  const wrong = (bad: (r: typeof rows[number]) => boolean) => rows.filter(bad).map(r => r.key)
  test('모든 출구에 방향이 있고, 한 출구에서 한 곳의 방향은 하나다', () => {
    for (const e of exits) expect(rows.some(r => r.x.exitId === e.id), e.id).toBe(!NO_MAP.includes(e.id))
    expect(rows.map(r => r.key).filter((k, i, all) => all.indexOf(k) !== i)).toEqual([])
  })
  test('어느 지도에서 읽었는지 알리고, 사람이 확인하기 전에는 확인됨이 아니다', () =>
    expect(wrong(({ x }) => x.status !== 'draft' || !x.sourceUrl || !x.sourcePage || !['2026-12-31', '2027-01-01'].includes(x.checkedAt!))).toEqual([]))
  test('그 출구가 있는 터미널에서 로비로 나온 사람이 갈 수 있는 곳에만 적는다', () =>
    expect(wrong(({ exit, place }) => place.terminalId !== exit.terminalId || place.area !== 'public')).toEqual([]))
  test('다른 층이면 그 층까지 가는 방법을 적고, 같은 층이면 적지 않는다', () => {
    expect(wrong(({ x }) => !!x.floorMove && !MOVE.test(x.floorMove))).toEqual([])
    const last = (move: string) => move.split(', ').at(-1)!.match(/(?:지하 )?\d층|지하/)![0]
    expect(wrong(({ x, exit, place }) => !!place.floor && (place.floor === exit.floor ? !!x.floorMove : !x.floorMove || last(x.floorMove) !== place.floor))).toEqual([])
  })
  test('거리는 10m 단위로 적는다', () => expect(wrong(({ x }) => x.distanceM !== undefined && (x.distanceM % 10 !== 0 || x.distanceM > 1000))).toEqual([]))
})

test.each(['HND', 'NRT'])('%s는 지도가 거리를 잴 수 있게 되어 있어 모든 방향에 거리가 있다', code => expect(get(code).directions.filter(x => !x.distanceM).map(x => x.targetId)).toEqual([]))
test('후쿠오카는 터미널 그림 밖에 있는 공유 자전거만 방향을 알리고 거리는 적지 않는다', () => expect(get('FUK').directions.filter(x => !x.distanceM).map(x => x.targetId)).toEqual(['FUK.rental.int']))
test.each(['GMP', 'PUS'])('%s는 공개된 지도가 축척에 맞지 않아 거리를 적지 않는다', code => expect(get(code).directions.filter(x => x.distanceM)).toEqual([]))
test.each([
  ['T3A', 'HND.exchange.t3', '출구에서 왼쪽, 약 50m'], ['T3A', 'HND.atm.t3-3', '출구에서 오른쪽, 약 20m'], ['T3A', 'HND.info.t3-2', '출구에서 정면, 약 40m'], ['T3A', 'HND.sim.t3', '출구에서 오른쪽, 약 60m'],
  ['T3A', 'HND.keikyu-tokyo.t3', '출구에서 정면, 약 80m'], ['T3A', 'HND.monorail.t3', '출구에서 정면, 약 70m'], ['T3A', 'HND.toilet.t3-4', '가장 가까운 곳은 출구에서 왼쪽, 약 80m'],
  ['T3A', 'HND.bus.01.t3', '출구에서 정면, 엘리베이터로 1층, 약 160m'], ['T3A', 'HND.taxi-tokyo.t3', '출구에서 정면, 엘리베이터로 1층, 약 100m'],
  ['T3A', 'HND.hotel.t3', '출구에서 오른쪽, 엘리베이터로 3층, 약 200m'], ['T3A', 'HND.deck.t3', '출구에서 오른쪽, 엘리베이터로 3층, 갈아타고 5층, 약 170m'],
  ['T2I', 'HND.info.t2-6', '출구에서 오른쪽, 약 30m'], ['T2I', 'HND.storage.t2-3', '출구에서 뒤쪽, 약 10m'], ['T2I', 'HND.atm.t2-11', '출구에서 정면, 약 30m'], ['T2I', 'HND.shuttle.t2', '출구에서 정면, 엘리베이터로 1층, 약 250m'],
  ['T2I', 'HND.monorail.t2', '출구에서 정면, 엘리베이터로 지하 1층, 약 180m'], ['T2I', 'HND.keikyu-tokyo.t2', '출구에서 정면, 엘리베이터로 지하 1층, 갈아타고 지하 2층, 약 310m'],
  ['T2I', 'HND.taxi-tokyo.t2', '출구에서 정면, 엘리베이터로 1층 19번 승강장, 약 90m'],
  ['T1S', 'NRT.exchange.t1-3', '출구에서 오른쪽, 약 20m'], ['T1S', 'NRT.exchange.t1', '가장 가까운 곳은 출구에서 왼쪽, 약 20m'], ['T1S', 'NRT.ticket.t1-4', '출구에서 정면, 약 30m'],
  ['T1S', 'NRT.info.t1-5', '출구에서 왼쪽, 약 100m'], ['T1S', 'NRT.taxi-flat.t1', '출구에서 정면, 약 60m'], ['T1S', 'NRT.bus.01.t1', '출구에서 정면, 약 50m'],
  ['T1S', 'NRT.skyliner.t1', '출구에서 정면, 에스컬레이터로 지하 1층, 약 130m'], ['T1S', 'NRT.prayer.t1-2', '출구에서 왼쪽, 엘리베이터로 3층, 약 130m'], ['T1N', 'NRT.ticket.t1-2', '출구에서 정면, 약 30m'],
  ['T1N', 'NRT.lcb-shibuya.t1', '출구에서 정면, 약 40m'], ['T1N', 'NRT.lcb-tokyo.t1', '출구에서 오른쪽, 약 120m'], ['T1N', 'NRT.info.t1-5', '출구에서 오른쪽, 약 100m'],
  ['T1N', 'NRT.nex.t1', '출구에서 정면, 에스컬레이터로 지하 1층, 약 120m'], ['T1N', 'NRT.access-express.t1', '출구에서 정면, 에스컬레이터로 지하 1층, 약 110m'], ['T2A', 'NRT.ticket.t2', '출구에서 정면, 약 30m'],
  ['T2A', 'NRT.exchange.t2-2', '출구에서 오른쪽, 약 30m'], ['T2A', 'NRT.atm.t2', '출구에서 오른쪽, 에스컬레이터로 지하 1층, 약 50m'], ['T2A', 'NRT.taxi-flat.t2', '출구에서 정면, 약 130m'],
  ['T2A', 'NRT.keisei-main.t2', '출구에서 오른쪽, 에스컬레이터로 지하 1층, 약 90m'], ['T2B', 'NRT.ticket.t2-2', '출구에서 정면, 약 20m'], ['T2B', 'NRT.exchange.t2-3', '출구에서 오른쪽, 약 20m'],
  ['T2B', 'NRT.prayer.t2-2', '출구에서 왼쪽, 약 40m'], ['T2B', 'NRT.taxi-flat.t2', '출구에서 정면, 약 130m'], ['T2B', 'NRT.nex.t2', '출구에서 왼쪽, 에스컬레이터로 지하 1층, 약 90m'],
  ['T3A', 'NRT.ticket.t3', '출구에서 정면, 약 30m'], ['T3A', 'NRT.atm.t3', '출구에서 왼쪽, 약 40m'], ['T3A', 'NRT.info.t3-2', '출구에서 정면, 에스컬레이터로 2층, 약 150m'],
  ['T3A', 'NRT.prayer.t3', '출구에서 정면, 에스컬레이터로 2층, 약 210m'],
  ['T2A', 'NRT.bus.01.t2', '출구에서 왼쪽, 약 80m'], ['T2B', 'NRT.lcb-shibuya.t2', '출구에서 정면, 약 50m'], ['T2A', 'NRT.bus.07.t2', '출구에서 정면, 약 50m'], ['T2B', 'NRT.lcb-tokyo.t2', '출구에서 정면, 약 50m'],
  ['T3A', 'NRT.lcb-tokyo.t3', '출구에서 뒤쪽, 약 70m'], ['T3A', 'NRT.bus.01.t3', '출구에서 뒤쪽, 약 160m'],
  ['INTA', 'FUK.atm.int', '출구에서 오른쪽, 약 10m'], ['INTA', 'FUK.info.int-2', '출구에서 정면, 약 40m'], ['INTA', 'FUK.exchange.int', '출구에서 정면, 약 60m'], ['INTA', 'FUK.shop.int', '출구에서 왼쪽, 약 30m'],
  ['INTA', 'FUK.storage.int', '가장 가까운 곳은 출구에서 오른쪽, 약 40m'], ['INTA', 'FUK.shuttle.int', '출구에서 오른쪽, 약 110m'], ['INTA', 'FUK.taxi.int', '출구에서 오른쪽, 약 140m'], ['INTA', 'FUK.bus-hakata.int', '출구에서 정면, 약 90m'],
  ['INTA', 'FUK.bus-yufuin.int', '출구에서 정면, 약 80m'], ['INTA', 'FUK.access.int', '출구에서 왼쪽, 약 100m'], ['INTA', 'FUK.food.int-11', '출구에서 정면, 엘리베이터로 3층, 약 100m'], ['INTA', 'FUK.deck.int', '출구에서 정면, 엘리베이터로 3층, 갈아타고 4층, 약 200m'],
  ['INTA', 'FUK.rental.int', '출구에서 오른쪽'],
  ['INTA', 'GMP.exchange.int', '출구에서 왼쪽'], ['INTA', 'GMP.sim.int', '출구에서 왼쪽'], ['INTA', 'GMP.sim.int-2', '출구에서 왼쪽'], ['INTA', 'GMP.pharmacy.int', '출구에서 오른쪽, 엘리베이터로 3층'],
  ['INTA', 'GMP.arex-seoul.int', '출구에서 왼쪽, 에스컬레이터로 지하'], ['INTA', 'GMP.line9.int', '출구에서 왼쪽, 에스컬레이터로 지하'], ['INTA', 'GMP.seohae.int', '출구에서 왼쪽, 에스컬레이터로 지하'],
  ['INTA', 'PUS.info.int', '출구에서 정면'], ['INTA', 'PUS.sim.int', '출구에서 정면'], ['INTA', 'PUS.sim.int-2', '출구에서 정면'], ['INTA', 'PUS.sim.int-4', '출구에서 오른쪽'], ['INTA', 'PUS.exchange.int', '출구에서 오른쪽'],
  ['INTA', 'PUS.ticket.int', '출구에서 오른쪽'], ['INTA', 'PUS.pharmacy.int', '출구에서 왼쪽, 엘리베이터로 2층'],
  ['INTA', 'PUS.cafe.int-7', '출구에서 오른쪽, 엘리베이터로 3층'], ['INTA', 'PUS.sim.int-5', '출구에서 오른쪽, 엘리베이터로 3층'],
])('공항 지도대로 방향을 알린다: %s에서 %s', (exit, id, text) => expect(say(exit, id)).toBe(text))
// 공항 안내 페이지는 타는 곳을 지하 1층이라고 하지만, 공항 지도의 개찰구는 그 아래층에 있다.
test('하네다 제1·제2터미널의 게이큐선 개찰구는 지하 2층이고, 지하 1층에서 더 내려간다고 알린다', () => {
  const gates = get('HND').routes.flatMap(r => r.boardings).filter(b => /^HND\.(keikyu-tokyo|keikyu-yokohama|nrt-rail)\.t[12]$/.test(b.id))
  expect(gates).toHaveLength(6)
  for (const b of gates) { expect(b.floor, b.id).toBe('지하 2층'); expect(b.description, b.id).toMatch(/게이큐선 개찰구.*지하 1층.*한 층 더 내려갑니다/); expect(b.sourceUrl, b.id).toMatch(/platinumaps\.jp/) }
})
// 지도에 표지가 없거나, 공식 목록과 지도의 곳 수가 다르면 지어내지 않고 비워 둔다.
test.each(['HND.sim.t2-2', 'HND.deck.t2-2', 'HND.post.t3', 'HND.smoking.t3', 'HND.nursing.t2-6', 'HND.water.t3', 'HND.aed.t3', 'HND.bus.other.t3', 'FUK.wifi.int',
  'NRT.shuttle.t2', 'NRT.lost.t1', 'NRT.hotel.t2-2', 'NRT.shop.t1cb01_t0001u', 'NRT.bus.17.t2', 'NRT.skyliner.t3', 'NRT.taxi-flat.t3',
  'GMP.sim.int-3', 'GMP.sim.int-4', 'GMP.info.int', 'GMP.cafe.int-2', 'GMP.food.int-5', 'PUS.sim.int-3', 'PUS.food.int', 'PUS.food.int-2', 'PUS.cafe.int', 'PUS.convenience.int', 'PUS.sim.int-7', 'PUS.bglrt-sasang.int'])('지도에서 확인하지 못한 %s의 방향은 비워 둔다', id =>
  expect(get(id.slice(0, 3)).directions.filter(x => x.targetId === id)).toEqual([]))

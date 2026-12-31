import { isFood } from '../packages/core/src/food.ts'
import { countPlaces } from '../packages/core/src/status.ts'
import type { Area, CategoryId } from '../packages/core/src/schema.ts'
import { buildData, readAll } from '../scripts/build-data.ts'

const { details } = buildData(readAll(), 'public'), drafts = buildData(readAll(), 'preview').details

/** 설명의 "N곳"이 그 시설의 곳 수가 아닌 항목: 안내 전화기, 승차장, 딸린 가게, 이용하는 항공사 */
const OTHER_COUNT = ['HND.info.t3-2', 'HKG.bus.coachhall', 'HKG.shop.t2', 'HKG.airline.t2']
/** 나리타는 "북쪽윙 2곳, 중앙빌딩"처럼 건물마다 적고, 수가 없으면 한 곳이다. */
const WING = /(?:제\d 새터라이트|새터라이트|북쪽윙|남쪽윙|중앙빌딩|본관)(?: (\d+)곳)?/g
test.each(drafts.map(d => [d.airportId, d] as const))('%s: 설명에 적은 곳 수와 places가 같다', (id, d) => {
  const wrong = d.facilities.filter(f => !OTHER_COUNT.includes(f.id)).flatMap(f => {
    const found = [...(f.description ?? '').replace(/두 곳/g, '2곳').matchAll(id === 'NRT' ? WING : /(\d+)곳/g)]
    const stated = found.reduce((n, m) => n + Number(m[1] ?? 1), 0)
    return found.length && stated > (f.places ?? 1) || found.length && id !== 'HKG' && stated !== (f.places ?? 1) ? [`${f.id}: 설명 ${stated}, places ${f.places ?? 1}`] : []
  })
  expect(wrong).toEqual([])
})

/** 공식 목록에서 센 수. [공항, 터미널, 분류, 구역, 이름, 곳 수] */
const OFFICIAL: [string, string, CategoryId, Area, string, number][] = [
  ['HND', 'T1', 'smoking', 'public', '흡연실', 8], ['HND', 'T1', 'smoking', 'domestic', '흡연실', 3], ['HND', 'T2', 'smoking', 'public', '흡연실', 11],
  ['HND', 'T3', 'smoking', 'public', '흡연실', 13], ['HND', 'T3', 'smoking', 'airside', '흡연실', 7], ['HND', 'T3', 'smoking', 'domestic', '흡연실', 1],
  ['HND', 'T1', 'nursing', 'public', '베이비룸', 10], ['HND', 'T1', 'nursing', 'domestic', '베이비룸', 7], ['HND', 'T2', 'nursing', 'public', '베이비룸', 9], ['HND', 'T2', 'nursing', 'domestic', '베이비룸', 9], ['HND', 'T2', 'nursing', 'airside', '베이비룸', 3],
  ['HND', 'T3', 'nursing', 'public', '베이비룸', 7], ['HND', 'T3', 'nursing', 'airside', '베이비룸', 11], ['HND', 'T3', 'nursing', 'arrival', '베이비룸', 2], ['HND', 'T3', 'nursing', 'domestic', '베이비룸', 1],
  ['HND', 'T1', 'storage', 'public', '물품보관함', 7], ['HND', 'T2', 'storage', 'public', '물품보관함', 6], ['HND', 'T1', 'charging', 'public', 'CHARGESPOT', 7], ['HND', 'T2', 'charging', 'domestic', 'CHARGESPOT', 5], ['HND', 'T3', 'stroller', 'public', '유모차 대여', 3], ['HND', 'T1', 'deck', 'public', '전망 데크', 3],
  // 하네다의 시설 목록에 있는 화장실, 식수대, 충전 자리, PC 데스크. 도착 구역의 화장실과 자판기는 공항 지도의 그림표를 센 수다.
  ['HND', 'T1', 'toilet', 'public', '화장실', 23], ['HND', 'T1', 'toilet', 'domestic', '화장실', 14],
  ['HND', 'T2', 'toilet', 'public', '화장실', 22], ['HND', 'T2', 'toilet', 'domestic', '화장실', 22], ['HND', 'T2', 'toilet', 'airside', '화장실', 5], ['HND', 'T2', 'toilet', 'arrival', '화장실', 8],
  ['HND', 'T3', 'toilet', 'public', '화장실', 14], ['HND', 'T3', 'toilet', 'domestic', '화장실', 1], ['HND', 'T3', 'toilet', 'airside', '화장실', 16], ['HND', 'T3', 'toilet', 'arrival', '화장실', 12],
  ['HND', 'T1', 'water', 'public', '식수대', 10], ['HND', 'T1', 'water', 'domestic', '식수대', 5], ['HND', 'T2', 'water', 'public', '식수대', 13], ['HND', 'T2', 'water', 'domestic', '식수대', 15], ['HND', 'T2', 'water', 'airside', '식수대', 3],
  ['HND', 'T3', 'water', 'public', '식수대', 6], ['HND', 'T3', 'water', 'domestic', '식수대', 1], ['HND', 'T3', 'water', 'arrival', '식수대', 3], ['HND', 'T3', 'water', 'airside', '식수대', 16],
  ['HND', 'T2', 'water', 'airside', '급수·온수기', 2], ['HND', 'T3', 'water', 'public', '급수·온수기', 3], ['HND', 'T3', 'water', 'airside', '급수·온수기', 3],
  ['HND', 'T1', 'charging', 'domestic', '무료 충전 자리', 12], ['HND', 'T2', 'charging', 'domestic', '무료 충전 자리', 8], ['HND', 'T2', 'charging', 'airside', '무료 충전 자리', 2], ['HND', 'T3', 'charging', 'public', '무료 충전 자리', 10],
  ['HND', 'T1', 'business', 'domestic', 'PC 데스크(본인 노트북용)', 13], ['HND', 'T2', 'business', 'domestic', 'PC 데스크(본인 노트북용)', 10], ['HND', 'T2', 'business', 'airside', 'PC 데스크(본인 노트북용)', 1],
  ['HND', 'T3', 'business', 'public', 'PC 데스크(본인 노트북용)', 6], ['HND', 'T3', 'business', 'airside', 'PC 데스크(본인 노트북용)', 16],
  ['HND', 'T1', 'access', 'public', '장애인 승하차장', 4], ['HND', 'T2', 'access', 'public', '장애인 승하차장', 4], ['HND', 'T3', 'access', 'public', '장애인 승하차장', 2],
  ['HND', 'T1', 'access', 'domestic', '심리 안정 공간(Calm Down)', 2], ['HND', 'T2', 'access', 'domestic', '심리 안정 공간(Calm Down)', 2], ['HND', 'T3', 'access', 'airside', '심리 안정 공간(Calm Down)', 2],
  ['HND', 'T1', 'laundry', 'public', '파우더룸(옷 갈아입는 곳)', 2], ['HND', 'T2', 'nursing', 'arrival', '베이비룸', 2],
  ['HND', 'T1', 'vending', 'public', '자판기', 33], ['HND', 'T1', 'vending', 'domestic', '자판기', 23], ['HND', 'T2', 'vending', 'public', '자판기', 18], ['HND', 'T2', 'vending', 'domestic', '자판기', 11], ['HND', 'T2', 'vending', 'airside', '자판기', 6],
  ['HND', 'T3', 'vending', 'public', '자판기', 14], ['HND', 'T3', 'vending', 'airside', '자판기', 8],
  ['NRT', 'T1', 'info', 'public', '안내 카운터', 7], ['NRT', 'T1', 'info', 'airside', '안내 카운터', 4], ['NRT', 'T2', 'info', 'public', '안내 카운터', 5], ['NRT', 'T2', 'info', 'airside', '안내 카운터', 3],
  ['NRT', 'T1', 'exchange', 'public', 'GPA 환전소', 4], ['NRT', 'T1', 'storage', 'public', '코인 로커', 9], ['NRT', 'T2', 'storage', 'public', '코인 로커', 11],
  ['FUK', 'DOM', 'toilet', 'public', '배리어프리 화장실', 14], ['FUK', 'DOM', 'atm', 'public', '세븐은행 ATM', 4], ['FUK', 'INT', 'dutyfree', 'airside', '면세점', 4],
  ['HKG', 'T1', 'nursing', 'airside', '수유실(탑승 구역)', 18], ['HKG', 'T1', 'nursing', 'arrival', '수유실(입국심사 전)', 9], ['HKG', 'T2', 'nursing', 'public', '수유실', 3], ['HKG', 'T2', 'nursing', 'airside', '수유실(출국장 안)', 2],
  ['HKG', 'T1', 'smoking', 'airside', '흡연실', 5], ['HKG', 'T1', 'smoking', 'arrival', '흡연실(입국심사 전)', 2],
  ['HKG', 'T1', 'water', 'arrival', '식수대(Water Zone)', 6], ['HKG', 'T1', 'water', 'airside', '식수대(Water Zone)', 22], ['HKG', 'T2', 'water', 'public', '식수대(Water Zone)', 3], ['HKG', 'T2', 'water', 'airside', '식수대(Water Zone)', 2],
  ['HKG', 'T1', 'water', 'arrival', '음수대(Drinking Fountain)', 10], ['HKG', 'T1', 'water', 'airside', '음수대(Drinking Fountain)', 5],
  ['HKG', 'T1', 'wifi', 'airside', '빠른 와이파이 구역(Hi-Speed WiFi)', 30], ['HKG', 'T1', 'lounge', 'airside', '무료 휴식 공간(Resting Lounge)', 19],
  ['HKG', 'T1', 'lounge', 'airside', '젖혀지는 의자가 있는 휴식 구역(Recharge Zone)', 5], ['HKG', 'T1', 'kids', 'airside', '아이 놀이 구역(Buzz Zone)', 3], ['HKG', 'T1', 'kids', 'airside', '영화·가상현실·게임 구역(Wonder Zone)', 4],
  ['HKG', 'T1', 'transfer', 'arrival', '환승 창구(E1, W1, M1)', 3], ['HKG', 'T1', 'info', 'public', '여행사 카운터', 6], ['HKG', 'T1', 'hotel', 'public', '호텔 카운터', 5],
  ['HKG', 'T1', 'atm', 'public', 'HSBC 현금인출기', 3], ['HKG', 'T1', 'atm', 'airside', '중국은행(홍콩) 현금인출기', 2], ['HKG', 'T1', 'convenience', 'public', '세븐일레븐', 2], ['HKG', 'T2', 'convenience', 'public', '세븐일레븐', 2], ['HKG', 'T1', 'pharmacy', 'airside', '매닝스(Mannings) 드러그스토어', 4],
  ['HKG', 'T1', 'cafe', 'airside', '스타벅스', 5], ['HKG', 'T1', 'cafe', 'airside', '프레타망제', 2], ['HKG', 'T1', 'food', 'airside', '원 미닛 고메', 2],
]
test.each(OFFICIAL)('공개용 %s %s %s %s %s는 %i곳이다', (airport, terminalId, category, area, name, count) =>
  expect(countPlaces(details.find(d => d.airportId === airport)!.facilities.filter(f => f.terminalId === terminalId && f.category === category && f.area === area && f.name === name))).toBe(count))
test.each(details.map(d => [d.airportId, d] as const))('%s: 공개용의 식당과 카페는 모두 음식점 화면에 나온다', (_, d) =>
  expect(d.facilities.filter(f => ['food', 'cafe'].includes(f.category) && !isFood(f)).map(f => f.id)).toEqual([]))

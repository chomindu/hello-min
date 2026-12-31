import { expect, test } from 'vitest'
import { readAll } from '../scripts/build-data.ts'
import type { AirportDetail } from '../packages/core/src/schema.ts'

const details = readAll().details as AirportDetail[]
const get = (id: string) => details.find(d => d.airportId === id)!
const drafts = (id: string) => get(id).facilities.filter(f => f.status === 'draft')

// 공식 페이지를 자동으로 열 수 없어 아직 맞춰 보지 못한 곳. 맞춰 본 뒤에 줄인다 (2027-01-01)
test('나리타 시설은 공식 자료끼리 층이 다른 도착면세점 말고는 모두 확인됨이다', () => expect(drafts('NRT').map(f => f.id)).toEqual(['NRT.dutyfree.fa-so-la_arrival_duty_free_t3']))
test('하네다에서 확인 전인 시설은 봇 확인이 뜨는 공항 지도와 열리지 않는 매장 페이지가 출처인 41곳뿐이다', () => {
  expect(drafts('HND').length).toBe(41)
  for (const f of drafts('HND')) expect(f.sourceUrl, f.id).toMatch(/platinumaps\.jp|matsukiyococokara-online\.com|jreast\.co\.jp/)
})
test('홍콩에서 확인 전인 시설은 봇 확인이 뜨는 쇼핑 페이지가 출처인 14곳뿐이다', () => {
  expect(drafts('HKG').length).toBe(14)
  for (const f of drafts('HKG')) expect(f.sourceUrl, f.id).toContain('/shop-dine/shopping/')
})
test.each(['NRT', 'HND', 'HKG'])('%s에서 확인됨으로 바꾼 시설은 맞춰 본 날짜와 출처가 있다', id => {
  for (const f of get(id).facilities.filter(f => f.status === 'verified')) { expect(f.checkedAt, f.id).toBe('2027-01-01'); expect(f.sourceUrl, f.id).toBeTruthy() }
})
test('나리타와 하네다의 방향과 거리는 다시 재기 전까지 확인 전이다', () => { for (const id of ['NRT', 'HND']) expect(get(id).directions.every(x => x.status === 'draft'), id).toBe(true) })
test('하네다 탑승구는 층이 엇갈리는 140–149번 말고는 확인됨이다', () => expect(get('HND').gates.filter(g => g.status !== 'verified').map(g => g.from)).toEqual([140]))
test('하네다 유실물 채팅에 다른 공항의 응대 시간을 적지 않는다', () => { for (const t of ['t1', 't2', 't3']) expect(get('HND').facilities.find(f => f.id === `HND.lost.${t}`)!.description).toMatch(/채팅\(find chat\)으로도 물어볼 수 있습니다/) })

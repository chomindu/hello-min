import { routesTo, stopsFor } from '../packages/core/src/transit.ts'
import { detail } from './fixtures/content.ts'
const r = detail.routes[0]
test('급행이 지나치는 역에는 완행만 나온다', () => expect(routesTo([r], '중간').map(x => x.services)).toEqual([['local']]))
test('현지 글자로도 찾는다', () => expect(routesTo([r], '中間')).toHaveLength(1))
test('급행 표는 통과역을 표시한다', () => expect(stopsFor(r, 'exp').map(x => x.stopsHere)).toEqual([true, false, true]))
test('열차 종류를 고르지 않으면 모두 정차로 본다', () => expect(stopsFor(r, null).every(x => x.stopsHere)).toBe(true))
test('목적지로 가는 노선을 모두 찾고 출발역은 목적지로 보지 않는다', () => {
  expect(routesTo(detail.routes, '종점역').map(x => x.route.id)).toEqual(['r1', 'r2'])
  expect(routesTo([r], '테스트공항')).toEqual([])
})
test('빈 검색어는 결과가 없다', () => expect(routesTo([r], ' ')).toEqual([]))

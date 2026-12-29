import { routesTo, stopsFor } from '../packages/core/src/transit.ts'
import type { Route, Stop } from '../packages/core/src/schema.ts'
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

const stop = (nameKo: string, patch: Partial<Stop> = {}): Stop => ({ nameKo, nameLocal: nameKo, serves: ['exp'], transfers: [], ...patch })
const line = (id: string, name: string, stops: Stop[], toward = '먼곳'): Route => ({ ...r, id, name, nameLocal: name, toward, number: undefined, stops: [stop('공항', { terminalId: 'T1' }), ...stops] })
const osaka = [
  line('haruka', '하루카', [stop('덴노지'), stop('오사카'), stop('신오사카'), stop('교토')]),
  line('um', '오사카역앞 리무진', [stop('한큐 3번가'), stop('레스파이어', { aliases: ['오사카역', '우메다'] })]),
  line('itm', '오사카공항(이타미) 리무진', [stop('오사카공항 남쪽')], '오사카공항'),
  line('ky', '교토 리무진', [stop('교토역 하치조구치')]), line('nr', '나라 리무진', [stop('나라현 컨벤션센터'), stop('JR나라')]),
  line('oc', '리무진', [stop('난바(OCAT)')]),
]
const found = (q: string) => routesTo(osaka, q).map(w => `${w.route.id}:${w.stop?.nameKo ?? ''}`)
test.each([
  ['오사카역', ['haruka:오사카', 'um:레스파이어']], ['우메다', ['um:레스파이어']], ['신오사카역', ['haruka:신오사카']], ['난바역', ['oc:난바(OCAT)']],
  ['교토역', ['haruka:교토', 'ky:교토역 하치조구치']], ['나라', ['nr:JR나라']], ['오사카공항', ['itm:오사카공항 남쪽']], ['이타미', ['itm:']], ['하루카', ['haruka:']],
])('여행객이 흔히 쓰는 말로 찾는다: %s', (q, ways) => expect(found(q)).toEqual(ways))
test('오사카로 찾을 때 오사카공항행은 넣지 않는다', () => expect(found('오사카')).toEqual(['haruka:오사카', 'um:레스파이어']))

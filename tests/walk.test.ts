import { walkGroups, walkTo } from '../packages/core/src/walk.ts'
import type { Walk } from '../packages/core/src/schema.ts'
const walk: Walk = { status: 'draft', asOf: '2019-07-11', from: [{ name: '2번 출국장', minutes: { 1: 7, 12: 3 } }, { name: '3번 출국장', minutes: { 12: 9 } }] }
test('적힌 곳만, 출발하는 곳마다 돌려준다', () => {
  expect(walkTo(walk, '12')).toEqual([{ name: '2번 출국장', minutes: 3 }, { name: '3번 출국장', minutes: 9 }])
  expect(walkTo(walk, '1')).toEqual([{ name: '2번 출국장', minutes: 7 }])
  expect(walkTo(walk, '99')).toEqual([]); expect(walkTo(undefined, '1')).toEqual([]); expect(walkTo(walk, 'constructor')).toEqual([])
})
test('원문을 확인하지 못한 시간표는 쓰지 않는다', () => expect(walkTo({ ...walk, status: 'unverified' }, '12')).toEqual([]))
test('걸리는 시간이 같은 구역끼리 묶어 가까운 곳부터 놓는다', () =>
  expect(walkGroups({ F: 11, G: 10, H: 11, A: 16 })).toEqual([{ minutes: 10, places: ['G'] }, { minutes: 11, places: ['F', 'H'] }, { minutes: 16, places: ['A'] }]))

import { findGates } from '../packages/core/src/gates.ts'
import type { GateZone } from '../packages/core/src/schema.ts'
const zone = (id: string, from: number, to: number, suffixes?: string[]) =>
  ({ id, terminalId: 'T1', from, to, suffixes, flights: 'both', steps: [], status: 'draft' }) as GateZone
const zones = [zone('a', 1, 15), zone('b', 80, 90, ['A', 'B'])]
test.each([['12', ['a']], ['１２', ['a']], [' 12 ', ['a']], ['81a', ['b']], ['81', ['b']], ['12A', []], ['16', []], ['0', []], ['abc', []], ['', []]])(
  '탑승구 %s', (q, ids) => expect(findGates(zones, q).map(z => z.id)).toEqual(ids))

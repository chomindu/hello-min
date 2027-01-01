import type { GateZone } from './schema.ts'

export function parseGate(input: string) {
  const m = /^([A-Z])?(\d{1,3})([A-Z])?$/.exec(input.normalize('NFKC').replace(/\s+/g, '').toUpperCase())
  return m ? { prefix: m[1], number: Number(m[2]), suffix: m[3] } : null
}

export function gateRange({ prefix = '', from, to }: GateZone) {
  return from === to ? prefix + from : `${prefix}${from}–${prefix}${to}`
}

/** 터미널끼리 번호가 겹칠 수 있어 배열로 돌려준다. */
export function findGates(zones: GateZone[], input: string): GateZone[] {
  const gate = parseGate(input)
  if (!gate) return []
  return zones.filter(z => z.prefix === gate.prefix && gate.number >= z.from && gate.number <= z.to && (!gate.suffix || z.suffixes?.includes(gate.suffix)))
}

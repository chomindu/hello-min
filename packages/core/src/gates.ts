import type { GateZone } from './schema.ts'

export function parseGate(input: string): { number: number; suffix?: string } | null {
  const m = /^(\d{1,3})([A-Z])?$/.exec(input.normalize('NFKC').replace(/\s+/g, '').toUpperCase())
  return m ? { number: Number(m[1]), suffix: m[2] } : null
}

/** 터미널끼리 번호가 겹칠 수 있어 배열로 돌려준다. */
export function findGates(zones: GateZone[], input: string): GateZone[] {
  const gate = parseGate(input)
  if (!gate) return []
  return zones.filter(z => gate.number >= z.from && gate.number <= z.to && (!gate.suffix || z.suffixes?.includes(gate.suffix)))
}

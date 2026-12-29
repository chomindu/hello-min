import { SITUATIONS } from '../packages/core/src/schema.ts'
import type { Dialogue, Phrase } from '../packages/core/src/schema.ts'
import { DIALOGUE_ORDER, keyOf } from '../packages/core/src/phrases.ts'
import { PhraseSchema } from '../packages/core/src/schema.ts'
import { readFileSync } from 'node:fs'

const read = (name: string) => JSON.parse(readFileSync(`data/phrases/${name}.json`, 'utf8'))
const phrases: Phrase[] = [...read('ja'), ...read('en')]
const dialogues: Dialogue[] = read('dialogues')
const keys = (lang: string) => phrases.filter(p => p.lang === lang).map(p => keyOf(p.id)).sort()

test('일본어와 영어의 문장 키가 같다', () => { expect(keys('ja').length).toBeGreaterThan(0); expect(keys('ja')).toEqual(keys('en')) })
test('11개 상황마다 표지판 단어와 말할 문장이 있다', () => {
  for (const s of SITUATIONS) for (const kind of ['sign', 'say']) expect(phrases.some(p => p.situation === s.id && p.kind === kind), `${s.id} ${kind}`).toBe(true)
})
test('민감한 상황은 모두 표시되고 검수 전이다', () => {
  for (const p of phrases) {
    if (['emergency', 'immigration'].includes(p.situation) || /알레르기/.test(p.ko)) expect(p.sensitive, p.id).toBe(true)
    expect(p.reviewed, p.id).toBe(false)
  }
})
test('로비 대화는 12개이고 없는 문장을 가리키지 않는다', () => {
  expect(dialogues.map(d => d.id).sort()).toEqual([...DIALOGUE_ORDER].sort())
  const known = new Set(keys('ja'))
  for (const d of dialogues) for (const r of [...d.ask, ...d.replies, ...d.follow])
    for (const cur of ['KRW', 'JPY', 'HKD']) expect(known.has(r.replace('{currency}', cur)), `${d.id} ${r}`).toBe(true)
})
test('빈칸은 두 언어와 발음에 모두 있다', () => {
  for (const p of phrases) { PhraseSchema.parse(p); for (const t of [p.ko, p.local, p.reading]) expect(t.includes('○○'), p.id).toBe(Boolean(p.slot)) }
})

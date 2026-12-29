import { SITUATIONS } from '../packages/core/src/schema.ts'
import type { Dialogue, Phrase } from '../packages/core/src/schema.ts'
import { DIALOGUE_ORDER, keyOf } from '../packages/core/src/phrases.ts'
import { PhraseSchema } from '../packages/core/src/schema.ts'
import { readFileSync } from 'node:fs'

const read = (name: string) => JSON.parse(readFileSync(`data/phrases/${name}.json`, 'utf8'))
const phrases: Phrase[] = [...read('ja'), ...read('en'), ...read('yue')]
const dialogues: Dialogue[] = read('dialogues')
const keys = (lang: string) => phrases.filter(p => p.lang === lang).map(p => keyOf(p.id)).sort()

test('일본어, 영어, 광둥어의 문장 키가 같다', () => { expect(keys('ja').length).toBeGreaterThan(0); expect(keys('ja')).toEqual(keys('en')); expect(keys('yue')).toEqual(keys('en')) })
test('세 언어의 같은 문장은 상황, 종류, 빈칸, 민감 표시가 같다', () => {
  const shape = (lang: string) => Object.fromEntries(phrases.filter(p => p.lang === lang).map(p => [keyOf(p.id), [p.situation, p.kind, p.slot, p.sensitive]]))
  expect(shape('ja')).toEqual(shape('en')); expect(shape('yue')).toEqual(shape('en'))
})
test('광둥어는 한자로 적고 한글로 읽는 법을 단다', () => {
  for (const p of phrases.filter(x => x.lang === 'yue')) {
    expect(p.local, p.id).toMatch(/[一-鿿]/); expect(p.reading, p.id).toMatch(/^[가-힣○ ,?.]+$/)
    // 중국 본토의 간체자와 보통화 말투가 섞이지 않게 한다
    expect(p.local, p.id).not.toMatch(/[这个们么吗请谢车门机场证钱币号东卫]|什麼|哪裡|這裡|沒有/)
  }
})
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
test('빈칸은 세 언어와 발음에 모두 있다', () => {
  for (const p of phrases) { PhraseSchema.parse(p); for (const t of [p.ko, p.local, p.reading]) expect(t.includes('○○'), p.id).toBe(Boolean(p.slot)) }
})

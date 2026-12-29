import { CATEGORIES } from './schema.ts'
import type { Content, Dialogue, Lang, Phrase } from './schema.ts'

export const LANG_NAMES: Record<Lang, string> = { ja: '일본어', yue: '광둥어', en: '영어' }
export const DIALOGUE_ORDER = ['where', 'wifi', 'exchange', 'sim', 'ticket', 'taxi', 'rental', 'luggage', 'pickup', 'meal', 'latenight', 'airline']

export const fillSlot = (local: string, value: string) => local.replaceAll('○○', value)

const PARTICLES: [string, string][] = [['은', '는'], ['을', '를'], ['이', '가'], ['과', '와']]
/** 앞말의 받침에 맞춰 조사를 바꾼다. */
export function fillKo(ko: string, value: string): string {
  const code = value.charCodeAt(value.length - 1) - 0xac00
  const vowel = code >= 0 && code <= 11171 && code % 28 === 0
  const fixed = vowel ? PARTICLES.reduce((t, [closed, open]) => t.replaceAll(`○○${closed} `, `○○${open} `), ko) : ko
  return fillSlot(fixed, value)
}

export const keyOf = (id: string) => id.replace(/\.(ja|yue|en)$/, '')

/** 같은 문장의 언어별 표현을 정한 언어 순서로 모은다. */
export function phraseSet(content: Content, key: string, langs: Lang[], currency = ''): Phrase[] {
  const wanted = key.replace('{currency}', currency)
  return langs.flatMap(lang => content.phrases.find(p => p.id === `${wanted}.${lang}`) ?? [])
}

export function phraseSets(content: Content, situation: Phrase['situation'], kind: Phrase['kind'], langs: Lang[]): Phrase[][] {
  const keys = new Set(content.phrases.filter(p => p.situation === situation && p.kind === kind && langs.includes(p.lang)).map(p => keyOf(p.id)))
  return [...keys].map(k => phraseSet(content, k, langs))
}

export function orderedDialogues(dialogues: Dialogue[]): Dialogue[] {
  const rank = (d: Dialogue) => { const i = DIALOGUE_ORDER.indexOf(d.id); return i < 0 ? DIALOGUE_ORDER.length : i }
  return [...dialogues].sort((a, b) => rank(a) - rank(b))
}

/** 위치를 물을 수 있는 낱말: 시설 분류와 출구·탑승구의 표지판 단어. */
export function placeWords(content: Content, langs: Lang[]): { key: string; categoryId: string | null; words: Phrase[] }[] {
  return [...CATEGORIES.map(c => c.id as string), 'exit', 'gate'].flatMap(id => {
    const words = phraseSet(content, `sign.${id}`, langs)
    return words.length ? [{ key: id, categoryId: id === 'exit' || id === 'gate' ? null : id, words }] : []
  })
}

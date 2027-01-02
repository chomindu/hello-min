import l0 from './locales/en.json'
import l1 from './locales/ja.json'
import l2 from './locales/zh-Hans.json'
import l3 from './locales/zh-Hant.json'
import l4 from './locales/es.json'
import l5 from './locales/th.json'
import l6 from './locales/vi.json'
import l7 from './locales/uk.json'
import l8 from './locales/ar.json'
import l9 from './locales/id.json'
import l10 from './locales/ms.json'
import l11 from './locales/da.json'
import l12 from './locales/de.json'
import l13 from './locales/fr.json'
import l14 from './locales/it.json'

export const languages = [
  { id: 'ko', name: '한국어' },
  { id: 'en', name: 'English' },
  { id: 'ja', name: '日本語' },
  { id: 'zh-Hans', name: '简体中文' },
  { id: 'zh-Hant', name: '繁體中文' },
  { id: 'es', name: 'Español' },
  { id: 'th', name: 'ภาษาไทย' },
  { id: 'vi', name: 'Tiếng Việt' },
  { id: 'uk', name: 'Українська' },
  { id: 'ar', name: 'العربية' },
  { id: 'id', name: 'Bahasa Indonesia' },
  { id: 'ms', name: 'Bahasa Melayu' },
  { id: 'da', name: 'Dansk' },
  { id: 'de', name: 'Deutsch' },
  { id: 'fr', name: 'Français' },
  { id: 'it', name: 'Italiano' },
] as const
export type Language = typeof languages[number]['id']
export const catalog: Record<Exclude<Language, 'ko'>, typeof l0> = {
  'en': l0,
  'ja': l1,
  'zh-Hans': l2,
  'zh-Hant': l3,
  'es': l4,
  'th': l5,
  'vi': l6,
  'uk': l7,
  'ar': l8,
  'id': l9,
  'ms': l10,
  'da': l11,
  'de': l12,
  'fr': l13,
  'it': l14,
}

const equivalents = new Map([
  ['도움이 필요해요', '문제가 생겼어요'], ['홈으로 돌아가기', '홈'],
  ['온라인으로 미리 신청', '온라인으로 미리 신청하기'], ['여행 준비 목록', '오기 전 준비 목록'],
  ['여권·비자 확인', '여권·비자'], ['긴급 연락처 바로가기', '긴급 연락처 보기'],
  ['공항 바꾸기', '공항 다시 고르기'], ['여행지', '갈 나라'],
])

export function label(lang: Language, source: string) {
  if (lang === 'ko') return source
  const labels: Record<string, string> = catalog[lang]
  if (Object.hasOwn(labels, source)) return labels[source]
  const same = equivalents.get(source)
  if (same) return labels[same]
  const more = /^(.+)( \+\d+)$/.exec(source)
  if (more && Object.hasOwn(labels, more[1])) return labels[more[1]] + more[2]
  if (source.startsWith('다음 단계 · ')) {
    const title = source.slice('다음 단계 · '.length)
    if (Object.hasOwn(labels, title)) return labels['이어서'] + ' · ' + labels[title]
  }
  if (/^여행 순서 \d+ \/ \d+$/.test(source)) return source.replace('여행 순서', labels['여행 순서'])
  if (source.endsWith(' 추천 회화')) {
    const title = source.slice(0, -' 추천 회화'.length)
    if (Object.hasOwn(labels, title)) return labels[title] + ' · ' + labels['추천 회화']
  }
  if (source.startsWith('시설 위치까지 있는 공항: ')) return source.replace('시설 위치까지 있는 공항', labels['시설 위치까지 있는 공항'])
  return undefined
}

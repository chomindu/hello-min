import { writeFileSync } from 'node:fs'
import { buildData, readAll } from './build-data.ts'
import { CATEGORIES, guideFor, SITUATIONS } from '../packages/core/src/schema.ts'
import { USE_TOPICS, PREP_TOPICS, TROUBLE_TOPICS } from '../packages/core/src/prep.ts'
import { phraseSet, phraseSets } from '../packages/core/src/phrases.ts'

const source = readAll()
const { content: c, details } = buildData(source, 'public')
const raw = buildData(source, 'preview').content
const lines = ['# 공개용 여행 안내 자료 점검표', '', '다시 만들려면 `npx tsx scripts/traveler-audit.ts`를 실행합니다. 수치는 등록 자료 기준입니다. 미확인은 현장에 시설이 없다는 뜻이 아닙니다. 화면에서 별도로 제공하는 기본 체크 목록과 공식 링크는 집계하지 않습니다.', '']
function table(title: string, columns: string[], rows: (string | number)[][]) {
  const row = (r: (string | number)[]) => '| ' + r.join(' | ') + ' |'
  lines.push('## ' + title, '', row(columns), row(columns.map(() => '---')), ...rows.map(row), '')
}
const verified = (x: { status: string }) => x.status === 'verified'
table('나라별 공개 항목 수 / 전체 등록 수', ['나라','준비 목록','온라인 신청','반입 물품','감염병','교통카드 상세'], c.countries.map(country => {
  const count = (list: { countryId: string; status: string }[]) => {
    const items = list.filter(i => i.countryId === country.id)
    return items.filter(verified).length + '/' + items.length
  }
  return [country.name, count(raw.prep), count(raw.prep.filter(x => x.online)), count(raw.carry), count(raw.diseases), count(raw.cards)]
}))
const countries = c.countries.map(x => x.name)
for (const [section, title, topics] of [
  ['prep','여행 준비',PREP_TOPICS], ['use','공항 이용',USE_TOPICS], ['trouble','문제 해결',TROUBLE_TOPICS],
] as const) {
  table(title, ['세부 메뉴', ...countries], Object.entries(topics).map(([topic, name]) => [
    name, ...c.countries.map(country => guideFor(c.guides, country.id, section, topic)?.status === 'verified' ? '확인' : '미확인'),
  ]))
}
table('공항별 확인된 자료 수', ['공항','시설 레코드','체크인 항공사','탑승구 구간','교통 노선','승차 위치','출구 기준 방향'], details.map(d => [
  d.airportId, d.facilities.filter(verified).length, new Set(d.counters.filter(x => verified(x) && ['checkin','both'].includes(x.use)).map(x => x.airlineId)).size,
  d.gates.filter(verified).length, d.routes.filter(verified).length, d.routes.filter(verified).flatMap(x => x.boardings).filter(verified).length, d.directions.filter(verified).length,
]))
for (const d of details) {
  table(d.airportId + ' 시설·교통 분류', ['분류','세부 항목', ...d.terminals.map(t => t.name)], CATEGORIES.map(k => [
    k.group, k.label, ...d.terminals.map(t => ({ present: '확인', absent: '없음 확인', unknown: '미확인' })[t.survey[k.id] ?? 'unknown']),
  ]))
}
table('시설별 이용 방법', ['분류','항목', ...countries], CATEGORIES.map(k => [
  k.group, k.label, ...c.countries.map(country => guideFor(c.guides, country.id, 'howto', k.id)?.status === 'verified' ? '확인' : '미확인'),
]))
const langs = ['ja','en','yue'] as const
table('회화에 표시되는 문장 수 (말하기 / 표지판 / 대답)', ['상황','일본어','영어','광둥어'], SITUATIONS.map(s => [
  s.label, ...langs.map(lang => (['say','sign','reply'] as const).map(kind => phraseSets(c, s.id, kind, [lang]).length).join(' / ')),
]))
table('로비 대화 (묻기 / 대답 / 이어서)', ['상황', ...countries], c.dialogues.map(d => [
  d.title, ...c.countries.map(country => [d.ask,d.replies,d.follow].map(keys => keys.filter(key => phraseSet(c, key, country.languages, country.currency).length).length).join(' / ')),
]))
lines.push('공개 회화 ' + c.phrases.length + '개 중 검수 전 ' + c.phrases.filter(p => !p.reviewed).length + '개. 검수 전 민감 문장은 제외했습니다.', '')
writeFileSync('docs/review/traveler-menu.md', lines.join('\n'))

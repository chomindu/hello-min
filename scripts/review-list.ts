import { mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { directionText, doorDirections, SIDES } from '../packages/core/src/directions.ts'
import { CATEGORIES, SERVICE_LABELS, SITUATIONS } from '../packages/core/src/schema.ts'
import type { AirportDetail, Area, Checked, Content, Country } from '../packages/core/src/schema.ts'
import { buildData, readAll } from './build-data.ts'

const cell = (text: string | undefined) => (text ?? '').replace(/\s*\n\s*/g, ' ').replaceAll('|', '\\|') || '—'
const source = (x: Checked) => x.sourceUrl ? [`[출처](${x.sourceUrl})`, x.sourcePage].filter(Boolean).join(' ') : '—'
const table = (head: string[], rows: (string | undefined)[][]) => [
  `| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map(r => `| ${r.map(cell).join(' | ')} |`), ''].join('\n')
const isDraft = (x: Checked) => x.status === 'draft'
const section = (title: string, head: string[], rows: (string | undefined)[][]) => rows.length ? `## ${title}\n\n${table([...head, '출처', '확인'], rows)}` : ''
const HELP = '출처를 열어 내용이 맞으면 확인란에 표시해 주세요. 틀린 것은 옆에 적어 주세요. 이 파일은 `npm run review`로 다시 만들어지므로 표시한 것은 따로 보관하세요.'

export function reviewAirport(d: AirportDetail, name: string): string {
  const terminal = (id: string) => d.terminals.find(t => t.id === id)?.name ?? id
  const exit = (id: string) => d.terminals.flatMap(t => t.exits).find(e => e.id === id)?.name ?? id
  const where = (x: { terminalId: string; floor?: string; description?: string; area: Area; door?: number }) => [terminal(x.terminalId), x.floor, x.description, x.door && `${x.door}번 출입구`, { public: '', airside: '출국 심사 후', arrival: '로비로 나오기 전', domestic: '국내선 보안구역' }[x.area]].filter(Boolean).join(', ')
  const hours = (h: AirportDetail['facilities'][number]['hours']) => ({ always: () => '24시간', daily: () => h.type === 'daily' ? `${h.open}–${h.close}` : '', text: () => h.type === 'text' ? h.text : '', unknown: () => '시간 확인 중' })[h.type]()
  const boardings = d.routes.flatMap(r => r.boardings)
  const targets = [...d.facilities, ...d.counters, ...boardings]
  // 출입구 번호로 계산한 방향은 배치도 표 하나만 확인하면 된다
  const key = (x: AirportDetail['directions'][number]) => JSON.stringify([x.exitId, x.targetId, x.side, x.sourceUrl])
  const computed = new Set(doorDirections(d.terminals, targets).map(key))
  const written = d.directions.filter(x => !computed.has(key(x)))
  const maps = d.terminals.flatMap(t => t.doorMap ? [{ t, map: t.doorMap }] : [])
  const direction = (id: string) => written.filter(x => x.targetId === id).map(x => `${exit(x.exitId)}: ${directionText(x)}`).join(' / ')
    || (d.directions.some(x => x.targetId === id) ? '배치도로 계산' : '방향 확인 중')
  const all: Checked[] = [...d.facilities, ...written, ...maps.map(m => m.map), ...d.airlines.map(a => a.purchase), ...d.counters, ...d.gates, ...d.routes, ...boardings]
  const missing = d.terminals.map(t => `- ${t.name}: ${CATEGORIES.filter(c => t.survey[c.id] === 'unknown').map(c => c.label).join(', ') || '없음'}`)
  return [
    `# ${name} 확인 목록`, '', `초안 ${all.filter(isDraft).length}개, 확인 중 ${all.filter(x => x.status === 'unverified').length}개, 방향을 모르는 곳 ${targets.filter(t => !d.directions.some(x => x.targetId === t.id)).length}개`, '', HELP, '',
    '## 아직 위치를 찾지 못한 것', '', ...missing, ...(d.gates.length ? [] : ['- 탑승구 구역 전체']), ...(d.counters.length ? [] : ['- 항공사 카운터 전체']), '',
    section('출입구 배치도', ['터미널', '입국장 출구', '바로 앞 출입구 번호', '작은 번호가 있는 쪽'], maps.filter(m => isDraft(m.map)).flatMap(({ t, map }) =>
      Object.entries(map.spans).map(([id, [low, high]]) => [t.name, exit(id), `${low}–${high}`, SIDES[map.lowSide], source(map), '☐']))),
    ...CATEGORIES.map(c => section(c.label, ['이름', '위치', '시간', '방향'], d.facilities.filter(f => f.category === c.id && isDraft(f)).map(f => [f.name, where(f), hours(f.hours), direction(f.id), source(f), '☐']))),
    section('대중교통 노선', ['노선', '방향', '첫차–막차', '서는 곳', '타는 곳'], d.routes.filter(isDraft).map(r => [r.name, r.toward, [r.first, r.last].filter(Boolean).join('–'),
      r.stops.map(s => [s.nameKo, Object.values(s.minutes ?? {})[0] && `${Object.values(s.minutes ?? {})[0]}분`, s.fare].filter(Boolean).join(' ')).join(' → '), r.boardings.map(b => [terminal(b.terminalId), b.floor, b.platform, b.first && `첫차 ${b.first}`, b.last && `막차 ${b.last}`].filter(Boolean).join(' ')).join(' / '), source(r), '☐'])),
    section('항공사와 터미널', ['항공사', '코드', '터미널', '구매'], d.airlines.filter(a => isDraft(a.purchase)).map(a => [a.nameKo, a.code, a.terminalIds.map(terminal).join(', '), a.purchase.method === 'unknown' ? '확인 중' : a.purchase.method, source(a.purchase), '☐'])),
    section('항공사 카운터', ['항공사', '위치', '용도'], d.counters.filter(isDraft).map(c => [c.airlineId, where(c), c.use, source(c), '☐'])),
    section('탑승구', ['구역', '번호'], d.gates.filter(isDraft).map(g => [[terminal(g.terminalId), g.concourse].filter(Boolean).join(' '), `${g.from}–${g.to}`, source(g), '☐'])),
  ].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n').trimEnd() + '\n'
}

export function reviewAirports(c: Content): string {
  const drafts = c.airports.filter(isDraft), missing = (key: 'phone' | 'transitSummary') => drafts.filter(a => !a[key]).length
  return [
    '# 공항 기본 정보 확인 목록', '', `초안 ${drafts.length}곳, 전화가 없는 곳 ${missing('phone')}곳, 시내 교통이 없는 곳 ${missing('transitSummary')}곳`, '', HELP, '',
    ...c.countries.map(k => section(k.name, ['공항', '코드', '정기편', '운영', '알림', '공식 사이트', '전화', '시내 교통'], c.airports.filter(a => a.countryId === k.id && a.status !== 'verified').map(a => [
      a.nameKo, a.code, SERVICE_LABELS[a.service], a.operating ? '운영' : `중단: ${a.notice}`, a.operating ? a.notice : undefined, `[열기](${a.siteUrl})`, a.phone, a.transitSummary, source(a), '☐']))),
  ].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n').trimEnd() + '\n'
}

const SECTIONS = { use: '공항 이용', prep: '여행 준비', howto: '이용 방법', trouble: '문제 상황' }

export function reviewCountry(c: Content, id: Country['id'] | null): string {
  const mine = <T extends Checked & { countryId: string | null }>(list: T[]) => list.filter(x => x.countryId === id && isDraft(x))
  const guides = mine(c.guides), prep = mine(c.prep), carry = mine(c.carry), cards = mine(c.cards)
  const unverified = [...c.guides, ...c.prep, ...c.carry, ...c.cards].filter(x => x.countryId === id && x.status === 'unverified')
  const BAG = { yes: '가능', limited: '조건부', no: '금지' }
  return [
    `# ${c.countries.find(k => k.id === id)?.name ?? '나라 공통'} 안내 확인 목록`, '', `초안 ${guides.length + prep.length + carry.length + cards.length}개, 확인 중 ${unverified.length}개`, '', HELP, '',
    ...(unverified.length ? ['## 원문을 확인하지 못한 것', '', ...unverified.map(x => `- ${'nameKo' in x ? x.nameKo : 'title' in x ? x.title : x.name}`), ''] : []),
    ...Object.entries(SECTIONS).map(([key, title]) => section(title, ['제목', '순서', '주의'], guides.filter(g => g.section === key).map(g => [g.title, g.steps.map((s, i) => `${i + 1}) ${s}`).join(' '), g.cautions.join(' / '), source(g), '☐']))),
    section('준비 목록', ['제목', '대상', '내용', '온라인'], prep.map(p => [p.title, p.who, p.how, p.online ? { now: '가능', notyet: '아직 시작 안 함' }[p.online.available] : '—', source(p), '☐'])),
    section('반입 물건', ['물건', '기내', '위탁', '규정'], carry.map(x => [x.name, BAG[x.cabin], BAG[x.checkedBag], x.rule, source(x), '☐'])),
    section('교통카드', ['카드', '처음 내는 돈', '보증금', '환불'], cards.map(k => [k.nameKo, k.buy.upfront, k.buy.deposit, [k.refund.fee, k.refund.note].filter(Boolean).join(' / '), source(k), '☐'])),
  ].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n').trimEnd() + '\n'
}

export function reviewPhrases(c: Content): string {
  const waiting = c.phrases.filter(p => !p.reviewed)
  return [
    '# 외국어 문장 확인 목록', '', `검수 전 ${waiting.length}개, 그중 뜻이 틀리면 곤란한 문장 ${waiting.filter(p => p.sensitive).length}개(★)`, '',
    '그 언어를 잘 아는 사람이 봐야 합니다. ★ 문장은 검수 전에는 공개용에 나오지 않습니다.', '',
    ...SITUATIONS.flatMap(s => {
      const rows = waiting.filter(p => p.situation === s.id)
      return rows.length ? [`## ${s.label}`, '', table(['한국어', '언어', '현지 문장', '읽기', '★', '확인'], rows.map(p => [p.ko, p.lang, p.local, p.reading, p.sensitive ? '★' : ' ', '☐']))] : []
    }),
  ].join('\n').trimEnd() + '\n'
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { content, details } = buildData(readAll(), 'preview')
  mkdirSync('docs/review', { recursive: true })
  const write = (name: string, text: string) => { writeFileSync(`docs/review/${name}.md`, text); console.log(`docs/review/${name}.md: ${text.split('\n')[2]}`) }
  for (const d of details) write(d.airportId, reviewAirport(d, content.airports.find(a => a.id === d.airportId)!.nameKo))
  write('airports', reviewAirports(content))
  for (const id of ['KR', 'JP', 'HK'] as const) write(id, reviewCountry(content, id))
  write('common', reviewCountry(content, null))
  write('phrases', reviewPhrases(content))
}

import { mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { gateRange } from '../packages/core/src/gates.ts'
import { directionText, doorDirections, SIDES } from '../packages/core/src/directions.ts'
import { AREA_LABELS, CATEGORIES, FOOD_KINDS, SERVICE_LABELS, SITUATIONS } from '../packages/core/src/schema.ts'
import type { AirportDetail, Area, Checked, Content, Country, Walk } from '../packages/core/src/schema.ts'
import { walkGroups } from '../packages/core/src/walk.ts'
import { buildData, readAll } from './build-data.ts'

const cell = (text: string | undefined) => (text ?? '').replace(/\s*\n\s*/g, ' ').replaceAll('|', '\\|') || '—'
const source = (x: Checked) => x.sourceUrl ? [`[출처](${x.sourceUrl})`, x.sourcePage].filter(Boolean).join(' ') : '—'
const table = (head: string[], rows: (string | undefined)[][]) => [
  `| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map(r => `| ${r.map(cell).join(' | ')} |`), ''].join('\n')
const isDraft = (x: Checked) => x.status === 'draft'
const section = (title: string, head: string[], rows: (string | undefined)[][]) => rows.length ? `## ${title}\n\n${table([...head, '출처', '확인'], rows)}` : ''
const PLACE = ['terminalId', 'floor', 'description', 'area', 'door', 'nearExit']
const HELP = '출처를 열어 내용이 맞으면 확인란에 표시해 주세요. 틀린 것은 옆에 적어 주세요. 이 파일은 `npm run review`로 다시 만들어지므로 표시한 것은 따로 보관하세요.'

/** 고르는 값을 말로 푼다. 항목 이름마다 뜻이 다르다. */
const VALUES: Record<string, Record<string, string>> = {
  kinds: FOOD_KINDS, diet: { vegetarian: '채식', halal: '할랄' }, korean: { staff: '직원', interpreter: '통역기·전화 통역', none: '안 됨', unknown: '확인 중' },
  kind: { airport: '공항 종합 안내소', tourism: '관광 안내소', transit: '교통 안내소', airline: '항공사 안내', rail: '철도', metro: '지하철', bus: '버스', nightbus: '심야버스', taxi: '택시', ferry: '배', prepaid: '충전식', mobile: '휴대폰', contactless: '신용카드 터치', pass: '정기·관광권' },
  reservation: { required: '예약해야 탈 수 있음', optional: '예약할 수 있음', none: '예약 없이 탐', unknown: '확인 중' }, reverse: { same: '반대 순서', separate: '서는 곳이 다름', unknown: '확인 중' },
  carrier: { full: '일반 항공사', lowcost: '저비용 항공사' }, method: { airport: '공항에서 구매', agent: '대행사 카운터', none: '공항에서 팔지 않음', unknown: '확인 중' }, use: { purchase: '구매', checkin: '체크인', both: '구매·체크인' },
  flights: { international: '국제선', domestic: '국내선', both: '국제선·국내선' }, flow: { outbound: '가기 전', return: '돌아올 때' }, when: { month: '한 달 전', week: '일주일 전', days3: '3일 전', day: '하루 전', airport: '공항에서' },
  level: { required: '필수', conditional: '일부만', optional: '선택' }, sector: { government: '정부', private: '민간' }, available: { now: '신청 가능', notyet: '아직 시작 안 함' }, cost: { free: '무료', paid: '유료', unknown: '확인 중' },
  stores: { buy: '사기와 충전', charge: '충전' },
  notApplicable: { upfront: '처음 내는 돈', usable: '바로 쓸 수 있는 돈', deposit: '보증금', limits: '금액 한도', expiry: '유효기간', shop: '가게에서 쓰기', refund: '남은 돈 돌려받기' },
  ...Object.fromEntries(['iphone', 'android', 'possible'].map(k => [k, { yes: '됨', no: '안 됨', unknown: '확인 중' }])),
}
const LABELS: Record<string, string> = {
  nameLocal: '현지 이름', nameEn: '영문 이름', kinds: '음식 종류', dishes: '메뉴 예', lastOrder: '마지막 주문', takeout: '포장', diet: '채식·할랄', officialUrl: '공식 안내', siteUrl: '공식 사이트', phone: '전화', topics: '안내 내용', korean: '한국어', kind: '종류',
  places: '곳 수', desk: '안내소', food: '음식', caution: '주의', ticketPlace: '표 사는 곳', cards: '쓸 수 있는 카드', reservation: '예약', interval: '간격', number: '번호', operator: '운영', reverse: '돌아올 때', services: '열차·버스 종류', buildingExit: '건물 출구',
  formerly: '옛 이름', alliance: '동맹', carrier: '구분', agentName: '대행사', zone: '구역', deadline: '마감', fee: '수수료', payment: '결제', floor: '층', suffixes: '붙는 글자', flights: '항공편', officialMinutes: '걸리는 시간(분)',
  situation: '상황', need: '필요한 것', links: '링크', link: '링크', compare: '비교', columns: '항목', rows: '내용', flow: '언제 쓰는지', when: '시기', level: '필요한 정도', online: '온라인 신청', sector: '기관', available: '신청', opens: '신청 시작', needs: '필요한 것', cost: '비용', duration: '걸리는 시간', result: '받는 것', fallback: '안 될 때',
  works: '쓸 수 있는 곳', notWorks: '쓸 수 없는 곳', goodFor: '맞는 사람', buy: '사기', who: '대상', where: '곳', upfront: '처음 내는 돈', usable: '쓸 수 있는 금액', deposit: '보증금', charge: '충전', limits: '한도', iphone: '아이폰', android: '안드로이드', note: '알림',
  ride: '타는 방법', rail: '철도', bus: '버스', transfer: '갈아타기', extraTicket: '따로 사는 표', sharing: '함께 쓰기', child: '어린이', expiry: '유효기간', refund: '환불', possible: '가능한지', problems: '문제가 생기면', steps: '순서', notApplicable: '해당 없는 줄', intro: '소개', looks: '카드 모습', words: '적힌 글자', balance: '남은 돈 보기', shop: '가게에서 쓰기', stores: '공항 편의점',
}
const META = ['id', 'status', 'sourceUrl', 'sourcePage', 'checkedAt', 'countryId', 'section', 'topic', 'category', 'aliases', 'foodCourtId', 'facilityIds', 'dialogueId', 'phraseId', 'purchase', 'walk', 'fare', 'base', 'ink', 'accents', 'shape', 'upright']
function words(v: unknown, key = ''): string {
  if (Array.isArray(v)) return v.map(x => words(x, key)).filter(Boolean).join(', ')
  if (v && typeof v === 'object') return extra(v, key === 'services' ? [] : ['nameKo'], '; ')
  return typeof v === 'boolean' ? (v ? '가능' : '안 됨') : VALUES[key]?.[String(v)] ?? String(v ?? '')
}
/** 표의 다른 칸에 없는 내용을 모두 적는다. 여기에 안 나온 글이 확인됨으로 공개되는 일을 막는다. */
function extra(x: object, shown: string[] = [], by = ' / '): string {
  return Object.entries(x).filter(([k]) => !META.includes(k) && !shown.includes(k)).map(([k, v]) => [LABELS[k], words(v, k)]).filter(([, text]) => text).map(([label, text]) => label ? `${label}: ${text}` : text).join(by)
}
type Route = AirportDetail['routes'][number]
function stopsText(r: Route): string {
  const fares = new Set(r.stops.slice(1).filter(s => !s.terminalId).map(s => s.fare)), [fare] = fares
  const one = fares.size === 1 && fare
  const list = r.stops.map(s => {
    const times = r.services.flatMap(v => s.minutes?.[v.id] === undefined ? [] : [`${r.services.length > 1 ? `${v.name} ` : ''}${s.minutes[v.id]}분`])
    const only = r.services.length > 1 && s.serves.length < r.services.length && `${r.services.filter(v => s.serves.includes(v.id)).map(v => v.name).join('·')}만 섬`
    return [`${s.nameKo}(${s.nameLocal})`, s.number, only, ...times, s.fare !== one && s.fare, s.transfers.length > 0 && `갈아타기 ${s.transfers.join(', ')}`].filter(Boolean).join(' ')
  }).join(' → ')
  return [one && `어디서 내려도 ${one}.`, list].filter(Boolean).join(' ')
}

export function reviewAirport(d: AirportDetail, name: string): string {
  const terminal = (id: string) => d.terminals.find(t => t.id === id)?.name ?? id
  const exit = (id: string) => d.terminals.flatMap(t => t.exits).find(e => e.id === id)?.name ?? id
  const where = (x: { terminalId: string; floor?: string; description?: string; area: Area; door?: number | number[] }) => [terminal(x.terminalId), x.floor, x.description, x.door && `${[x.door].flat().join('–')}번 출입구`, x.area !== 'public' && AREA_LABELS[x.area]].filter(Boolean).join(', ')
  const hours = (h: AirportDetail['facilities'][number]['hours']) => ({ always: () => '24시간', daily: () => h.type === 'daily' ? `${h.open}–${h.close}` : '', text: () => h.type === 'text' ? h.text : '', unknown: () => '시간 확인 중' })[h.type]()
  const times = (x: { first?: string; last?: string }) => [x.first && `첫차 ${x.first}`, x.last && `막차 ${x.last}`].filter(Boolean).join(', ')
  const boardings = d.routes.flatMap(r => r.boardings)
  const targets = [...d.facilities, ...d.counters, ...boardings]
  // 출입구 번호로 계산한 방향은 배치도 표 하나만 확인하면 된다
  const key = (x: AirportDetail['directions'][number]) => JSON.stringify([x.exitId, x.targetId, x.side, x.sourceUrl])
  const computed = new Set(doorDirections(d.terminals, targets).map(key))
  const written = d.directions.filter(x => !computed.has(key(x)))
  const maps = d.terminals.flatMap(t => t.doorMap ? [{ t, map: t.doorMap }] : [])
  const several = new Set(d.facilities.filter(f => f.places).map(f => f.id))
  const sides = (list: typeof written) => list.map(x => `${exit(x.exitId)}: ${directionText(x, several.has(x.targetId))}`).join(' / ')
  const direction = (id: string) => sides(written.filter(x => x.targetId === id))
    || (d.directions.some(x => x.targetId === id) ? '배치도로 계산' : '방향 확인 중')
  const routeName = (r: Route) => [r.name, r.number].filter(Boolean).join(' ')
  const spot = (b: Route['boardings'][number]) => [where(b), b.buildingExit, b.platform].filter(Boolean).join(', ')
  const named = [
    ...d.facilities.map(x => ({ x, name: x.name, at: where(x) })),
    ...d.counters.map(x => ({ x, name: d.airlines.find(a => a.id === x.airlineId)?.nameKo ?? x.airlineId, at: where(x) })),
    ...d.routes.flatMap(r => r.boardings.map(x => ({ x, name: routeName(r), at: spot(x) }))),
  ]
  const walks: { to: string; walk: Walk }[] = [
    ...d.gates.flatMap(g => g.walk ? [{ to: [terminal(g.terminalId), g.concourse, '탑승구'].filter(Boolean).join(' '), walk: g.walk }] : []),
    ...d.terminals.flatMap(t => t.counterWalk ? [{ to: `${t.name} 체크인 카운터`, walk: t.counterWalk }] : []),
  ]
  const fares = d.routes.flatMap(r => r.fare ? [{ r, fare: r.fare }] : [])
  const all: Checked[] = [...d.facilities, ...written, ...maps.map(m => m.map), ...d.airlines.map(a => a.purchase), ...d.counters, ...d.gates, ...walks.map(w => w.walk), ...d.routes, ...fares.map(f => f.fare), ...boardings]
  const missing = d.terminals.map(t => `- ${t.name}: ${CATEGORIES.filter(c => t.survey[c.id] === 'unknown').map(c => c.label).join(', ') || '없음'}`)
  return [
    `# ${name} 확인 목록`, '', `초안 ${all.filter(isDraft).length}개, 확인 중 ${all.filter(x => x.status === 'unverified').length}개, 방향을 모르는 곳 ${targets.filter(t => !d.directions.some(x => x.targetId === t.id)).length}개`, '', HELP, '',
    '## 아직 위치를 찾지 못한 것', '', ...missing, ...(d.gates.length ? [] : ['- 탑승구 구역 전체']), ...(d.counters.length ? [] : ['- 항공사 카운터 전체']), '',
    section('출입구 배치도', ['터미널', '입국장 출구', '바로 앞 출입구 번호', '작은 번호가 있는 쪽'], maps.filter(m => isDraft(m.map)).flatMap(({ t, map }) =>
      Object.entries(map.spans).map(([id, [low, high]]) => [t.name, exit(id), `${low}–${high}`, SIDES[map.lowSide], source(map), '☐']))),
    ...CATEGORIES.map(c => section(c.label, ['이름', '위치', '시간', '방향', '그 밖의 내용'], d.facilities.filter(f => f.category === c.id && isDraft(f)).map(f => [f.name, where(f), hours(f.hours), direction(f.id), extra(f, [...PLACE, 'name', 'hours']), source(f), '☐']))),
    section('대중교통 노선', ['노선', '방향', '첫차–막차', '서는 곳', '그 밖의 내용'], d.routes.filter(isDraft).map(r => [r.name, r.toward, times(r), stopsText(r), extra(r, ['name', 'toward', 'first', 'last', 'stops', 'boardings', 'services'], ' / '), source(r), '☐'])),
    ...(fares.length ? [section('대중교통 요금', ['노선', '방향', '요금'], fares.filter(f => isDraft(f.fare)).map(({ r, fare }) => [[r.name, r.number].filter(Boolean).join(' '), r.toward, fare.text, source(fare), '☐']))] : []),
    section('대중교통 타는 곳', ['노선', '타는 곳', '첫차–막차', '방향'], d.routes.flatMap(r => r.boardings.filter(isDraft).map(b => [routeName(r), spot(b), times(b), direction(b.id), source(b), '☐']))),
    // 장소가 확인됨이 되면 위 표에서 빠지므로, 아직 초안인 방향은 여기에 남긴다
    ...[section('확인한 곳의 방향', ['이름', '위치', '방향'], named.filter(({ x }) => !isDraft(x)).flatMap(({ x, name, at }) => {
      const mine = written.filter(w => w.targetId === x.id && isDraft(w))
      return mine.length ? [[name, at, sides(mine), source(mine[0]), '☐']] : []
    }))].filter(Boolean),
    section('항공사와 터미널', ['항공사', '코드', '터미널', '구매', '그 밖의 내용'], d.airlines.filter(a => isDraft(a.purchase)).map(a => [a.nameKo, a.code, a.terminalIds.map(terminal).join(', '), [VALUES.method[a.purchase.method], a.purchase.agentName].filter(Boolean).join(': '), extra(a, ['nameKo', 'code', 'terminalIds']), source(a.purchase), '☐'])),
    section('항공사 카운터', ['항공사', '위치', '용도', '시간', '그 밖의 내용'], d.counters.filter(isDraft).map(c => [d.airlines.find(a => a.id === c.airlineId)?.nameKo ?? c.airlineId, where(c), VALUES.use[c.use], hours(c.hours), extra(c, [...PLACE, 'airlineId', 'use', 'hours']), source(c), '☐'])),
    section('탑승구', ['구역', '번호', '가는 방법', '그 밖의 내용'], d.gates.filter(isDraft).map(g => [[terminal(g.terminalId), g.concourse].filter(Boolean).join(' '), gateRange(g), g.steps.map((s, i) => [`${i + 1}) ${s.text}`, s.shuttle && '[셔틀 이용]', s.noReturn && '[되돌아올 수 없음]'].filter(Boolean).join(' ')).join(' '), extra(g, ['terminalId', 'concourse', 'prefix', 'from', 'to', 'steps']), source(g), '☐'])),
    section('걷는 시간', ['어디까지', '출발하는 곳', '걸리는 시간', '재는 기준', '자료 날짜'], walks.filter(w => isDraft(w.walk)).flatMap(({ to, walk }) => walk.from.map(f => [to, f.name, walkGroups(f.minutes).map(g => `${g.minutes}분: ${g.places.join(', ')}`).join(' / '), walk.note, walk.asOf, source(walk), '☐']))),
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
  const guides = mine(c.guides), prep = mine(c.prep), carry = mine(c.carry), diseases = mine(c.diseases), cards = mine(c.cards)
  const unverified = [...c.guides, ...c.prep, ...c.carry, ...c.diseases, ...c.cards].filter(x => x.countryId === id && x.status === 'unverified')
  const BAG = { yes: '가능', limited: '조건부', no: '금지' }
  return [
    `# ${c.countries.find(k => k.id === id)?.name ?? '나라 공통'} 안내 확인 목록`, '', `초안 ${guides.length + prep.length + carry.length + diseases.length + cards.length}개, 확인 중 ${unverified.length}개`, '', HELP, '',
    ...(unverified.length ? ['## 원문을 확인하지 못한 것', '', ...unverified.map(x => `- ${'nameKo' in x ? x.nameKo : 'title' in x ? x.title : x.name}`), ''] : []),
    ...Object.entries(SECTIONS).map(([key, title]) => section(title, ['제목', '순서', '주의', '그 밖의 내용'], guides.filter(g => g.section === key).map(g => [g.title, g.steps.map((s, i) => `${i + 1}) ${s}`).join(' '), g.cautions.join(' / '), extra(g, ['title', 'steps', 'cautions']), source(g), '☐']))),
    section('준비 목록', ['제목', '대상', '내용', '그 밖의 내용'], prep.map(p => [p.title, p.who, p.how, extra(p, ['title', 'who', 'how']), source(p), '☐'])),
    section('반입 물건', ['물건', '기내', '위탁', '규정'], carry.map(x => [x.name, BAG[x.cabin], BAG[x.checkedBag], x.rule, source(x), '☐'])),
    section('해외 감염병', ['감염병', '상황', '옮는 길', '예방'], diseases.map(d => [d.name, d.about, d.spread, d.prevent.join(' / '), source(d), '☐'])),
    section('교통카드', ['카드', '내용'], cards.map(k => [k.nameKo, extra(k, ['nameKo']), source(k), '☐'])),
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

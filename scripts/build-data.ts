import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { z } from 'zod'
import { doorDirections } from '../packages/core/src/directions.ts'
import { AirportDetailSchema, CATEGORIES, ContentSchema, missingHowTo } from '../packages/core/src/schema.ts'
import type { AirportDetail, CategoryId, Checked, Content } from '../packages/core/src/schema.ts'
import { routesAt } from '../packages/core/src/transit.ts'

export type Mode = 'public' | 'preview'
export type Input = { content: unknown; details: unknown[] }

export function buildData(input: Input, mode: Mode): { content: Content; details: AirportDetail[] } {
  const parsed = parse(ContentSchema, input.content, '공통 자료')
  const details = input.details.map(d => fillSurvey(parse(AirportDetailSchema, d, `공항 ${(d as { airportId?: string }).airportId ?? '?'}`)))
  const content = { ...parsed, airports: parsed.airports.map(a => ({ ...a, hasDetail: details.some(d => d.airportId === a.id) })) }
  const problems = [...checkContent(content), ...details.flatMap(d => checkDetail(d, content))]
  const missing = missingHowTo(content)
  if (missing.length) problems.push(`이용 설명이 없습니다: ${missing.join(', ')}`)
  if (problems.length) throw new Error(problems.join('\n'))
  const full = details.map(fillDirections)
  return mode === 'preview' ? { content, details: full } : { content: publicContent(content), details: full.map(publicDetail) }
}

/** 시설이나 교통편 타는 곳이 있으면 "있음", 적어 둔 것이 없으면 "확인 중"으로 조사표를 채운다. */
function fillSurvey(d: AirportDetail): AirportDetail {
  const has = (t: string, c: CategoryId) => d.facilities.some(f => f.terminalId === t && f.category === c && f.status !== 'absent') || routesAt(d.routes, t, c).length > 0
  return { ...d, terminals: d.terminals.map(t => ({ ...t, survey: Object.fromEntries(CATEGORIES.map(c => [c.id, has(t.id, c.id) ? 'present' : t.survey[c.id] ?? 'unknown'])) })) }
}

/** 출입구 번호로 계산한 방향을 더한다. 직접 적은 방향이 있으면 그것을 쓴다. */
function fillDirections(d: AirportDetail): AirportDetail {
  const written = new Set(d.directions.map(x => `${x.exitId} ${x.targetId}`))
  const places = [...d.facilities, ...d.counters, ...d.routes.flatMap(r => r.boardings)]
  return { ...d, directions: [...d.directions, ...doorDirections(d.terminals, places).filter(x => !written.has(`${x.exitId} ${x.targetId}`))] }
}

function parse<T>(schema: z.ZodType<T>, value: unknown, where: string): T {
  const result = schema.safeParse(value)
  if (result.success) return result.data
  throw new Error(result.error.issues.map(i => `${where} ${describe(value, i.path)}: ${i.message}`).join('\n'))
}

/** 오류 경로에 가장 가까운 항목 id를 붙인다. */
function describe(value: unknown, path: PropertyKey[]): string {
  let at = value as Record<PropertyKey, unknown> | undefined
  let itemId = ''
  for (const key of path) {
    at = at?.[key] as Record<PropertyKey, unknown> | undefined
    if (at && typeof at === 'object' && typeof at.id === 'string') itemId = at.id
  }
  return `${itemId && `[${itemId}] `}${path.join('.')}`
}

function duplicates(ids: string[], where: string): string[] {
  return [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))].map(id => `${where}: id가 겹칩니다 ${id}`)
}

function checkContent(c: Content): string[] {
  const keys = new Set(c.phrases.map(p => p.id.replace(/\.[^.]+$/, '')))
  const currencies = c.countries.map(k => k.currency)
  const hasPhrase = (ref: string) => ref.includes('{currency}')
    ? currencies.some(cur => keys.has(ref.replace('{currency}', cur))) : keys.has(ref)
  return [
    ...(['airports', 'guides', 'prep', 'carry', 'diseases', 'cards', 'phrases', 'dialogues'] as const).flatMap(k => duplicates(c[k].map(x => x.id), k)),
    ...c.dialogues.flatMap(d => [...d.ask, ...d.replies, ...d.follow].filter(r => !hasPhrase(r)).map(r => `대화 ${d.id}: 없는 문장 ${r}`)),
    ...c.cards.flatMap(k => k.problems.filter(p => p.phraseId && !hasPhrase(p.phraseId)).map(p => `교통카드 ${k.id}: 없는 문장 ${p.phraseId}`)),
    ...c.guides.filter(g => g.dialogueId && !c.dialogues.some(d => d.id === g.dialogueId)).map(g => `안내 ${g.id}: 없는 대화 ${g.dialogueId}`),
  ]
}

function checkDetail(d: AirportDetail, c: Content): string[] {
  const where = `공항 ${d.airportId}`
  const terminals = new Set(d.terminals.map(t => t.id))
  const exits = new Set(d.terminals.flatMap(t => t.exits.map(e => e.id)))
  const airlines = new Set(d.airlines.map(a => a.id))
  const boardings = d.routes.flatMap(r => r.boardings)
  const targets = new Set([...d.facilities, ...d.counters, ...boardings].map(x => x.id))
  const facilities = new Set(d.facilities.map(f => f.id))
  const bad = (id: string, name: string, ref: string) => `${where} [${id}]: 없는 ${name} ${ref}`
  const out = [
    ...duplicates([...d.facilities, ...d.counters, ...boardings].map(x => x.id), where),
    ...duplicates(d.routes.map(r => r.id), where), ...duplicates(d.airlines.map(a => a.id), where), ...duplicates(d.gates.map(g => g.id), where),
    ...duplicates(d.terminals.map(t => t.id), where), ...duplicates(d.terminals.flatMap(t => t.exits.map(e => e.id)), where),
  ]
  if (!c.airports.some(a => a.id === d.airportId)) out.push(`${where}: 공항 목록에 없습니다`)
  for (const x of [...d.facilities, ...d.counters, ...boardings, ...d.gates]) if (!terminals.has(x.terminalId)) out.push(bad(x.id, '터미널', x.terminalId))
  for (const x of [...d.facilities, ...d.counters, ...boardings]) {
    if (x.nearExit && !exits.has(x.nearExit)) out.push(bad(x.id, '출구', x.nearExit))
    if (Array.isArray(x.door) && x.door[0] >= x.door[1]) out.push(`${where} [${x.id}]: 출입구 범위가 거꾸로입니다`)
  }
  for (const t of d.terminals) for (const [exit, [low, high]] of Object.entries(t.doorMap?.spans ?? {})) {
    if (!t.exits.some(e => e.id === exit)) out.push(bad(t.id, '출구', exit))
    if (low > high) out.push(`${where} [${exit}]: 출입구 범위가 거꾸로입니다`)
  }
  for (const f of d.facilities) if (f.food?.foodCourtId && !facilities.has(f.food.foodCourtId)) out.push(bad(f.id, '푸드코트', f.food.foodCourtId))
  for (const x of d.directions) {
    if (!exits.has(x.exitId)) out.push(bad(`방향 ${x.targetId}`, '출구', x.exitId))
    if (!targets.has(x.targetId)) out.push(bad(`방향 ${x.exitId}`, '대상', x.targetId))
  }
  for (const a of d.airlines) for (const t of a.terminalIds) if (!terminals.has(t)) out.push(bad(a.id, '터미널', t))
  for (const x of d.counters) if (!airlines.has(x.airlineId)) out.push(bad(x.id, '항공사', x.airlineId))
  for (const g of d.gates) {
    if (g.departureTerminalId && !terminals.has(g.departureTerminalId)) out.push(bad(g.id, '출발 터미널', g.departureTerminalId))
    if (g.from > g.to) out.push(`${where} [${g.id}]: 탑승구 범위가 거꾸로입니다`)
    for (const n of (g.walk?.from ?? []).flatMap(f => Object.keys(f.minutes))) if (!(Number(n) >= g.from && Number(n) <= g.to)) out.push(`${where} [${g.id}]: 구역에 없는 탑승구 ${n}`)
  }
  for (const r of d.routes) {
    const services = new Set(r.services.map(s => s.id))
    for (const s of r.stops) {
      if (s.terminalId && !terminals.has(s.terminalId)) out.push(bad(r.id, '터미널', s.terminalId))
      for (const v of [...s.serves, ...Object.keys(s.minutes ?? {})]) if (!services.has(v)) out.push(bad(r.id, '열차 종류', v))
    }
  }
  return out
}

/** 공개용에는 공식 출처와 맞춰 본 것만 내용을 싣는다. 초안과 확인 중은 이름만 남긴다. */
const shown = (x: Checked) => x.status === 'verified' || x.status === 'absent'
const bare = { status: 'unverified' as const }

function publicContent(c: Content): Content {
  return {
    ...c, airports: c.airports.map(({ departureBoard, ...a }) => ({
      ...(shown(a) ? a : {
        ...bare, id: a.id, countryId: a.countryId, code: a.code, nameKo: a.nameKo, nameLocal: a.nameLocal, aliases: a.aliases, city: a.city, timeZone: a.timeZone,
        service: a.service, operating: a.operating, siteUrl: a.siteUrl, hasDetail: a.hasDetail,
      }),
      ...(departureBoard?.status === 'verified' ? { departureBoard } : {}),
    })),
    guides: c.guides.filter(shown), prep: c.prep.filter(shown), carry: c.carry.filter(shown), diseases: c.diseases.filter(shown),
    phrases: c.phrases.filter(p => p.reviewed || !p.sensitive),
    cards: c.cards.map(k => shown(k) ? k : {
      ...bare, id: k.id, countryId: k.countryId, nameKo: k.nameKo, nameLocal: k.nameLocal, kind: k.kind, officialUrl: k.officialUrl,
      goodFor: [], works: [], notWorks: [], buy: { who: '', where: [], payment: [], facilityIds: [] }, charge: { where: [], payment: [] },
      phone: { iphone: 'unknown', android: 'unknown' }, ride: { rail: [], bus: [], extraTicket: [], sharing: '' }, refund: { possible: 'unknown', where: [] }, problems: [],
    }),
  }
}

function publicDetail(d: AirportDetail): AirportDetail {
  const unknown = { type: 'unknown' as const }
  const boarding = (b: AirportDetail['routes'][number]['boardings'][number]) => shown(b) ? b : { ...bare, id: b.id, terminalId: b.terminalId, area: b.area }
  const verified = (x: Checked) => x.status === 'verified'
  const rides = d.routes.filter(verified).map(r => ({ ...r, boardings: r.boardings.filter(verified) }))
  // 조사표에는 출처가 없으므로, 확인된 시설과 교통편에서 다시 만든다
  const survey = (terminalId: string, category: CategoryId) => {
    const found = d.facilities.filter(f => f.terminalId === terminalId && f.category === category)
    return found.some(verified) || routesAt(rides, terminalId, category).length ? 'present' as const : found.some(f => f.status === 'absent') ? 'absent' as const : 'unknown' as const
  }
  return {
    ...d,
    terminals: d.terminals.map(({ doorMap, counterWalk, departureAccess, baggageHelp, landmarkWalk, ...t }) => ({
      ...t,
      ...(departureAccess && shown(departureAccess) ? { departureAccess } : {}),
      ...(baggageHelp && shown(baggageHelp) ? { baggageHelp } : {}),
      ...(landmarkWalk && shown(landmarkWalk) ? { landmarkWalk } : {}),
      ...(doorMap && shown(doorMap) ? { doorMap } : {}), ...(counterWalk && shown(counterWalk) ? { counterWalk } : {}), survey: Object.fromEntries(CATEGORIES.map(c => [c.id, survey(t.id, c.id)])) })),
    facilities: d.facilities.map(f => shown(f) ? f : { ...bare, id: f.id, category: f.category, name: f.name, ...(f.places ? { places: f.places } : {}), terminalId: f.terminalId, area: f.area, hours: unknown }),
    directions: d.directions.filter(shown),
    airlines: d.airlines.map(a => shown(a.purchase) ? a : { ...a, terminalIds: [], purchase: { ...bare, method: 'unknown' as const } }),
    counters: d.counters.map(x => shown(x) ? x : { ...bare, id: x.id, airlineId: x.airlineId, terminalId: x.terminalId, area: x.area, use: x.use, hours: unknown }),
    gates: d.gates.filter(shown).map(({ walk, ...g }) => ({ ...g, ...(walk && shown(walk) ? { walk } : {}) })),
    routes: d.routes.map(({ fare, ...r }) => shown(r) ? { ...r, boardings: r.boardings.map(boarding), ...(fare && shown(fare) ? { fare } : {}) } : {
      ...bare, id: r.id, kind: r.kind, name: r.name, nameLocal: r.nameLocal, number: r.number, operator: r.operator, toward: r.toward, officialUrl: r.officialUrl,
      cards: [], reservation: 'unknown' as const, services: [], reverse: 'unknown' as const, stops: [],
      // 확인한 타는 곳이 있으면 싣는다. 확인 전인 터미널도 이름은 남겨야 거기서는 못 탄다고 잘못 안내하지 않는다
      boardings: r.boardings.some(verified) ? r.boardings.map(boarding) : [],
    }),
  }
}

const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const readList = (dir: string) => existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith('.json')).sort().flatMap(f => readJson(join(dir, f))) : []

/** 공항과 관계없는 공통 자료만 읽는다. */
export function readContent(root = 'data') {
  const phrases = readList(join(root, 'phrases'))
  return {
    countries: readJson(join(root, 'countries.json')), airports: readJson(join(root, 'airports.json')), guides: readList(join(root, 'guides')),
    prep: readList(join(root, 'prep')), carry: readList(join(root, 'carry')), diseases: readList(join(root, 'diseases')), cards: readList(join(root, 'cards')),
    phrases: phrases.filter(p => 'lang' in p), dialogues: phrases.filter(p => 'ask' in p),
  }
}

/** data/ 폴더를 읽어 buildData의 입력을 만든다. */
export function readAll(root = 'data'): Input {
  const airportsDir = join(root, 'airports')
  return {
    content: readContent(root),
    details: readdirSync(airportsDir).map(airportId => {
      const file = (name: string) => readJson(join(airportsDir, airportId, `${name}.json`))
      return { airportId, terminals: file('terminals'), facilities: file('facilities'), directions: file('directions'), ...file('airlines'), gates: file('gates'), routes: file('transit') }
    }),
  }
}

/**
 * 모든 파일에 같은 판 번호를 적는다. 번호는 내용이 바뀔 때만 바뀐다.
 * fresh/<번호>에는 업데이트 직후에만 쓰는 사본을 둔다(apps/web/src/loadData.ts).
 */
export function writeData(out: { content: Content; details: AirportDetail[] }, dir = 'apps/web/public/data') {
  const version = createHash('sha256').update(JSON.stringify(out)).digest('hex').slice(0, 12)
  rmSync(dir, { recursive: true, force: true })
  for (const at of [dir, join(dir, 'fresh', version)]) {
    mkdirSync(join(at, 'airports'), { recursive: true })
    writeFileSync(join(at, 'content.json'), JSON.stringify({ version, ...out.content }))
    for (const d of out.details) writeFileSync(join(at, 'airports', `${d.airportId}.json`), JSON.stringify({ version, ...d }))
  }
}

/** 화면 검사용 가짜 자료. */
async function fixture(): Promise<Input> {
  const { content, detail } = await import('../tests/fixtures/content.ts')
  return { content, details: [detail, { ...detail, airportId: 'THK' }] }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv[2] === 'preview' ? 'preview' : 'public'
  try {
    if (process.env.E2E_FIXTURE && mode === 'public') throw new Error('가짜 자료로는 공개용을 만들 수 없습니다')
    writeData(buildData(process.env.E2E_FIXTURE ? await fixture() : readAll(), mode))
    console.log(`자료를 내보냈습니다 (${mode})`)
  } catch (e) {
    console.error((e as Error).message)
    process.exit(1)
  }
}

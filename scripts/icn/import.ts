// 인천공항 시설과 체크인 카운터를 공공데이터에서 받아 초안으로 적는다. 인증키는 화면에 내보내지 않는다.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import type { Airline, Counter, Facility } from '../../packages/core/src/schema.ts'
import { localDate } from '../../packages/core/src/time.ts'
import { fetchAll } from './api.ts'
import { DAYS, mergeAirlines, toDeparture } from './departures.ts'
import { carryMenus, mergeFacilities, tooFew, toFacility } from './facilities.ts'
import type { Row } from './facilities.ts'

const HELP = `공공데이터 인증키가 없습니다. 무료이고 개발용은 바로 승인됩니다.
1. https://www.data.go.kr 에 가입합니다.
2. 아래 두 자료에서 "활용신청"을 누릅니다.
   여객터미널 시설정보 현황      https://www.data.go.kr/data/15095064/openapi.do
   항공기 운항 현황 상세 조회    https://www.data.go.kr/data/15140153/openapi.do
3. 받은 인증키를 프로젝트 폴더의 .env.local 파일에 DATA_GO_KR_KEY=키 라고 적습니다.`

const DIR = 'data/airports/ICN'
const read = <T>(name: string, empty: T): T => existsSync(`${DIR}/${name}`) ? JSON.parse(readFileSync(`${DIR}/${name}`, 'utf8')) as T : empty
const write = (name: string, value: unknown) => writeFileSync(`${DIR}/${name}`, `${JSON.stringify(value, null, 2)}\n`)
const report = (title: string, names: string[]) => console.log(`${title} ${names.length}${names.length ? `\n  ${names.join('\n  ')}` : ''}`)

async function main(key: string) {
  const now = new Date()
  const today = localDate(now, 'Asia/Seoul')
  const days = Array.from({ length: DAYS }, (_, i) => localDate(new Date(now.getTime() + i * 86_400_000), 'Asia/Seoul').replaceAll('-', ''))
  const facilities = (lang: string) => fetchAll('/FacilitiesInformation/getFacilitesInfo', { lang }, { key }) as Promise<Row[]>
  const [ko, en, ...flights] = await Promise.all([facilities('K'), facilities('E'),
    ...days.map(searchDate => fetchAll('/statusOfAllFltDeOdp/getFltDeparturesDeOdp', { searchDate, searchdtCode: 'S', passengerOrCargo: 'P' }, { key }))])

  const english = new Map(en.map(r => [r.sn, r]))
  const made = ko.map(r => toFacility(r, english.get(r.sn), today))
  const next = made.filter((x): x is Facility => !('skipped' in x))
  const old = read<Facility[]>('facilities.json', [])
  if (tooFew(old, next)) throw new Error(`받은 시설이 ${next.length}곳뿐이라 쓰지 않았습니다`)
  if (new Set(next.map(f => f.id)).size !== next.length) throw new Error('같은 번호의 시설이 두 번 와서 쓰지 않았습니다')
  const carried = carryMenus(old, next)
  const merged = mergeFacilities(carried.old, carried.next)

  const passenger = flights.flat().filter(r => /^P0/.test(r.terminalId))
  if (!passenger.length) throw new Error('받은 출발편이 없어 쓰지 않았습니다')
  const domestic = passenger.filter(r => r.typeOfFlight === 'D')
  const air = mergeAirlines(read<{ airlines: Airline[]; counters: Counter[] }>('airlines.json', { airlines: [], counters: [] }), passenger.filter(r => r.typeOfFlight !== 'D').map(toDeparture), today)

  write('facilities.json', merged.list)
  write('airlines.json', { airlines: air.airlines, counters: air.counters })
  const name = new Map([...old, ...merged.list].map(f => [f.id, `${f.id} ${f.name}`]))
  const named = (ids: string[]) => ids.map(id => name.get(id) ?? id)
  report('더한 시설', named(merged.added)); report('바뀐 시설', named(merged.changed)); report('없어진 시설', named(merged.removed))
  report('메뉴 파일에만 있어 뺀 음식점', carried.unmatched)
  report('싣지 못한 시설', made.flatMap(x => 'skipped' in x ? [x.skipped] : []))
  report('더한 카운터', air.added); report('바뀐 카운터', air.changed); report('없어진 카운터', air.removed); report('목록에 없는 항공사', air.unknown)
  report('국내선 항공사', [...new Set(domestic.map(r => `${r.airline} ${r.chkinRange}`))])
}

const file = process.env.ICN_ENV_FILE ?? '.env.local'
if (!process.env.DATA_GO_KR_KEY && existsSync(file)) process.loadEnvFile(file)
const key = process.env.DATA_GO_KR_KEY
if (key) await main(key).catch((e: Error) => { console.error(e.message); process.exitCode = 1 })
else { console.log(HELP); process.exitCode = 1 }

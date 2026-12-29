// 인천공항 시설과 체크인 카운터를 공공데이터에서 받아 초안으로 적는다. 인증키는 화면에 내보내지 않는다.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import type { Airline, Counter, Facility } from '../../packages/core/src/schema.ts'
import { localDate } from '../../packages/core/src/time.ts'
import { fetchAll } from './api.ts'
import { applyImport } from './apply.ts'
import { DAYS } from './departures.ts'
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

  const old = { facilities: read<Facility[]>('facilities.json', []), air: read<{ airlines: Airline[]; counters: Counter[] }>('airlines.json', { airlines: [], counters: [] }) }
  const made = applyImport({ ko, en, days: flights }, old, today)
  write('facilities.json', made.facilities)
  write('airlines.json', made.air)
  for (const [title, names] of made.report) report(title, names)
}

const file = process.env.ICN_ENV_FILE ?? '.env.local'
if (!process.env.DATA_GO_KR_KEY && existsSync(file)) process.loadEnvFile(file)
const key = process.env.DATA_GO_KR_KEY
if (key) await main(key).catch((e: Error) => { console.error(e.message); process.exitCode = 1 })
else { console.log(HELP); process.exitCode = 1 }

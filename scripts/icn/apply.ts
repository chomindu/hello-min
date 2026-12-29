import type { Airline, Counter, Facility } from '../../packages/core/src/schema.ts'
import { countAuto, mergeAirlines, toDeparture } from './departures.ts'
import { carryMenus, countFood, mergeFacilities, tooFew, toFacility } from './facilities.ts'
import type { Row } from './facilities.ts'
import { lostChecks } from './merge.ts'

type Air = { airlines: Airline[]; counters: Counter[] }
type Got = { ko: Row[]; en: Row[]; /** 하루에 한 묶음 */ days: Record<string, string>[][] }

/** 받은 자료로 새 파일 내용과 알릴 것을 만든다. 자료가 이상하면 아무것도 쓰지 않도록 멈춘다. */
export function applyImport({ ko, en, days }: Got, old: { facilities: Facility[]; air: Air }, today: string): { facilities: Facility[]; air: Air; report: [string, string[]][] } {
  const english = new Map(en.map(r => [r.sn, r]))
  const made = ko.map(r => toFacility(r, english.get(r.sn), today))
  const next = made.filter((x): x is Facility => !('skipped' in x))
  const skipped = made.flatMap(x => 'skipped' in x ? [x.skipped] : [])
  if (tooFew(old.facilities, next)) throw new Error(`받은 시설이 ${next.length}곳뿐이라 쓰지 않았습니다`)
  // 분류 항목의 이름이 짐작과 다르면 음식점만 통째로 빠질 수 있다
  const [ate, eats] = [countFood(old.facilities), countFood(next)]
  if (eats < ate / 2) throw new Error([`음식점과 카페가 ${ate}곳에서 ${eats}곳으로 줄어 쓰지 않았습니다. 싣지 못한 시설 ${skipped.length}곳`, ...skipped.slice(0, 5)].join('\n  '))
  if (new Set(next.map(f => f.id)).size !== next.length) throw new Error('같은 번호의 시설이 두 번 와서 쓰지 않았습니다')
  const carried = carryMenus(old.facilities, next)
  const merged = mergeFacilities(carried.old, carried.next)

  const byDay = days.map(d => d.filter(r => /^P0/.test(r.terminalId)))
  const empty = byDay.flatMap((d, i) => d.length ? [] : [`${i + 1}일째`])
  if (!byDay.length || empty.length) throw new Error(`출발편이 없는 날이 있어 쓰지 않았습니다: ${empty.join(', ')}`)
  const passenger = byDay.flat()
  const domestic = passenger.filter(r => r.typeOfFlight === 'D')
  const { airlines, counters, ...air } = mergeAirlines(old.air, passenger.filter(r => r.typeOfFlight !== 'D').map(toDeparture), today)
  const [had, has] = [countAuto(old.air.counters), countAuto(counters)]
  if (has < had / 2) throw new Error(`체크인 카운터가 ${had}곳에서 ${has}곳으로 줄어 쓰지 않았습니다`)

  const name = new Map([...old.facilities, ...merged.list].map(f => [f.id, `${f.id} ${f.name}`]))
  const named = (ids: string[]) => ids.map(id => name.get(id) ?? id)
  const purchases = (list: Airline[]) => list.map(a => ({ ...a.purchase, id: a.id, name: `항공사 ${a.nameKo}` }))
  const recheck = [...lostChecks(old.facilities, merged.list).map(f => `${f.id} ${f.name}`), ...lostChecks(purchases(old.air.airlines), purchases(airlines)).map(a => a.name), ...lostChecks(old.air.counters, counters).map(c => c.id)]
  return {
    facilities: merged.list, air: { airlines, counters },
    report: [
      ['확인 표시가 풀려 다시 확인할 것', recheck],
      ['더한 시설', named(merged.added)], ['바뀐 시설', named(merged.changed)], ['없어진 시설', named(merged.removed)],
      ['시설 자료에 짝이 없어 그대로 둔 음식점(문을 닫았거나 이름이 다를 수 있음)', carried.unmatched], ['싣지 못한 시설', skipped],
      ['터미널을 새로 적거나 바꾼 항공사', air.moved], ['더한 카운터', air.added], ['바뀐 카운터', air.changed], ['없어진 카운터', air.removed], ['목록에 없는 항공사', air.unknown],
      ['국내선 항공사', [...new Set(domestic.map(r => `${r.airline} ${r.chkinRange}`))]],
    ],
  }
}

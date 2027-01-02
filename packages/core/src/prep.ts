import type { CarryItem, Country, Disease, PrepItem } from './schema.ts'
import { normalize } from './text.ts'

export const USE_TOPICS = { arrival: '입국 순서', declareIn: '입국 신고', departure: '출국 순서', declareOut: '출국 신고', security: '보안검색', transfer: '환승', caution: '나라별 주의점' } as const
export const PREP_TOPICS = { visa: '여권·비자', customs: '세관', currency: '화폐', power: '전압·플러그', emergency: '긴급 연락처' } as const
export const TROUBLE_TOPICS = {
  delay: '비행기가 늦어지거나 취소됐어요', missed: '비행기를 놓쳤어요', connection: '갈아탈 비행기를 놓쳤어요', baggage: '짐이 안 나오거나 부서졌어요',
  lost: '물건을 잃어버렸어요', passport: '여권을 잃어버렸어요', secondary: '입국심사에서 추가 질문을 받았어요', ill: '몸이 아파요', crime: '범죄를 당했어요',
  money: '돈이나 카드를 잃어버렸어요', disaster: '지진·태풍으로 공항이 멈췄어요', lasttrain: '막차가 끊겼어요',
} as const

export type Flow = PrepItem['flow']
export const WHEN = { month: '한 달 전까지', week: '일주일 전까지', days3: '3일 전까지', day: '하루 전까지', airport: '공항 가는 날' } as const
const LEVELS = ['required', 'conditional', 'optional']

/** 갈 때는 한국을 떠나는 준비를, 돌아올 때는 한국 입국 준비를 목적지 항목과 합친다. */
const forTrip = (items: PrepItem[], destination: Country['id'], flow: Flow) =>
  items.filter(i => i.flow === flow && (i.countryId === destination || i.countryId === 'KR'))

export function groupPrep(items: PrepItem[], destination: Country['id'], flow: Flow): { when: PrepItem['when']; items: PrepItem[] }[] {
  const mine = forTrip(items, destination, flow).sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level))
  return (Object.keys(WHEN) as PrepItem['when'][]).map(when => ({ when, items: mine.filter(i => i.when === when) })).filter(g => g.items.length)
}

export function onlineItems(items: PrepItem[], destination: Country['id'], flow: Flow): { now: PrepItem[]; notYet: PrepItem[] } {
  const mine = forTrip(items, destination, flow).filter(i => i.online)
  return { now: mine.filter(i => i.online!.available === 'now'), notYet: mine.filter(i => i.online!.available === 'notyet') }
}

export function searchCarry(items: CarryItem[], countryId: Country['id'], q: string): CarryItem[] {
  const n = normalize(q)
  return items.filter(i => i.countryId === countryId && [i.name, ...i.aliases].some(t => normalize(t).includes(n)))
}

export const CARRY_GROUPS = { never: '들고 타지도, 부치지도 못하는 물건', cabin: '기내에 못 들고 타는 물건', limited: '조건을 지키면 들고 타는 물건', ok: '들고 탈 수 있는 물건' } as const
type CarryGroup = keyof typeof CARRY_GROUPS
const carryGroup = (i: CarryItem): CarryGroup => i.cabin === 'yes' ? 'ok' : i.cabin === 'limited' ? 'limited' : i.checkedBag === 'no' ? 'never' : 'cabin'

/** 금지되는 물건부터 보이도록 묶는다. 빈 묶음은 뺀다. */
export function groupCarry(items: CarryItem[]): { group: CarryGroup; items: CarryItem[] }[] {
  return (Object.keys(CARRY_GROUPS) as CarryGroup[]).map(group => ({ group, items: items.filter(i => carryGroup(i) === group) })).filter(g => g.items.length)
}

export const DISEASE_GROUPS = { now: '지금 주의할 감염병', care: '함께 알아 둘 감염병', vaccine: '예방접종으로 대비할 감염병' } as const
export function groupDiseases(items: Disease[], countryId: Country['id']): { group: Disease['group']; items: Disease[] }[] {
  const mine = items.filter(d => d.countryId === countryId)
  return (Object.keys(DISEASE_GROUPS) as Disease['group'][]).map(group => ({ group, items: mine.filter(d => d.group === group) })).filter(g => g.items.length)
}

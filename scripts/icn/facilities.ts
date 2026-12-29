import type { Area, CategoryId, Facility, FoodKind, Hours } from '../../packages/core/src/schema.ts'
import { mergeChecked } from './merge.ts'

export type Row = Record<'sn' | 'facilitynm' | 'lcnm' | 'lcategorynm' | 'mcategorynm' | 'scategorynm' | 'servicetime' | 'lcduty' | 'terminalid' | 'floorinfo' | 'tel' | 'arrordep', string>
const SOURCE = 'https://www.data.go.kr/data/15095064/openapi.do'

const TERMINALS: Record<string, string> = { P01: 'T1', G02: 'T1', P02: 'CA', G01: 'CA', P03: 'T2', G03: 'T2' }
/** 1층 입국장 출구. 여객터미널 건물에만 있다. */
export const EXITS: Record<string, string> = { P01: 'ABCDEF', P03: 'AB' }

/** 위에서부터 먼저 맞는 것을 쓴다. 짧은 낱말일수록 아래에 둔다. */
const RULES: [CategoryId, RegExp][] = [
  ['aed', /AED|제세동|심장충격/i], ['dutyfree', /면세/], ['taxrefund', /세금\s?환급|택스\s?리펀|tax\s?(free|refund)/i], ['insurance', /보험/],
  ['exchange', /환전/], ['atm', /ATM|현금(자동)?인출|은행(?=$|[\s(/])/i], ['card', /교통카드|티머니|T-?money/i], ['sim', /로밍|유심|USIM|e?SIM\b|와이파이\s?(도시락|대여)|통신사/i],
  ['pharmacy', /약국/], ['clinic', /의료센터|의원$|병원|응급/], ['prayer', /기도실/], ['nursing', /유아휴게|수유/], ['kids', /놀이시설|놀이터|키즈/], ['stroller', /유모차/],
  ['lounge', /라운지/], ['shower', /샤워실|샤워장/], ['hotel', /캡슐호텔|환승호텔|호텔$/], ['smoking', /흡연/], ['deck', /전망대/], ['laundry', /세탁/],
  ['coat', /외투|코트룸/], ['wrapping', /(수하물|짐)\s?포장/], ['storage', /보관소|보관함|락커/], ['lost', /유실물/], ['lostbag', /수하물\s?(분실|신고)/], ['oversize', /대형\s?수하물/], ['delivery', /배송/], ['post', /우체국|택배/],
  ['bioquarantine', /(동|식|동식)물\s?검역/], ['quarantine', /검역/], ['customs', /세관/], ['police', /경찰/],
  ['ticket', /매표|승차권/], ['rental', /렌[터트]카/], ['parking', /주차/], ['taxi', /택시|콜밴/], ['shuttle', /셔틀/], ['meeting', /만남의/],
  ['selfcheckin', /셀프\s?체크인/], ['bagdrop', /셀프\s?백드랍/], ['autogate', /자동출입국/], ['transfer', /환승\s?(안내|데스크|카운터)/], ['access', /휠체어|교통약자/], ['elevator', /엘리베이터/],
  ['charging', /충전/], ['wifi', /무료\s?와이파이/], ['toilet', /화장실/], ['business', /비즈니스\s?센터|인쇄/], ['pet', /반려|펫/], ['water', /식수|음수/], ['vending', /자판기/],
  ['info', /안내\s?(데스크|소|카운터)|안내$|여행센터/], ['convenience', /편의점/],
]
/** 분류 이름에만 쓴다. 가게 이름에 "한식"이나 "카페"가 들어 있어도 분류가 먼저다. */
const GROUPS: [CategoryId, RegExp][] = [
  ['cafe', /카페|커피|디저트|베이커리/], ['food', /한식|일식|중식|양식|아시안|분식|패스트푸드|스낵|간편식|주점|푸드코트|식당|레스토랑|식음료/], ['shop', /쇼핑|서점|잡화|기념품|패션|상점/],
]
const KINDS: [FoodKind, RegExp][] = [['korean', /한식/], ['japanese', /일식/], ['chinese', /중식/], ['western', /양식/], ['light', /분식|패스트푸드|스낵|간편식/], ['bar', /주점/]]

function categoryOf(r: Row): CategoryId | undefined {
  const find = (rules: typeof RULES, text: string) => rules.find(([, re]) => re.test(text))?.[0]
  const kinds = [r.scategorynm, r.mcategorynm, r.lcategorynm]
  return find(RULES, r.facilitynm) ?? kinds.map(t => find(RULES, t) ?? find(GROUPS, t)).find(Boolean) ?? find(GROUPS, r.facilitynm)
}

function areaOf(r: Row): Area | undefined {
  if (r.lcduty === 'N') return 'public'
  if (r.lcduty !== 'Y') return undefined
  return /입국장|수[하화]물\s?수취/.test(r.lcnm) ? 'arrival' : /국내선/.test(r.lcnm) ? 'domestic' : 'airside'
}

function floorOf(r: Row): string | undefined {
  const [, low, high] = /^(?:B(\d)|(\d)F)$/i.exec(r.floorinfo.replace(/^(\d)B$/i, 'B$1')) ?? []
  return low ? `지하 ${low}층` : high ? `${high}층` : undefined
}

/** 출입구 번호가 적혀 있으면 번호를, "B입국장 부근"처럼만 적혀 있으면 가까운 출구를 옮긴다. 번호를 짐작하지 않는다. */
function doorOf(r: Row): Pick<Facility, 'door' | 'nearExit'> {
  const exits = EXITS[r.terminalid]
  if (!exits || r.lcduty !== 'N' || floorOf(r) !== '1층') return {}
  const door = /(\d+)번?(?:\s*[-~,]\s*\d+번?)*\s*출입구/.exec(r.lcnm)?.[1]
  const near = /([A-F])\s*입국장/.exec(r.lcnm)?.[1]
  return door ? { door: Number(door) } : near && exits.includes(near) ? { nearExit: `${TERMINALS[r.terminalid]}${near}` } : {}
}

function placeText(r: Row): string {
  const text = r.lcnm.replace(/제\s?[12]\s?여객터미널|탑승동/, '').replace(/지하(?=\s|\d|$)/, '').replace(/\d+\s?층/, '').replace(/(일반|면세)(지역|구역)/, '').replace(/\s+/g, ' ').trim()
  return /^G0[23]$/.test(r.terminalid) && !text.includes('교통센터') ? `교통센터 ${text}`.trim() : text
}

export function hoursOf(text: string): Hours {
  const t = text.trim()
  if (!t) return { type: 'unknown' }
  if (/^24\s?(시간|H)$/i.test(t)) return { type: 'always' }
  const [, h1, m1, h2, m2] = /^(\d{1,2}):(\d{2})\s*[~-]\s*(\d{1,2}):(\d{2})$/.exec(t) ?? []
  if (!h1 || Number(h1) > 23 || Number(h2) > 24 || Number(m1) > 59 || Number(m2) > 59 || (h2 === '24' && m2 !== '00')) return { type: 'text', text: t }
  const open = `${h1.padStart(2, '0')}:${m1}`
  if (open === '00:00' && h2 === '24') return { type: 'always' }
  const close = `${h2 === '24' ? '00' : h2.padStart(2, '0')}:${m2}`
  return open === close ? { type: 'unknown' } : { type: 'daily', open, close }
}

export function toFacility(ko: Row, en: Row | undefined, today: string): Facility | { skipped: string } {
  const [category, area, terminalId, floor] = [categoryOf(ko), areaOf(ko), TERMINALS[ko.terminalid], floorOf(ko)]
  const kinds = [ko.lcategorynm, ko.mcategorynm, ko.scategorynm].filter(Boolean)
  if (!category || !area || !terminalId) {
    const why = [!category && '분류', !area && '구역', !terminalId && '건물'].filter(Boolean).join('·')
    return { skipped: `${ko.facilitynm} [${kinds.join(' > ') || '분류 없음'}] ${why} 모름` }
  }
  const description = [placeText(ko), ko.tel && `전화 ${ko.tel}`].filter(Boolean).join('. ')
  const tour = /관광|여행/.test(ko.facilitynm)
  return {
    id: `ICN.${ko.sn}`, category, name: ko.facilitynm, terminalId, ...(floor ? { floor } : {}), area, ...doorOf(ko), ...(description ? { description } : {}),
    hours: hoursOf(ko.servicetime),
    ...(category === 'food' ? { food: { nameLocal: en?.facilitynm || ko.facilitynm, kinds: KINDS.filter(([, re]) => re.test(kinds.join(' '))).map(([k]) => k), dishes: [] } } : {}),
    ...(category === 'info' ? { desk: { kind: tour ? 'tourism' as const : 'airport' as const, topics: [tour ? '관광 안내' : '공항 안내'], korean: 'staff' as const, ...(ko.tel ? { phone: ko.tel } : {}) } } : {}),
    status: 'draft', sourceUrl: SOURCE, checkedAt: today,
  }
}

const plain = (name: string) => name.replace(/\(.*?\)|\s/g, '')
const isMenu = (f: Facility) => f.id.startsWith('ICN.menu.')
/** 메뉴 파일(15178682)로 먼저 넣은 가게는 시설 자료에 같은 가게가 오면 필요 없다. 메뉴와 종류만 옮긴다. 전에 옮긴 메뉴도 지킨다. 짝이 없는 가게는 그대로 둔다. */
export function carryMenus(old: Facility[], next: Facility[]): { old: Facility[]; next: Facility[]; unmatched: string[] } {
  const menus = old.filter(isMenu)
  const sameShop = (a: Facility, b: Facility) => a.terminalId === b.terminalId && a.floor === b.floor && a.area === b.area && plain(a.name) === plain(b.name)
  const unmatched = menus.filter(m => !next.some(f => sameShop(m, f)))
  return {
    old: old.filter(f => !isMenu(f) || unmatched.includes(f)),
    next: next.map(f => {
      const from = f.food && (old.find(x => x.id === f.id && plain(x.name) === plain(f.name)) ?? menus.find(m => sameShop(m, f)))?.food
      return from ? { ...f, food: { ...f.food!, dishes: f.food!.dishes.length ? f.food!.dishes : from.dishes, kinds: f.food!.kinds.length ? f.food!.kinds : from.kinds } } : f
    }),
    unmatched: unmatched.map(m => `${m.terminalId} ${m.floor} ${m.name}`),
  }
}

/** 공공데이터에서 받은 시설의 id는 ICN.번호다. 직접 넣은 시설은 ICN.분류.이름으로 적는다. */
const isAuto = (id: string) => /^ICN\.\d+$/.test(id)
export const mergeFacilities = (old: Facility[], next: Facility[]) => mergeChecked(old, next, isAuto)
/** 음식점과 카페의 수. 메뉴 파일로 넣은 곳도 센다. */
export const countFood = (list: Facility[]) => list.filter(f => (isAuto(f.id) || isMenu(f)) && (f.category === 'food' || f.category === 'cafe')).length
/** 받은 것이 없거나 전보다 절반 아래로 줄었으면 자료가 잘못 온 것으로 본다. */
export const tooFew = (old: Facility[], next: Facility[]) => !next.length || next.filter(f => isAuto(f.id)).length < old.filter(f => isAuto(f.id)).length / 2

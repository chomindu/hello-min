import { z } from 'zod'

export const CATEGORIES = [
  ...group('도착 직후', { exchange: '환전', atm: 'ATM·은행', sim: '유심·포켓 와이파이·로밍', wifi: '무료 와이파이', info: '안내소', toilet: '화장실', meeting: '만남의 장소' }),
  ...group('이동', { rail: '철도·지하철', bus: '버스', taxi: '택시·호출 차량', rental: '렌터카', ticket: '매표소', card: '교통카드', pass: '관광 패스·입장권 교환', parking: '주차장', shuttle: '터미널 간 셔틀' }),
  ...group('먹기·사기', { food: '식당', cafe: '카페', convenience: '편의점', vending: '자판기', water: '식수대', pharmacy: '약국', shop: '일반 상점', dutyfree: '면세점·면세품 인도장' }),
  ...group('항공', { airline: '항공권 구매·체크인', selfcheckin: '셀프 체크인 기기', bagdrop: '수하물 위탁', oversize: '대형·특수 수하물', scale: '수하물 저울', lostbag: '분실 수하물', transfer: '환승 안내', autogate: '자동출입국심사', priority: '교통약자 우대 출국장' }),
  ...group('짐', { storage: '보관소·보관함', delivery: '배송', wrapping: '포장', cart: '카트', coat: '외투 보관' }),
  ...group('쉬기', { lounge: '라운지', shower: '샤워실', hotel: '호텔·캡슐호텔', charging: '충전 장소', smoking: '흡연실', prayer: '기도실', deck: '전망대', laundry: '세탁·탈의실' }),
  ...group('가족·반려동물', { nursing: '수유실·유아 휴게실', kids: '어린이 놀이터', stroller: '유모차 대여', pet: '반려동물 시설' }),
  ...group('도움', { access: '휠체어·교통약자 지원', elevator: '엘리베이터', clinic: '병원·응급실', aed: '자동심장충격기(AED)', police: '경찰', lost: '유실물', insurance: '여행자보험', post: '우체국·택배', business: '업무 공간·인쇄' }),
  ...group('신고·검역', { taxrefund: '세금 환급', customs: '세관', quarantine: '검역(건강)', bioquarantine: '동식물 검역' }),
]
function group<K extends string>(name: string, items: Record<K, string>) {
  return (Object.entries(items) as [K, string][]).map(([id, label]) => ({ id, label, group: name }))
}
export type CategoryId = (typeof CATEGORIES)[number]['id']
const categoryIds = CATEGORIES.map(c => c.id) as [CategoryId, ...CategoryId[]]

/** 나라별 설명이 꼭 있어야 하는 분류. 교통 화면은 rail·bus 설명을 쓴다. */
export const COUNTRY_HOWTO: CategoryId[] = ['exchange', 'sim', 'toilet', 'rental', 'rail', 'bus', 'ticket', 'food', 'convenience', 'airline', 'info', 'pharmacy', 'card']

export const SITUATIONS = [
  { id: 'emergency', label: '응급·분실' }, { id: 'basic', label: '기본' }, { id: 'immigration', label: '입국심사·세관' }, { id: 'baggage', label: '수하물' },
  { id: 'where', label: '위치 묻기' }, { id: 'money', label: '환전·유심' }, { id: 'transit', label: '대중교통' }, { id: 'taxi', label: '택시·렌터카' },
  { id: 'food', label: '음식점' }, { id: 'airline', label: '항공권·체크인' }, { id: 'boarding', label: '보안·탑승' },
] as const
export type SituationId = (typeof SITUATIONS)[number]['id']
const situationIds = SITUATIONS.map(s => s.id) as [SituationId, ...SituationId[]]

const id = z.string().min(1)
const https = z.string().regex(/^https:\/\//, 'https 주소여야 합니다')
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const countryId = z.enum(['KR', 'JP', 'HK'])
export const LangSchema = z.enum(['ja', 'yue', 'en'])

const checkedShape = {
  status: z.enum(['verified', 'draft', 'unverified', 'absent']), sourceUrl: https.optional(), checkedAt: date.optional(),
  /** 출처 사이트가 첫 화면 연결만 허용할 때, 그 안에서 찾아갈 메뉴. */
  sourcePage: z.string().min(1).optional(),
}
const CheckedBase = z.object(checkedShape)
type CheckedValue = z.infer<typeof CheckedBase>
const needsSource = (v: CheckedValue, ctx: z.RefinementCtx) => {
  if (v.status !== 'verified') return
  for (const key of ['sourceUrl', 'checkedAt'] as const)
    if (!v[key]) ctx.addIssue({ code: 'custom', path: [key], message: `확인됨 항목에는 ${key}이(가) 필요합니다` })
}
const checked = <T extends z.ZodRawShape>(shape: T) =>
  z.strictObject({ ...checkedShape, ...shape }).superRefine((v, ctx) => needsSource(v as unknown as CheckedValue, ctx))

export const HoursSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('always') }), z.strictObject({ type: z.literal('daily'), open: time, close: time }),
  z.strictObject({ type: z.literal('text'), text: z.string().min(1) }), z.strictObject({ type: z.literal('unknown') }),
])
/** public: 누구나, airside: 출국 심사 후, arrival: 입국해서 로비로 나오기 전, domestic: 국내선 보안검색 후 */
export const AREAS = ['public', 'airside', 'arrival', 'domestic'] as const
export type Area = (typeof AREAS)[number]
export const AREA_LABELS: Record<Area, string> = { public: '지금 갈 수 있는 곳', airside: '출국 심사 후', arrival: '로비로 나오기 전', domestic: '국내선 보안검색 후' }
const place = {
  terminalId: id, floor: z.string().optional(), description: z.string().optional(), area: z.enum(AREAS),
  /** 바로 앞 건물 출입구의 번호. 여러 출입구 앞에 걸친 곳은 [작은 번호, 큰 번호]. 터미널의 doorMap과 함께 방향을 계산하는 데 쓴다. */
  door: z.union([z.number().int().positive(), z.tuple([z.number().int().positive(), z.number().int().positive()])]).optional(),
  /** 출입구 번호 없이 "이 출구 부근"이라고만 알려진 곳의 출구. 그 출구에서는 방향을 말하지 않는다. */
  nearExit: id.optional(),
}
const link = z.strictObject({ label: z.string(), url: https })
const strings = z.array(z.string().min(1))
const support = z.enum(['yes', 'no', 'unknown'])

export const CountrySchema = z.strictObject({ id: countryId, name: z.string(), currency: z.string(), languages: z.array(LangSchema).min(1) })
/** 지금 다니는 여객편 기준. 요일을 정해 계속 다니는 전세편도 정기편으로 본다. 고를 때 이 순서로 놓는다. */
export const SERVICE_LABELS = { international: '국제선', domestic: '국내선만', none: '정기 여객편 없음' } as const
export type Service = keyof typeof SERVICE_LABELS
const services = Object.keys(SERVICE_LABELS) as [Service, ...Service[]]
export const AirportSchema = checked({
  id, countryId, code: z.string().optional(), nameKo: z.string(), nameLocal: z.string(),
  /** 다른 이름과 공식 목록의 이름. 검색에만 쓴다. */
  aliases: strings.optional(), city: z.string(), timeZone: z.string(),
  service: z.enum(services), operating: z.boolean(), notice: z.string().optional(), siteUrl: https, mapUrl: https.optional(),
  flightStatusUrl: https.optional(), phone: z.string().optional(), transitSummary: z.string().optional(),
  /** 터미널과 카운터, 탑승구를 편명으로 조회할 수 있는 공식 출발 안내. */
  departureBoard: checked({ instructions: z.string().min(1) }).optional(),
  /** 상세 자료 파일이 있는지. 빌드가 정한다. */
  hasDetail: z.boolean().default(false),
}).superRefine((v, ctx) => {
  if (!v.operating && !v.notice) ctx.addIssue({ code: 'custom', path: ['notice'], message: '운영하지 않는 공항에는 notice가 필요합니다' })
})
/** 걸어서 걸리는 시간표. minutes는 도착하는 곳(탑승구 번호나 카운터 구역)마다 걸리는 분이다. */
export const WalkSchema = checked({
  /** 자료를 만든 날. 우리가 조사한 날보다 훨씬 오래됐을 수 있다. */
  asOf: date,
  /** 무엇을 기준으로 잰 시간인지. */
  note: z.string().optional(),
  from: z.array(z.strictObject({ name: z.string().min(1), minutes: z.record(z.string(), z.number().int().positive()) })).min(1),
})
const terminalNote = checked({ description: z.string().min(1) })
export const TerminalSchema = z.strictObject({
  id, name: z.string(), handlesArrivals: z.boolean(), exits: z.array(z.strictObject({ id, name: z.string(), floor: z.string() })),
  survey: z.partialRecord(z.enum(categoryIds), z.enum(['present', 'absent', 'unknown'])),
  /** 입국장 출구마다 바로 앞에 있는 건물 출입구 번호. lowSide는 출구를 등지고 섰을 때 작은 번호가 있는 쪽이다. */
  doorMap: checked({ lowSide: z.enum(['left', 'right']), spans: z.record(id, z.tuple([z.number().int(), z.number().int()])) }).optional(),
  /** 역에서 체크인 카운터 구역까지 걷는 시간. */
  counterWalk: WalkSchema.optional(),
  departureAccess: terminalNote.optional(),
  baggageHelp: terminalNote.optional(),
  landmarkWalk: terminalNote.optional(),
})
export const FOOD_KINDS = { korean: '한식', japanese: '일식', chinese: '중식·홍콩식', western: '양식', light: '분식·간편식', cafe: '카페·디저트', bar: '주점' } as const
export type FoodKind = keyof typeof FOOD_KINDS
const shuttleGuide = z.strictObject({
  label: z.string().min(1), destinationId: id, rideMinutes: z.number().int().positive().optional(),
  walk: z.boolean().optional(), timetableUrl: https.optional(), accessUrl: https,
  schedule: z.strictObject({ open: time, close: time }).optional(),
  alternative: z.string().min(1).optional(),
  steps: z.array(z.strictObject({ text: z.string().min(1), elevator: z.string().min(1).optional() })).min(1),
})
export const FacilitySchema = checked({
  ...place, id, category: z.enum(categoryIds), name: z.string().min(1), hours: HoursSchema,
  /** 한 승차장에서 목적지에 따라 다른 시간표를 쓸 수 있다. */
  lostContacts: z.array(z.strictObject({ label: z.string().min(1), phone: z.string().min(1), hours: z.string().min(1) })).optional(),
  airsideTransferUrl: https.optional(),
  shuttleGuide: z.union([shuttleGuide, z.array(shuttleGuide).min(1)]).optional(),
  /** 이 항목이 나타내는 실제 곳 수(예: 한 층의 흡연실 6곳). 한 곳이면 적지 않는다. */
  places: z.number().int().min(2).optional(),
  food: z.strictObject({
    nameLocal: z.string(), kinds: z.array(z.enum(Object.keys(FOOD_KINDS) as [FoodKind, ...FoodKind[]])), dishes: strings.max(3), foodCourtId: id.optional(),
    /** 하루에 하나일 때만 적는다. 화면이 영업 시간 뒤에 붙인다. 시간대나 요일마다 다르면 hours의 글에 적는다. */
    lastOrder: time.optional(), takeout: z.boolean().optional(), diet: z.array(z.enum(['vegetarian', 'halal'])).optional(), officialUrl: https.optional(),
  }).optional(),
  desk: z.strictObject({
    kind: z.enum(['airport', 'tourism', 'transit', 'airline']), topics: strings, phone: z.string().optional(),
    korean: z.enum(['staff', 'interpreter', 'none', 'unknown']),
  }).optional(),
})
export const DirectionSchema = checked({
  exitId: id, targetId: id, side: z.enum(['left', 'right', 'front', 'back']), floorMove: z.string().optional(), distanceM: z.number().positive().optional(),
})
export const AirlineSchema = z.strictObject({
  id, nameKo: z.string(), nameEn: z.string(), code: z.string().regex(/^[A-Z0-9]{2}$/), siteUrl: https, phone: z.string().optional(),
  /** 합쳐지거나 바뀌기 전의 이름과 코드. 항공권에 남아 있을 수 있어 검색에 쓴다. */
  formerly: strings.optional(),
  terminalIds: z.array(id), carrier: z.enum(['full', 'lowcost']), alliance: z.string().optional(),
  purchase: checked({ method: z.enum(['airport', 'agent', 'none', 'unknown']), agentName: z.string().optional() }),
})
export const CounterSchema = checked({
  ...place, id, airlineId: id, use: z.enum(['purchase', 'checkin', 'both']), zone: z.string().optional(), hours: HoursSchema,
  deadline: z.string().optional(), fee: z.string().optional(), payment: z.string().optional(),
})
export const GateZoneSchema = checked({
  id, terminalId: id, departureTerminalId: id.optional(), concourse: z.string().optional(), floor: z.string().optional(), from: z.number().int().positive(), to: z.number().int().positive(),
  prefix: z.string().regex(/^[A-Z]$/).optional(),
  suffixes: z.array(z.string().regex(/^[A-Z]$/)).optional(), flights: z.enum(['international', 'domestic', 'both']),
  steps: z.array(z.strictObject({ text: z.string(), shuttle: z.boolean().optional(), noReturn: z.boolean().optional() })), officialMinutes: z.number().optional(),
  /** 출국장에서 탑승구까지 걷는 시간. 가는 방법과 출처가 달라 따로 확인한다. */
  walk: WalkSchema.optional(),
})
export const StopSchema = z.strictObject({
  nameKo: z.string(), nameLocal: z.string(), number: z.string().optional(), terminalId: id.optional(), serves: z.array(id),
  minutes: z.record(z.string(), z.number()).optional(), fare: z.string().optional(), transfers: strings,
  /** 여행객이 흔히 부르는 다른 이름. 검색에만 쓴다. */
  aliases: strings.optional(),
})
export const BoardingSchema = checked({
  ...place, id, buildingExit: z.string().optional(), platform: z.string().optional(),
  /** 이 터미널에서 떠나는 첫차와 막차. 터미널마다 다르면 여기에 적는다. */
  first: z.string().optional(), last: z.string().optional(),
})
/** 어디서 내려도 같거나, 끝까지 갈 때만 아는 요금. 출처가 노선과 달라서 따로 확인한다. */
export const FareSchema = checked({ text: z.string().min(1) })
export const RouteSchema = checked({
  id, kind: z.enum(['rail', 'metro', 'bus', 'nightbus', 'taxi', 'ferry']), name: z.string(), nameLocal: z.string(), number: z.string().optional(),
  operator: z.string(), toward: z.string(), caution: z.string().optional(), ticketPlace: z.string().optional(), cards: strings,
  reservation: z.enum(['required', 'optional', 'none', 'unknown']), first: z.string().optional(), last: z.string().optional(), interval: z.string().optional(),
  officialUrl: https, separateDirections: z.boolean().optional(), services: z.array(z.strictObject({ id, name: z.string() })), reverse: z.enum(['same', 'separate', 'unknown']),
  stops: z.array(StopSchema), boardings: z.array(BoardingSchema), fare: FareSchema.optional(),
})
export const GuideSchema = checked({
  id, countryId: countryId.nullable(), section: z.enum(['use', 'prep', 'howto', 'trouble']), topic: z.string(), title: z.string(),
  situation: strings, need: strings, steps: strings.max(5), cautions: strings, links: z.array(link), dialogueId: id.optional(),
  compare: z.strictObject({ columns: strings, rows: z.array(strings) }).optional(),
})
export const PrepItemSchema = z.strictObject({
  ...checkedShape, id, countryId, flow: z.enum(['outbound', 'return']), when: z.enum(['month', 'week', 'days3', 'day', 'airport']), title: z.string(),
  level: z.enum(['required', 'conditional', 'optional']), who: z.string().optional(), how: z.string(), link: link.optional(),
  online: z.strictObject({
    operator: z.string(), sector: z.enum(['government', 'private']), available: z.enum(['now', 'notyet']), opens: z.string().optional(),
    deadline: z.string().optional(), needs: strings, cost: z.enum(['free', 'paid', 'unknown']), duration: z.string().optional(), result: z.string(), fallback: z.string().min(1),
  }).optional(),
}).superRefine((v, ctx) => {
  needsSource(v, ctx)
  if (v.level === 'conditional' && !v.who) ctx.addIssue({ code: 'custom', path: ['who'], message: '일부만 해당하는 항목에는 who가 필요합니다' })
  if (v.online?.available === 'now' && !v.link) ctx.addIssue({ code: 'custom', path: ['link'], message: '신청할 수 있는 항목에는 link가 필요합니다' })
})
export const CarryItemSchema = checked({
  id, countryId, name: z.string(), aliases: strings, cabin: z.enum(['yes', 'limited', 'no']), checkedBag: z.enum(['yes', 'limited', 'no']), rule: z.string(),
})
/** group은 now: 지금 주의, care: 알아 둘 것, vaccine: 예방접종으로 대비. about의 수치에는 언제 자료인지 함께 적는다. */
export const DiseaseSchema = checked({
  id, countryId, name: z.string(), group: z.enum(['now', 'care', 'vaccine']), about: z.string(), symptoms: z.string().optional(), spread: z.string(), prevent: strings, vaccine: z.string().optional(),
})
const hex = z.string().regex(/^#[0-9A-F]{6}$/, '#123ABC처럼 적습니다')
/** 카드를 알아보게 하는 그림. 공식 사진과 로고는 옮기지 않고 색(base 바탕, ink 글자, accents 무늬)과 카드에 적힌 글자만 따라 그린다. */
export const CardLookSchema = z.strictObject({
  name: z.string().min(1), note: z.string().min(1), base: hex, ink: hex, accents: z.array(hex).max(3).optional(),
  words: z.strictObject({ center: z.string().optional(), topLeft: z.string().optional(), topRight: z.string().optional(), bottomLeft: z.string().optional(), bottomRight: z.string().optional() }),
  /** corner: 잘린 모서리, ribbon: 여러 색 띠, ring: 가운데 동그라미(accents가 있으면 그 색으로 채움), chip: 칩, tap: 칩과 물결 모양 바로 대기 표시 */
  shape: z.enum(['corner', 'ribbon', 'ring', 'chip', 'tap']).optional(), upright: z.boolean().optional(),
})
export const TransitCardSchema = checked({
  id, countryId, nameKo: z.string(), nameLocal: z.string(), kind: z.enum(['prepaid', 'mobile', 'contactless', 'pass']), goodFor: strings, works: strings, notWorks: strings,
  intro: z.string().min(1).optional(), looks: z.array(CardLookSchema).min(1).max(3).optional(),
  /** steps, shop, balance는 공식 안내에서 읽은 순서와 방법이다. 아직 읽지 못했으면 비워 둔다. */
  buy: z.strictObject({ who: z.string(), where: strings, payment: strings, upfront: z.string().optional(), usable: z.string().optional(), deposit: z.string().optional(), facilityIds: z.array(id), steps: strings.optional() }),
  charge: z.strictObject({ where: strings, payment: strings, limits: z.string().optional(), steps: strings.optional() }),
  shop: strings.optional(), balance: strings.optional(),
  /** 편의점에서 할 수 있는 일. buy면 사기와 충전, charge면 충전만 된다. */
  stores: z.enum(['buy', 'charge']).optional(),
  phone: z.strictObject({ iphone: support, android: support, note: z.string().optional() }),
  ride: z.strictObject({ rail: strings, bus: strings, transfer: z.string().optional(), extraTicket: strings, sharing: z.string() }),
  child: z.string().optional(), expiry: z.string().optional(),
  refund: z.strictObject({ possible: support, where: strings, fee: z.string().optional(), note: z.string().optional(), steps: strings.optional() }),
  problems: z.array(z.strictObject({ situation: z.string(), steps: strings, phraseId: id.optional() })), officialUrl: https,
  /** 신용카드의 보증금처럼 이 카드에는 없는 줄. 화면에서 뺀다. 아직 확인하지 못한 줄은 여기에 적지 않고 비워 둔다. */
  notApplicable: z.array(z.enum(['upfront', 'usable', 'deposit', 'limits', 'expiry', 'shop', 'refund'])).optional(),
}).superRefine((v, ctx) => {
  const values = { ...v.buy, ...v.charge, expiry: v.expiry, shop: v.shop, refund: v.refund.possible !== 'no' }
  for (const key of v.notApplicable ?? [])
    if (values[key]) ctx.addIssue({ code: 'custom', path: ['notApplicable'], message: `${key}에는 값이 있어 해당 없음으로 적을 수 없습니다` })
})
export const PhraseSchema = z.strictObject({
  id: z.string().regex(/\.(ja|yue|en)$/), lang: LangSchema, situation: z.enum(situationIds), kind: z.enum(['sign', 'say', 'reply']), ko: z.string(), local: z.string(),
  altLocal: strings.optional(), reading: z.string(), slot: z.enum(['facility', 'days', 'place', 'number', 'time']).optional(),
  sensitive: z.boolean(), reviewed: z.boolean(), reviewedBy: z.string().optional(), reviewedAt: date.optional(),
})
export const DialogueSchema = z.strictObject({ id, title: z.string(), ask: strings, replies: z.array(z.string()), follow: z.array(z.string()) })

export const ContentSchema = z.strictObject({
  countries: z.array(CountrySchema), airports: z.array(AirportSchema), guides: z.array(GuideSchema), prep: z.array(PrepItemSchema),
  carry: z.array(CarryItemSchema), diseases: z.array(DiseaseSchema), cards: z.array(TransitCardSchema), phrases: z.array(PhraseSchema), dialogues: z.array(DialogueSchema),
})
export const AirportDetailSchema = z.strictObject({
  airportId: id, terminals: z.array(TerminalSchema), facilities: z.array(FacilitySchema), directions: z.array(DirectionSchema), airlines: z.array(AirlineSchema),
  counters: z.array(CounterSchema), gates: z.array(GateZoneSchema), routes: z.array(RouteSchema),
})

export type Checked = CheckedValue
export type Status = Checked['status']
export type Lang = z.infer<typeof LangSchema>
export type Hours = z.infer<typeof HoursSchema>
export type Country = z.infer<typeof CountrySchema>
export type Airport = z.infer<typeof AirportSchema>
export type Terminal = z.infer<typeof TerminalSchema>
export type Walk = z.infer<typeof WalkSchema>
export type Exit = Terminal['exits'][number]
export type Facility = z.infer<typeof FacilitySchema>
export type Direction = z.infer<typeof DirectionSchema>
export type Airline = z.infer<typeof AirlineSchema>
export type Counter = z.infer<typeof CounterSchema>
export type GateZone = z.infer<typeof GateZoneSchema>
export type Stop = z.infer<typeof StopSchema>
export type Boarding = z.infer<typeof BoardingSchema>
export type Route = z.infer<typeof RouteSchema>
export type Guide = z.infer<typeof GuideSchema>
export type PrepItem = z.infer<typeof PrepItemSchema>
export type TransitCard = z.infer<typeof TransitCardSchema>
export type CardLook = z.infer<typeof CardLookSchema>
export type CardLine = NonNullable<TransitCard['notApplicable']>[number]
export type CarryItem = z.infer<typeof CarryItemSchema>
export type Disease = z.infer<typeof DiseaseSchema>
export type Phrase = z.infer<typeof PhraseSchema>
export type Dialogue = z.infer<typeof DialogueSchema>
export type Content = z.infer<typeof ContentSchema>
export type AirportDetail = z.infer<typeof AirportDetailSchema>

export function guideFor(guides: Guide[], country: Country['id'], section: Guide['section'], topic: string): Guide | null {
  const match = guides.filter(g => g.section === section && g.topic === topic)
  return match.find(g => g.countryId === country) ?? match.find(g => g.countryId === null) ?? null
}

/** 이용 설명이 없는 분류를 `<나라>.<분류>`로 돌려준다. */
export function missingHowTo(content: Content): string[] {
  return content.countries.flatMap(c => CATEGORIES.filter(k => {
    const found = guideFor(content.guides, c.id, 'howto', k.id)
    return !found || (found.countryId === null && COUNTRY_HOWTO.includes(k.id))
  }).map(k => `${c.id}.${k.id}`))
}

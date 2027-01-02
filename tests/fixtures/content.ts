// 테스트 전용 가짜 자료. 실제 공항 정보가 아니다.
import { CATEGORIES } from '../../packages/core/src/schema.ts'
import type { AirportDetail, Checked, Content, Facility, Guide, Phrase, TransitCard } from '../../packages/core/src/schema.ts'

export const today = '2026-12-29'
export const ok = { status: 'verified', sourceUrl: 'https://example.com/source', checkedAt: '2026-12-01' } satisfies Checked

const COUNTRY_IDS = ['KR', 'JP', 'HK'] as const
const guide = (countryId: Guide['countryId'], section: Guide['section'], topic: string, title: string): Guide => ({
  ...ok, id: `${countryId ?? 'common'}.${section}.${topic}`, countryId, section, topic, title,
  situation: [`${title} 상황`], need: ['여권'], steps: [`${title} 첫 단계`, `${title} 둘째 단계`],
  cautions: [`${title} 주의`], links: [{ label: '공식 안내', url: 'https://example.com/official' }],
})
const USE = ['arrival', 'declareIn', 'departure', 'declareOut', 'security', 'transfer', 'caution']
const PREP = ['visa', 'customs', 'currency', 'power', 'emergency']
const TROUBLE = ['delay', 'missed', 'connection', 'baggage', 'lost', 'passport', 'secondary', 'ill', 'crime', 'money', 'disaster', 'lasttrain']

const phrase = (key: string, situation: Phrase['situation'], ko: string, ja: string, patch: Partial<Phrase> = {}): Phrase[] =>
  (['ja', 'en', 'yue'] as const).map(lang => ({
    id: `${key}.${lang}`, lang, situation, kind: 'say' as const, ko, reading: `${ko} 발음`,
    local: lang === 'ja' ? ja : `${ja} (${lang})`, sensitive: false, reviewed: true, ...patch,
  }))

const DIALOGUES = [['where', '길 묻기'], ['wifi', '와이파이'], ['exchange', '환전'], ['sim', '유심'], ['ticket', '교통 표'], ['taxi', '택시'],
  ['rental', '렌터카'], ['luggage', '짐 보관'], ['pickup', '마중'], ['meal', '식사'], ['latenight', '늦은 밤 도착'], ['airline', '항공권 구매']]

const card = (id: string, patch: Partial<TransitCard> = {}): TransitCard => ({
  ...ok, id, countryId: 'JP', nameKo: `${id} 카드`, nameLocal: `${id} カード`, kind: 'prepaid', goodFor: ['multi'],
  works: ['전철'], notWorks: ['일부 버스'],
  buy: { who: '누구나', where: ['역 발매기'], payment: ['현금'], upfront: '2,000엔', usable: '1,500엔', deposit: '500엔', facilityIds: ['ticket1'] },
  charge: { where: ['역 충전기'], payment: ['현금'] }, phone: { iphone: 'unknown', android: 'unknown' },
  ride: { rail: ['들어갈 때와 나올 때 댄다'], bus: ['내릴 때 댄다'], extraTicket: ['테스트 특급'], sharing: '한 사람에 한 장' },
  refund: { possible: 'yes', where: ['역 창구'] },
  problems: [{ situation: '잔액 부족', steps: ['정산기에서 충전한다'], phraseId: 'where.ask' }],
  officialUrl: 'https://example.com/card', ...patch,
})

export const content: Content = {
  countries: [
    { id: 'KR', name: '한국', currency: 'KRW', languages: ['ja', 'yue', 'en'] },
    { id: 'JP', name: '일본', currency: 'JPY', languages: ['ja', 'en'] },
    { id: 'HK', name: '홍콩', currency: 'HKD', languages: ['yue', 'en'] },
  ],
  airports: [
    { ...ok, id: 'TST', countryId: 'JP', code: 'TST', nameKo: '테스트공항', nameLocal: 'テスト空港', city: '시험시', timeZone: 'Asia/Tokyo',
      service: 'international', hasDetail: true, operating: true, siteUrl: 'https://example.com/tst', mapUrl: 'https://example.com/tst/map',
      flightStatusUrl: 'https://example.com/tst/flights', phone: '+81-0-0000-0000' },
    { ...ok, id: 'THK', countryId: 'HK', code: 'THK', nameKo: '홍콩테스트공항', nameLocal: '測試機場', city: '홍콩시험', timeZone: 'Asia/Hong_Kong',
      service: 'international', hasDetail: true, operating: true, siteUrl: 'https://example.com/thk' },
    // 상세가 없는 공항
    { ...ok, id: 'TBS', countryId: 'KR', code: 'TBS', nameKo: '기본공항', nameLocal: 'Basic Airport', aliases: ['옛기본'], city: '기본시', timeZone: 'Asia/Seoul',
      service: 'domestic', hasDetail: false, operating: true, siteUrl: 'https://example.com/tbs', phone: '+82-0-2222', transitSummary: '버스로 시내까지 간다' },
    { ...ok, id: 'TNO', countryId: 'JP', nameKo: '중단공항', nameLocal: '中断空港', city: '중단시', timeZone: 'Asia/Tokyo',
      service: 'none', hasDetail: false, operating: false, notice: '활주로 공사로 쉽니다', siteUrl: 'https://example.com/tno' },
  ],
  guides: [
    ...COUNTRY_IDS.flatMap(c => [
      ...CATEGORIES.map(k => guide(c, 'howto', k.id, `${k.label} 이용`)),
      ...USE.map(t => guide(c, 'use', t, `${c} ${t}`)), ...PREP.map(t => guide(c, 'prep', t, `${c} ${t}`)),
      ...TROUBLE.map(t => guide(c, 'trouble', t, `${c} ${t}`)),
    ]),
  ],
  prep: [
    { ...ok, id: 'jp.web', countryId: 'JP', flow: 'outbound', when: 'week', title: '온라인 입국 신고', level: 'optional', how: '공식 사이트에서 등록',
      link: { label: '공식 신청', url: 'https://example.com/apply' },
      online: { operator: '시험청', sector: 'government', available: 'now', opens: '언제나', needs: ['여권'], cost: 'free', result: 'QR', fallback: '종이로 낸다' } },
    { ...ok, id: 'jp.eta', countryId: 'JP', flow: 'outbound', when: 'month', title: '전자여행허가', level: 'conditional', who: '무비자 여행자', how: '시작 전',
      online: { operator: '시험청', sector: 'government', available: 'notyet', needs: [], cost: 'unknown', result: '허가', fallback: '지금은 필요 없음' } },
    { ...ok, id: 'jp.train', countryId: 'JP', flow: 'outbound', when: 'days3', title: '특급열차 예약', level: 'optional', how: '운영사 사이트',
      link: { label: '예약', url: 'https://example.com/train' },
      online: { operator: '시험철도', sector: 'private', available: 'now', needs: ['카드'], cost: 'paid', result: '승차권', fallback: '역에서 산다' } },
    { ...ok, id: 'jp.passport', countryId: 'JP', flow: 'outbound', when: 'month', title: '여권 확인', level: 'required', how: '유효기간 확인' },
    { ...ok, id: 'jp.refund', countryId: 'JP', flow: 'return', when: 'airport', title: '세금 환급 확인', level: 'conditional', who: '면세로 산 사람', how: '세관에서 확인' },
    { ...ok, id: 'kr.health', countryId: 'KR', flow: 'return', when: 'day', title: '한국 검역 신고', level: 'conditional', who: '지정 지역 방문자', how: '공식 사이트' },
    { ...ok, id: 'hk.passport', countryId: 'HK', flow: 'outbound', when: 'month', title: '홍콩 여권 확인', level: 'required', how: '유효기간 확인' },
  ],
  carry: [
    { ...ok, id: 'jp.battery', countryId: 'JP', name: '보조배터리', aliases: ['파워뱅크'], cabin: 'limited', checkedBag: 'no', rule: '일본 규정' },
    { ...ok, id: 'hk.battery', countryId: 'HK', name: '보조배터리', aliases: ['파워뱅크'], cabin: 'limited', checkedBag: 'no', rule: '홍콩 규정' },
  ],
  diseases: [{ ...ok, id: 'flu', countryId: 'JP', group: 'now', name: '시험 독감', about: '겨울에 늘어납니다.', spread: '기침과 재채기', prevent: ['손을 씻는다'] }],
  cards: [card('ALPHA'), card('BETA', { kind: 'mobile', goodFor: ['phone', 'nocash'], phone: { iphone: 'yes', android: 'no' } }),
    card('GAMMA', { countryId: 'HK' })],
  phrases: [
    ...DIALOGUES.filter(([id]) => id !== 'exchange' && id !== 'where').flatMap(([id, t]) => phrase(`${id}.ask`, 'where', `${t} 묻기`, `${id}質問`)),
    ...phrase('where.ask', 'where', '○○은 어디예요?', '○○はどこですか？', { slot: 'facility' }),
    ...phrase('exchange.ask.JPY', 'money', '원화를 엔으로 바꿔 주세요', 'ウォンを円に両替してください'),
    ...phrase('exchange.ask.HKD', 'money', '원화를 홍콩달러로 바꿔 주세요', 'ウォンを香港ドルに'),
    ...phrase('reply.left', 'where', '왼쪽이에요', '左です', { kind: 'reply' }),
    ...phrase('follow.walk', 'where', '걸어서 갈 수 있나요?', '歩いて行けますか？', { reviewed: false }),
    ...phrase('sign.exit', 'where', '출구', '出口', { kind: 'sign' }),
    ...phrase('sign.toilet', 'where', '화장실', 'トイレ', { kind: 'sign' }),
  ],
  dialogues: DIALOGUES.map(([id, title]) => ({ id, title, ask: [id === 'exchange' ? 'exchange.ask.{currency}' : `${id}.ask`],
    replies: ['reply.left'], follow: ['follow.walk'] })),
}

const daily = (open: string, close: string) => ({ type: 'daily' as const, open, close })
const fac = (id: string, category: Facility['category'], name: string, patch: Partial<Facility> = {}): Facility => ({
  ...ok, id, category, name, terminalId: 'T1', floor: '1층', description: `${name} 위치 설명`, area: 'public', hours: daily('07:00', '23:00'), ...patch })
const food = (nameLocal: string, kinds: NonNullable<Facility['food']>['kinds'], patch = {}) => ({ nameLocal, kinds, dishes: ['시험 요리'], ...patch })

export const detail: AirportDetail = {
  airportId: 'TST',
  terminals: [
    { id: 'T1', name: '제1터미널', handlesArrivals: true, exits: [{ id: 'N', name: '북쪽 출구', floor: '1층' }, { id: 'S', name: '남쪽 출구', floor: '1층' }],
      survey: { exchange: 'present', shower: 'absent' } },
    { id: 'T2', name: '제2터미널', handlesArrivals: true, exits: [{ id: 'M', name: '도착 출구', floor: '1층' }], survey: {} },
  ],
  facilities: [
    fac('ex1', 'exchange', '시험은행 환전소'), fac('sim1', 'sim', '시험 유심'), fac('toilet1', 'toilet', '화장실', { hours: { type: 'always' } }),
    fac('rental1', 'rental', '시험렌터카'), fac('ticket1', 'ticket', '역 발매기', { floor: '2층' }), fac('conv1', 'convenience', '시험편의점', { hours: { type: 'always' } }),
    fac('pharm1', 'pharmacy', '시험약국', { hours: daily('08:00', '20:00') }), fac('clinic1', 'clinic', '시험의원', { hours: { type: 'always' } }),
    fac('drug1', 'shop', '시험상점', { description: '의약품 판매' }),
    fac('info1', 'info', '종합 안내소', { desk: { kind: 'airport', topics: ['시설 위치'], phone: '+81-0-1111-1111', korean: 'interpreter' } }),
    fac('info2', 'info', '관광 안내소', { hours: daily('09:00', '17:00'), desk: { kind: 'tourism', topics: ['시내 관광'], korean: 'unknown' } }),
    fac('kiosk1', 'info', '터치 안내기', { hours: { type: 'always' }, desk: { kind: 'airport', topics: ['무인 안내기'], korean: 'none' } }),
    fac('food1', 'food', '낮 우동', { floor: '2층', hours: daily('10:00', '21:00'), food: food('昼うどん', ['japanese'], { lastOrder: '20:30', takeout: true }) }),
    fac('food2', 'food', '밤 주점', { hours: daily('18:00', '02:00'), food: food('夜酒場', ['bar']) }),
    fac('food3', 'food', '채식 식당', { hours: { type: 'unknown' }, food: food('菜食', ['western'], { diet: ['vegetarian'] }) }),
    fac('court1', 'food', '시험 푸드코트', { food: food('フードコート', ['light']) }),
    fac('stall1', 'food', '푸드코트 라멘', { food: food('ラーメン', ['japanese'], { foodCourtId: 'court1' }) }),
    fac('food4', 'food', '탑승구 카페', { area: 'airside', floor: '3층', food: food('ゲートカフェ', ['cafe']) }),
  ],
  directions: [
    { ...ok, exitId: 'N', targetId: 'ex1', side: 'right' }, { ...ok, exitId: 'S', targetId: 'ex1', side: 'left' },
    { ...ok, exitId: 'N', targetId: 'info1', side: 'right', distanceM: 20 }, { ...ok, exitId: 'N', targetId: 'info2', side: 'left', distanceM: 90 },
    { ...ok, exitId: 'S', targetId: 'info1', side: 'left', distanceM: 90 }, { ...ok, exitId: 'S', targetId: 'info2', side: 'right', distanceM: 20 },
    { ...ok, exitId: 'N', targetId: 'ticket1', side: 'front', floorMove: '에스컬레이터로 2층' },
    { ...ok, exitId: 'N', targetId: 'r1.t1', side: 'front', floorMove: '에스컬레이터로 2층' },
  ],
  airlines: [
    { id: 'KE', nameKo: '대한항공', nameEn: 'Korean Air', code: 'KE', siteUrl: 'https://example.com/ke', phone: '+82-0-0000', terminalIds: ['T1'],
      carrier: 'full', alliance: '스카이팀', purchase: { ...ok, method: 'airport' } },
    { id: 'ZZ', nameKo: '시험저가항공', nameEn: 'Test Low', code: 'ZZ', siteUrl: 'https://example.com/zz', phone: '+82-0-1111', terminalIds: ['T2'],
      carrier: 'lowcost', purchase: { ...ok, method: 'none' } },
    { id: 'YY', nameKo: '대행항공', nameEn: 'Agent Air', code: 'YY', siteUrl: 'https://example.com/yy', terminalIds: ['T1'],
      carrier: 'full', purchase: { ...ok, method: 'agent', agentName: '시험여행사' } },
    { id: 'XX', nameKo: '모름항공', nameEn: 'Unknown Air', code: 'XX', siteUrl: 'https://example.com/xx', terminalIds: ['T1'],
      carrier: 'full', purchase: { status: 'unverified', method: 'unknown' } },
  ],
  counters: [
    { ...ok, id: 'ke-buy', airlineId: 'KE', terminalId: 'T1', floor: '4층', area: 'public', use: 'purchase', zone: 'A', hours: daily('06:00', '20:00') },
    { ...ok, id: 'ke-in', airlineId: 'KE', terminalId: 'T1', floor: '4층', area: 'public', use: 'checkin', zone: 'B', hours: { type: 'text', text: '출발 3시간 전부터' } },
    { ...ok, id: 'yy-both', airlineId: 'YY', terminalId: 'T1', floor: '4층', area: 'public', use: 'both', zone: 'C', hours: { type: 'unknown' } },
    { ...ok, id: 'xx-in', airlineId: 'XX', terminalId: 'T1', floor: '4층', area: 'public', use: 'checkin', zone: 'D', hours: { type: 'unknown' } },
    { ...ok, id: 'zz-in', airlineId: 'ZZ', terminalId: 'T2', floor: '1층', area: 'public', use: 'checkin', hours: { type: 'unknown' } },
  ],
  gates: [
    { ...ok, id: 'g1', terminalId: 'T1', concourse: '북쪽 탑승동', floor: '2층', from: 1, to: 15, flights: 'both',
      steps: [{ text: '출국심사 뒤 왼쪽' }, { text: '셔틀 타기', shuttle: true, noReturn: true }, { text: '2층으로 이동' }] },
    { ...ok, id: 'g2', terminalId: 'T2', from: 10, to: 20, flights: 'both', steps: [{ text: '곧장 걷기' }] },
    { ...ok, id: 'g3', terminalId: 'T1', from: 80, to: 90, suffixes: ['A', 'B'], flights: 'both', steps: [{ text: '오른쪽' }] },
  ],
  routes: [
    { ...ok, id: 'r1', kind: 'rail', name: '시험공항선', nameLocal: '試験空港線', operator: '시험철도', toward: '종점역', cards: ['ALPHA'], reservation: 'none',
      ticketPlace: '2층 발매기', first: '05:30', last: '23:30', interval: '약 30분', officialUrl: 'https://example.com/rail', reverse: 'same',
      services: [{ id: 'exp', name: '급행' }, { id: 'local', name: '완행' }],
      stops: [
        { nameKo: '테스트공항역', nameLocal: 'テスト空港駅', terminalId: 'T1', serves: ['exp', 'local'], minutes: { exp: 0, local: 0 }, transfers: [] },
        { nameKo: '중간역', nameLocal: '中間', serves: ['local'], minutes: { local: 20 }, fare: '500엔', transfers: ['시험지하철'] },
        { nameKo: '종점역', nameLocal: '終点', serves: ['exp', 'local'], minutes: { exp: 30 }, transfers: [] },
      ],
      boardings: [{ ...ok, id: 'r1.t1', terminalId: 'T1', floor: '2층', area: 'public', platform: '1번 승강장' }] },
    { ...ok, id: 'r2', kind: 'bus', name: '종점 리무진', nameLocal: '終点リムジン', number: '7', operator: '시험버스', toward: '종점역', cards: [], reservation: 'unknown',
      officialUrl: 'https://example.com/bus', reverse: 'unknown', services: [{ id: 'all', name: '전체' }],
      stops: [
        { nameKo: '제1터미널', nameLocal: '第1ターミナル', terminalId: 'T1', serves: ['all'], transfers: [] },
        { nameKo: '제2터미널', nameLocal: '第2ターミナル', terminalId: 'T2', serves: ['all'], transfers: [] },
        { nameKo: '종점역', nameLocal: '終点', serves: ['all'], minutes: { all: 50 }, fare: '1,000엔', transfers: [] },
      ],
      boardings: [{ ...ok, id: 'r2.t1', terminalId: 'T1', floor: '1층', area: 'public', platform: '3번 정류장' },
        { ...ok, id: 'r2.t2', terminalId: 'T2', floor: '1층', area: 'public', platform: '5번 정류장' }] },
    { ...ok, id: 'r3', kind: 'bus', name: '표 없는 버스', nameLocal: '表なし', operator: '시험버스', toward: '먼곳', cards: [], reservation: 'unknown',
      officialUrl: 'https://example.com/bus3', reverse: 'unknown', services: [], stops: [], boardings: [] },
  ],
}

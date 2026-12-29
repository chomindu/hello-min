import type { Airport } from '../packages/core/src/schema.ts'
import { searchAirports } from '../packages/core/src/search.ts'
import { readContent } from '../scripts/build-data.ts'

const airports: Airport[] = readContent().airports
const of = (c: string) => airports.filter(a => a.countryId === c)

test('한국 공항 15곳이 모두 있다', () => expect(of('KR').map(a => a.code).sort()).toEqual(
  ['CJJ', 'CJU', 'GMP', 'HIN', 'ICN', 'KPO', 'KUV', 'KWJ', 'MWX', 'PUS', 'RSU', 'TAE', 'USN', 'WJU', 'YNY']))
test('한국에서 국제선이 오는 공항', () => expect(of('KR').filter(a => a.service === 'international').map(a => a.code).sort()).toEqual(
  ['CJJ', 'CJU', 'GMP', 'ICN', 'PUS', 'TAE', 'YNY']))
test('무안공항은 쉬는 이유와 날짜를 알려준다', () => {
  const a = airports.find(a => a.id === 'MWX')!
  expect(a).toMatchObject({ operating: false, service: 'none' })
  expect(a.notice).toMatch(/활주로.*20\d\d년/)
})
test('홍콩은 한 곳이다', () => expect(of('HK').map(a => a.code)).toEqual(['HKG']))
test('모든 공항에 출처와 확인 날짜가 있고, 사람이 확인하기 전에는 확인됨이 없다', () => {
  for (const a of airports) {
    expect(a.sourceUrl, a.id).toMatch(/^https:/)
    expect(a.checkedAt, a.id).toBeTruthy()
  }
  expect(airports.filter(a => a.status === 'verified').map(a => a.id)).toEqual([])
})
test('인천공항 링크는 홈페이지 첫 화면이다', () => {
  const a = airports.find(a => a.id === 'ICN')!
  for (const url of [a.siteUrl, a.mapUrl, a.flightStatusUrl]) if (url) expect(url).toBe('https://www.airport.kr/')
})

const MLIT = {
  会社管理: '成田国際 中部国際 関西国際 大阪国際',
  国管理: '東京国際 新千歳 稚内 釧路 函館 仙台 新潟 広島 高松 松山 高知 福岡 北九州 長崎 熊本 大分 宮崎 鹿児島 那覇',
  特定地方: '旭川 帯広 秋田 山形 山口宇部',
  地方: '利尻 礼文 奥尻 中標津 紋別 女満別 青森 花巻 大館能代 庄内 福島 大島 新島 神津島 三宅島 八丈島 佐渡 富山 能登 福井 松本 静岡 神戸 南紀白浜 鳥取 隠岐 出雲 石見 岡山 佐賀 対馬 小値賀 福江 上五島 壱岐 種子島 屋久島 奄美 喜界 徳之島 沖永良部 与論 粟国 久米島 慶良間 南大東 北大東 伊江島 宮古 下地島 多良間 石垣 波照間 与那国',
  その他: '調布 名古屋 但馬 岡南 天草 大分県央 八尾',
  共用: '札幌 千歳 三沢 百里 小松 美保 岩国 徳島',
}
const names = Object.values(MLIT).join(' ').split(' ')
test('국토교통성 목록의 97곳이 한 번씩 있다', () => {
  expect(names).toHaveLength(97)
  expect(of('JP')).toHaveLength(97)
  for (const n of names) expect(of('JP').filter(a => [a.nameLocal, ...(a.aliases ?? [])].some(x => x === `${n}空港` || x === `${n}飛行場`)), n).toHaveLength(1)
})
test.each([['하네다', 'HND'], ['오사카', 'KIX'], ['삿포로', 'CTS'], ['이바라키', 'IBR'], ['이타미', 'ITM']])('%s로 찾으면 %s가 나온다', (q, id) =>
  expect(searchAirports(airports, q).map(a => a.id)).toContain(id))
test('한글 이름과 id는 겹치지 않는다', () => {
  for (const key of ['id', 'nameKo'] as const) expect(new Set(airports.map(a => a[key])).size).toBe(113)
})
/** 국토교통성 2026년 겨울 정기편 표의 32곳과, 요일이 정해진 전세편이 다니는 5곳(오비히로, 아키타, 후쿠시마, 고베, 고치). */
test('일본에서 국제선이 오는 공항', () => expect(of('JP').filter(a => a.service === 'international').map(a => a.id).sort()).toEqual(
  ('AKJ CTS HKD AOJ HNA SDJ IBR NRT HND KIJ TOY KMQ FSZ NGO KIX OKJ HIJ YGJ TAK TKS MYJ KKJ FUK HSG NGS OIT KMJ KMI KOJ OKA SHI ISG'
    + ' OBO AXT FKS UKB KCZ').split(' ').sort()))
test('여객기가 다니지 않는 지토세는 신치토세로 안내한다', () =>
  expect(airports.find(a => a.id === 'JP-chitose')).toMatchObject({ service: 'none', transitSummary: expect.stringContaining('신치토세공항') }))

import type { Airport } from '../packages/core/src/schema.ts'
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

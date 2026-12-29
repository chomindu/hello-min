// 테스트 전용 가짜 자료. 이름과 위치는 실제 공항 정보가 아니다.
import type { Departure } from '../../scripts/icn/departures.ts'
import type { Row } from '../../scripts/icn/facilities.ts'

export const row = (patch: Partial<Row> = {}): Row => ({
  sn: '1', facilitynm: '시험은행 환전소', lcnm: '제1여객터미널 1층 일반지역 4번 출입구 부근', lcategorynm: '', mcategorynm: '', scategorynm: '',
  servicetime: '06:00 ~ 22:00', lcduty: 'N', terminalid: 'P01', floorinfo: '1F', tel: '', arrordep: 'A', ...patch,
})
export const dep = (code: string, terminalId: Departure['terminalId'], counters: string, codeshare = false): Departure => ({ code, airline: `${code}항공`, codeshare, terminalId, counters })

export const items = (n: number, from = 1) => Array.from({ length: n }, (_, i) => row({ sn: String(from + i) }))
export const body = ({ resultCode = '00', totalCount, list = items(10) }: { resultCode?: string; totalCount?: number; list?: unknown } = {}) =>
  JSON.stringify({ response: { header: { resultCode, resultMsg: 'TEST' }, body: { items: list, pageNo: 1, numOfRows: 10, totalCount: totalCount ?? (Array.isArray(list) ? list.length : 1) } } })
/** 부를 때마다 다음 글을 돌려준다. 마지막 글은 계속 돌려준다. */
export function reply(...texts: string[]) {
  const urls: string[] = []
  const fetch = (async (url: string | URL | Request) => { urls.push(String(url)); return new Response(texts[Math.min(urls.length, texts.length) - 1]) }) as typeof globalThis.fetch
  return Object.assign(fetch, { urls })
}

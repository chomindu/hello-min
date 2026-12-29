const BASE = 'https://apis.data.go.kr/B551177'
const ROWS = 500
type Body = { items?: unknown; totalCount?: number | string }

/** 공공데이터의 모든 쪽을 받는다. 하나라도 빠지면 멈춘다. 오류 문구에는 주소와 인증키를 넣지 않는다. */
export async function fetchAll(path: string, params: Record<string, string>, { key, fetch = globalThis.fetch }: { key: string; fetch?: typeof globalThis.fetch }): Promise<Record<string, string>[]> {
  // 포털은 주소용으로 바꾼 키와 원래 키를 함께 준다. 어느 쪽을 넣어도 되게 한다
  const serviceKey = /%[0-9a-f]{2}/i.test(key) ? decodeURIComponent(key) : key
  const rows: Record<string, string>[] = []
  for (let pageNo = 1; ; pageNo++) {
    const query = new URLSearchParams({ ...params, serviceKey, type: 'json', numOfRows: String(ROWS), pageNo: String(pageNo) })
    const body = parse(await get(fetch, `${BASE}${path}?${query}`, path), path)
    const page = list(body.items)
    const total = Number(body.totalCount)
    rows.push(...page)
    if (rows.length === total) return rows
    if (!page.length || !(rows.length < total)) throw new Error(`${path}: ${body.totalCount}건 가운데 ${rows.length}건만 받았습니다`)
  }
}

async function get(fetch: typeof globalThis.fetch, url: string, path: string): Promise<string> {
  try {
    return await (await fetch(url, { signal: AbortSignal.timeout(30_000) })).text()
  } catch { // 원래 오류에는 주소와 키가 들어 있을 수 있어 옮기지 않는다
    throw new Error(`${path}: 공공데이터에 연결하지 못했습니다`)
  }
}

function parse(text: string, path: string): Body {
  let data: { response?: { header?: { resultCode?: string }; body?: Body } }
  try { data = JSON.parse(text) } catch {
    const reason = /<returnAuthMsg>([A-Z_]+)<\/returnAuthMsg>/.exec(text)?.[1] ?? '자료 대신 다른 문서'
    throw new Error(`${path}: ${reason}이(가) 왔습니다`)
  }
  const { header, body } = data?.response ?? {}
  if (header?.resultCode !== '00' || !body) throw new Error(`${path}: 결과 코드가 ${/^\d{1,4}$/.exec(String(header?.resultCode))?.[0] ?? '없습니다'}`)
  return body
}

function list(items: unknown): Record<string, string>[] {
  const inner = items && typeof items === 'object' && 'item' in items ? items.item : items
  if (!inner) return []
  return (Array.isArray(inner) ? inner : [inner]).map(x => Object.fromEntries(Object.entries(x as object).map(([k, v]) => [k, v == null ? '' : String(v).trim()])))
}

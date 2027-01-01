// Vercel Node function. Keep credentials out of the static app and response.
type Query = { airport: string; direction: string; date: string; flight: string }
type Item = Record<string, unknown>
const clean = (value: unknown) => typeof value === 'string' || typeof value === 'number' ? String(value).trim().slice(0, 80) : ''
const reply = (status: number, body: unknown = {}) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' }
})

function time(value: unknown) {
  const match = /^(?:(\d{4})(\d{2})(\d{2}))?([01]\d|2[0-3]):?([0-5]\d)$/.exec(clean(value))
  if (!match) return ''
  const [, year, month, day, hour, minute] = match
  return (year ? year + '-' + month + '-' + day + ' ' : '') + hour + ':' + minute
}

function normalize(raw: Item, q: Query) {
  const icn = q.airport === 'ICN'
  const dep = q.direction === 'departure'
  const flight = clean(icn ? raw.flightId : raw.airFln).replace(/\s/g, '').toUpperCase()
  if (!icn && (raw.io === 'I' || raw.io === 'O') && raw.io !== (dep ? 'O' : 'I')) return []
  if (!flight) throw Error()
  if (flight !== q.flight) return []
  const scheduled = time(icn ? raw.scheduleDateTime : raw.std)
  if (!scheduled) throw Error()
  if (scheduled.length > 5 && !scheduled.startsWith(q.date)) return []
  return [{
    flight, scheduled, updated: time(icn ? raw.estimatedDateTime : raw.etd),
    city: clean(icn ? raw.airport : dep ? raw.arrivedKor : raw.boardingKor),
    airline: clean(icn ? raw.airline : raw.airlineKorean),
    status: clean(icn ? raw.remark : raw.rmkKor),
    terminal: clean(raw.terminalid), gate: clean(icn ? raw.gatenumber : raw.gate),
    carousel: dep ? '' : clean(raw.carousel), operatingFlight: clean(raw.masterflightid),
  }]
}

async function lookup(q: Query, serviceKey: string) {
  const icn = q.airport === 'ICN'
  const dep = q.direction === 'departure'
  const path = icn ? 'B551177/StatusOfPassengerFlightsDeOdp/' +
    (dep ? 'getPassengerDeparturesDeOdp' : 'getPassengerArrivalsDeOdp') : 'B551178/flight-search/info'
  const url = new URL('https://apis.data.go.kr/' + path)
  const params: Record<string, string> = icn ? {
    flight_id: q.flight, searchday: q.date.replaceAll('-', ''), from_time: '0000', to_time: '2400',
    inqtimechcd: 'S', lang: 'K'
  } : { schAirCode: q.airport, schFln: q.flight, schLineType: 'I', schIOType: dep ? 'O' : 'I' }
  url.search = new URLSearchParams({ serviceKey, type: 'json', ...params }).toString()
  const signal = AbortSignal.timeout(6500)
  const rows: ReturnType<typeof normalize> = []
  const ids = new Set<string>()
  let seen = 0
  for (let page = 1; page <= 3; page++) {
    url.searchParams.set('pageNo', String(page))
    url.searchParams.set('numOfRows', '100')
    const response = await fetch(url, { signal, redirect: 'error', cache: 'no-store' })
    if (!response.ok) throw Error()
    const json = await response.json()
    const { header, body } = json.response ?? json
    if (String(header?.resultCode) === '03') break
    if (!['00','0000','0'].includes(String(header?.resultCode)) || !body) throw Error()
    if (body.pageNo != null && Number(body.pageNo) !== page) throw Error()
    const items = body.items?.item ?? body.items
    if (Number(body.totalCount) === 0 && !seen) break
    const list: Item[] = Array.isArray(items) ? items : items ? [items] : []
    if (!list.length) throw Error()
    for (const item of list) {
      const matches = normalize(item, q)
      if (!matches.length) continue
      const id = icn ? clean(item.fid) : ''
      if (id && ids.has(id)) continue
      if (id) ids.add(id)
      rows.push(...matches)
    }
    seen += list.length
    if (body.totalCount == null || seen >= Number(body.totalCount)) break
    if (page === 3) throw Error()
  }
  return { checkedAt: new Date().toISOString(), rows }
}

// Share pending requests and short-lived results within one warm instance.
const cache = new Map<string, { until: number; result: ReturnType<typeof lookup> }>()
export default {
  async fetch(request: Request) {
    if (request.method !== 'GET') return reply(405)
    const p = new URL(request.url).searchParams
    const airport = p.get('airport') ?? ''
    const direction = p.get('direction') ?? ''
    const date = p.get('date') ?? ''
    const flight = p.get('flight') ?? ''
    const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0,10)
    const delta = (Date.parse(date) - Date.parse(today)) / 86400000
    if (!['ICN','GMP','PUS'].includes(airport) || !['arrival','departure'].includes(direction) ||
      !/^[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(flight) || /^\d\d/.test(flight) ||
      !/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(delta) || new Date(date).toISOString().slice(0,10) !== date ||
      (airport === 'ICN' ? delta < -3 || delta > 6 : delta !== 0)) return reply(400)
    const key = airport === 'ICN' ? process.env.ICN_SERVICE_KEY : process.env.KAC_SERVICE_KEY
    if (!key) return reply(503)
    const id = [airport,direction,date,flight].join('/')
    for (const [k, entry] of cache) if (entry.until <= Date.now()) cache.delete(k)
    let entry = cache.get(id)
    if (!entry) {
      if (cache.size >= 100) return reply(429)
      entry = { until: Date.now() + 120000, result: lookup({ airport,direction,date,flight }, key) }
      cache.set(id, entry)
    }
    try {
      return reply(200, await entry.result)
    } catch {
      cache.delete(id)
      return reply(502)
    }
  }
}

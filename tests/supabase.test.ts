import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { check, compare, push, readRows, settings } from '../scripts/supabase/store.ts'

const url = 'https://test.supabase.co', key = 'sb_secret_test', open = 'sb_publishable_test'
const rows = [{ path: 'countries.json', data: [{ id: 'KR' }] }, { path: 'cards/KR.json', data: [] }]
type Call = { url: string; init: RequestInit }
/** 차례대로 답하고, 받은 요청을 모아 두는 가짜 서버 */
function server(...answers: [number, unknown][]) {
  const calls: Call[] = []
  const fetch = (async (u: string, init: RequestInit) => { calls.push({ url: String(u), init }); const [status, body] = answers[calls.length - 1]; return new Response(status === 201 ? null : JSON.stringify(body), { status }) }) as typeof globalThis.fetch
  return { calls, fetch }
}
const header = (c: Call, name: string) => new Headers(c.init.headers).get(name)

test('data 폴더의 자료 파일을 모두 올릴 줄로 만든다', () => {
  const made = readRows()
  const files = readdirSync('data', { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.json')).map(f => f.replaceAll('\\', '/')).sort()
  expect(made.map(r => r.path)).toEqual(files); expect(files).toContain('airports/KIX/transit.json')
  expect(made.find(r => r.path === 'countries.json')!.data).toEqual(JSON.parse(readFileSync('data/countries.json', 'utf8')))
})
test('주소나 비밀 키가 없으면 무엇이 없는지 알려 준다', () => {
  expect(settings({})).toEqual({ problem: expect.stringMatching(/SUPABASE_URL.*SUPABASE_SECRET_KEY/s) })
  expect(settings({ SUPABASE_URL: url, SUPABASE_SECRET_KEY: key })).toEqual({ url, key, open: undefined })
  expect(settings({ SUPABASE_URL: `${url}/`, SUPABASE_SECRET_KEY: key, SUPABASE_PUBLISHABLE_KEY: open })).toEqual({ url, key, open })
})
test.each(['http://test.supabase.co', 'test.supabase.co'])('암호화되지 않는 주소 %s로는 비밀 키를 보내지 않는다', wrong =>
  expect(settings({ SUPABASE_URL: wrong, SUPABASE_SECRET_KEY: key })).toEqual({ problem: expect.stringContaining('https://') }))
test.each([open, 'eyJhbGciOi.test.key'])('비밀 키 자리에 다른 키를 넣으면 값을 보여주지 않고 멈춘다', wrong => {
  const got = settings({ SUPABASE_URL: url, SUPABASE_SECRET_KEY: wrong }) as { problem: string }
  expect(got.problem).toContain('sb_secret_'); expect(got.problem).not.toContain(wrong)
})
test('같은 파일은 덮어쓰고, 비밀 키는 apikey로만 보낸다', async () => {
  const { calls, fetch } = server([201, null])
  await push(rows, { url, key, fetch }, '2026-12-29T00:00:00.000Z')
  expect(calls).toHaveLength(1); expect(calls[0].url).toBe(`${url}/rest/v1/guide_files?on_conflict=path`); expect(calls[0].init.method).toBe('POST')
  expect(header(calls[0], 'apikey')).toBe(key); expect(header(calls[0], 'authorization')).toBeNull(); expect(header(calls[0], 'prefer')).toContain('resolution=merge-duplicates')
  expect(JSON.parse(String(calls[0].init.body))).toEqual(rows.map(r => ({ ...r, updated_at: '2026-12-29T00:00:00.000Z' })))
})
test('올리지 못하면 이유를 알리고 키는 적지 않는다', async () => {
  const failed = push(rows, { url, key, fetch: server([401, { message: `Invalid API key ${key}` }]).fetch })
  await expect(failed).rejects.toThrow(/비밀 키/); await expect(failed).rejects.not.toThrow(key)
  await expect(push(rows, { url, key, fetch: (async () => { throw new Error(`${url} ${key}`) }) as typeof globalThis.fetch })).rejects.toThrow('수파베이스에 연결하지 못했습니다')
})
test('올린 뒤 다시 읽어 빠진 것, 다른 것, 파일에 없는 것을 가려낸다', async () => {
  const there = [{ path: 'countries.json', data: [{ id: 'JP' }] }, { path: 'old.json', data: 1 }]
  expect(await compare(rows, { url, key, fetch: server([200, there]).fetch })).toEqual({ missing: ['cards/KR.json'], different: ['countries.json'], extra: ['old.json'] })
  expect(await compare(rows, { url, key, fetch: server([200, rows]).fetch })).toEqual({ missing: [], different: [], extra: [] })
})
test('표가 없으면 만드는 명령을 알려 준다', async () =>
  expect(await check({ url, key, fetch: server([404, { code: 'PGRST205' }]).fetch })).toEqual([expect.stringContaining('supabase db push')]))
test('공개 키로 읽히면 문제로 알린다', async () => {
  const denied: [number, unknown] = [401, { code: '42501' }]
  expect(await check({ url, key, open, fetch: server([200, []], denied).fetch })).toEqual([])
  expect(await check({ url, key, open, fetch: server([200, []], [200, []]).fetch })).toEqual([expect.stringContaining('공개 키로')])
})
test('공개 키가 틀려서 거절된 것을 비공개로 착각하지 않는다', async () =>
  expect(await check({ url, key, open, fetch: server([200, []], [401, { message: 'Invalid API key' }]).fetch })).toEqual([expect.stringContaining('SUPABASE_PUBLISHABLE_KEY')]))

describe('수파베이스 표', () => {
  let db: PGlite
  beforeAll(async () => {
    db = new PGlite()
    // 수파베이스가 미리 만들어 두는 역할과, 예전 프로젝트에서 새 표에 저절로 주던 권한
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`)
    for (const f of readdirSync('supabase/migrations').sort()) await db.exec(readFileSync(`supabase/migrations/${f}`, 'utf8'))
  })
  afterAll(() => db.close())
  const as = async (role: string, sql: string) => { await db.exec(`set role ${role}`); try { return await db.query(sql) } finally { await db.exec('reset role') } }

  test.each(['anon', 'authenticated'])('%s은 읽거나 쓸 수 없다', async role => {
    await expect(as(role, 'select * from public.guide_files')).rejects.toThrow(/permission denied/)
    await expect(as(role, `insert into public.guide_files (path, data) values ('x', '1')`)).rejects.toThrow(/permission denied/)
  })
  test('권한을 실수로 주어도 줄 단위 보안이 막는다', async () => {
    await as('service_role', `insert into public.guide_files (path, data) values ('a.json', '[1]')`)
    await db.exec('begin; grant select on public.guide_files to anon')
    expect((await as('anon', 'select * from public.guide_files')).rows).toEqual([])
    await db.exec('rollback')
  })
  test('서버 역할은 올리고 덮어쓰지만 지우지는 못한다', async () => {
    await as('service_role', `insert into public.guide_files (path, data) values ('b.json', '[1]') on conflict (path) do update set data = excluded.data`)
    await as('service_role', `insert into public.guide_files (path, data) values ('b.json', '[2]') on conflict (path) do update set data = excluded.data`)
    expect((await as('service_role', `select data from public.guide_files where path = 'b.json'`)).rows).toEqual([{ data: [2] }])
    await expect(as('service_role', 'delete from public.guide_files')).rejects.toThrow(/permission denied/)
  })
})

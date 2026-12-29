import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'

export type Row = { path: string; data: unknown }
type Access = { url: string; key: string; fetch?: typeof globalThis.fetch }

export const readRows = (root = 'data'): Row[] =>
  readdirSync(root, { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.json')).map(f => f.replaceAll('\\', '/')).sort()
    .map(path => ({ path, data: JSON.parse(readFileSync(join(root, path), 'utf8')) as unknown }))

/** 환경 변수에서 주소와 키를 읽는다. 잘못된 키의 값은 화면에 내보내지 않는다. */
export function settings(env: Record<string, string | undefined>): { url: string; key: string; open: string | undefined } | { problem: string } {
  const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key, SUPABASE_PUBLISHABLE_KEY: open } = env
  const missing = Object.entries({ SUPABASE_URL: url, SUPABASE_SECRET_KEY: key }).filter(([, v]) => !v).map(([k]) => k)
  if (!url || !key) return { problem: `.env.local 파일에 ${missing.join(', ')} 값이 없습니다.` }
  // 암호화되지 않는 연결로는 비밀 키를 보내지 않는다
  if (!url.startsWith('https://')) return { problem: 'SUPABASE_URL은 https:// 로 시작해야 합니다.' }
  if (!key.startsWith('sb_secret_')) return { problem: 'SUPABASE_SECRET_KEY에는 sb_secret_ 으로 시작하는 비밀 키를 넣어야 합니다.' }
  return { url: url.replace(/\/+$/, ''), key, open }
}

export async function push(rows: Row[], access: Access, now = new Date().toISOString()): Promise<void> {
  const res = await call(access, '?on_conflict=path', {
    method: 'POST', body: JSON.stringify(rows.map(r => ({ ...r, updated_at: now }))),
    headers: { 'content-type': 'application/json', prefer: 'resolution=merge-duplicates,return=minimal' },
  })
  if (!res.ok) throw new Error(await reason(res))
}

/** 수파베이스에 있는 자료를 파일과 견준다. 파일에 없는 자료는 지우지 않고 알리기만 한다. */
export async function compare(rows: Row[], access: Access): Promise<{ missing: string[]; different: string[]; extra: string[] }> {
  const res = await call(access, '?select=path,data')
  if (!res.ok) throw new Error(await reason(res))
  const there = new Map((await res.json() as Row[]).map(r => [r.path, r.data]))
  const here = new Set(rows.map(r => r.path))
  return {
    missing: rows.filter(r => !there.has(r.path)).map(r => r.path),
    different: rows.filter(r => there.has(r.path) && !isDeepStrictEqual(there.get(r.path), r.data)).map(r => r.path),
    extra: [...there.keys()].filter(p => !here.has(p)),
  }
}

/** 연결, 표, 비공개 상태를 확인해 문제를 돌려준다. */
export async function check({ open, ...access }: Access & { open?: string }): Promise<string[]> {
  const res = await call(access, '?select=path&limit=1')
  if (!res.ok) return [await reason(res)]
  if (!open) return []
  const outside = await call({ ...access, key: open }, '?select=path&limit=1')
  if (outside.ok) return ['공개 키로 guide_files 표를 읽을 수 있습니다. 표의 권한을 걷어야 합니다.']
  const { code } = await outside.json().catch(() => ({})) as { code?: string }
  return code === '42501' ? [] : ['SUPABASE_PUBLISHABLE_KEY가 이 프로젝트의 키가 아니어서 비공개 상태를 확인하지 못했습니다.']
}

async function call({ url, key, fetch = globalThis.fetch }: Access, query: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(`${url}/rest/v1/guide_files${query}`, { ...init, headers: { ...init.headers, apikey: key }, signal: AbortSignal.timeout(30_000) })
  } catch { // 원래 오류에 키가 섞일 수 있어 옮기지 않는다
    throw new Error('수파베이스에 연결하지 못했습니다')
  }
}

async function reason(res: Response): Promise<string> {
  const { code } = await res.json().catch(() => ({})) as { code?: string }
  if (code === 'PGRST205' || code === '42P01') return 'guide_files 표가 없습니다. npx supabase db push --remote 로 만드세요.'
  if (code === '42501') return '비밀 키로 guide_files 표를 쓸 권한이 없습니다.'
  if (res.status === 401 || res.status === 403) return '비밀 키가 이 프로젝트의 키가 아닙니다.'
  return `수파베이스가 요청을 거절했습니다 (상태 ${res.status}${code ? `, ${/^\w{1,12}$/.exec(code)?.[0] ?? ''}` : ''})`
}

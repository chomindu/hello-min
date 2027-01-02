import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { dataLoader } from '../apps/web/src/loadData.ts'
import { buildData, writeData } from '../scripts/build-data.ts'
import { content, detail } from './fixtures/content.ts'

/** 주소마다 정해 둔 답을 주는 가짜 fetch. 답이 없으면 인터넷이 끊긴 것처럼 실패한다. */
function server(files: Record<string, unknown>) {
  const asked: string[] = []
  const get = async (url: string) => {
    asked.push(url)
    if (!(url in files)) throw new TypeError('Failed to fetch')
    return files[url] === 404 ? new Response('', { status: 404 }) : Response.json(files[url])
  }
  return { asked, get: get as typeof fetch }
}

test('저장된 자료가 화면과 같은 판이면 그대로 쓴다', async () => {
  const { asked, get } = server({ '/data/content.json': { version: 'v2', name: '새 자료' } })
  expect(await dataLoader('v2', get)('content.json')).toMatchObject({ name: '새 자료' })
  expect(asked).toEqual(['/data/content.json'])
})
test('업데이트 직후 옛 자료가 나오면 같은 판의 자료를 따로 받는다', async () => {
  // 판 번호가 없던 때에 저장한 자료도 옛 자료다
  for (const old of [{ version: 'v1', name: '옛 자료' }, { name: '옛 자료' }]) {
    const { get } = server({ '/data/airports/ICN.json': old, '/data/fresh/v2/airports/ICN.json': { version: 'v2', name: '새 자료' } })
    expect(await dataLoader('v2', get)('airports/ICN.json')).toMatchObject({ name: '새 자료' })
  }
})
test('새 자료를 받지 못하면 저장된 자료로 계속 쓴다', async () => {
  const old = { version: 'v1', name: '옛 자료' }
  for (const files of [{ '/data/content.json': old }, { '/data/content.json': old, '/data/fresh/v2/content.json': 404 }])
    expect(await dataLoader('v2', server(files).get)('content.json')).toEqual(old)
})
test('새 자료가 오지 않고 멈추면 오래 기다리지 않는다', async () => {
  const old = { version: 'v1' }
  const get = ((url: string, init?: RequestInit) => url.startsWith('/data/fresh/')
    ? new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('시간 초과'))))
    : Promise.resolve(Response.json(old))) as typeof fetch
  expect(await dataLoader('v2', get, 20)('content.json')).toEqual(old)
})
test('자료가 아예 없으면 실패를 알린다', async () => {
  await expect(dataLoader('v2', server({ '/data/content.json': 404 }).get)('content.json')).rejects.toThrow(/404/)
})
test('내보낸 자료에는 모두 같은 판 번호가 있고 그 번호의 사본이 있다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'guide-data-'))
  const read = (path: string) => JSON.parse(readFileSync(join(dir, path), 'utf8'))
  try {
    writeData(buildData({ content, details: [detail] }, 'public'), dir)
    const { version } = read('content.json')
    expect(version).toMatch(/^[0-9a-f]{12}$/)
    for (const path of ['content.json', 'airports/TST.json']) {
      expect(read(path).version, path).toBe(version)
      expect(read(`fresh/${version}/${path}`), path).toEqual(read(path))
    }
    writeData(buildData({ content, details: [detail] }, 'public'), dir)
    expect(read('content.json').version, '자료가 같으면 번호도 같다').toBe(version)
    writeData(buildData({ content: { ...content, carry: [] }, details: [detail] }, 'public'), dir)
    expect(read('content.json').version).not.toBe(version)
    expect(readdirSync(join(dir, 'fresh')), '지난 사본은 남기지 않는다').toHaveLength(1)
    expect(existsSync(join(dir, `fresh/${version}`))).toBe(false)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

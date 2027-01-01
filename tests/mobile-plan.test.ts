import { expect, test, vi } from 'vitest'

const disk = vi.hoisted(() => new Map<string, string>())
vi.mock('expo-file-system', () => ({
  Paths: { document: 'docs' },
  File: class {
    constructor(public directory: string, public name: string) {}
    get exists() { return disk.has(this.name) }
    text() { return Promise.resolve(disk.get(this.name)) }
    write(value: string) { disk.set(this.name, value) }
    delete() { disk.delete(this.name) }
  },
}))

test('모바일 계획은 앱을 다시 열어도 터미널별로 남고 삭제하면 파일도 지운다', async () => {
  const { planStorage } = await import('../apps/mobile/src/planStorage.ts')
  await planStorage.set('arrival:T1', '준비')
  vi.resetModules()
  const { planStorage: reopened } = await import('../apps/mobile/src/planStorage.ts')
  expect(await reopened.get('arrival:T1')).toBe('준비')
  expect(await reopened.get('arrival:T2')).toBeNull()
  await reopened.set('arrival:T1', '')
  expect(disk.size).toBe(0)
})

test('모바일 회화 즐겨찾기는 앱을 다시 시작해도 남는다', async () => {
  const { mobileStorage } = await import('../apps/mobile/src/planStorage.ts')
  await mobileStorage.set('airport-guide:favorites', '["where.ask.ja"]')
  vi.resetModules()
  const { mobileStorage: reopened } = await import('../apps/mobile/src/planStorage.ts')
  expect(await reopened.get('airport-guide:favorites')).toBe('["where.ask.ja"]')
})

test('모바일 준비 목록은 앱을 다시 열어도 나라와 방향에 따라 구분된다', async () => {
  const { mobileStorage } = await import('../apps/mobile/src/planStorage.ts')
  await mobileStorage.set('airport-guide:prep:JP:return', '["짐"]')
  vi.resetModules()
  const { mobileStorage: reopened } = await import('../apps/mobile/src/planStorage.ts')
  expect(await reopened.get('airport-guide:prep:JP:return')).toBe('["짐"]')
  expect(await reopened.get('airport-guide:prep:JP:outbound')).toBeNull()
})

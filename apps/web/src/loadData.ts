/** 업데이트 직후 새 자료를 따로 받을 때 기다리는 시간. 넘으면 저장된 자료를 쓴다. */
const FRESH_TIMEOUT = 5_000

/**
 * 화면과 같은 판의 자료를 읽는다.
 * 업데이트 직후에는 옛 서비스 워커가 저장해 둔 옛 자료를 내주어 새 메뉴가 비어 보인다.
 * 판 번호가 다르면 서비스 워커가 저장하지 않는 사본(data/fresh)에서 다시 받는다. 받지 못하면 저장된 자료를 그대로 쓴다.
 */
export function dataLoader(version: string | undefined, get: typeof fetch = (...args) => fetch(...args), timeout = FRESH_TIMEOUT) {
  const read = async (url: string, init?: RequestInit) => {
    const res = await get(url, init)
    if (!res.ok) throw new Error(`${res.status} ${url}`)
    return await res.json() as { version?: string }
  }
  return async (path: string): Promise<unknown> => {
    const saved = await read(`/data/${path}`)
    if (!version || saved.version === version) return saved
    const stop = new AbortController()
    const timer = setTimeout(() => stop.abort(), timeout)
    try { return await read(`/data/fresh/${version}/${path}`, { signal: stop.signal }) } catch { return saved } finally { clearTimeout(timer) }
  }
}

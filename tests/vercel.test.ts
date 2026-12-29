import { existsSync, readFileSync } from 'node:fs'
import { join, normalize } from 'node:path'

// 버셀은 Root Directory로 정한 폴더의 vercel.json만 읽는다. 저장소 맨 위로 두든 apps/web으로 두든 같은 결과물을 올려야 한다.
const read = (root: string) => JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'))
const built = readFileSync('scripts/build-sw.ts', 'utf8').match(/const dir = '([^']+)'/)![1]

test.each(['.', 'apps/web'])('버셀 Root Directory가 %s이면 빌드 결과물 폴더를 올린다', root => {
  expect(existsSync(join(root, 'vercel.json'))).toBe(true)
  const { outputDirectory, framework, buildCommand } = read(root)
  expect(normalize(join(root, outputDirectory))).toBe(normalize(built))
  expect(framework).toBeNull()
  // 확인 전 자료가 나오는 build:preview가 아니라 공개용 빌드여야 한다
  expect(buildCommand).toMatch(/npm run build$/)
})
test('두 설정의 주소 규칙과 저장 규칙이 같다', () => {
  const rules = (root: string) => { const { headers, trailingSlash } = read(root); return { headers, trailingSlash } }
  expect(rules('.')).toEqual(rules('apps/web'))
})

import { generateSW } from 'workbox-build'

const dir = 'apps/web/out'
const { count, size, warnings } = await generateSW({
  globDirectory: dir, globPatterns: ['**/*.{js,css,html,txt,json,png,svg,woff2,webmanifest}'], swDest: `${dir}/sw.js`,
  // ? 뒤의 값이 달라도 같은 페이지를 쓴다
  ignoreURLParametersMatching: [/.*/], dontCacheBustURLsMatching: /\/_next\/static\//,
  maximumFileSizeToCacheInBytes: 5 * 1024 * 1024, inlineWorkboxRuntime: true, sourcemap: false,
  // 첫 저장은 바로 쓰고, 새 버전은 사용자가 눌렀을 때만 바꾼다
  clientsClaim: true, skipWaiting: false, cleanupOutdatedCaches: true,
})
if (warnings.length) throw new Error(warnings.join('\n'))
console.log(`오프라인 저장 목록: 파일 ${count}개, ${(size / 1024 / 1024).toFixed(1)}MB`)

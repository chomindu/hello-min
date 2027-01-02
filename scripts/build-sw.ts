import { generateSW } from 'workbox-build'

const dir = 'apps/web/out'
const { count, size, warnings } = await generateSW({
  globDirectory: dir, globPatterns: ['**/*.{js,css,html,txt,json,png,svg,woff2,webmanifest}'],
  // 업데이트 직후 새 자료를 바로 받는 사본이라 저장하면 안 된다
  globIgnores: ['data/fresh/**'], swDest: `${dir}/sw.js`,
  // ? 뒤의 값이 달라도 같은 페이지를 쓴다
  ignoreURLParametersMatching: [/.*/], dontCacheBustURLsMatching: /\/_next\/static\//,
  maximumFileSizeToCacheInBytes: 5 * 1024 * 1024, inlineWorkboxRuntime: true, sourcemap: false,
  // 새 버전도 저장이 끝나면 바로 쓴다. 열려 있는 화면을 언제 새로 열지는 OfflineStatus.tsx가 정한다
  clientsClaim: true, skipWaiting: true, cleanupOutdatedCaches: true,
})
if (warnings.length) throw new Error(warnings.join('\n'))
console.log(`오프라인 저장 목록: 파일 ${count}개, ${(size / 1024 / 1024).toFixed(1)}MB`)

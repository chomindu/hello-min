import type { NextConfig } from 'next'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// 화면과 자료가 같은 판인지 견주려고 자료의 판 번호를 화면에 넣는다
const content = fileURLToPath(new URL('public/data/content.json', import.meta.url))
const version: string = existsSync(content) ? JSON.parse(readFileSync(content, 'utf8')).version ?? '' : ''

const config: NextConfig = {
  output: 'export',
  trailingSlash: true,
  env: { NEXT_PUBLIC_DATA_VERSION: version },
  transpilePackages: ['@guide/ui', '@guide/core', 'react-native-web'],
  turbopack: {
    root: fileURLToPath(new URL('../..', import.meta.url)),
    resolveAlias: { 'react-native': 'react-native-web' },
    resolveExtensions: ['.web.tsx', '.web.ts', '.tsx', '.ts', '.jsx', '.js', '.mjs', '.json'],
  },
}
export default config

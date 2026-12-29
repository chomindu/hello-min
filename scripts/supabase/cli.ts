// 자료 파일을 수파베이스에 올리거나 연결을 확인한다. 키는 화면에 내보내지 않는다.
import { existsSync } from 'node:fs'
import { buildData, readAll } from '../build-data.ts'
import { check, compare, push, readRows, settings } from './store.ts'

const HELP = `수파베이스에 연동하려면
1. https://supabase.com/dashboard 에서 프로젝트를 만듭니다.
2. Settings > API Keys 에서 주소와 키를 찾아 프로젝트 폴더의 .env.local 파일에 적습니다.
   SUPABASE_URL=https://프로젝트.supabase.co
   SUPABASE_SECRET_KEY=sb_secret_…
   SUPABASE_PUBLISHABLE_KEY=sb_publishable_…   (비공개 상태를 확인할 때만 씁니다)
3. npx supabase link 와 npx supabase db push --remote 로 표를 만듭니다.
4. npm run supabase:push 로 자료를 올립니다.`

async function main(mode: string | undefined): Promise<void> {
  const found = settings(process.env)
  if ('problem' in found) throw new Error(`${found.problem}\n\n${HELP}`)
  const { url, key, open } = found
  const problems = await check({ url, key, open })
  if (problems.length) throw new Error(problems.join('\n'))
  console.log(open ? '연결됨. 공개 키로는 읽을 수 없습니다.' : '연결됨. SUPABASE_PUBLISHABLE_KEY가 없어 비공개 상태는 확인하지 않았습니다.')

  const rows = readRows()
  if (mode === 'push') {
    buildData(readAll(), 'preview') // 형식이 틀린 자료는 올리지 않는다
    await push(rows, { url, key })
  }
  const { missing, different, extra } = await compare(rows, { url, key })
  console.log(`자료 ${rows.length}개 가운데 ${rows.length - missing.length - different.length}개가 수파베이스와 같습니다.`)
  for (const [title, list] of [['수파베이스에 없음', missing], ['내용이 다름', different], ['수파베이스에만 있음', extra]] as const) if (list.length) console.log(`${title}: ${list.join(', ')}`)
  if (mode === 'push' && missing.length + different.length) throw new Error('올린 뒤 다시 읽어 보니 같지 않은 자료가 있습니다')
}

if (existsSync('.env.local')) process.loadEnvFile('.env.local')
await main(process.argv[2]).catch((e: Error) => { console.error(e.message); process.exitCode = 1 })

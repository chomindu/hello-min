// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { groupDiseases } from '../packages/core/src/prep.ts'
import { ContentSchema, guideFor } from '../packages/core/src/schema.ts'
import type { Content } from '../packages/core/src/schema.ts'
import { buildData, readAll, readContent } from '../scripts/build-data.ts'
import { content } from './fixtures/content.ts'
import { renderApp } from './render.tsx'

const real: Content = ContentSchema.parse(readContent())
const of = (country: string) => real.diseases.filter(d => d.countryId === country)

test('나라마다 지금 주의할 감염병이 있고 모두 공식 출처와 비교했다', () => {
  for (const c of ['KR', 'JP', 'HK']) expect(groupDiseases(real.diseases, c as 'KR')[0].group, c).toBe('now')
  for (const d of real.diseases) {
    expect(d.status, d.id).toBe('verified')
    expect(new URL(d.sourceUrl!).hostname, d.id).toMatch(/(kdca\.go\.kr|jihs\.go\.jp|info\.gov\.hk)$/)
    expect(d.prevent.length, d.id).toBeGreaterThan(0)
  }
  // 한국 정보는 질병관리청 자료만 쓴다
  for (const d of of('KR')) expect(d.sourceUrl, d.id).toMatch(/kdca\.go\.kr/)
})
test('수치에는 언제 자료인지 함께 적는다', () => {
  for (const d of real.diseases.filter(d => /\d+(\.\d+)?명/.test(d.about))) expect(d.about, d.id).toMatch(/20\d\d년/)
  const about = (id: string) => real.diseases.find(d => d.id === id)!.about
  expect(about('jp.disease.influenza')).toMatch(/22\.41명/)
  expect(about('jp.disease.measles')).toMatch(/498명/)
  expect(about('hk.disease.dengue')).toMatch(/55명.*2명/)
  expect(about('hk.disease.chikungunya')).toMatch(/10명.*1명/)
  expect(about('kr.disease.influenza')).toMatch(/1,738명/)
})
test('한국에 들어올 때 안내는 어느 나라를 보든 나온다', () => {
  for (const c of ['KR', 'JP', 'HK'] as const) expect(guideFor(real.guides, c, 'prep', 'health')?.status, c).toBe('verified')
})
test('확인 전 감염병은 공개하지 않는다', () => {
  const input = readAll(), all = input.content as Content
  const first = all.diseases[0]
  const draft = { ...input, content: { ...all, diseases: [{ ...first, status: 'draft' }, ...all.diseases.slice(1)] } }
  expect(buildData(draft, 'public').content.diseases.map(d => d.id)).not.toContain(first.id)
  expect(buildData(draft, 'preview').content.diseases.map(d => d.id)).toContain(first.id)
})

test('여행 준비에서 해외 감염병을 열고 나라를 바꿔 본다', async () => {
  const { user } = renderApp('/prep', { content: real })
  await user.click(await screen.findByRole('link', { name: '해외 감염병' }))
  await screen.findByRole('heading', { level: 1, name: '해외 감염병' })
  await user.click(screen.getByRole('radio', { name: '일본' }))
  expect(screen.getByRole('heading', { level: 3, name: '진드기매개뇌염' })).toBeTruthy()
  await user.click(screen.getByRole('radio', { name: '홍콩' }))
  expect(screen.queryByRole('heading', { name: '진드기매개뇌염' })).toBeNull()
  expect(screen.getByRole('heading', { level: 3, name: '뎅기열' })).toBeTruthy()
  expect(screen.getByRole('heading', { level: 2, name: '한국에 들어올 때' })).toBeTruthy()
  expect(screen.getByText(/진단이 아닙니다/)).toBeTruthy()
})
test('자료가 없으면 감염병이 없다는 뜻으로 읽히지 않게 공식 안내로 보낸다', async () => {
  // 기기에 저장된 옛 자료에는 diseases가 아예 없다
  const { diseases: _, ...old } = { ...content, diseases: [] }
  renderApp('/prep/disease', { content: old as Content })
  expect(await screen.findByText('새 자료를 아직 받지 못했습니다.')).toBeTruthy()
  expect(screen.getByText('인터넷에 연결한 뒤 이 화면을 다시 여세요.')).toBeTruthy()
  expect(screen.queryByText(/확인 중/)).toBeNull()
  expect(screen.getByRole('link', { name: /질병관리청/ }).getAttribute('href')).toMatch(/^https:\/\/travelhealth\.kdca\.go\.kr/)
})

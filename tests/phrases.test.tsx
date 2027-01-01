// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react'
import { fillKo, fillSlot } from '../packages/core/src/phrases.ts'
import type { Phrase } from '../packages/core/src/schema.ts'
import { content } from './fixtures/content.ts'
import { renderApp } from './render.tsx'

const HK = { airportId: 'THK', terminalId: 'T1', exitId: 'N' }
const help: Phrase = { ...content.phrases[0], id: 'emergency.help.ja', lang: 'ja', situation: 'emergency', ko: '도와주세요', local: '助けてください', sensitive: true }
const withHelp = { ...content, phrases: [help, ...content.phrases] }

test('빈칸을 채우고 한국어 조사를 맞춘다', () => {
  expect(fillSlot('○○はどこですか？', 'トイレ')).toBe('トイレはどこですか？')
  expect([fillKo('○○은 어디예요?', '화장실'), fillKo('○○은 어디예요?', '출구'), fillKo('○○까지 한 장', '난바')]).toEqual(['화장실은 어디예요?', '출구는 어디예요?', '난바까지 한 장'])
})
test('순서는 응급, 로비 대화, 상황별 문장이다', async () => {
  renderApp('/phrases', { content: withHelp }); await screen.findByRole('heading', { level: 1, name: '회화' })
  expect(screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent)).toEqual(['응급·분실', '로비에서 바로 쓰는 대화', '상황별 단어와 문장'])
  expect(screen.getByText('助けてください')).toBeTruthy()
})
test('응급 문장이 없으면 긴급 연락처를 보여준다', async () => {
  renderApp('/phrases'); expect(await screen.findByText('문장 준비 중')).toBeTruthy()
  expect(screen.getByRole('link', { name: /긴급 연락처/ }).getAttribute('href')).toBe('/prep?topic=emergency')
})
test('로비 대화 12개가 정해진 순서로 나온다', async () => {
  renderApp('/phrases', { content: { ...content, dialogues: [...content.dialogues].reverse() } })
  const list = within(await screen.findByTestId('dialogues')).getAllByRole('link').map(l => l.getAttribute('href')!.split('id=')[1])
  expect(list).toEqual(['where', 'wifi', 'exchange', 'sim', 'ticket', 'taxi', 'rental', 'luggage', 'pickup', 'meal', 'latenight', 'airline'])
})
test('대화는 묻기, 대답, 이어서 할 말을 모두 보여준다', async () => {
  renderApp('/dialogue?id=sim')
  await screen.findByRole('heading', { level: 1, name: '유심' })
  expect(screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent)).toEqual(['묻기', '상대가 고를 대답', '이어서 할 말'])
  for (const t of ['sim質問', '左です', '歩いて行けますか？']) expect(screen.getByText(t)).toBeTruthy()
})
test('나라에 맞춰 언어와 화폐가 바뀐다', async () => {
  const a = renderApp('/dialogue?id=exchange')
  expect(await screen.findByText('ウォンを円に両替してください')).toBeTruthy(); expect(screen.getByText('ウォンを円に両替してください (en)')).toBeTruthy(); a.unmount()
  renderApp('/dialogue?id=exchange', { selection: HK })
  expect(await screen.findByText('ウォンを香港ドルに (yue)')).toBeTruthy(); expect(screen.queryByText('ウォンを円に両替してください')).toBeNull()
})
test('○○ 자리에 화장실을 고르면 문장이 완성되고 위치로 갈 수 있다', async () => {
  const { user } = renderApp('/dialogue?id=where')
  await user.click(await screen.findByRole('radio', { name: '화장실' }))
  expect(screen.getByText('トイレはどこですか？')).toBeTruthy(); expect(screen.getByText('화장실은 어디예요?')).toBeTruthy()
  expect(screen.getByRole('link', { name: /화장실 위치/ }).getAttribute('href')).toBe('/facility?category=toilet')
})
test('누르면 크게 뜨고 닫으면 돌아온다', async () => {
  const { user } = renderApp('/dialogue?id=sim')
  await user.click(await screen.findByRole('button', { name: /유심 묻기.*일본어.*크게 보기/ }))
  const big = await screen.findByRole('dialog')
  expect(within(big).getByText('sim質問').getAttribute('lang')).toBe('ja')
  await user.click(within(big).getByRole('button', { name: '닫기' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})
test('상대가 대답을 누르면 한국어 뜻이 크게 보인다', async () => {
  const { user } = renderApp('/dialogue?id=sim')
  await user.click(await screen.findByRole('button', { name: /左です/ }))
  expect(within(await screen.findByRole('dialog')).getByRole('heading', { name: '왼쪽이에요' })).toBeTruthy()
})
test('검수 전 문장에는 표시가 붙는다', async () => { renderApp('/dialogue?id=sim'); expect((await screen.findAllByText('검수 전')).length).toBe(2) })
test('음성이 없으면 듣기 버튼이 없고, 있으면 읽어 준다', async () => {
  const a = renderApp('/dialogue?id=sim'); await screen.findByText('sim質問'); expect(screen.queryByRole('button', { name: /듣기/ })).toBeNull(); a.unmount()
  const said: string[][] = []
  const b = renderApp('/dialogue?id=sim', { platform: { speech: { available: async l => l === 'ja', speak: (t, l) => { said.push([t, l]) } } } })
  await b.user.click((await screen.findAllByRole('button', { name: /듣기/ }))[0]); expect(said).toEqual([['sim質問', 'ja']])
})
test('즐겨찾기는 다시 열어도 남아 있다', async () => {
  const store = new Map<string, string>(); const a = renderApp('/dialogue?id=sim', { store })
  await a.user.click(await screen.findByRole('button', { name: '유심 묻기 즐겨찾기에 넣기' })); a.unmount()
  expect(JSON.parse(store.get('airport-guide:favorites')!)).toEqual(['sim.ask.ja'])
  renderApp('/phrases', { store }); expect(within(await screen.findByTestId('favorites')).getByText('sim質問')).toBeTruthy()
})
test('주소에 적힌 상황이 펼쳐진다', async () => { renderApp('/phrases?situation=money'); expect(await screen.findByText('ウォンを円に両替してください')).toBeTruthy() })
test('한국 공항에서는 볼 언어를 고른다', async () => {
  const kr = { ...content, airports: content.airports.map(a => a.id === 'TST' ? { ...a, countryId: 'KR' as const } : a) }
  const { user } = renderApp('/dialogue?id=sim', { content: kr })
  await user.click(await screen.findByRole('radio', { name: '영어' }))
  expect(screen.getByText('sim質問 (en)')).toBeTruthy(); expect(screen.queryByText('sim質問')).toBeNull()
})
test('즐겨찾기를 두 개 넣으면 둘 다 남는다', async () => {
  const { user, store } = renderApp('/dialogue?id=sim')
  await user.click(await screen.findByRole('button', { name: '유심 묻기 즐겨찾기에 넣기' }))
  await user.click(screen.getByRole('button', { name: /걸어서 갈 수 있나요\? 즐겨찾기에 넣기/ }))
  const saved = JSON.parse(store.get('airport-guide:favorites')!)
  expect(saved).toHaveLength(2); expect(saved).toContain('sim.ask.ja')
})
test('숫자가 들어가는 대답은 상대가 숫자를 넣으면 뜻이 완성된다', async () => {
  const floor: Phrase = { ...content.phrases[0], id: 'reply.floor.ja', lang: 'ja', kind: 'reply', situation: 'where', ko: '○○층이에요', local: '○○階です', reading: '○○카이데스', slot: 'number' }
  const c = { ...content, phrases: [...content.phrases.filter(p => p.id !== floor.id), floor], dialogues: content.dialogues.map(d => d.id === 'meal' ? { ...d, replies: ['reply.floor'] } : d) }
  const { user } = renderApp('/dialogue?id=meal', { content: c })
  await user.click(await screen.findByRole('button', { name: /階です/ }))
  const big = within(await screen.findByRole('dialog'))
  expect(big.queryByRole('heading', { name: /○○/ })).toBeNull()
  await user.type(big.getByLabelText(/数字/), '14')
  expect(big.getByRole('heading', { name: '14층이에요' })).toBeTruthy(); expect(big.getByText('14階です')).toBeTruthy()
})

test('시내 이동에서 교통 회화로 연결한다', async () => {
  renderApp('/use?stage=city')
  expect((await screen.findByRole('link', { name: '시내 이동 추천 회화' })).getAttribute('href')).toBe('/phrases?situation=transit')
})

test('막차를 놓쳤을 때 추천 문장이 응급 목록보다 먼저 한 번 나온다', async () => {
  const missed: Phrase = { ...help, situation: 'transit', id: 'transit.missed.ja', ko: '막차를 놓쳤어요', local: '終電を逃しました' }
  renderApp('/phrases?situation=transit&focus=transit.missed', { content: { ...withHelp, phrases: [
    ...withHelp.phrases, { ...missed, id: 'transit.last.ja', ko: '막차가 몇 시예요?' }, missed,
  ] } })
  const first = await screen.findByText('막차를 놓쳤어요')
  for (const other of ['막차가 몇 시예요?', '도와주세요']) expect(first.compareDocumentPosition(screen.getByText(other)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

test('오프라인에서 음성이 없으면 큰 글씨로 안내하고 검수 상태도 유지한다', async () => {
  const { user } = renderApp('/dialogue?id=sim', { platform: { useOnline: () => false } })
  expect((await screen.findAllByText(/일본어 음성을 사용할 수 없어요/)).length).toBeGreaterThan(0)
  await user.click(screen.getByRole('button', { name: /걸어서 갈 수 있나요.*일본어.*크게 보기/ }))
  expect(within(await screen.findByRole('dialog')).getByText('검수 전')).toBeTruthy()
})

test('음성 재생 중 오류가 나면 해당 언어의 큰 글씨로 안내한다', async () => {
  const { user } = renderApp('/dialogue?id=sim', { platform: { speech: {
    available: async () => true, speak: (_text, _lang, failed) => failed?.(),
  } } })
  await user.click(await screen.findByRole('button', { name: /유심 묻기.*일본어 듣기/ }))
  expect(await screen.findByText(/일본어 음성을 사용할 수 없어요/)).toBeTruthy()
  expect(screen.getByRole('button', { name: /유심 묻기.*영어 듣기/ })).toBeTruthy()
})

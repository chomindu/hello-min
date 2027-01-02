// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { renderApp } from './render.tsx'
import { languages, label } from '../packages/core/src/languages.ts'

it('16개 언어 모두 공항 선택과 출발 준비 안내를 기기에서 표시한다', () => {
  expect(languages).toHaveLength(16)
  for (const { id } of languages) {
    for (const source of ['공항을 선택하세요', '여행지를 선택하세요', '항공권부터 확인하세요', '여행 순서', '추천 회화']) {
      expect(label(id, source), id + ' ' + source).toBeTruthy()
    }
  }
})

it('목록이 전부가 아니라는 안내를 모든 표시 언어로 보여 준다', () => {
  for (const { id } of languages) {
    for (const source of [
      '공식 안내와 비교를 마친 항목부터 보여 드립니다. 준비할 일 전체가 아닙니다. 항공사와 공식 안내도 함께 확인하세요.',
      '목록에 없는 물건은 가져가도 된다는 뜻이 아닙니다. 항공사에 확인하세요.',
      '반입금지', '어느 나라에서 비행기를 타나요?', '들고 타지도, 부치지도 못하는 물건', '기내에 못 들고 타는 물건', '조건을 지키면 들고 타는 물건', '들고 탈 수 있는 물건',
      '처음 내는 돈', '사는 곳', '충전', '남은 돈', '돌려받을 수 있습니다', '돌려받을 수 없습니다', '사는 순서', '만드는 순서', '준비하는 순서', '충전하는 순서', '돌려받는 순서', '남은 돈 보기', '쓴 돈 보기', '쓴 기록 보기',
      '살 때 보여 줄 문장', '충전할 때 보여 줄 문장', '돌려받을 때 보여 줄 문장', '이 공항에서 교통카드 사는 곳', '이 공항에서 팝니다', '이 공항의 편의점 보기', '공항에서 가는 교통편과 요금 보기', '색과 글자만 따라 그린 그림입니다. 실제 사진은 공식 안내에서 보세요.',
      '해외 감염병', '지금 주의할 감염병', '함께 알아 둘 감염병', '예방접종으로 대비할 감염병', '한국에 들어올 때', '증상', '옮는 길', '예방', '예방접종', '이 안내는 진단이 아닙니다. 접종과 약은 의사와 상의하세요.', '여기 없는 감염병도 있을 수 있습니다. 출발 전에 공식 안내를 확인하세요.',
    ]) {
      const shown = label(id, source)
      expect(shown, id + ' ' + source).toBeTruthy()
      if (id !== 'ko') expect(shown, id + ' ' + source).not.toBe(source)
    }
  }
})

it('기기 번역이 없어도 여행 단계의 안내와 링크가 바뀐다', async () => {
  const app = renderApp('/use?stage=prepare', { selection: null })
  await app.user.click(await app.findByRole('button', { name: /한국어.*Language/ }))
  await app.user.click(app.getByRole('radio', { name: 'English' }))
  expect(app.getByText('Step 1 / 6')).toBeTruthy()
  expect(app.getByText('Check your ticket first')).toBeTruthy()
  expect(app.getByText(/Check the airport code/)).toBeTruthy()
  expect(app.getByText('Before departure · Useful phrases')).toBeTruthy()
  expect(app.getByText('I need help')).toBeTruthy()
  expect(app.getByText('Next steps · Leaving Korea')).toBeTruthy()
})

it('앱 상단에서 고른 언어가 홈과 여행 준비 안내에 적용되고 다시 열어도 유지된다', async () => {
  const app = renderApp('/', { selection: null })
  await app.user.click(await app.findByRole('button', { name: /한국어.*Language/ }))
  expect(app.getAllByRole('radio')).toHaveLength(16)
  await app.user.click(app.getByRole('radio', { name: 'English' }))
  expect(app.getByText('What are you doing now?')).toBeTruthy()
  expect(app.getByText('Travel weather')).toBeTruthy()
  expect(app.queryByText('다국어 번역기')).toBeNull()
  await app.user.click(app.getByRole('link', { name: 'Travel prep' }))
  expect(app.getByText('Pre-trip checklist')).toBeTruthy()
  expect(app.getByRole('link', { name: 'Travel prep, current tab' })).toBeTruthy()
  app.unmount()
  const next = renderApp('/phrases', { store: app.store })
  expect(await next.findByText('Emergencies and lost items')).toBeTruthy()
  expect(next.queryByText('다국어 번역기')).toBeNull()
  await next.user.click(next.getByRole('button', { name: /English.*Language/ }))
  await next.user.click(next.getByRole('radio', { name: '한국어' }))
  expect(next.getByText('응급·분실')).toBeTruthy()
})

it('언어 전환은 회화 원문과 선택한 공항을 바꾸지 않는다', async () => {
  const app = renderApp('/dialogue?id=sim')
  await app.findByText('sim質問')
  const before = app.store.get('airport-guide:selection')
  await app.user.click(app.getByRole('button', { name: /한국어.*Language/ }))
  await app.user.click(app.getByRole('radio', { name: '繁體中文' }))
  expect(app.getByText('首頁')).toBeTruthy()
  expect(app.getByText('sim質問')).toBeTruthy()
  expect(app.store.get('airport-guide:selection')).toBe(before)
  expect(app.path()).toBe('/dialogue?id=sim')
})

it('기기에서 긴 안내를 번역하고 한국어로 다시 바꾸면 원문을 보여 준다', async () => {
  const translate = vi.fn(async (text: string) => 'Translated ' + text)
  const destroy = vi.fn()
  const app = renderApp('/prep?tool=weather', { selection: null, platform: {
    createTranslator: async () => ({ translate, destroy }),
  } })
  await app.user.click(await app.findByRole('button', { name: /한국어.*Language/ }))
  await app.user.click(app.getByRole('radio', { name: 'English' }))
  expect(await app.findByText('Translated 도시 목록을 불러올 수 없습니다.')).toBeTruthy()
  await app.user.click(app.getByRole('button', { name: /English.*Language/ }))
  await app.user.click(app.getByRole('radio', { name: '한국어' }))
  expect(app.getByText('도시 목록을 불러올 수 없습니다.')).toBeTruthy()
  expect(destroy).toHaveBeenCalledOnce()
})

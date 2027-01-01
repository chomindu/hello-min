import { expect, test, vi } from 'vitest'

const engine = vi.hoisted(() => ({
  getAvailableVoicesAsync: vi.fn(async () => [
    { language: 'zh-CN', identifier: 'mandarin' },
    { language: 'zh_HK', identifier: 'hk' },
    { language: 'yue-Hant-HK', identifier: 'cantonese' },
    { language: 'ja-JP', identifier: 'japan' },
    { language: 'en-US', identifier: 'english' },
  ]),
  stop: vi.fn(async () => {}),
  speak: vi.fn(),
}))
vi.mock('expo-speech', () => engine)

test('모바일에서 언어별 음성을 한 번에 확인하고 광둥어 음성을 우선 재생한다', async () => {
  const { speech } = await import('../apps/mobile/src/speech.ts')
  expect(await Promise.all([speech.available('ja'), speech.available('en'), speech.available('yue')])).toEqual([true,true,true])
  expect(engine.getAvailableVoicesAsync).toHaveBeenCalledTimes(1)
  await speech.speak('你好', 'yue')
  expect(engine.stop).toHaveBeenCalled()
  expect(engine.speak).toHaveBeenCalledWith('你好', expect.objectContaining({ voice: 'cantonese' }))
})

test('보통화만 있거나 조회에 실패하면 광둥어를 지원한다고 표시하지 않는다', async () => {
  vi.resetModules()
  engine.speak.mockClear()
  engine.getAvailableVoicesAsync.mockRejectedValueOnce(new Error()).mockResolvedValue([{ language: 'zh-CN', identifier: 'cn' }])
  const { speech } = await import('../apps/mobile/src/speech.ts')
  expect(await speech.available('yue')).toBe(false)
  expect(await speech.available('yue')).toBe(false)
  await speech.speak('你好', 'yue')
  expect(engine.speak).not.toHaveBeenCalled()
})

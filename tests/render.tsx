import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSyncExternalStore } from 'react'
import { GuideRoot, GuideScreen } from '../packages/ui/src/app.tsx'
import type { Platform } from '../packages/ui/src/platform.tsx'
import type { AirportDetail, Content } from '../packages/core/src/schema.ts'
import { content as baseContent, detail as baseDetail } from './fixtures/content.ts'

export const SELECTION_KEY = 'airport-guide:selection'
export const NOON = new Date('2026-12-29T03:00:00Z') // 도쿄 12:00

export function memoryPlatform(path: string, content: Content, details: AirportDetail[], store = new Map<string, string>()) {
  let current = path
  const listeners = new Set<() => void>()
  const opened: string[] = []
  const go = (to: string) => { current = to; listeners.forEach(l => l()) }
  const platform: Platform = {
    storage: { get: async k => store.get(k) ?? null, set: async (k, v) => { store.set(k, v) } },
    loadJson: async p => {
      if (p === 'content.json') return structuredClone(content)
      const found = details.find(d => p === `airports/${d.airportId}.json`)
      if (!found) throw new Error(`404 ${p}`)
      return structuredClone(found)
    },
    useRoute: () => {
      const url = useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l) } }, () => current)
      const [p, q = ''] = url.split('?')
      return { path: p, params: Object.fromEntries(new URLSearchParams(q)) }
    },
    go, back: () => go('/'),
    Link: ({ to, children, accessibilityLabel }) => <a href={to} aria-label={accessibilityLabel} onClick={e => { e.preventDefault(); go(to) }}>{children}</a>,
    openUrl: url => { opened.push(url) },
    speech: { available: async () => false, speak: () => {} },
    useOnline: () => true,
  }
  return { platform, store, opened, path: () => current }
}

type Options = { content?: Content; detail?: AirportDetail; now?: Date; selection?: object | null; platform?: Partial<Platform>; store?: Map<string, string> }

export const T1N = { airportId: 'TST', terminalId: 'T1', exitId: 'N' }

export function renderApp(path: string, { content = baseContent, detail = baseDetail, now = NOON, selection = T1N, platform, store = new Map() }: Options = {}) {
  if (selection) store.set(SELECTION_KEY, JSON.stringify(selection))
  const details = [detail, { ...baseDetail, airportId: 'THK' }]
  const memory = memoryPlatform(path, content, details, store)
  const view = render(<GuideRoot platform={{ ...memory.platform, ...platform }} now={now}><GuideScreen /></GuideRoot>)
  return { ...view, ...memory, user: userEvent.setup() }
}

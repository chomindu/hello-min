import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ActivityIndicator, View } from 'react-native'
import type { RecentFlight } from '@guide/core/dashboard'
import { TRIP_KEY, readTrip, type Trip } from '@guide/core/trip'
import { localDate } from '@guide/core/time'
import type { Airport, AirportDetail, Content, Country, Exit, Lang, Terminal } from '@guide/core/schema'
import type { JourneyAnswers } from '../journey.ts'
import { Btn, Heading, s, Txt } from '../components/kit.tsx'
import { usePlatform } from '../platform.tsx'
import type { Platform } from '../platform.tsx'
import { color, space } from '../theme.tsx'

const KEY = 'airport-guide:selection'
type Saved = { airportId: string; terminalId: string | null; exitId: string | null }

/** 공항 와이파이가 연결만 되고 멈춰 있을 때 끝없이 기다리지 않는다. */
const LOAD_TIMEOUT = 20_000

export class DataLoadError extends Error {}
const load = async <T,>(p: Platform, path: string): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('응답이 없습니다')), LOAD_TIMEOUT) })
  try { return await Promise.race([p.loadJson(path), late]) as T } catch (cause) { throw new DataLoadError(path, { cause }) } finally { clearTimeout(timer) }
}
export const loadContent = (p: Platform) => load<Content>(p, 'content.json')
export const loadAirport = (p: Platform, id: string) => load<AirportDetail>(p, `airports/${id}.json`)

export const NowContext = createContext<Date | null>(null)
/** 1분마다 바뀌는 현재 시각. */
export function useNow(): Date {
  const fixed = useContext(NowContext)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    if (fixed) return
    const timer = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(timer)
  }, [fixed])
  return fixed ?? now
}

type State = {
  status: 'loading' | 'error' | 'ready'
  content: Content | null
  airport: Airport | null
  detail: AirportDetail | null
  saved: Saved | null
  retry(): void
  answers: Record<string, JourneyAnswers>
  updateAnswers(key: string, change: JourneyAnswers): void
  recent: RecentFlight | null
  setRecent(value: RecentFlight | null): void
  trip: Trip | null
  progressStatus: 'saved' | 'saving' | 'failed'
  saveChecks(checklist: NonNullable<Trip['checklist']>): void
  tripReadError: boolean
  saveTrip(trip: Trip | null): Promise<void>
  choose(airportId: string, terminalId?: string | null): void
  setTerminal(id: string): void
  setExit(id: string | null): void
  reset(): void
  /** 여행 준비 화면에서 공항과 따로 고른 나라. */
  destination: Country['id'] | null
  setDestination(id: Country['id']): void
  viewCountry: Country['id'] | null
  setViewCountry(id: Country['id']): void
  phraseLang: Lang | null
  setPhraseLang(lang: Lang): void
}
const StateContext = createContext<State | null>(null)

const parse = (raw: string | null): Saved | null => {
  try {
    const v = JSON.parse(raw ?? 'null')
    return v && typeof v.airportId === 'string' ? { airportId: v.airportId, terminalId: v.terminalId ?? null, exitId: v.exitId ?? null } : null
  } catch { return null }
}

/** 없어진 터미널과 출구를 비우고, 하나뿐이면 자동으로 고른다. */
function settle(saved: Saved, detail: AirportDetail): Saved {
  const arrivals = detail.terminals.filter(t => t.handlesArrivals)
  const terminal = detail.terminals.find(t => t.id === saved.terminalId) ?? (arrivals.length === 1 ? arrivals[0] : undefined)
  const exit = terminal?.exits.find(e => e.id === saved.exitId) ?? (terminal?.exits.length === 1 ? terminal.exits[0] : undefined)
  return { airportId: saved.airportId, terminalId: terminal?.id ?? null, exitId: exit?.id ?? null }
}

export function SelectionProvider({ children }: { children: ReactNode }) {
  const platform = usePlatform()
  const [content, setContent] = useState<Content | null>(null)
  const [detail, setDetail] = useState<AirportDetail | null>(null)
  const [saved, setSaved] = useState<Saved | null>(null)
  const [status, setStatus] = useState<State['status']>('loading')
  const storage = platform.planStorage ?? platform.storage
  const [answers, setAnswers] = useState<Record<string, JourneyAnswers>>({})
  const [recent, setRecent] = useState<RecentFlight | null>(null)
  const [trip, setTrip] = useState<Trip | null>(null)
  const [tripReadError, setTripReadError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [destination, setDestination] = useState<Country['id'] | null>(null)
  const [viewCountry, setViewCountry] = useState<Country['id'] | null>(null)
  const [phraseLang, setPhraseLang] = useState<Lang | null>(null)

  // Serialize writes so a pending checklist update cannot restore a deleted trip.
  const writes = useRef(Promise.resolve())
  const [progressStatus, setProgressStatus] = useState<State['progressStatus']>('saved')
  const persist = useCallback((next: Trip | null) => {
    const write = writes.current.then(() => storage.set(TRIP_KEY, next ? JSON.stringify(next) : ''))
    writes.current = write.catch(() => {})
    return write
  }, [storage])

  const saveChecks = useCallback((checklist: NonNullable<Trip['checklist']>) => {
    if (!trip) return
    const next = { ...trip, checklist }
    setTrip(next)
    setProgressStatus('saving')
    persist(next).then(() => setProgressStatus('saved'), () => setProgressStatus('failed'))
  }, [trip, persist])

  const saveTrip = useCallback(async (value: Trip | null) => {
    const next = value && { outbound: value.outbound, inbound: value.inbound }
    await persist(next)
    setProgressStatus('saved')
    setRecent(null)
    setAnswers({})
    setTrip(next)
    setTripReadError(false)
    setDestination(null)
    setViewCountry(null)
  }, [persist])

  const save = useCallback((next: Saved | null) => {
    setSaved(next)
    platform.storage.set(KEY, JSON.stringify(next)).catch(() => {}) // 저장이 막혀도 이번 이용에는 지장이 없다
  }, [platform])

  const open = useCallback(async (wanted: Saved, airports: Airport[], isCurrent: () => boolean = () => true) => {
    // 상세 자료가 없는 공항은 받을 파일이 없다. 기본 정보만으로 연다.
    if (!airports.find(a => a.id === wanted.airportId)?.hasDetail) {
      setDetail(null)
      save({ airportId: wanted.airportId, terminalId: null, exitId: null })
      setStatus('ready')
      return
    }
    setStatus('loading')
    try {
      const next = await loadAirport(platform, wanted.airportId)
      if (!isCurrent()) return
      setDetail(next)
      save(settle(wanted, next))
      setStatus('ready')
    } catch {
      if (!isCurrent()) return
      setSaved(wanted)
      setStatus('error')
    }
  }, [platform, save])

  useEffect(() => {
    let current = true
    const run = async () => {
      setStatus('loading')
      try {
        const next = content ?? await loadContent(platform)
        if (!current) return
        setContent(next)
        try {
          const raw = await storage.get(TRIP_KEY)
          if (!current) return
          setTrip(readTrip(raw, next.airports))
          setTripReadError(false)
        } catch {
          if (!current) return
          setTripReadError(true)
        }
        const wanted = saved ?? parse(await platform.storage.get(KEY).catch(() => null))
        if (!current) return
        if (wanted && next.airports.some(a => a.id === wanted.airportId)) await open(wanted, next.airports, () => current)
        else setStatus('ready')
      } catch { if (current) setStatus('error') }
    }
    void run()
    return () => { current = false }
    // 처음과 "다시 시도"를 눌렀을 때만 실행한다
  }, [attempt])

  const value = useMemo<State>(() => ({
    progressStatus, saveChecks, recent, setRecent, answers,
    updateAnswers: (key, change) => setAnswers(previous => ({ ...previous, [key]: { ...previous[key], ...change } })),
    status, content, detail, saved, trip, tripReadError, saveTrip,
    airport: content?.airports.find(a => a.id === saved?.airportId) ?? null,
    retry: () => setAttempt(n => n + 1),
    choose: (airportId, terminalId = null) => { setViewCountry(null); void open({ airportId, terminalId, exitId: null }, content?.airports ?? []) },
    setTerminal: id => { if (saved && detail) save(settle({ ...saved, terminalId: id, exitId: null }, detail)) },
    setExit: id => { if (saved) save({ ...saved, exitId: id }) },
    reset: () => { setDetail(null); save(null) },
    destination, setDestination, viewCountry, setViewCountry, phraseLang, setPhraseLang,
  }), [progressStatus, saveChecks, recent, answers, status, content, detail, saved, trip, tripReadError, saveTrip, open, save, destination, viewCountry, phraseLang])
  return <StateContext.Provider value={value}>{children}</StateContext.Provider>
}

export function useGuideState(): State {
  const state = useContext(StateContext)
  if (!state) throw new Error('SelectionProvider가 필요합니다')
  return state
}

export function useContent(): Content {
  const { content } = useGuideState()
  if (!content) throw new Error('자료를 받은 뒤에만 쓸 수 있습니다')
  return content
}

/** 나라별 안내에서 볼 나라. 따로 고르지 않았으면 공항의 나라다. */
export function useViewCountry(): Country {
  const { viewCountry } = useGuideState()
  const { countries } = useContent()
  const airportCountry = useAirport()?.country
  return countries.find(c => c.id === viewCountry) ?? airportCountry ?? countries.find(c => c.id === 'JP') ?? countries[0]
}

/** 고른 공항. 상세 자료가 없는 공항도 돌려준다. */
export function useAirport(): { airport: Airport; country: Country } | null {
  const { content, airport } = useGuideState()
  const country = content?.countries.find(c => c.id === airport?.countryId)
  return airport && country ? { airport, country } : null
}

export type Selection = {
  airport: Airport; country: Country; detail: AirportDetail; terminal: Terminal; exit: Exit | null; today: string
  setTerminal(id: string): void; setExit(id: string | null): void; reset(): void
}
/** 시설까지 볼 수 있는 선택. 공항을 고르지 않았거나 상세 자료가 없으면 null. */
export function useOptionalSelection(): Selection | null {
  const { detail, saved, setTerminal, setExit, reset } = useGuideState()
  const here = useAirport()
  const now = useNow()
  const terminal = detail?.terminals.find(t => t.id === saved?.terminalId)
  if (!here || !detail || !terminal) return null
  const { airport, country } = here
  return { airport, country, detail, terminal, exit: terminal.exits.find(e => e.id === saved?.exitId) ?? null, today: localDate(now, airport.timeZone), setTerminal, setExit, reset }
}
export function useSelection(): Selection {
  const selection = useOptionalSelection()
  if (!selection) throw new Error('공항을 고른 뒤에만 쓸 수 있습니다')
  return selection
}

/** 목록에서 볼 터미널. 주소에 적힌 곳이 먼저고, 고른 터미널은 바꾸지 않는다. */
export function useViewTerminal(): [Terminal, (id: string) => void] {
  const { detail, terminal } = useSelection()
  const [id, setId] = useState(usePlatform().useRoute().params.terminal)
  return [detail.terminals.find(t => t.id === id) ?? terminal, setId]
}

/** 자료를 다 받은 뒤에 화면을 그린다. */
export function Ready({ children }: { children(): ReactNode }) {
  const { status, retry } = useGuideState()
  if (status === 'loading') return <View role="status" style={{ padding: space.xl, gap: space.m }}><ActivityIndicator color={color.board} /><Txt>공항 정보를 불러오는 중입니다</Txt></View>
  if (status === 'error') return (
    <View style={[{ padding: space.xl }, s.gapM]}>
      <Heading level={1}>정보를 불러오지 못했습니다</Heading>
      <Txt>인터넷 연결을 확인하고 다시 시도하세요. 공항 무료 와이파이는 접속 화면에서 동의해야 연결될 수 있습니다.</Txt>
      <Btn kind="main" onPress={retry}>다시 시도</Btn>
    </View>
  )
  return <>{children()}</>
}

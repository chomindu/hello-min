import { createContext, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { label, languages, type Language } from '@guide/core/languages'
import { usePlatform, type TranslationEngine } from './platform.tsx'
import { color, MAX_WIDTH, space, TOUCH } from './theme.tsx'

const KEY = 'airport-guide:language'
type Session = { lang: Language; engine?: TranslationEngine; cache: Map<string, Promise<string>> }
const initial: Session = { lang: 'ko', cache: new Map() }
const LanguageContext = createContext(initial)

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { storage, setLanguage, createTranslator } = usePlatform()
  const [session, setSession] = useState(initial)
  const [open, setOpen] = useState(false)
  const request = useRef(0)
  const writes = useRef(Promise.resolve())
  const { lang, engine } = session
  const current = languages.find(item => item.id === lang)!

  function switchTo(next: Language) {
    const id = ++request.current
    const selected: Session = { lang: next, cache: new Map() }
    setSession(selected)
    setOpen(false)
    if (next === 'ko' || !createTranslator) return
    // Start inside the click handler so the browser may install a language pack.
    void createTranslator(next).then(result => {
      if (!result) return
      if (id !== request.current) result.destroy()
      else setSession({ ...selected, engine: result })
    }).catch(() => {}) // Keep the bundled menu and the original Korean guidance.
  }

  useEffect(() => {
    let active = true
    const id = request.current
    storage.get(KEY).then(value => {
      const saved = languages.find(l => l.id === value)
      if (active && id === request.current && saved) switchTo(saved.id)
    }).catch(() => {})
    return () => { active = false; request.current++ }
  }, [storage])
  useEffect(() => () => engine?.destroy(), [engine])
  useEffect(() => { setLanguage?.(lang) }, [lang, setLanguage])

  return <LanguageContext.Provider value={session}>
    <View style={styles.header}>
      <View style={styles.line}>
        {lang !== 'ko' && !engine ? <Text style={styles.note}>{label(lang, '일부 안내는 한국어로 표시됩니다.')}</Text> : null}
        <Pressable role="button" aria-expanded={open} onPress={() => setOpen(!open)} style={styles.button}>
          <Text style={styles.buttonText}>{current.name + ' · Language ' + (open ? '▴' : '▾')}</Text>
        </Pressable>
      </View>
    </View>
    {open ? <ScrollView style={styles.picker} contentContainerStyle={styles.inner}>
      <View role="radiogroup" aria-label="Language" style={styles.list}>
        {languages.map(item => <Pressable key={item.id} role="radio" aria-checked={item.id === lang}
          style={[styles.option, item.id === lang && styles.selected]}
          onPress={() => {
            switchTo(item.id)
            writes.current = writes.current.then(() => storage.set(KEY, item.id)).catch(() => {})
          }}>
          <Text {...(Platform.OS === 'web' ? { lang: item.id } : { accessibilityLanguage: item.id })}
            style={[styles.buttonText, item.id === lang && { color: color.paper }]}>{item.name}</Text>
        </Pressable>)}
      </View>
    </ScrollView> : null}
    {children}
  </LanguageContext.Provider>
}

export function useLanguage() {
  return useContext(LanguageContext).lang
}

/** Translate display text only. Never mutate data, form values or navigation keys. */
export function useTranslation(source: string | undefined) {
  const session = useContext(LanguageContext)
  const { lang, engine, cache } = session
  const bundled = source && label(lang, source)
  const pending = engine && !bundled && source && /[가-힣]/.test(source) ? source : undefined
  const [done, setDone] = useState<{ session: Session; source: string; text: string }>()
  useEffect(() => {
    if (!engine || !pending) return
    let active = true
    let job = cache.get(pending)
    if (!job) {
      job = engine.translate(pending).catch(() => pending)
      if (cache.size >= 500) cache.delete(cache.keys().next().value!)
      cache.set(pending, job)
    }
    job.then(text => { if (active) setDone({ session, source: pending, text }) })
    return () => { active = false }
  }, [session, engine, pending, cache])
  return bundled ?? (done?.session === session && done.source === source ? done.text : source)
}

const styles = StyleSheet.create({
  header: { backgroundColor: color.paper, alignItems: 'center', borderBottomWidth: 1, borderColor: color.line },
  line: { flexDirection: 'row', width: '100%', maxWidth: MAX_WIDTH, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: space.l, gap: space.s },
  note: { flex: 1, color: color.muted, fontSize: 13, paddingVertical: space.xs },
  button: { minHeight: TOUCH, justifyContent: 'center', maxWidth: '100%' },
  buttonText: { fontWeight: '700', fontSize: 16, color: color.link },
  picker: { backgroundColor: color.paper, maxHeight: '55%', flexGrow: 0 },
  inner: { alignItems: 'center' },
  list: { width: '100%', maxWidth: MAX_WIDTH, flexDirection: 'row', flexWrap: 'wrap', gap: space.s, padding: space.m },
  option: { flexBasis: 135, flexGrow: 1, minHeight: TOUCH, padding: space.s, borderRadius: 6, backgroundColor: color.floor, justifyContent: 'center', alignItems: 'center' },
  selected: { backgroundColor: color.board },
})

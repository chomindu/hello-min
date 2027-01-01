import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { fillKo, fillSlot, LANG_NAMES, placeWords } from '@guide/core/phrases'
import { CATEGORIES } from '@guide/core/schema'
import type { Lang, Phrase } from '@guide/core/schema'
import { categoryPath } from '@guide/core/search'
import { usePlatform } from '../platform.tsx'
import { useAirport, useContent, useGuideState } from '../state/selection.tsx'
import { useStoredList } from '../state/stored.ts'
import { color, MAX_WIDTH, space } from '../theme.tsx'
import { Btn, Card, Choices, Field, Heading, LinkTo, LocalText, s, Tag, Txt } from './kit.tsx'

function usePhraseCountry() {
  const { viewCountry } = useGuideState()
  const { countries } = useContent()
  return useAirport()?.country ?? countries.find(c => c.id === (viewCountry ?? 'JP'))
}

/** 공항의 나라에 맞는 언어. 한국에서는 볼 언어를 직접 고른다. */
export function usePhraseLangs(): Lang[] {
  const { phraseLang } = useGuideState()
  const here = usePhraseCountry()
  if (!here) return ['en']
  return here.id === 'KR' ? [phraseLang ?? here.languages[0]] : here.languages
}

export function LangPicker() {
  const { setPhraseLang } = useGuideState()
  const langs = usePhraseLangs()
  if (usePhraseCountry()?.id !== 'KR') return null
  return <Choices label="볼 언어" options={(Object.keys(LANG_NAMES) as Lang[]).map(l => ({ id: l, label: LANG_NAMES[l] }))} value={langs[0]} onChange={setPhraseLang} />
}

function useSpeech(langs: string) {
  const { speech } = usePlatform()
  const [ready, setReady] = useState<Lang[] | null>(null)
  useEffect(() => {
    let current = true
    const list = langs.split(',') as Lang[]
    Promise.all(list.map(l => speech.available(l).catch(() => false))).then(ok => { if (current) setReady(list.filter((_, i) => ok[i])) })
    return () => { current = false }
  }, [langs, speech])
  function speak(text: string, lang: Lang) {
    const failed = () => setReady(list => list?.filter(l => l !== lang) ?? null)
    try { speech.speak(text, lang, failed) } catch { failed() }
  }
  return { ready, speak }
}

type Big = { lang: Lang; local: string; ko: string; reading: string; reply: boolean; reviewed?: boolean }
function BigText({ big, onClose, children }: { big: Big | null; onClose(): void; children?: ReactNode }) {
  return (
    <Modal visible={big !== null} animationType="none" onRequestClose={onClose}>
      {big ? <ScrollView style={{ backgroundColor: color.paper }} contentContainerStyle={st.big}>
        {big.reply
          ? <>{big.ko.includes('○○') ? <Txt bold size={22}>상대가 숫자를 넣으면 뜻이 나옵니다</Txt> : <Heading level={1}>{big.ko}</Heading>}<LocalText lang={big.lang} size={22}>{big.local}</LocalText></>
          : <><LocalText lang={big.lang} size={40} bold>{big.local}</LocalText><Txt size={18}>{big.ko}</Txt><Txt size={18} tone={color.muted}>{big.reading}</Txt></>}
        {big.reviewed === false ? <Tag tone={color.warn} bg={color.warnBg}>검수 전</Tag> : null}
        {children}
        <Btn kind="main" onPress={onClose}>닫기</Btn>
      </ScrollView> : null}
    </Modal>
  )
}

const VALUES: Partial<Record<NonNullable<Phrase['slot']>, string[]>> = {
  days: ['2', '3', '4', '5', '7', '10'], number: ['1', '2', '3', '5', '10', '12'], time: ['9:00', '12:00', '15:00', '18:00', '21:00'],
}

/** 상대가 직접 숫자를 넣을 때 보는 말. */
const ENTER: Record<Lang, string> = { ja: '数字を入力してください', en: 'Enter the number', yue: '請輸入數字' }

/** 한 문장을 언어별로 나란히 보여준다. */
export function PhraseCard({ set }: { set: Phrase[] }) {
  const content = useContent()
  const langs = set.map(p => p.lang)
  const { ready, speak } = useSpeech(langs.join(','))
  const [favorites, setFavorite] = useStoredList('airport-guide:favorites')
  const [big, setBig] = useState<Big | null>(null)
  const [value, setValue] = useState('')
  const first = set[0]
  if (!first) return <Txt>문장 준비 중</Txt>

  const places = first.slot === 'facility' ? placeWords(content, langs) : []
  const place = places.find(p => p.key === value)
  const word = (lang: Lang) => place?.words.find(w => w.lang === lang)
  const shownKo = place ? fillKo(first.ko, place.words[0].ko) : value.trim() ? fillKo(first.ko, value.trim()) : first.ko
  const view = (p: Phrase) => {
    const local = place ? word(p.lang)?.local : value.trim()
    const reading = place ? word(p.lang)?.reading : value.trim()
    return { local: local ? fillSlot(p.local, local) : p.local, reading: reading ? fillSlot(p.reading, reading) : p.reading }
  }
  const starred = favorites.includes(first.id)
  const category = CATEGORIES.find(c => c.id === place?.categoryId)
  return (
    <Card>
      <Txt bold>{shownKo}</Txt>
      {places.length ? <Choices label="찾는 곳" options={places.map(p => ({ id: p.key, label: p.words[0].ko }))} value={value} onChange={setValue} /> : null}
      {first.slot && VALUES[first.slot] ? <Choices label="넣을 숫자" options={VALUES[first.slot]!.map(v => ({ id: v, label: v }))} value={value} onChange={setValue} /> : null}
      {first.slot === 'place' ? <Field label="○○에 넣을 말" value={value} onChange={setValue} hint="표에 적힌 이름 그대로" /> : null}
      {set.map(p => {
        const v = view(p)
        return (
          <View key={p.id} style={st.lang}>
            <Txt size={14} tone={color.muted}>{LANG_NAMES[p.lang]}</Txt>
            <LocalText lang={p.lang} size={20} bold>{v.local}</LocalText>
            {p.altLocal?.length ? <Txt size={14}>{`다른 표기: ${p.altLocal.join(', ')}`}</Txt> : null}
            <Txt tone={color.muted}>{v.reading}</Txt>
            {p.reviewed ? null : <Tag tone={color.warn} bg={color.warnBg}>검수 전</Tag>}
            <View style={s.wrap}>
              <Btn label={`${shownKo}, ${LANG_NAMES[p.lang]}로 크게 보기`} onPress={() => setBig({ lang: p.lang, ...v, ko: shownKo, reply: false, reviewed: p.reviewed })}>크게 보기</Btn>
              {ready?.includes(p.lang) ? <Btn label={`${shownKo}, ${LANG_NAMES[p.lang]} 듣기`} onPress={() => speak(v.local, p.lang)}>듣기</Btn> : null}
            </View>
            {ready && !ready.includes(p.lang) ? <Txt size={14} tone={color.muted}>{`${LANG_NAMES[p.lang]} 음성을 사용할 수 없어요. ‘크게 보기’로 보여 주세요.`}</Txt> : null}
          </View>
        )
      })}
      {category ? <LinkTo to={categoryPath(category.id)}>{`${category.label} 위치 보기`}</LinkTo> : null}
      <Btn label={`${first.ko} 즐겨찾기${starred ? '에서 빼기' : '에 넣기'}`} onPress={() => setFavorite(first.id, !starred)}>{starred ? '즐겨찾기에서 빼기' : '즐겨찾기에 넣기'}</Btn>
      <BigText big={big} onClose={() => setBig(null)} />
    </Card>
  )
}

/** 상대가 눌러서 고르는 대답. 현지 글자를 크게, 한국어 뜻을 작게 적는다. */
export function ReplyButton({ set }: { set: Phrase[] }) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')
  const first = set[0]
  if (!first) return null
  const filled = value.trim()
  const close = () => { setOpen(false); setValue('') }
  return <>
    <Pressable role="button" onPress={() => setOpen(true)} style={st.reply}>
      {set.map((p, i) => <LocalText key={p.id} lang={p.lang} size={i ? 17 : 22} bold={!i}>{p.local}</LocalText>)}
      <Txt size={14} tone={color.muted}>{first.ko}</Txt>
      {set.some(p => !p.reviewed) ? <Tag tone={color.warn} bg={color.warnBg}>검수 전</Tag> : null}
    </Pressable>
    <BigText onClose={close} big={open ? { lang: first.lang, reading: first.reading, reply: true, local: filled ? fillSlot(first.local, filled) : first.local, ko: filled ? fillKo(first.ko, filled) : first.ko } : null}>
      {first.slot ? <>
        {VALUES[first.slot] ? <Choices label="숫자 고르기" options={VALUES[first.slot]!.map(v => ({ id: v, label: v }))} value={value} onChange={setValue} /> : null}
        <Field label={`${ENTER[first.lang]} (숫자 넣기)`} value={value} onChange={setValue} />
      </> : null}
    </BigText>
  </>
}

const st = StyleSheet.create({
  lang: { gap: space.xs, borderTopWidth: 1, borderTopColor: color.line, paddingTop: space.s },
  reply: { backgroundColor: color.paper, borderWidth: 2, borderColor: color.board, borderRadius: 8, padding: space.l, gap: space.xs },
  big: { flexGrow: 1, justifyContent: 'center', padding: space.xl, gap: space.xl, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
})

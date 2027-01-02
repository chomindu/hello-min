import { useState } from 'react'
import type { ReactNode } from 'react'
import { Platform as Native, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import type { StyleProp, TextStyle, ViewStyle } from 'react-native'
import type { Lang } from '@guide/core/schema'
import { usePlatform } from '../platform.tsx'
import { useTranslation } from '../language.tsx'
import { color, space, TOUCH } from '../theme.tsx'

const web = Native.OS === 'web'
/** 웹에서는 루트 글자 크기를, 앱에서는 휴대폰 글자 크기 설정을 따른다. */
export const type = (size: number, ratio = 1.5): TextStyle =>
  web ? ({ fontSize: `${size / 16}rem`, lineHeight: `${(size * ratio) / 16}rem` } as unknown as TextStyle) : { fontSize: size, lineHeight: Math.round(size * ratio) }

type TxtProps = { children: ReactNode; size?: number; bold?: boolean; tone?: string; style?: StyleProp<TextStyle>; testID?: string; role?: 'alert' | 'status' }
export function Txt({ children, size = 16, bold, tone = color.ink, style, testID, role }: TxtProps) {
  const translated = useTranslation(typeof children === 'string' ? children : undefined)
  return <Text role={role} testID={testID} style={[type(size, size > 20 ? 1.3 : 1.5), { color: tone, fontWeight: bold ? '700' : '400' }, style]}>{translated ?? children}</Text>
}

export function LocalText({ lang, children, size = 18, bold, tone = color.ink }: { lang: Lang; children: ReactNode; size?: number; bold?: boolean; tone?: string }) {
  const tag = lang === 'yue' ? 'zh-Hant-HK' : lang
  const props = web ? { lang: tag } : { accessibilityLanguage: tag }
  return <Text {...props} style={[type(size, 1.4), { color: tone, fontWeight: bold ? '700' : '400' }]}>{children}</Text>
}

/** 현지 글자의 언어. 홍콩은 번체, 일본은 일본어다. */
export const localLang = (countryId: 'KR' | 'JP' | 'HK'): Lang => countryId === 'JP' ? 'ja' : countryId === 'HK' ? 'yue' : 'en'

export function Heading({ level, children, tone = color.ink }: { level: 1 | 2 | 3; children: ReactNode; tone?: string }) {
  const translated = useTranslation(typeof children === 'string' ? children : undefined)
  return <Text role="heading" aria-level={level} style={[type([26, 20, 17][level - 1], 1.35), { color: tone, fontWeight: '700' }]}>{translated ?? children}</Text>
}

type BtnProps = { children: string; onPress(): void; label?: string; kind?: 'main' | 'plain'; expanded?: boolean }
export function Btn({ children, onPress, label, kind = 'plain', expanded }: BtnProps) {
  return (
    <Pressable role="button" aria-label={useTranslation(label)} aria-expanded={expanded} onPress={onPress} style={[s.btn, kind === 'main' && s.btnMain]}>
      <Txt bold tone={kind === 'main' ? color.paper : color.link}>{children}</Txt>
    </Pressable>
  )
}

/** 화면 안에서 이동하는 링크. */
export function LinkTo({ to, children, label }: { to: string; children: ReactNode; label?: string }) {
  const { Link } = usePlatform()
  return <View style={s.link}><Link to={to} accessibilityLabel={useTranslation(label)}>{typeof children === 'string' ? <View style={s.linkBox}><Txt bold tone={color.link} style={s.underline}>{children}</Txt></View> : children}</Link></View>
}

/** 공식 사이트나 전화. 인터넷이 없으면 그렇다고 적는다. */
export function ExternalLink({ url, children }: { url: string; children: string }) {
  const platform = usePlatform()
  const online = platform.useOnline()
  const needsNet = url.startsWith('https:') && !online
  const open = web ? { href: url, hrefAttrs: url.startsWith('https:') ? { target: '_blank', rel: 'noopener' } : undefined } : { onPress: () => platform.openUrl(url) }
  return (
    <View style={s.link}>
      <Text role="link" {...(open as object)} style={[type(16), s.linkText, { color: color.link, fontWeight: '700' }]}>
        {useTranslation(children)}{useTranslation(needsNet ? ' (인터넷 연결 필요)' : '')}
      </Text>
    </View>
  )
}

export const PhoneLink = ({ phone, name }: { phone: string; name: string }) => <ExternalLink url={`tel:${phone.replace(/[^\d+]/g, '')}`}>{`${name} ${phone}`}</ExternalLink>

type Option<T> = { id: T; label: string }
export function Choices<T extends string>({ label, options, value, onChange }: { label: string; options: Option<T>[]; value: T | null; onChange(id: T): void }) {
  return (
    <View role="radiogroup" aria-label={useTranslation(label)} style={s.wrap}>
      {options.map(o => (
        <Pressable key={o.id} role="radio" aria-checked={o.id === value} onPress={() => onChange(o.id)} style={[s.choice, o.id === value && s.choiceOn]}>
          <Txt bold={o.id === value} tone={o.id === value ? color.paper : color.ink}>{o.label}</Txt>
        </Pressable>
      ))}
    </View>
  )
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange(on: boolean): void }) {
  return (
    <Pressable role="checkbox" aria-checked={checked} aria-label={useTranslation(label)} onPress={() => onChange(!checked)} style={s.check}>
      <View style={[s.box, checked && s.boxOn]}>{checked ? <Txt bold size={15} tone={color.paper}>✓</Txt> : null}</View>
      <Txt style={s.flex}>{label}</Txt>
    </Pressable>
  )
}

export function Field({ label, value, onChange, hint, numeric }: { label: string; value: string; onChange(v: string): void; hint?: string; numeric?: boolean }) {
  return (
    <View style={s.field}>
      <Txt bold size={15}>{label}</Txt>
      <TextInput aria-label={useTranslation(label)} value={value} onChangeText={onChange} placeholder={useTranslation(hint)} placeholderTextColor={color.muted}
        autoCorrect={false} autoCapitalize="none" inputMode={numeric ? 'text' : 'search'} style={[type(17), s.input]} />
    </View>
  )
}

export function Tag({ children, tone = color.ink, bg = color.floor }: { children: string; tone?: string; bg?: string }) {
  return <View style={[s.tag, { backgroundColor: bg }]}><Txt bold size={14} tone={tone}>{children}</Txt></View>
}

export function Bullets({ items, numbered }: { items: string[]; numbered?: boolean }) {
  return (
    <View role="list" style={s.gapS}>
      {items.map((t, i) => (
        <View role="listitem" key={i} style={s.row}>
          <Txt bold={numbered} tone={numbered ? color.ink : color.muted}>{numbered ? `${i + 1}.` : '•'}</Txt><Txt style={s.flex}>{t}</Txt>
        </View>
      ))}
    </View>
  )
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>
}

export function Notice({ children, tone = 'warn', role }: { children: ReactNode; tone?: 'warn' | 'stop'; role?: 'alert' | 'status' }) {
  return (
    <View role={role} style={[s.notice, { backgroundColor: tone === 'warn' ? color.warnBg : color.stopBg }]}>
      {typeof children === 'string' ? <Txt tone={tone === 'warn' ? color.warn : color.stop}>{children}</Txt> : children}
    </View>
  )
}

/** 눌러서 펼치는 묶음. */
export function Fold({ title, children, open = false, boxed }: { title: string; children: ReactNode; open?: boolean; boxed?: boolean }) {
  const [on, setOn] = useState(open)
  return (
    <View style={boxed ? s.gapM : s.gapS}>
      <Pressable role="button" aria-expanded={on} onPress={() => setOn(!on)} style={[s.fold, boxed && s.foldBoxed]}>
        <Txt bold tone={color.link} style={s.flex}>{title}</Txt><Txt bold tone={color.link}>{on ? '닫기' : '펼치기'}</Txt>
      </Pressable>
      {on ? children : null}
    </View>
  )
}

export const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 }, row: { flexDirection: 'row', gap: space.s }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  gapS: { gap: space.s }, gapM: { gap: space.m }, gapL: { gap: space.l },
  btn: { minHeight: TOUCH, minWidth: TOUCH, justifyContent: 'center', alignItems: 'center', paddingHorizontal: space.l, paddingVertical: space.s, borderRadius: 6, borderWidth: 1.5, borderColor: color.link, backgroundColor: color.paper, alignSelf: 'flex-start', maxWidth: '100%' },
  btnMain: { backgroundColor: color.board, borderColor: color.board },
  link: { minHeight: TOUCH, minWidth: TOUCH, justifyContent: 'center', alignSelf: 'flex-start', maxWidth: '100%' },
  // 웹의 글자는 inline이라 여백이 누르는 넓이에 들어가지 않는다. 칸으로 감싸 넓이를 만든다.
  linkBox: { minHeight: TOUCH, minWidth: TOUCH, justifyContent: 'center', paddingVertical: space.s }, underline: { textDecorationLine: 'underline' },
  linkText: { textDecorationLine: 'underline', paddingVertical: space.m },
  choice: { minHeight: TOUCH, minWidth: TOUCH, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14, paddingVertical: space.s, borderRadius: 6, borderWidth: 1.5, borderColor: color.muted, backgroundColor: color.paper, maxWidth: '100%' },
  choiceOn: { backgroundColor: color.board, borderColor: color.board },
  check: { minHeight: TOUCH, flexDirection: 'row', alignItems: 'center', gap: space.m },
  box: { width: 26, height: 26, borderRadius: 4, borderWidth: 2, borderColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: color.open, borderColor: color.open },
  field: { gap: space.xs }, input: { minHeight: TOUCH, borderWidth: 1.5, borderColor: color.muted, borderRadius: 6, paddingHorizontal: space.m, backgroundColor: color.paper, color: color.ink, width: '100%' },
  tag: { alignSelf: 'flex-start', borderRadius: 3, paddingHorizontal: space.s, paddingVertical: 2 },
  card: { backgroundColor: color.paper, padding: space.l, gap: space.s, borderRadius: 8 },
  notice: { padding: space.m, borderRadius: 6, gap: space.s },
  fold: { minHeight: TOUCH, flexDirection: 'row', alignItems: 'center', gap: space.s },
  foldBoxed: { backgroundColor: color.paper, borderRadius: 8, paddingHorizontal: space.l, paddingVertical: space.s },
})

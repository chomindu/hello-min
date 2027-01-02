import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import type { TextStyle, ViewStyle } from 'react-native'
import type { CardLook } from '@guide/core/schema'
import { color } from '../theme.tsx'

/** 교통카드의 가로세로 비율. 신용카드와 크기가 같다. */
const RATIO = 1.586
const CHIP = '#D9B45B'

const ems = (text: string) => [...text].reduce((sum, c) => sum + (c > '\u1100' ? 1 : 0.68), 0)
const fit = (text: string, biggest: number, room: number) => Math.min(biggest, room / ems(text))

/** 카드에 적힌 글자. 그림의 일부라 번역하지 않고, 휴대폰 글자 크기를 키워도 카드 밖으로 넘치지 않게 그림 크기를 따른다. */
function Word({ children, size, tone, style }: { children: string; size: number; tone: string; style?: TextStyle }) {
  return <Text allowFontScaling={false} numberOfLines={1} style={[{ color: tone, fontSize: size, lineHeight: size * 1.25, fontWeight: '700' }, style]}>{children}</Text>
}

/** 바로 대기 표시. 동그라미를 오른쪽 일부만 보이게 잘라 물결을 만든다. */
function Waves({ size, tone }: { size: number; tone: string }) {
  return <View style={{ width: size, height: size }}>
    {[0.4, 0.7, 1].map(r => (
      <View key={r} style={{ position: 'absolute', left: size * (r - 0.4), top: size * (1 - r) / 2, width: size * 0.4, height: size * r, overflow: 'hidden' }}>
        <View style={{ position: 'absolute', right: size * 0.1, top: -size * r * 0.25, width: size * r * 1.5, height: size * r * 1.5, borderRadius: size * r, borderWidth: Math.max(1.5, size * 0.09), borderColor: tone }} />
      </View>
    ))}
  </View>
}

function Shape({ look: { shape, accents = [], ink }, w, h }: { look: CardLook; w: number; h: number }) {
  const cut = h * 0.3
  const at = (place: ViewStyle): ViewStyle => ({ position: 'absolute', ...place })
  if (shape === 'corner') return <>
    {[{ left: -cut, top: -cut }, { right: -cut, bottom: -cut }].map((place, i) => <View key={i} style={at({ ...place, width: cut * 2, height: cut * 2, backgroundColor: accents[0], transform: [{ rotate: '45deg' }] })} />)}
  </>
  if (shape === 'ribbon') return <>
    {accents.map((tone, i) => <View key={i} style={at({ left: -w * 0.1, top: h * (0.4 + i * 0.15), width: w * 1.2, height: h * 0.11, backgroundColor: tone, transform: [{ rotate: '-12deg' }] })} />)}
  </>
  if (shape === 'chip' || shape === 'tap') return <View style={at({ left: w * 0.1, top: h * 0.36, flexDirection: 'row', alignItems: 'center', gap: w * 0.06 })}>
    <View style={{ width: w * 0.17, height: w * 0.13, borderRadius: w * 0.025, backgroundColor: CHIP }} />
    {shape === 'tap' ? <Waves size={w * 0.16} tone={ink} /> : null}
  </View>
  return null
}

function Face({ look, width }: { look: CardLook; width: number }) {
  const { words, base, ink, shape } = look
  // 세로 카드는 가로 카드와 높이가 비슷하도록 줄인다
  const [w, h] = look.upright ? [width * 0.62, width * 0.62 * RATIO] : [width, width / RATIO]
  const ring = h * 0.84, room = shape === 'ring' ? ring : w
  const [main, ...rest] = words.center?.split('\n') ?? []
  const middle = main ? <>
    <Word size={fit(main, room * (shape === 'ring' ? 0.32 : 0.23), room * 0.82)} tone={ink}>{main}</Word>
    {rest.map(line => <Word key={line} size={fit(line, room * 0.15, room * 0.74)} tone={ink}>{line}</Word>)}
  </> : null
  const edge = w * 0.07, small = w * 0.095
  const corner = (text: string | undefined, place: ViewStyle) => text ? <View style={[st.word, place]}><Word size={fit(text, small, w * 0.84)} tone={ink}>{text}</Word></View> : null
  return (
    <View style={[st.face, { width: w, height: h, borderRadius: w * 0.06, backgroundColor: base }]}>
      <Shape look={look} w={w} h={h} />
      {shape === 'ring' ? <View style={[st.middle, { width: ring, height: ring, borderRadius: ring, ...(look.accents ? { backgroundColor: look.accents[0] } : { borderWidth: 2, borderColor: ink }) }]}>{middle}</View> : middle}
      {corner(words.topLeft, { left: edge, top: edge * 0.7 })}
      {corner(words.topRight, { right: edge, top: edge * 0.7 })}
      {corner(words.bottomLeft, { left: edge, bottom: edge * 0.7 })}
      {corner(words.bottomRight, { right: edge, bottom: edge * 0.7 })}
    </View>
  )
}

/** 지갑 앱에 카드가 떠 있는 휴대폰의 위쪽 절반. */
const Phone = ({ width, children }: { width: number; children: ReactNode }) => (
  <View style={{ width, height: width * 0.74, overflow: 'hidden', alignItems: 'center' }}>
    <View style={[st.phone, { width: width * 0.78, height: width * 1.4, borderRadius: width * 0.12, paddingTop: width * 0.13 }]}>
      <View style={[st.notch, { top: width * 0.045, width: width * 0.2, height: width * 0.04 }]} />
      {children}
      <View style={[st.line, { width: width * 0.3, marginTop: width * 0.05 }]} />
    </View>
  </View>
)

/**
 * 카드를 알아보게 하는 그림. 모습은 옆에 글로도 적으므로 화면 읽기 도구에는 숨긴다.
 * 실제 물건이라 오른쪽에서 왼쪽으로 읽는 언어에서도 뒤집지 않는다.
 */
export function CardPicture({ look, width, phone }: { look: CardLook; width: number; phone?: boolean }) {
  return (
    <View testID="card-picture" aria-hidden style={[st.picture, { width }]}>
      {phone ? <Phone width={width}><Face look={look} width={width * 0.64} /></Phone> : <Face look={look} width={width} />}
    </View>
  )
}

const st = StyleSheet.create({
  picture: { direction: 'ltr', alignItems: 'center', justifyContent: 'center' },
  face: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: color.line },
  word: { position: 'absolute' }, middle: { alignItems: 'center', justifyContent: 'center' },
  phone: { alignItems: 'center', backgroundColor: color.paper, borderWidth: 3, borderColor: color.ink },
  notch: { position: 'absolute', borderRadius: 10, backgroundColor: color.ink }, line: { height: 4, borderRadius: 2, backgroundColor: color.line },
})

import { View } from 'react-native'
import type { Guide } from '@guide/core/schema'
import { color, space } from '../theme.tsx'
import { Bullets, ExternalLink, Heading, LinkTo, s, Txt } from './kit.tsx'
import { StatusLine } from './StatusLine.tsx'

const NINETY = ['visa', 'declareIn', 'declareOut', 'customs', 'security', 'taxrefund', 'card']

export function GuideBody({ guide, children }: { guide: Guide; children?: React.ReactNode }) {
  const parts: [string, string[], boolean][] = guide.section === 'trouble'
    ? [['지금 할 일', guide.steps, true], ['찾아갈 곳', guide.need, false], ['알아 둘 점', guide.cautions, false]]
    : [['이럴 때', guide.situation, false], ['준비물', guide.need, false], ['이용 순서', guide.steps, true], ['주의할 점', guide.cautions, false]]
  return (
    <View style={s.gapL}>
      {parts.map(([title, items, numbered]) => (
        <View key={title} style={s.gapS}>
          <Heading level={3}>{title}</Heading>
          {items.length ? <Bullets items={items} numbered={numbered} /> : <Txt tone={color.muted}>따로 없음</Txt>}
        </View>
      ))}
      {guide.compare ? <Compare {...guide.compare} /> : null}
      {children}
      <View><Heading level={3}>{guide.section === 'trouble' ? '연락할 곳' : '이어서'}</Heading>
        {guide.links.map(l => <ExternalLink key={l.url + l.label} url={l.url}>{l.label}</ExternalLink>)}
        {guide.dialogueId ? <LinkTo to={`/dialogue?id=${guide.dialogueId}`}>필요한 문장 보기</LinkTo> : null}
      </View>
      <StatusLine item={guide} maxDays={NINETY.includes(guide.topic) ? 90 : 180} />
    </View>
  )
}

/** 좁은 화면에서 읽을 수 있게 표의 행마다 카드로 쌓는다. */
function Compare({ columns, rows }: NonNullable<Guide['compare']>) {
  return (
    <View style={s.gapS}>
      <Heading level={3}>비교</Heading>
      {rows.map(row => (
        <View key={row[0]} style={{ borderLeftWidth: 4, borderLeftColor: color.board, paddingLeft: space.m, gap: 2 }}>
          <Txt bold>{row[0]}</Txt>
          {row.slice(1).map((cell, i) => <Txt key={i}>{`${columns[i + 1]}: ${cell}`}</Txt>)}
        </View>
      ))}
    </View>
  )
}

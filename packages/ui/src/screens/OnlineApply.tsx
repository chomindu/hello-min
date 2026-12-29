import { View } from 'react-native'
import { onlineItems } from '@guide/core/prep'
import type { PrepItem } from '@guide/core/schema'
import { CountryPicker } from '../components/CountryPicker.tsx'
import { Card, Check, ExternalLink, Heading, Notice, s, Tag, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { StatusLine } from '../components/StatusLine.tsx'
import { useContent } from '../state/selection.tsx'
import { color } from '../theme.tsx'
import { FlowPicker, levelText, useTrip } from './Prep.tsx'

const COST = { free: '무료', paid: '유료', unknown: '확인 중' } as const

export function OnlineApply() {
  const { country, flow, setFlow, done, setDone } = useTrip()
  const { now, notYet } = onlineItems(useContent().prep, country.id, flow)
  const show = (id: string, title: string, items: PrepItem[]) => items.length ? (
    <View testID={id} style={s.gapM}>
      <Heading level={2}>{title}</Heading>
      {items.map(i => <Apply key={i.id} item={i} done={done.includes(i.id)} onDone={on => setDone(i.id, on)} />)}
    </View>
  ) : null
  return (
    <Page title="온라인으로 미리 신청">
      <CountryPicker label="갈 나라" />
      <FlowPicker flow={flow} onChange={setFlow} />
      <Notice>여권 번호 같은 개인정보는 공식 사이트에서만 입력하세요. 이 안내는 대신 신청하지 않습니다. 비슷한 이름의 가짜 사이트가 있으니 주소를 확인하세요.</Notice>
      {show('government', '정부 절차', now.filter(i => i.online!.sector === 'government'))}
      {show('private', '민간 예약', now.filter(i => i.online!.sector === 'private'))}
      {show('notyet', '아직 시작하지 않은 제도', notYet)}
      {now.length + notYet.length ? null : <Notice>온라인 신청 자료 확인 중</Notice>}
    </Page>
  )
}

function Apply({ item, done, onDone }: { item: PrepItem; done: boolean; onDone(on: boolean): void }) {
  const o = item.online!
  const open = o.available === 'now'
  const rows = [['대상', item.who ?? '모든 여행자'], ['하는 곳', o.operator], ['신청 시작', o.opens ?? '확인 중'], ['마감', o.deadline ?? '확인 중'], ['준비물', o.needs.join(', ') || '확인 중'],
    ['비용', COST[o.cost]], ['걸리는 시간', o.duration ?? '확인 중'], ['받는 것', o.result], ['못 했을 때', o.fallback]]
  return (
    <Card>
      <Heading level={3}>{item.title}</Heading>
      <Tag tone={item.level === 'required' ? color.stop : color.ink} bg={item.level === 'required' ? color.stopBg : color.floor}>{item.level === 'conditional' ? '해당하는 사람만' : levelText(item)}</Tag>
      {open ? null : <Txt bold>아직 신청할 수 없음</Txt>}
      <Txt>{item.how}</Txt>
      {rows.map(([k, v]) => <Txt key={k}>{`${k}: ${v}`}</Txt>)}
      {open && item.link ? <ExternalLink url={item.link.url}>{item.link.label}</ExternalLink> : null}
      {open ? <Check label={`${item.title} 끝냈어요`} checked={done} onChange={onDone} /> : null}
      <StatusLine item={item} maxDays={90} />
    </Card>
  )
}

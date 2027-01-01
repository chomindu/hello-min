import { useState } from 'react'
import { View } from 'react-native'
import { CARD_NEEDS, PAY_METHODS, recommendCards } from '@guide/core/cards'
import type { CardNeed } from '@guide/core/cards'
import type { TransitCard } from '@guide/core/schema'
import { CountryPicker } from '../components/CountryPicker.tsx'
import { HowTo } from '../components/HowTo.tsx'
import { Bullets, Card, Choices, ExternalLink, Heading, LinkTo, LocalText, localLang, Notice, s, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { StatusLine } from '../components/StatusLine.tsx'
import { useContent, useViewCountry } from '../state/selection.tsx'

type Phone = 'iphone' | 'android'
const PHONES = [{ id: 'iphone', label: '아이폰' }, { id: 'android', label: '안드로이드' }] as const
const SUPPORT = { yes: '사용할 수 있음', no: '사용할 수 없음', unknown: '확인 중' } as const
export const phoneText = (card: TransitCard, phone: Phone) => `${phone === 'iphone' ? '아이폰' : '안드로이드'}: ${SUPPORT[card.phone[phone]]}`

export function Cards() {
  const country = useViewCountry()
  const { cards } = useContent()
  const [need, setNeed] = useState<CardNeed>('multi')
  const [phone, setPhone] = useState<Phone | null>(null)
  const list = recommendCards(cards, country.id, need)
  const canCompare = list.some(c => c.status !== 'unverified' && (c.goodFor.length || c.phone.iphone !== 'unknown' || c.phone.android !== 'unknown'))
  return (
    <Page title="교통카드">
      <Heading level={2}>먼저 방법을 비교하세요</Heading>
      <Card><View testID="methods" style={s.gapM}>
        {PAY_METHODS.map(m => <View key={m.name}><Heading level={3}>{m.name}</Heading><Txt>{m.meaning}</Txt><Txt>{`맞는 사람: ${m.fit}`}</Txt></View>)}
      </View></Card>
      <Heading level={2}>{canCompare ? '나에게 맞는 카드 찾기' : '나라별 교통카드 안내'}</Heading>
      <CountryPicker />
      {canCompare ? <>
      <Choices<CardNeed> label="내 상황" options={[...CARD_NEEDS]} value={need} onChange={setNeed} />
      <Txt bold>내 휴대폰</Txt>
      <Choices<Phone> label="내 휴대폰" options={[...PHONES]} value={phone} onChange={setPhone} />
      </> : <Txt>카드별 사용 구간과 휴대폰 지원 여부는 확인 중입니다. 구매 전 이용할 노선과 충전·환불 조건을 확인하세요.</Txt>}
      <View testID="cards" style={s.gapM}>
        {list.map(c => (
          <View key={c.id} testID={`card-${c.id}`}><Card>
            <Heading level={3}>{c.nameKo}</Heading>
            <LocalText lang={localLang(c.countryId)} size={16}>{c.nameLocal}</LocalText>
            {c.status === 'unverified' ? <ExternalLink url={c.officialUrl}>{c.nameKo + ' 공식 안내'}</ExternalLink> : <>
            {c.goodFor.includes(need) ? <Txt bold>고른 상황에 맞는 카드</Txt> : null}
            {phone ? <Txt>{phoneText(c, phone)}</Txt> : null}
            <Txt>쓸 수 있는 곳</Txt><Bullets items={c.works} />
            <LinkTo to={`/cards/detail?id=${c.id}`} label={`${c.nameKo} 사고 쓰는 법 보기`}>사고 쓰는 법 보기</LinkTo>
            <StatusLine item={c} maxDays={90} absent="지금은 팔지 않음" />
            </>}
          </Card></View>
        ))}
        {list.length ? null : <Notice>교통카드 자료 확인 중</Notice>}
      </View>
      <HowTo topic="card" countryId={country.id} />
    </Page>
  )
}

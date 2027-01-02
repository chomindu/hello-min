import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { CARD_NEEDS, PAY_METHODS, recommendCards, soldAt } from '@guide/core/cards'
import type { CardNeed } from '@guide/core/cards'
import type { TransitCard } from '@guide/core/schema'
import { CardPicture } from '../components/CardPicture.tsx'
import { CountryPicker } from '../components/CountryPicker.tsx'
import { HowTo } from '../components/HowTo.tsx'
import { Bullets, Card, Choices, ExternalLink, Heading, LinkTo, LocalText, localLang, Notice, s, Tag, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { StatusLine } from '../components/StatusLine.tsx'
import { useContent, useOptionalSelection, useViewCountry } from '../state/selection.tsx'
import { color, space } from '../theme.tsx'

type Phone = 'iphone' | 'android'
const PHONES = [{ id: 'iphone', label: '아이폰' }, { id: 'android', label: '안드로이드' }] as const
const SUPPORT = { yes: '사용할 수 있음', no: '사용할 수 없음', unknown: '확인 중' } as const
/** 충전식 카드와 정기권은 휴대폰에 넣지 못해도 실물 카드로 쓸 수 있다. */
const PLASTIC_ONLY = '휴대폰에 넣을 수 없음(실물 카드는 쓸 수 있음)'
export const phoneText = (card: TransitCard, phone: Phone) =>
  `${phone === 'iphone' ? '아이폰' : '안드로이드'}: ${card.phone[phone] === 'no' && ['prepaid', 'pass'].includes(card.kind) ? PLASTIC_ONLY : SUPPORT[card.phone[phone]]}`

export function Cards() {
  const country = useViewCountry()
  const { cards } = useContent()
  const [need, setNeed] = useState<CardNeed>('multi')
  const [phone, setPhone] = useState<Phone | null>(null)
  // 다른 나라를 보는 중이면 고른 공항은 상관이 없다
  const selection = useOptionalSelection()
  const places = selection?.country.id === country.id ? selection.detail.facilities.filter(f => f.status === 'verified' || f.status === 'draft') : []
  const placeIds = places.map(f => f.id)
  const list = recommendCards(cards, country.id, need, placeIds)
  const fits = (c: TransitCard) => c.goodFor.includes(need) && !(need === 'phone' && phone && c.phone[phone] === 'no')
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
      {places.some(f => f.category === 'card') ? <LinkTo to="/facility?category=card">이 공항에서 교통카드 사는 곳</LinkTo> : null}
      <View testID="cards" style={s.gapM}>
        {list.map(c => (
          <View key={c.id} testID={`card-${c.id}`}><Card>
            <View style={st.top}>
              {c.looks ? <CardPicture look={c.looks[0]} width={96} phone={c.kind === 'mobile'} /> : null}
              <View style={st.name}>
                <Heading level={3}>{c.nameKo}</Heading>
                <LocalText lang={localLang(c.countryId)} size={16}>{c.nameLocal}</LocalText>
              </View>
            </View>
            {c.status === 'unverified' ? <ExternalLink url={c.officialUrl}>{c.nameKo + ' 공식 안내'}</ExternalLink> : <>
            {c.intro ? <Txt>{c.intro}</Txt> : null}
            {c.buy.upfront && !c.notApplicable?.includes('upfront') ? <Txt>{`처음 내는 돈: ${c.buy.upfront}`}</Txt> : null}
            {soldAt(c, placeIds) ? <Tag tone={color.open} bg="#E3F2E8">이 공항에서 팝니다</Tag> : null}
            {fits(c) ? <Txt bold>고른 상황에 맞는 카드</Txt> : null}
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

const st = StyleSheet.create({
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.m }, name: { flexGrow: 1, flexShrink: 1, flexBasis: 130, minWidth: 0 },
})

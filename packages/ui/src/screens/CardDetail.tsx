import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { phraseSet } from '@guide/core/phrases'
import type { CardLine, TransitCard } from '@guide/core/schema'
import { categoryPath } from '@guide/core/search'
import { mergeUnknown } from '@guide/core/status'
import { CardPicture } from '../components/CardPicture.tsx'
import { Bullets, Card, ExternalLink, Fold, Heading, LinkTo, LocalText, localLang, s, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { PhraseCard } from '../components/PhraseCard.tsx'
import { PlaceCard } from '../components/PlaceCard.tsx'
import { StatusLine } from '../components/StatusLine.tsx'
import { usePlatform } from '../platform.tsx'
import { useContent, useOptionalSelection } from '../state/selection.tsx'
import { color, space } from '../theme.tsx'
import { phoneText } from './Cards.tsx'

const Part = ({ title, children }: { title: string; children: ReactNode }) => <Card><Heading level={2}>{title}</Heading>{children}</Card>
/** 값이 없으면 빈칸 대신 확인 중이라고 적는다. */
const List = ({ title, items }: { title: string; items: string[] }) => (
  <View style={s.gapS}><Heading level={3}>{title}</Heading>{items.length ? <Bullets items={items} /> : <Txt>확인 중</Txt>}</View>
)
const Line = ({ name, value }: { name: string; value?: string }) => <Txt>{`${name}: ${value ?? '확인 중'}`}</Txt>
/** 공식 안내에서 읽은 순서와 방법. 아직 읽지 못한 카드에는 제목도 내지 않는다. */
const Steps = ({ title, items, numbered = true }: { title: string; items?: string[]; numbered?: boolean }) => (
  items?.length ? <View style={s.gapS}><Heading level={3}>{title}</Heading><Bullets items={items} numbered={numbered} /></View> : null
)
/** 직원에게 보여 줄 문장. 한국에서는 한국어로 말하면 되므로 내지 않는다. */
function Say({ title, phrase, card }: { title: string; phrase: string; card: TransitCard }) {
  const content = useContent()
  const languages = content.countries.find(x => x.id === card.countryId)?.languages.slice(0, 2) ?? []
  const set = card.countryId === 'KR' ? [] : phraseSet(content, phrase, languages)
  return set.length ? <Fold title={title}><PhraseCard set={set} /></Fold> : null
}

type Has = (line: CardLine) => boolean
/** 번호 순서에 앞서 보는 소개, 카드 모습, 가장 먼저 묻는 네 가지. */
function Summary({ card: c, has }: { card: TransitCard; has: Has }) {
  const refund = { yes: '돌려받을 수 있습니다', no: '돌려받을 수 없습니다', unknown: undefined }[c.refund.possible]
  const facts = [
    ['처음 내는 돈', has('upfront') && c.buy.upfront], ['사는 곳', c.buy.where[0]], ['충전', c.charge.where[0]], ['남은 돈', has('refund') && refund],
  ].filter((x): x is [string, string] => Boolean(x[1]))
  if (!c.intro) return null
  return (
    <Card style={s.gapM}>
      <Txt>{c.intro}</Txt>
      {c.looks?.map(look => (
        <View key={look.name} style={st.look}>
          <CardPicture look={look} width={120} phone={c.kind === 'mobile'} />
          <View style={st.lookText}><Txt bold>{look.name}</Txt><Txt size={15}>{look.note}</Txt></View>
        </View>
      ))}
      {c.looks ? <Txt size={14} tone={color.muted}>색과 글자만 따라 그린 그림입니다. 실제 사진은 공식 안내에서 보세요.</Txt> : null}
      <View testID="card-facts" style={st.facts}>
        {facts.map(([name, value]) => <View key={name} style={s.row}><Txt size={15} tone={color.muted} style={st.factName}>{name}</Txt><Txt bold style={s.flex}>{value}</Txt></View>)}
      </View>
    </Card>
  )
}

export function CardDetail() {
  const id = usePlatform().useRoute().params.id
  const content = useContent()
  const selection = useOptionalSelection()
  const detail = selection?.detail
  const c = content.cards.find(x => x.id === id)
  if (!c) return <Page title="없는 교통카드입니다"><LinkTo to="/cards">교통카드 전체 보기</LinkTo></Page>
  if (c.status === 'unverified') return <Page title={c.nameKo}>
    <LocalText lang={localLang(c.countryId)}>{c.nameLocal}</LocalText>
    <Card>
      <Txt>사용 구간과 구매 방법을 확인 중입니다. 이용할 노선과 휴대폰 지원 여부, 충전·환불 조건을 먼저 확인하세요.</Txt>
      <ExternalLink url={c.officialUrl}>공식 카드 안내</ExternalLink>
    </Card>
    <LinkTo to="/cards">교통카드 전체 보기</LinkTo>
  </Page>
  const places = detail?.facilities.filter(f => c.buy.facilityIds.includes(f.id)) ?? []
  const country = content.countries.find(x => x.id === c.countryId)
  const has: Has = line => !c.notApplicable?.includes(line)
  const here = selection?.country.id === c.countryId
  const stores = <LinkTo to={categoryPath('convenience')}>이 공항의 편의점 보기</LinkTo>
  return (
    <Page title={c.nameKo}>
      <LocalText lang={localLang(c.countryId)}>{c.nameLocal}</LocalText>
      <Summary card={c} has={has} />
      <Part title="1. 고르기">
        <List title="쓸 수 있는 곳" items={c.works} />
        <List title="쓸 수 없는 곳" items={c.notWorks} />
        <Txt>{phoneText(c, 'iphone')}</Txt><Txt>{phoneText(c, 'android')}</Txt>
        {c.phone.note ? <Txt>{c.phone.note}</Txt> : null}
      </Part>
      <Part title="2. 사기">
        <Line name="살 수 있는 사람" value={c.buy.who} />
        <List title="사는 곳" items={c.buy.where} />
        <Line name="결제" value={c.buy.payment.join(', ') || undefined} />
        {has('upfront') ? <Line name="처음 내는 돈" value={c.buy.upfront} /> : null}
        {has('usable') ? <Line name="바로 쓸 수 있는 돈" value={c.buy.usable} /> : null}
        {has('deposit') ? <Line name="보증금" value={c.buy.deposit} /> : null}
        <Steps title={c.kind === 'mobile' ? '만드는 순서' : has('upfront') ? '사는 순서' : '준비하는 순서'} items={c.buy.steps} />
        {c.kind === 'prepaid' ? <Say title="살 때 보여 줄 문장" phrase="card.buy" card={c} /> : null}
        {here && c.stores === 'buy' ? stores : null}
      </Part>
      {mergeUnknown(places, f => f.name).map(f => <PlaceCard key={f.id} item={f} name={f.name} maxDays={180} targetId={f.id} />)}
      <Part title="3. 충전하기">
        <List title="충전하는 곳" items={c.charge.where} />
        <Line name="결제" value={c.charge.payment.join(', ') || undefined} />
        {has('limits') ? <Line name="금액 한도" value={c.charge.limits} /> : null}
        <Steps title="충전하는 순서" items={c.charge.steps} />
        {c.kind === 'contactless' ? null : <Say title="충전할 때 보여 줄 문장" phrase="card.topup" card={c} />}
        {here && c.stores === 'charge' ? stores : null}
        {here && c.charge.steps ? <LinkTo to="/transit">공항에서 가는 교통편과 요금 보기</LinkTo> : null}
        <Steps title={c.kind === 'contactless' ? '쓴 돈 보기' : c.kind === 'pass' ? '쓴 기록 보기' : '남은 돈 보기'} items={c.balance} numbered={false} />
      </Part>
      <Part title="4. 타기">
        <List title="전철" items={c.ride.rail} />
        <List title="버스" items={c.ride.bus} />
        <Line name="갈아탈 때" value={c.ride.transfer} />
        <List title="표가 더 필요한 열차" items={c.ride.extraTicket} />
        <Txt>{c.ride.sharing}</Txt>
      </Part>
      {has('shop') ? <Part title="5. 가게에서 쓰기">
        {c.shop ? <Bullets items={c.shop} numbered /> : <Txt>카드 표시가 있는 가게에서 계산할 때 카드 이름을 말하고 단말기에 댑니다. 잔액이 부족하면 현금 등으로 나머지를 낼 수 있는지 점원에게 물어보세요.</Txt>}
      </Part> : null}
      <Part title={`${has('shop') ? 6 : 5}. 돌려받기`}>
        {has('refund') ? <Txt>{{ yes: '남은 돈을 돌려받을 수 있음', no: '돌려받을 수 없음', unknown: '돌려받을 수 있는지 확인 중' }[c.refund.possible]}</Txt> : null}
        {c.refund.possible === 'no' ? null : <><List title="돌려받는 곳" items={c.refund.where} /><Line name="수수료" value={c.refund.fee} /></>}
        {c.refund.note ? <Txt>{c.refund.note}</Txt> : null}
        <Steps title="돌려받는 순서" items={c.refund.steps} />
        {c.kind === 'prepaid' && c.refund.possible === 'yes' ? <Say title="돌려받을 때 보여 줄 문장" phrase="card.refund" card={c} /> : null}
        {has('expiry') ? <Line name="유효기간" value={c.expiry} /> : null}
        <Line name="어린이용" value={c.child} />
      </Part>
      <Part title="이럴 때는">
        {c.problems.map(p => (
          <Fold key={p.situation} title={p.situation}>
            <Bullets items={p.steps} numbered />
            {p.phraseId ? <PhraseCard set={phraseSet(content, p.phraseId, country?.languages.slice(0, 2) ?? [], country?.currency)} /> : null}
          </Fold>
        ))}
        {c.problems.length ? null : <Txt>확인 중</Txt>}
      </Part>
      <ExternalLink url={c.officialUrl}>공식 카드 안내</ExternalLink>
      <StatusLine item={c} maxDays={90} absent="지금은 팔지 않음" />
    </Page>
  )
}

const st = StyleSheet.create({
  // 글자를 크게 키우면 설명이 그림 아래로 내려간다
  look: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.m }, lookText: { flexGrow: 1, flexShrink: 1, flexBasis: 120, minWidth: 0 },
  facts: { gap: space.s, borderTopWidth: 1, borderTopColor: color.line, paddingTop: space.m }, factName: { width: 92 },
})

import type { ReactNode } from 'react'
import { View } from 'react-native'
import { phraseSet } from '@guide/core/phrases'
import { mergeUnknown } from '@guide/core/status'
import { Bullets, Card, ExternalLink, Fold, Heading, LinkTo, LocalText, localLang, s, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { PhraseCard } from '../components/PhraseCard.tsx'
import { PlaceCard } from '../components/PlaceCard.tsx'
import { StatusLine } from '../components/StatusLine.tsx'
import { usePlatform } from '../platform.tsx'
import { useContent, useOptionalSelection } from '../state/selection.tsx'
import { phoneText } from './Cards.tsx'

const Part = ({ title, children }: { title: string; children: ReactNode }) => <Card><Heading level={2}>{title}</Heading>{children}</Card>
/** 값이 없으면 빈칸 대신 확인 중이라고 적는다. */
const List = ({ title, items }: { title: string; items: string[] }) => (
  <View style={s.gapS}><Heading level={3}>{title}</Heading>{items.length ? <Bullets items={items} /> : <Txt>확인 중</Txt>}</View>
)
const Line = ({ name, value }: { name: string; value?: string }) => <Txt>{`${name}: ${value ?? '확인 중'}`}</Txt>

export function CardDetail() {
  const id = usePlatform().useRoute().params.id
  const content = useContent()
  const detail = useOptionalSelection()?.detail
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
  return (
    <Page title={c.nameKo}>
      <LocalText lang={localLang(c.countryId)}>{c.nameLocal}</LocalText>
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
        <Line name="처음 내는 돈" value={c.buy.upfront} />
        <Line name="바로 쓸 수 있는 돈" value={c.buy.usable} />
        <Line name="보증금" value={c.buy.deposit} />
      </Part>
      {mergeUnknown(places, f => f.name).map(f => <PlaceCard key={f.id} item={f} name={f.name} maxDays={180} targetId={f.id} />)}
      <Part title="3. 충전하기">
        <List title="충전하는 곳" items={c.charge.where} />
        <Line name="결제" value={c.charge.payment.join(', ') || undefined} />
        <Line name="금액 한도" value={c.charge.limits} />
      </Part>
      <Part title="4. 타기">
        <List title="전철" items={c.ride.rail} />
        <List title="버스" items={c.ride.bus} />
        <Line name="갈아탈 때" value={c.ride.transfer} />
        <List title="표가 더 필요한 열차" items={c.ride.extraTicket} />
        <Txt>{c.ride.sharing}</Txt>
      </Part>
      <Part title="5. 가게에서 쓰기"><Txt>카드 표시가 있는 가게에서 계산할 때 카드 이름을 말하고 단말기에 댑니다. 잔액이 부족하면 현금 등으로 나머지를 낼 수 있는지 점원에게 물어보세요.</Txt></Part>
      <Part title="6. 돌려받기">
        <Txt>{{ yes: '남은 돈을 돌려받을 수 있음', no: '돌려받을 수 없음', unknown: '돌려받을 수 있는지 확인 중' }[c.refund.possible]}</Txt>
        {c.refund.possible === 'no' ? null : <><List title="돌려받는 곳" items={c.refund.where} /><Line name="수수료" value={c.refund.fee} /></>}
        {c.refund.note ? <Txt>{c.refund.note}</Txt> : null}
        <Line name="유효기간" value={c.expiry} />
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

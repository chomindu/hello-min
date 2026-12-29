import { View } from 'react-native'
import { sortNearest } from '@guide/core/directions'
import { CATEGORIES } from '@guide/core/schema'
import type { CategoryId } from '@guide/core/schema'
import { categoryPath } from '@guide/core/search'
import { isOpen } from '@guide/core/time'
import { HowTo } from '../components/HowTo.tsx'
import { Card, ExternalLink, Heading, LinkTo, Notice, s, Tag, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { PlaceCard } from '../components/PlaceCard.tsx'
import { usePlatform } from '../platform.tsx'
import { useNow, useSelection } from '../state/selection.tsx'
import { color } from '../theme.tsx'
import { ExitPicker } from './Home.tsx'

export function useNearest(category: CategoryId) {
  const { detail, terminal, exit } = useSelection()
  return sortNearest(detail.facilities.filter(f => f.terminalId === terminal.id && f.category === category), detail.directions, exit)
}

export const DirectionBase = () => <Txt size={14} tone={color.muted}>화살표는 입국장 출구를 등지고 로비를 바라본 방향입니다.</Txt>

/** 등록된 시설이 없을 때: 없음으로 확인됐는지, 아직 모르는지 구분한다. */
export function NoPlace({ category }: { category: CategoryId }) {
  const { terminal, airport } = useSelection()
  if (terminal.survey[category] === 'absent') return <Card><Txt bold>이 터미널에는 없음</Txt></Card>
  return <Card><Tag tone={color.warn} bg={color.warnBg}>확인 중</Tag><Txt>이 시설의 위치는 아직 확인하지 못했습니다.</Txt>
    <ExternalLink url={airport.siteUrl}>공항 공식 사이트에서 확인</ExternalLink><LinkTo to="/info">가까운 안내소 보기</LinkTo></Card>
}

export function Facility() {
  const id = usePlatform().useRoute().params.category
  const category = CATEGORIES.find(c => c.id === id)
  if (!category) return <Page title="없는 분류입니다"><LinkTo to="/facilities">전체 시설 보기</LinkTo></Page>
  return <CategoryPage id={category.id} label={category.label} />
}

function CategoryPage({ id, label }: { id: CategoryId; label: string }) {
  const places = useNearest(id)
  return (
    <Page title={label}>
      <ExitPicker />
      <DirectionBase />
      <View testID="places" style={s.gapM}>
        {places.length ? places.map(f => <PlaceCard key={f.id} item={f} name={f.name} maxDays={180} targetId={f.id} />) : <NoPlace category={id} />}
      </View>
      {id === 'pharmacy' ? <PharmacyHelp /> : null}
      <HowTo topic={id} />
    </Page>
  )
}

function PharmacyHelp() {
  const { airport } = useSelection()
  const now = useNow()
  const pharmacies = useNearest('pharmacy')
  const clinics = useNearest('clinic')
  const shops = useNearest('shop').filter(f => /의약품/.test(f.name + (f.description ?? '')))
  const open = pharmacies.map(f => isOpen(f.hours, now, airport.timeZone))
  const allClosed = open.length > 0 && open.every(o => o === false)
  return (
    <View style={s.gapM}>
      {open.includes(true) ? null : <>
        <Notice>{allClosed ? '지금 문 연 약국이 없습니다' : '문 연 약국을 확인하지 못했습니다. 아래 병원이나 안내소에 먼저 물어보세요.'}</Notice>
        {[...clinics, ...shops].map(f => <PlaceCard key={f.id} item={f} name={f.name} maxDays={180} targetId={f.id} helpLink={false} />)}
        <LinkTo to="/info">안내소에 물어보기</LinkTo>
      </>}
      <Card>
        <Heading level={2}>몸이 아플 때</Heading>
        <LinkTo to="/phrases?situation=emergency">증상을 말하는 문장</LinkTo>
        <LinkTo to="/prep?topic=emergency">긴급 연락처</LinkTo>
        <LinkTo to="/use/security">가져온 약의 반입 규정 확인</LinkTo>
      </Card>
    </View>
  )
}

export function Facilities() {
  const { detail, terminal } = useSelection()
  const groups = [...new Set(CATEGORIES.map(c => c.group))]
  const state = (id: CategoryId) => {
    const survey = terminal.survey[id]
    const known = detail.facilities.filter(f => f.terminalId === terminal.id && f.category === id).map(f => f.status)
    if (known.some(x => x !== 'unverified' && x !== 'absent')) return '있음'
    if (survey === 'present' && !known.length) return '있음'
    return survey === 'absent' || known.includes('absent') ? '없음' : '확인 중'
  }
  const { Link } = usePlatform()
  return (
    <Page title="전체 시설">
      {groups.map(g => (
        <Card key={g}>
          <Heading level={2}>{g}</Heading>
          {CATEGORIES.filter(c => c.group === g).map(c => {
            const now = state(c.id)
            return (
              <Link key={c.id} to={categoryPath(c.id)}>
                <View style={[s.fold, { justifyContent: 'space-between' }]}><Txt bold tone={color.link} style={s.flex}>{c.label}</Txt>
                  <Tag tone={now === '있음' ? color.open : now === '없음' ? color.muted : color.warn} bg={now === '확인 중' ? color.warnBg : color.floor}>{now}</Tag></View>
              </Link>
            )
          })}
        </Card>
      ))}
    </Page>
  )
}

import { mergeUnknown } from '@guide/core/status'
import { routesTo } from '@guide/core/transit'
import { Card, Heading, LinkTo, Notice, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { PlaceCard } from '../components/PlaceCard.tsx'
import { useContent, useSelection } from '../state/selection.tsx'
import { RouteCard } from './Transit.tsx'

/** 갈아탈 때 서로 오가는 공항과, 노선 자료에서 그 공항을 찾는 이름 */
const NEARBY: Record<string, { id: string; find: string }[]> = {
  HND: [{ id: 'NRT', find: '나리타공항' }], NRT: [{ id: 'HND', find: '하네다공항' }],
  GMP: [{ id: 'ICN', find: '인천공항' }], ICN: [{ id: 'GMP', find: '김포공항' }], KIX: [{ id: 'ITM', find: '이타미' }, { id: 'UKB', find: '고베공항' }],
}

export function Move() {
  const { airport, detail, terminal } = useSelection()
  const { airports } = useContent()
  const shuttles = detail.facilities.filter(f => f.category === 'shuttle' && f.status !== 'absent')
    .sort((a, b) => Number(b.terminalId === terminal.id) - Number(a.terminalId === terminal.id))
  const others = (NEARBY[airport.id] ?? []).map(n => ({ airport: airports.find(a => a.id === n.id), routes: routesTo(detail.routes, n.find).map(w => w.route) }))
  return (
    <Page title="터미널·공항 이동">
      <Notice>항공사마다 터미널이 다릅니다. 움직이기 전에 항공권에 적힌 터미널을 확인하세요.</Notice>
      <LinkTo to="/airlines">내 항공사 터미널 찾기</LinkTo>
      {detail.terminals.length > 1 ? <>
        <Heading level={2}>다른 터미널로</Heading>
        {mergeUnknown(shuttles, f => f.name).map(f => <PlaceCard key={f.id} item={f} name={f.name} maxDays={180} targetId={f.id} />)}
        {shuttles.length ? null : <Card><Txt>터미널 사이 셔틀을 아직 확인하지 못했습니다.</Txt><LinkTo to="/info">안내소에 물어보기</LinkTo></Card>}
      </> : null}
      {others.map(o => o.airport ? <Card key={o.airport.id} style={{ backgroundColor: 'transparent', padding: 0 }}>
        <Heading level={2}>{`${o.airport.nameKo}으로`}</Heading>
        {o.routes.map(r => <RouteCard key={r.id} route={r} />)}
        {o.routes.length ? null : <Notice>바로 가는 노선을 아직 확인하지 못했습니다.</Notice>}
      </Card> : null)}
      <Card>
        <Heading level={2}>갈아탈 때</Heading>
        <LinkTo to="/use?topic=transfer">환승하는 순서</LinkTo>
        <LinkTo to="/trouble?topic=connection">갈아탈 비행기를 놓쳤을 때</LinkTo>
      </Card>
    </Page>
  )
}

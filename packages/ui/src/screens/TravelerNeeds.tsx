import { CATEGORIES, type CategoryId } from '@guide/core/schema'
import { categoryPath } from '@guide/core/search'
import { Btn, Check, Fold, LinkTo, Notice, Txt } from '../components/kit.tsx'
import { useGuideState, type Selection } from '../state/selection.tsx'
import type { JourneyAnswers, stages } from '../journey.ts'

const options = [
  ['first', '첫 해외여행이에요'], ['family', '아이와 함께 이동해요'],
  ['access', '계단을 피하거나 이동 지원이 필요해요'], ['bags', '큰 짐이 있어요'],
  ['night', '심야·새벽에 이동해요'],
] as const

export function TravelerNeeds({ stage, answers, update, local }: {
  stage: typeof stages[number][0]; answers: JourneyAnswers
  update(change: JourneyAnswers): void; local: Selection | null
}) {
  const state = useGuideState()
  const needs = state.answers.travelers?.needs ?? []
  const change = (value: typeof needs) => state.updateAnswers('travelers', { needs: value })
  const count = needs.length + Number(!!answers.urgent)
  const prepare = stage === 'prepare'
  const departing = stage === 'departure' || stage === 'return'
  const arriving = stage === 'arrival' || stage === 'home'
  const blocked = arriving && (answers.purpose !== 'enter' || answers.claim === 'problem')
  const categories: CategoryId[] = []
  if (needs.includes('family')) categories.push('nursing', 'stroller', 'toilet')
  if (needs.includes('access')) categories.push('access', 'elevator')
  if (needs.includes('bags')) categories.push('oversize', 'cart')
  if (needs.includes('night')) categories.push('hotel', 'taxi')
  const facilities = local && !blocked ? CATEGORIES.filter(c => categories.includes(c.id) &&
    local.detail.facilities.some(f => f.category === c.id && f.terminalId === local.terminal.id && f.status === 'verified')) : []
  return <Fold boxed title={'내 상황에 맞는 안내' + (count ? ' · ' + count + '개 선택' : '')} open={count > 0}>
    <Txt>여러 개를 고를 수 있어요. 선택은 여행 단계를 이동해도 이어지고 기기에 저장하지 않습니다.</Txt>
    {options.map(([id, label]) => <Check key={id} label={label} checked={needs.includes(id)}
      onChange={on => change(on ? [...needs, id] : needs.filter(x => x !== id))} />)}
    <Check label="시간이 촉박해요" checked={!!answers.urgent} onChange={urgent => update({ urgent })} />
    <Txt size={15}>시간이 촉박하다는 선택은 이번 단계에만 적용됩니다.</Txt>
    {answers.urgent ? <Notice>{prepare || departing
      ? '항공사에 마감 시각과 지금 수속 가능한지 먼저 물어보세요. 탑승권이 있다면 전광판에서 편명과 탑승구 변경을 확인하세요.'
      : stage === 'city' ? '표를 사기 전에 다음 편 출발 시각과 승차 위치를 확인하세요. 걸리는 시간에 대기와 환승도 포함하세요.'
      : '연결편이나 예약한 차가 임박했다면 현재 위치에서 직원에게 예약 내역을 보여 주고 도움을 요청하세요.'}</Notice> : null}
    {blocked && count ? <Notice>{answers.claim === 'problem'
      ? '짐 문제를 접수하기 전에는 수하물 구역을 나가지 말고 직원에게 도움을 요청하세요.'
      : '입국과 환승 중 어느 절차가 필요한지 확인하기 전에는 로비로 나가지 마세요.'}</Notice> : null}
    {needs.includes('first') ? <Txt>{prepare ? '항공권에서 출발 공항 코드와 터미널을 찾아두세요. 가는 편과 오는 편을 따로 확인하세요.'
      : departing ? '체크인 카운터는 탑승권을 받고 짐을 맡기는 곳이고, 탑승구는 비행기에 타는 곳입니다. 전광판에서 편명으로 찾으세요.'
      : arriving ? '먼저 다음 비행기가 있는지 확인하세요. 입국과 환승은 따라갈 표지가 다릅니다.'
      : '숙소 주소와 가장 가까운 역 이름을 현지어로 준비하고 표를 사기 전에 하차 지점을 확인하세요.'}</Txt> : null}
    {needs.includes('family') ? <Txt>{prepare || departing
      ? '유아차를 어디까지 가져갈 수 있는지, 맡긴 뒤 어디서 돌려받는지 항공사에 확인하세요.'
      : arriving ? '유아차를 돌려받는 위치를 승무원에게 확인하세요. 아이와 떨어졌을 때 만날 곳을 정하세요.'
      : '유아차를 접어야 하는지와 셔틀 승하차 시 도움을 받을 수 있는지 확인하세요.'}</Txt> : null}
    {needs.includes('access') ? <Txt>{prepare
      ? '항공사에 이동 지원 신청 기한과 만날 장소, 도착 후 지원 범위를 문의하세요.'
      : '계단 없는 경로가 확인되지 않았습니다. 직원에게 엘리베이터 위치와 목적지까지 휠체어나 유아차로 이동 가능한 길을 물어보세요.'}</Txt> : null}
    {needs.includes('bags') ? <Txt>{prepare ? '항공사에 짐의 크기와 무게를 알려 사전 예약과 추가 요금 여부를 확인하세요.'
      : departing ? '항공사 카운터에서 대형 수하물 접수 위치와 마감 시각을 확인하고 짐표를 보관하세요.'
      : arriving ? '대형 짐 수취 위치가 일반 벨트와 다를 수 있습니다. 짐표를 직원에게 보여 주세요.'
      : '짐칸 사용 조건과 추가 요금을 확인하고, 짐을 들고 갈아타는 횟수를 비교하세요.'}</Txt> : null}
    {needs.includes('night') && !blocked ? <>
      <Txt>{prepare || departing ? '공항행 첫차와 심야 교통편을 확인하세요. 자정을 넘기면 항공권 날짜와 숙소 출발 날짜가 다를 수 있습니다.'
        : '짐을 찾고 로비로 나올 시각을 기준으로 막차와 환승할 노선의 마지막 편을 함께 확인하세요.'}</Txt>
      {local && !departing ? <LinkTo to="/arrive">막차와 대체편 확인</LinkTo> : null}
    </> : null}
    {local && !blocked && categories.length ? <>
      {facilities.length ? <Txt bold>시설별 이용 구역을 먼저 확인하세요.</Txt> : null}
      {facilities.map(c => <LinkTo key={c.id} to={categoryPath(c.id, local.terminal.id)}>{c.label}</LinkTo>)}
      <LinkTo to="/info">확인되지 않은 시설은 안내소에 문의</LinkTo>
    </> : null}
    {count ? <Btn onPress={() => { change([]); update({ urgent: false }) }}>상황 선택 초기화</Btn> : null}
  </Fold>
}

import { categoryPath } from '@guide/core/search'
import { DepartureBoard } from '../components/DepartureBoard.tsx'
import type { Country } from '@guide/core/schema'
import { CarryLink } from '../components/TravelLinks.tsx'
import type { JourneyAnswers } from '../journey.ts'
import { Btn, Card, Choices, Heading, LinkTo, Notice, Txt } from '../components/kit.tsx'

type Props = {
  terminal?: string
  countryKnown: boolean
  answers: JourneyAnswers
  update(change: JourneyAnswers): void
}

export function DepartureSteps({ terminal, countryKnown, country, answers, update, airline }: Props & { airline?: string; country: Country['id'] | null }) {
  const { pass, drop, gate } = answers
  const query = airline?.trim()
  return <>
    <Heading level={2}>1. 탑승권과 맡길 짐 확인</Heading>
    <Card>
      <Txt bold>탑승권을 받으셨나요?</Txt>
      <Choices label="탑승권" options={[{ id: 'ready', label: '탑승권 있어요' }, { id: 'needed', label: '체크인 전이에요' }]}
        value={pass ?? null} onChange={pass => update({ pass })} />
      {pass === 'needed' ? <>
        <Txt>항공권의 실제 운항사와 편명을 전광판에서 찾으세요. 좌석을 정하고 탑승권을 받으세요. 기기에서 수속이 안 되면 운항사 카운터에 문의하세요.</Txt>
        {terminal ? <LinkTo to={categoryPath('selfcheckin', terminal)}>셀프 체크인 기기</LinkTo> : null}
      </> : pass === 'ready' ? <Txt>탑승권이 있어도 항공사 안내에서 별도 서류 확인이 필요한지 살펴보세요.</Txt>
        : <Txt>예약 확인서와 탑승권은 달라요. 공동운항편은 실제 운항사의 안내를 확인하세요.</Txt>}
      {terminal ? <>
        <DepartureBoard />
        <LinkTo to={query ? '/airlines?q=' + encodeURIComponent(query) : '/airlines'}>체크인 카운터 찾기</LinkTo>
      </> : null}
    </Card>
    <Card>
      <Txt bold>항공사에 맡길 짐이 있나요?</Txt>
      <Choices label="위탁 수하물" options={[{ id: 'yes', label: '부칠 짐 있어요' }, { id: 'no', label: '부칠 짐 없어요' }, { id: 'done', label: '이미 부쳤어요' }]}
        value={drop ?? null} onChange={drop => update({ drop })} />
      {drop === 'yes' ? <>
        <Txt>여권과 여행 서류를 꺼내고 짐의 무게와 위탁 제한 물품을 확인하세요. 항공사 카운터나 이용 가능한 수하물 위탁 기기에 짐을 맡기세요.</Txt>
        {terminal ? <>
          <LinkTo to={categoryPath('bagdrop', terminal)}>수하물 위탁 장소</LinkTo>
          <LinkTo to={categoryPath('oversize', terminal)}>대형·특수 수하물 접수</LinkTo>
        </> : null}
      </> : null}
      {drop === 'yes' || drop === 'done' ? <Txt>짐표의 최종 목적지를 확인하고 짐을 찾을 때까지 보관하세요.</Txt>
        : <Txt>보안검색 전에 기내에 가져갈 물건과 허용량을 확인하세요.</Txt>}
      {country ? <CarryLink from={country} /> : null}
    </Card>
    <Heading level={2}>2. 보안검색과 출국심사</Heading>
    <Card>
      <Txt>여권과 탑승권을 챙기세요. 출국장 입구 번호와 비행기 탑승구 번호는 다릅니다. 검색대를 지난 뒤 가방과 소지품을 모두 챙기세요.</Txt>
      <Txt>현장 표지를 따라 출국심사대로 이동하세요. 자동 심사를 이용할 수 없으면 직원에게 대면 심사 위치를 물어보세요.</Txt>
      {countryKnown ? <><LinkTo to="/use/security">보안검색 받는 방법</LinkTo><LinkTo to="/use?topic=departure">출국 순서</LinkTo><LinkTo to="/use?topic=declareOut">출국 신고 대상 확인</LinkTo></> : null}
    </Card>
    <Heading level={2}>3. 탑승구로 이동</Heading>
    <Card>
      <Txt bold>전광판에서 탑승구를 확인하셨나요?</Txt>
      <Choices label="탑승구 상태" options={[{ id: 'known', label: '번호를 알아요' }, { id: 'pending', label: '아직 몰라요' }, { id: 'changed', label: '탑승구가 바뀌었어요' }]}
        value={gate ?? null} onChange={gate => update({ gate })} />
      {gate === 'changed' ? <Notice role="status">이전 안내를 따라가지 말고 전광판에서 편명과 새 탑승구를 다시 확인하세요. 시간이 촉박하면 직원에게 탑승권을 보여 주세요.</Notice>
        : gate === 'known' ? <Txt>탑승동과 층을 확인하세요. 트램이나 셔틀을 타기 전에 행선지와 돌아올 수 있는지 확인하세요.</Txt>
        : <Txt>편명과 목적지로 전광판을 확인하세요. 아직 번호가 없으면 안내가 나올 때까지 전광판을 볼 수 있는 곳에서 기다리세요.</Txt>}
      <Txt>탑승 마감과 출발 시각은 다릅니다. 면세품을 수령하거나 식사하기 전에 탑승구까지 갈 시간을 먼저 확인하세요.</Txt>
      {terminal ? <>
        {gate === 'changed' ? <LinkTo to="/trouble?issue=gate">새 탑승구로 경로 다시 찾기</LinkTo>
          : <LinkTo to="/gates">탑승구 위치 찾기</LinkTo>}
        <LinkTo to="/facilities?mode=area&area=airside">출국심사 후 시설 찾기</LinkTo>
      </> : null}
      <LinkTo to="/trouble?topic=delay">항공편이 바뀌었어요</LinkTo>
      <LinkTo to="/trouble?topic=missed">비행기를 놓쳤어요</LinkTo>
    </Card>
  </>
}

export function ArrivalSteps({ terminal, countryKnown, answers, update, home }: Props & { home: boolean }) {
  const { purpose, claim } = answers
  const connecting = purpose === 'transfer' || purpose === 'unsure'
  return <>
    <Heading level={2}>1. 입국과 환승 구분</Heading>
    <Card>
      <Txt bold>여기서 다른 비행기를 타시나요?</Txt>
      <Choices label="도착 후 일정" options={[{ id: 'enter', label: '입국해요' }, { id: 'transfer', label: '환승해요' }, { id: 'unsure', label: '잘 모르겠어요' }]}
        value={purpose ?? null} onChange={purpose => update({ purpose })} />
      {connecting ? <>
        <Notice role="status">입국장으로 이동하기 전에 다음 항공권의 공항 코드와 터미널, 짐표의 최종 목적지를 확인하세요.</Notice>
        <Txt>다른 공항으로 가거나 항공권을 따로 샀다면 짐을 다시 맡겨야 하는지와 입국 절차가 필요한지 환승 직원에게 물어보세요.</Txt>
        <Txt bold>Do I need to go through immigration and check my bags in again?</Txt>
        <Txt>입국심사를 받고 짐을 다시 부쳐야 하나요?</Txt>
        {terminal ? <>
          <LinkTo to={categoryPath('transfer', terminal)}>환승 안내소 찾기</LinkTo>
          <LinkTo to="/move">터미널·공항 이동</LinkTo>
        </> : null}
        <LinkTo to="/trouble?topic=connection">연결편을 놓쳤어요</LinkTo>
        <Txt>입국이 필요하다고 확인했다면 위에서 ‘입국해요’를 선택하세요.</Txt>
      </> : <Txt>입국하는 경우 검역과 입국심사 표지를 따라가세요. 여권과 필요한 신고 내역을 준비하고 자동 심사가 되지 않으면 직원에게 문의하세요.</Txt>}
      {countryKnown && purpose !== 'enter' ? <LinkTo to="/use?topic=transfer">환승 안내</LinkTo> : null}
      {countryKnown && !connecting ? <LinkTo to="/use?topic=arrival">입국 순서</LinkTo> : null}
    </Card>
    {!connecting ? <>
      <Heading level={2}>2. 수하물 찾기</Heading>
      <Card>
        <Txt bold>맡긴 짐이 있나요?</Txt>
        <Choices label="수하물 수령" options={[{ id: 'waiting', label: '짐을 기다려요' }, { id: 'none', label: '맡긴 짐 없어요' }, { id: 'done', label: '짐을 찾았어요' }, { id: 'problem', label: '짐이 없거나 파손됐어요' }]}
          value={claim ?? null} onChange={claim => update({ claim })} />
        {claim === 'problem' ? <>
          <Notice role="status">로비로 나가기 전에 항공사 수하물 창구에서 접수하세요. 짐표와 탑승권을 보여 주고 접수번호를 보관하세요.</Notice>
          {terminal ? <LinkTo to={categoryPath('lostbag', terminal)}>분실 수하물 창구</LinkTo> : null}
        </> : claim === 'none' ? <Txt>수하물 수취대에 들르지 않고 신고 절차를 확인하세요.</Txt>
          : claim === 'reported' ? <Txt role="status">접수를 마쳤습니다. 접수번호와 항공사 연락처를 보관하세요.</Txt>
          : claim === 'done' ? <Txt>내 짐표와 가방의 번호가 같은지, 파손된 곳이 없는지 확인하세요.</Txt>
          : <Txt>출발지와 편명으로 수하물 수취대를 찾으세요. 대형 짐은 별도 수령 장소도 확인하세요.</Txt>}
        {terminal ? <LinkTo to="/facilities?mode=area&area=arrival">입국 로비로 나오기 전 시설 찾기</LinkTo> : null}
        {claim !== 'none' && claim !== 'reported' ? <LinkTo to="/trouble?topic=baggage">짐이 안 나와요</LinkTo> : null}
        {claim === 'problem' ? <Btn onPress={() => update({ claim: 'reported' })}>접수를 마쳤어요</Btn> : null}
      </Card>
      {claim !== 'problem' ? <>
        <Heading level={2}>3. 세관과 도착 로비</Heading>
        <Card>
          <Txt>신고할 물품이 있는지 확인하고 세관 안내를 따르세요. 로비에 나오면 터미널과 층, 출구 번호를 확인하세요.</Txt>
          {countryKnown ? <LinkTo to="/use?topic=declareIn">입국 신고 확인</LinkTo> : null}
          {terminal ? <>
            <LinkTo to="/arrive">도착 계획</LinkTo>
            <LinkTo to="/facilities?mode=area&area=public">도착 로비 시설 찾기</LinkTo>
            {home ? <LinkTo to="/transit">귀가 교통편</LinkTo> : null}
          </> : null}
        </Card>
      </> : null}
    </> : null}
  </>
}

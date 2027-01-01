import { useEffect, useState } from 'react'
import { savedTransit, type SavedTransit, type Slot, type Choice } from '@guide/core/savedTransit'
import { localDate } from '@guide/core/time'
import { shownStatus } from '@guide/core/status'
import { Btn, Card, LinkTo, Notice, Txt } from '../components/kit.tsx'
import { StatusLine } from '../components/StatusLine.tsx'
import { usePlatform } from '../platform.tsx'
import { useNow, useSelection } from '../state/selection.tsx'

const slots = ['primary', 'backup'] as const
const labels = { primary: '주 교통편', backup: '대체편' }

export function useSavedTransit() {
  const { airport, terminal } = useSelection()
  const platform = usePlatform()
  const storage = platform.planStorage ?? platform.storage
  const key = `airport-guide:transit:${airport.id}:${terminal.id}`
  const today = localDate(useNow(), airport.timeZone)
  const [saved, setSaved] = useState<SavedTransit>({})
  const [busy, setBusy] = useState(true)
  const [message, setMessage] = useState('')
  useEffect(() => {
    let active = true
    async function load() {
      try {
        const raw = await storage.get(key)
        if (active) setSaved(raw ? savedTransit.parse(JSON.parse(raw)) : {})
      } catch {
        if (active) setMessage('저장한 교통편을 읽지 못했습니다. 다시 저장하면 기존 기록이 바뀝니다.')
      } finally {
        if (active) setBusy(false)
      }
    }
    void load()
    return () => { active = false }
  }, [storage, key])

  async function update(slot: Slot, choice?: Choice) {
    if (busy) return
    const next = { ...saved }
    if (choice) next[slot] = { ...choice, date: today }
    else delete next[slot]
    setBusy(true)
    try {
      await storage.set(key, next.primary || next.backup ? JSON.stringify(next) : '')
      setSaved(next)
      setMessage(choice ? `${labels[slot]} 저장 완료` : '교통편을 삭제했습니다.')
    } catch {
      setMessage(choice ? '교통편을 저장하지 못했습니다.' : '교통편을 삭제하지 못했습니다.')
    } finally {
      setBusy(false)
    }
  }
  return { saved, busy, message, update }
}

type Plans = ReturnType<typeof useSavedTransit>

export function SaveButtons({ plans, choice }: { plans: Plans; choice: Choice }) {
  if (plans.busy) return null
  const match = slots.find(slot => {
    const item = plans.saved[slot]
    return item && item.route === choice.route && item.service === choice.service && item.stop === choice.stop
  })
  if (match) return <Txt bold>{`${labels[match]} 저장됨`}</Txt>
  return <>{slots.map(slot =>
    <Btn key={slot} onPress={() => plans.update(slot, choice)}>
      {plans.saved[slot] ? labels[slot] + ' 교체' : labels[slot] + '으로 저장'}
    </Btn>)}</>
}

export function SavedPanel({ plans }: { plans: Plans }) {
  const { detail, terminal, airport } = useSelection()
  const online = usePlatform().useOnline()
  const today = localDate(useNow(), airport.timeZone)
  return <>
    {plans.message ? <Txt role="status">{plans.message}</Txt> : null}
    {plans.saved.primary || plans.saved.backup ? <Card>
      <Txt bold>{`저장한 교통편 · ${airport.nameKo} ${terminal.name}`}</Txt>
      {!online ? <Notice>오프라인에서는 운행 변경을 알 수 없습니다. 현장 전광판이나 안내소에서 확인하세요.</Notice> : null}
      {slots.map(slot => {
        const item = plans.saved[slot]
        if (!item) return null
        const route = detail.routes.find(r => r.id === item.route && r.status === 'verified')
        const service = route?.services.find(s => s.id === item.service)
        const stop = route?.stops.find(s => !s.terminalId && s.nameKo === item.stop && s.serves.includes(item.service))
        const boarding = route?.boardings.find(b => b.terminalId === terminal.id && b.status === 'verified')
        return <Card key={slot}>
          {route && service && stop && boarding ? <>
            <Txt bold>{`${labels[slot]} · ${[route.name, route.number && route.number + '번', route.services.length > 1 && service.name].filter(Boolean).join(' ')} → ${stop.nameKo}`}</Txt>
            {shownStatus(boarding, 90, today) === 'stale' ?
              <Notice>위치 정보가 오래됐습니다. 승차 위치를 현장 표지판에서 다시 확인하세요.</Notice> : null}
            <Txt>{[boarding.floor, boarding.platform, boarding.description].filter(Boolean).join(' ') || '승차 위치를 현장에서 확인하세요.'}</Txt>
            <LinkTo to={`/transit/route?id=${encodeURIComponent(route.id)}`}>{labels[slot] + ' 정류장과 시간표 확인'}</LinkTo>
            <StatusLine item={route} maxDays={90} />
          </> : <Notice>{labels[slot] + '을 현재 자료에서 확인할 수 없습니다. 노선과 승차 위치를 다시 확인하세요.'}</Notice>}
          <Txt>{'저장일 ' + item.date}</Txt>
          {!plans.busy ? <Btn onPress={() => plans.update(slot)}>{labels[slot] + ' 삭제'}</Btn> : null}
        </Card>
      })}
      <Txt>도착이 늦어지면 매표 전에 막차와 대체편 운행 여부를 다시 확인하세요.</Txt>
      <LinkTo to="/trouble?topic=lasttrain">막차를 놓쳤을 때</LinkTo>
      <LinkTo to="/trouble?topic=delay">항공편 지연·변경 대처</LinkTo>
      <LinkTo to="/prep/checklist">여행 준비 목록</LinkTo>
    </Card> : null}
  </>
}

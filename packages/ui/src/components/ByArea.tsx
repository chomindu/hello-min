import { Fragment } from 'react'
import type { ReactNode } from 'react'
import type { Area } from '@guide/core/schema'
import { Fold } from './kit.tsx'
import { AREA_NOTE } from './PlaceCard.tsx'

/** 로비에서 바로 갈 수 있는 곳을 먼저 보여주고 나머지는 구역별로 접는다. 로비에 없으면 펼쳐 둔다. */
export function ByArea<T extends { id: string; area: Area }>({ items, children }: { items: T[]; children(item: T): ReactNode }) {
  const lobby = items.filter(x => x.area === 'public')
  return <>
    {lobby.map(x => <Fragment key={x.id}>{children(x)}</Fragment>)}
    {(Object.keys(AREA_NOTE) as (keyof typeof AREA_NOTE)[]).map(area => {
      const inside = items.filter(x => x.area === area)
      return inside.length ? <Fold key={area} boxed title={`${AREA_NOTE[area]} ${inside.length}곳`} open={!lobby.length}>{inside.map(x => <Fragment key={x.id}>{children(x)}</Fragment>)}</Fold> : null
    })}
  </>
}

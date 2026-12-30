import { Fragment } from 'react'
import type { ReactNode } from 'react'
import type { Area, Checked } from '@guide/core/schema'
import { countPlaces, mergeUnknown } from '@guide/core/status'
import { Fold } from './kit.tsx'
import { AREA_NOTE } from './PlaceCard.tsx'

/** 로비에서 바로 갈 수 있는 곳을 먼저 보여주고 나머지는 구역별로 접는다. 로비에 없으면 펼쳐 둔다. */
export function ByArea<T extends Checked & { id: string; name: string; area: Area; places?: number }>({ items, children }: { items: T[]; children(item: T): ReactNode }) {
  const lobby = items.filter(x => x.area === 'public')
  return <>
    {mergeUnknown(lobby, x => x.name).map(x => <Fragment key={x.id}>{children(x)}</Fragment>)}
    {(Object.keys(AREA_NOTE) as (keyof typeof AREA_NOTE)[]).map(area => {
      const inside = items.filter(x => x.area === area)
      return inside.length ? <Fold key={area} boxed title={`${AREA_NOTE[area]} ${countPlaces(inside)}곳`} open={!lobby.length}>{mergeUnknown(inside, x => x.name).map(x => <Fragment key={x.id}>{children(x)}</Fragment>)}</Fold> : null
    })}
  </>
}

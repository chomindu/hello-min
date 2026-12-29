import type { ComponentType } from 'react'
import { Airlines } from './screens/Airlines.tsx'
import { CardDetail } from './screens/CardDetail.tsx'
import { Cards } from './screens/Cards.tsx'
import { Facilities, Facility } from './screens/Facilities.tsx'
import { Food } from './screens/Food.tsx'
import { Gates } from './screens/Gates.tsx'
import { Home } from './screens/Home.tsx'
import { InfoDesks } from './screens/InfoDesks.tsx'
import { Picker } from './screens/Picker.tsx'
import { RouteStops } from './screens/RouteStops.tsx'
import { Transit } from './screens/Transit.tsx'

export const ROUTES: Record<string, ComponentType> = {
  '/': Home, '/pick': Picker, '/facilities': Facilities, '/facility': Facility, '/info': InfoDesks, '/food': Food, '/airlines': Airlines, '/gates': Gates,
  '/transit': Transit, '/transit/route': RouteStops, '/cards': Cards, '/cards/detail': CardDetail,
}

/** 공항을 고르지 않아도 볼 수 있는 화면. */
export const ANYTIME = ['/pick', '/use', '/use/security', '/prep', '/prep/checklist', '/prep/online', '/trouble', '/howto', '/cards', '/cards/detail', '/phrases', '/dialogue']

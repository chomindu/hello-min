import type { ComponentType } from 'react'
import { Airlines } from './screens/Airlines.tsx'
import { Arrive } from './screens/Arrive.tsx'
import { CardDetail } from './screens/CardDetail.tsx'
import { Cards } from './screens/Cards.tsx'
import { Carry } from './screens/Carry.tsx'
import { Dialogue } from './screens/Dialogue.tsx'
import { Diseases } from './screens/Diseases.tsx'
import { Facilities, Facility } from './screens/Facilities.tsx'
import { Food } from './screens/Food.tsx'
import { Gates } from './screens/Gates.tsx'
import { HowToPage, Use } from './screens/Guide.tsx'
import { Home } from './screens/Home.tsx'
import { Main } from './screens/Main.tsx'
import { InfoDesks } from './screens/InfoDesks.tsx'
import { Move } from './screens/Move.tsx'
import { OnlineApply } from './screens/OnlineApply.tsx'
import { Phrases } from './screens/Phrases.tsx'
import { Picker } from './screens/Picker.tsx'
import { Checklist, Prep } from './screens/Prep.tsx'
import { RouteStops } from './screens/RouteStops.tsx'
import { Security } from './screens/Security.tsx'
import { Transit } from './screens/Transit.tsx'
import { Trouble } from './screens/Trouble.tsx'

export const ROUTES: Record<string, ComponentType> = {
  '/': Main, '/airport': Home, '/pick': Picker, '/facilities': Facilities, '/facility': Facility, '/info': InfoDesks, '/food': Food, '/airlines': Airlines, '/gates': Gates,
  '/arrive': Arrive, '/move': Move, '/transit': Transit, '/transit/route': RouteStops, '/cards': Cards, '/cards/detail': CardDetail,
  '/use': Use, '/use/security': Security, '/prep': Prep, '/prep/checklist': Checklist, '/prep/carry': Carry, '/prep/disease': Diseases, '/prep/online': OnlineApply, '/howto': HowToPage, '/trouble': Trouble,
  '/phrases': Phrases, '/dialogue': Dialogue,
}

/** 공항을 고르지 않아도 볼 수 있는 화면. */
export const ANYTIME = ['/', '/pick', '/use', '/use/security', '/prep', '/prep/checklist', '/prep/carry', '/prep/disease', '/prep/online', '/trouble', '/howto', '/cards', '/cards/detail', '/phrases', '/dialogue']

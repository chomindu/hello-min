import type { ComponentType } from 'react'
import { Home } from './screens/Home.tsx'
import { Picker } from './screens/Picker.tsx'

export const ROUTES: Record<string, ComponentType> = { '/': Home, '/pick': Picker }

/** 공항을 고르지 않아도 볼 수 있는 화면. */
export const ANYTIME = ['/pick', '/use', '/use/security', '/prep', '/prep/checklist', '/prep/online', '/trouble', '/howto', '/cards', '/cards/detail', '/phrases', '/dialogue']

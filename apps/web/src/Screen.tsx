'use client'
import { Suspense } from 'react'
import { GuideScreen } from '@guide/ui/app'

export default function Screen() {
  return <Suspense fallback={null}><GuideScreen /></Suspense>
}

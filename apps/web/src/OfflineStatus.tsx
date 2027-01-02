'use client'
import { usePathname } from 'next/navigation'
import { useTranslation } from '@guide/ui/language'
import { useEffect, useRef, useState } from 'react'

type State = 'none' | 'saving' | 'ready' | 'failed'
const TEXT = { none: '', saving: '오프라인용으로 저장하는 중', ready: '오프라인에서도 볼 수 있음', failed: '오프라인 저장을 끝내지 못함. 인터넷이 될 때 다시 열어 주세요' }
const TOUCHES = ['pointerdown', 'keydown', 'wheel'] as const

/**
 * 모든 파일을 저장한 뒤에만 완료라고 알린다.
 * 새 버전은 저장이 끝나면 저절로 쓴다. 방금 연 화면은 바로 새로 열고, 이미 쓰고 있는 화면은 적던 것이 사라지지 않게 다음 화면으로 옮길 때 새로 연다.
 */
export function OfflineStatus() {
  const [state, setState] = useState<State>('none')
  const [updated, setUpdated] = useState(false)
  const path = usePathname()
  const shownPath = useRef(path)

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    const sw = navigator.serviceWorker
    let touched = false
    const touch = () => { touched = true }
    // 처음 저장할 때도 controllerchange가 오지만, 그때는 이미 최신 화면이다
    let controlled = Boolean(sw.controller)
    const change = () => {
      if (!controlled) controlled = true
      else if (touched) setUpdated(true)
      else window.location.reload()
    }
    for (const t of TOUCHES) window.addEventListener(t, touch, { capture: true, passive: true })
    sw.addEventListener('controllerchange', change)

    setState('saving')
    const watch = (worker: ServiceWorker, registration: ServiceWorkerRegistration) => worker.addEventListener('statechange', () => {
      if (worker.state === 'activated') setState('ready')
      if (worker.state === 'redundant' && !registration.active) setState('failed')
    })
    sw.register('/sw.js').then(registration => {
      if (registration.active) setState('ready')
      if (registration.installing) watch(registration.installing, registration)
      registration.addEventListener('updatefound', () => { if (registration.installing) watch(registration.installing, registration) })
    }).catch(async () => setState(await sw.getRegistration().then(r => r?.active) ? 'ready' : 'failed'))
    return () => {
      for (const t of TOUCHES) window.removeEventListener(t, touch, { capture: true })
      sw.removeEventListener('controllerchange', change)
    }
  }, [])

  useEffect(() => {
    if (shownPath.current === path) return
    shownPath.current = path
    if (updated) window.location.reload()
  }, [path, updated])

  const message = useTranslation(updated ? '새 정보가 있습니다. 새로고침' : TEXT[state])
  return (
    <div className="offline" role="status">
      {updated ? <button type="button" onClick={() => window.location.reload()}>{message}</button> : message}
    </div>
  )
}

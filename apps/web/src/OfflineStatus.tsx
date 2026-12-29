'use client'
import { useEffect, useState } from 'react'

type State = 'none' | 'saving' | 'ready' | 'failed'
const TEXT = { none: '', saving: '오프라인용으로 저장하는 중', ready: '오프라인에서도 볼 수 있음', failed: '오프라인 저장을 끝내지 못함. 인터넷이 될 때 다시 열어 주세요' }

/** 모든 파일을 저장한 뒤에만 완료라고 알린다. 새 버전은 누를 때까지 기다린다. */
export function OfflineStatus() {
  const [state, setState] = useState<State>('none')
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null)

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    const sw = navigator.serviceWorker
    setState('saving')
    const watch = (worker: ServiceWorker, registration: ServiceWorkerRegistration) => worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' && registration.active) setWaiting(worker)
      if (worker.state === 'activated') setState('ready')
      if (worker.state === 'redundant' && !registration.active) setState('failed')
    })
    sw.register('/sw.js').then(registration => {
      if (registration.active) setState('ready')
      if (registration.waiting && registration.active) setWaiting(registration.waiting)
      if (registration.installing) watch(registration.installing, registration)
      registration.addEventListener('updatefound', () => { if (registration.installing) watch(registration.installing, registration) })
    }).catch(async () => setState(await sw.getRegistration().then(r => r?.active) ? 'ready' : 'failed'))
  }, [])

  const update = () => {
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true })
    waiting?.postMessage({ type: 'SKIP_WAITING' })
  }
  return (
    <div className="offline" role="status">
      {waiting ? <button type="button" onClick={update}>새 정보가 있습니다. 새로고침</button> : TEXT[state]}
    </div>
  )
}

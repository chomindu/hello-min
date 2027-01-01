import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { OfflineStatus } from '../src/OfflineStatus.tsx'
import { Shell } from '../src/Shell.tsx'
import './reset.css'

export const metadata: Metadata = { title: '구루무 · 공항 이용 안내', description: '한국, 일본, 홍콩 공항의 시설, 교통, 회화를 오프라인에서도 찾는 안내', icons: { icon: '/icon-192.png', apple: '/icon-192.png' } }
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#1B3358', viewportFit: 'cover' }

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="ko"><body><OfflineStatus /><Shell>{children}</Shell></body></html>
}

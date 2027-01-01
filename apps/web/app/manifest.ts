import type { MetadataRoute } from 'next'

export const dynamic = 'force-static'
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: '구루무 · 공항 이용 안내', short_name: '구루무', lang: 'ko', start_url: '/', display: 'standalone', background_color: '#EDF1F5', theme_color: '#1B3358',
    icons: [192, 512].map(n => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })),
  }
}

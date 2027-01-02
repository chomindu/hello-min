import type { Country } from '@guide/core/schema'
import { useAirport, useViewCountry } from '../state/selection.tsx'
import { ExternalLink, LinkTo } from './kit.tsx'

// 2027-01-02에 직접 확인한 기관 안내 페이지. 신청 대상이나 의무 여부는 판단하지 않는다.
const customs = {
  JP: ['일본 세관 여행자 안내(영어)', 'https://www.customs.go.jp/english/summary/passenger.htm'],
  HK: ['홍콩 세관 여행자 안내(영어)', 'https://www.customs.gov.hk/en/service-enforcement-information/passenger-clearance/index.html'],
  KR: ['한국 관세청', 'https://www.customs.go.kr/kcs/main.do'],
} as const

export function EntryLinks({ country, topic }: { country: Country['id']; topic?: string }) {
  const [name, url] = customs[country]
  return <>
    {(!topic || topic === 'visa') && <>
      <ExternalLink url="https://www.passport.go.kr/home/kor/main.do">외교부 여권 안내</ExternalLink>
      {country === 'JP' && <ExternalLink url="https://www.mofa.go.jp/j_info/visit/visa/index.html">일본 외무성 비자 안내(영어)</ExternalLink>}
      {country === 'HK' && <ExternalLink url="https://www.immd.gov.hk/eng/services/visas/visit-transit/visit-visa-entry-permit.html">홍콩 입경사무처 방문 요건(영어)</ExternalLink>}
    </>}
    {topic !== 'visa' && <>
      {country === 'JP' && topic !== 'declareOut' && <ExternalLink url="https://services.digital.go.jp/ko/visit-japan-web/">Visit Japan Web · 일본 디지털청</ExternalLink>}
      <ExternalLink url={url}>{name}</ExternalLink>
    </>}
  </>
}

/** 물건별 기내·위탁 기준은 한 화면에 모아 둔다. 떠나는 나라를 모르면 보고 있는 나라로 연다. */
export function CarryLink({ from, q, children = '반입금지' }: { from?: Country['id']; q?: string; children?: string }) {
  const viewing = useViewCountry().id
  return <LinkTo to={`/prep/carry?from=${from ?? viewing}${q ? `&q=${q}` : ''}`}>{children}</LinkTo>
}

export function AirportLink({ country }: { country: Country['id'] }) {
  const here = useAirport()
  return here?.country.id === country
    ? <ExternalLink url={here.airport.siteUrl}>{here.airport.nameKo + ' 공항 공식 사이트'}</ExternalLink>
    : <LinkTo to="/pick">이용할 공항 선택</LinkTo>
}

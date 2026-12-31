# 간사이공항 안내 페이지 Implementation Plan

> **상태:** 모든 작업이 끝나 `main`에 들어갔다(2027-01-01 확인). 아래 네모 칸은 작업하면서 표시하지 않은 것일 뿐, 남은 일이 아니다. 남은 일은 `docs/superpowers/specs/2026-12-30-five-airports-and-easy-arrival-design.md`의 6절에 있다.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 간사이공항에 도착한 한국어 여행객이 휴대폰 웹에서 시설, 교통, 항공사, 탑승구, 신고 방법, 회화를 오프라인으로도 찾게 하고, 같은 화면이 앱으로도 묶이게 한다.

**Architecture:** npm workspaces 저장소다. 판단 로직과 자료형은 `packages/core`, React Native 화면은 `packages/ui`에 두고 `apps/web`(Next.js 정적 내보내기)과 `apps/mobile`(Expo)이 함께 쓴다. 저장소, 이동, 자료 받기, 음성처럼 플랫폼마다 다른 기능은 `Platform` 객체로 넣어 준다.

**Tech Stack:** TypeScript, React 19.3.0, React Native 0.88.2, react-native-web 0.21, Expo SDK 58, Next.js 16, Vercel, Vitest(Vite), zod 4, workbox-build 7, Playwright, axe

**Spec:** `docs/superpowers/specs/2026-12-29-airport-guide-design.md`

## 이번 계획의 범위

- **포함:** 휴대폰 웹, 간사이공항(KIX) 제1·제2터미널 전체, 한국·일본·홍콩의 신고·보안검색·준비·이용 설명, 일본어·영어 회화, 앱으로 묶이는지 확인
- **다음 계획:** 나머지 공항과 전체 공항 목록, 광둥어 회화. 의뢰자가 간사이 화면을 확정한 뒤 작성한다
- **그 뒤 계획:** iOS·안드로이드 앱 완성과 출시, 관리자 화면(Vite)과 데이터베이스
- Vercel 배포는 의뢰자 계정이 필요하므로 이번 계획에서 하지 않는다. `vercel.json`까지만 준비하고, 의뢰자가 따로 승인하면 배포한다

## Global Constraints

- 앱을 기준으로 만든다. `packages/ui`에는 HTML 태그, CSS 파일, `window`, `localStorage`, `next/*`, `expo-*`를 쓰지 않는다. 필요한 것은 `Platform`으로 받는다.
- React, React Native, react-native-web은 Expo SDK 58이 지정한 버전으로 고정한다. 각각 최신으로 올리지 않는다.
- 모든 시설 분류에 이용 설명(이럴 때, 준비물, 순서, 주의할 점)이 있어야 하며, 없으면 빌드가 실패한다.
- 의무가 아닌 신고를 의무처럼 적지 않는다. 신고는 정부 공식 사이트로만 연결하고 개인정보를 입력받지 않는다.
- 온라인 신청은 공식 원문에서 확인한 것만 "온라인 신청 가능"으로 싣는다. 시작하지 않은 제도에는 신청 버튼을 두지 않는다.
- Vite 규칙: `loadEnv`와 `envPrefix`에 빈 값을 쓰지 않고, 비밀 값을 `VITE_` 변수나 화면 코드에 넣지 않는다. Vite와 Vitest는 타입을 검사하지 않으므로 `npm run typecheck`를 항상 따로 실행한다. 패키지마다 모든 것을 다시 내보내는 `index.ts`를 만들지 않고 파일을 직접 불러온다.
- 약을 추천하지 않는다. 항공사 로고를 쓰지 않고 코드 배지를 쓴다.
- 화면 언어는 한국어다. 현지 글자는 `LocalText`로 그려 언어(`ja`, `en`, `yue`)를 표시한다.
- 방향 기준 문구: "입국장 출구를 등지고 로비를 바라본 방향"
- 방향 정보가 없으면 화살표를 그리지 않고 "방향 확인 중"이라고 적는다. 화살표에는 항상 글을 붙인다.
- 확인 기한: 항공사 카운터, 대중교통, 교통카드, 음식점, 신고·비자·반입 규정, 온라인 신청, 세금 환급 90일. 그 외 180일.
- 영업 여부와 날짜는 휴대폰이 아니라 공항 현지 시각으로 판단한다.
- `verified`에는 `sourceUrl`과 `checkedAt`이 반드시 있어야 하며, 없으면 빌드가 실패한다.
- 조사한 정보는 모두 `draft`로 넣는다. 의뢰자가 확인한 항목만 `verified`로 바꾼다. **작업자는 스스로 `verified`로 바꾸지 않는다.**
- 공개용 빌드(`npm run build`)는 `draft`의 내용을 빼고 "확인 중"으로 내보낸다. 미리보기 빌드(`npm run build:preview`)는 "사람 확인 전" 표시와 함께 보여준다.
- 응급, 알레르기, 입국심사 문장은 검수 전이면 공개용 빌드에서 뺀다.
- 가격이 바뀌는 항공권, 음식 가격, 별점, 실시간 운항·도착 정보는 넣지 않는다.
- 공항 지도 이미지는 복사하지 않고 링크한다.
- 360px 폭에서 가로 스크롤이 없어야 하고, 누르는 영역은 44×44px 이상이어야 한다.
- 테스트용 가짜 자료는 `tests/fixtures/`에만 둔다. `data/`에 예시 값을 넣지 않는다.

## Review Focus

1. 저장된 공항·출구가 새 데이터에서 사라진 경우: 오류 화면 대신 공항 선택 화면이 나온다. (Task 5)
2. 탑승구·편명을 전각 숫자, 소문자, 공백으로 입력한 경우(`１２`, ` 12a `, `ke 723`): 같은 결과가 나온다. (Task 3, 4)
3. 브라우저가 저장소를 막은 경우: 선택은 기억하지 못해도 화면은 정상 동작한다. (Task 5)
4. 첫 저장 도중 인터넷이 끊긴 경우: "오프라인에서도 볼 수 있음"을 표시하지 않는다. (Task 12)
5. 데이터 파일을 받지 못한 경우: 빈 화면 대신 이유와 "다시 시도" 버튼이 나온다. (Task 5)

## 파일 구조

```
apps/web/                    Next.js: app/**/page.tsx는 packages/ui 화면을 불러오기만 한다
apps/mobile/                 Expo: 이번에는 같은 화면이 묶이는지 확인하는 용도
packages/core/src/{schema,time,status,directions,gates,search,transit,food,phrases,prep,cards}.ts
packages/ui/src/platform.tsx 플랫폼별 기능을 넣는 곳
packages/ui/src/state/selection.tsx   고른 공항·터미널·출구
packages/ui/src/components/{Txt,LocalText,LinkTo,StatusLine,DirectionLine,PlaceCard,AirlineLabel,HowTo,BottomNav}.tsx
packages/ui/src/screens/{Picker,Home,Facilities,InfoDesks,Food,Airlines,Gates,Transit,RouteStops,Guide,Prep,OnlineApply,Security,Trouble,Cards,CardDetail,Phrases,Dialogue}.tsx
data/{countries,airports}.json, guides/{common,KR,JP,HK}.json, prep/{KR,JP,HK}.json, carry/{KR,JP,HK}.json, cards/{KR,JP,HK}.json
data/phrases/{ja,en,dialogues}.json
data/airports/KIX/{terminals,facilities,directions,airlines,gates,transit}.json
scripts/build-data.ts        검증 후 apps/web/public/data로 내보내기
scripts/build-sw.ts          오프라인 저장 파일 만들기
scripts/review-list.ts       사람이 확인할 목록 만들기
tests/, tests/fixtures/content.ts, e2e/
```

---

### Task 1: 프로젝트 준비, 자료형, 데이터 빌드

**Files:**
- Create: `package.json`(workspaces), `tsconfig.json`, `vitest.config.ts`, `.gitignore`, `packages/core/package.json`(이름 `@guide/core`), `packages/core/src/schema.ts`, `scripts/build-data.ts`, `tests/fixtures/content.ts`
- Test: `tests/build-data.test.ts`

**Interfaces (Produces):** 아래 타입은 `packages/core/src/schema.ts`에서 같은 이름의 zod 스키마(`FacilitySchema` 등)와 함께 내보낸다.

```ts
type Status = 'verified' | 'draft' | 'unverified' | 'absent'
type Checked = { status: Status; sourceUrl?: string; checkedAt?: string /* YYYY-MM-DD */ }
type Hours = { type: 'always' } | { type: 'daily'; open: string; close: string } /* HH:mm */
           | { type: 'text'; text: string } | { type: 'unknown' }
type Place = { terminalId: string; floor?: string; description?: string; area: 'public' | 'airside' }
type Country = { id: 'KR'|'JP'|'HK'; name: string; currency: string; languages: Lang[] }
type Lang = 'ja' | 'yue' | 'en'
type Airport = { id: string; countryId: Country['id']; code?: string; nameKo: string; nameLocal: string
  city: string; timeZone: string; international: boolean; operating: boolean; notice?: string
  siteUrl: string; mapUrl?: string; flightStatusUrl?: string; phone?: string; transitSummary?: string }
type Terminal = { id: string; name: string; handlesArrivals: boolean; exits: { id: string; name: string; floor: string }[]
  survey: Partial<Record<CategoryId, 'present' | 'absent' | 'unknown'>> }
type Facility = Checked & Place & { id: string; category: CategoryId; name: string; hours: Hours
  food?: { nameLocal: string; kinds: FoodKind[]; dishes: string[] /* 최대 3 */; foodCourtId?: string
           lastOrder?: string; takeout?: boolean; diet?: ('vegetarian'|'halal')[]; officialUrl?: string }
  desk?: { kind: 'airport'|'tourism'|'transit'|'airline'; topics: string[]; phone?: string
           korean: 'staff'|'interpreter'|'none'|'unknown' } }
type FoodKind = 'korean'|'japanese'|'chinese'|'western'|'light'|'cafe'|'bar'
type Direction = Checked & { exitId: string; targetId: string; side: 'left'|'right'|'front'|'back'
  floorMove?: string; distanceM?: number }
type Airline = { id: string; nameKo: string; nameEn: string; code: string; siteUrl: string; phone?: string
  terminalIds: string[]; carrier: 'full'|'lowcost'; alliance?: string
  purchase: Checked & { method: 'airport'|'agent'|'none'|'unknown'; agentName?: string } }
type Counter = Checked & Place & { id: string; airlineId: string; use: 'purchase'|'checkin'|'both'
  zone?: string; hours: Hours; deadline?: string; fee?: string; payment?: string }
type GateZone = Checked & { id: string; terminalId: string; concourse?: string; floor?: string
  from: number; to: number; suffixes?: string[]; flights: 'international'|'domestic'|'both'
  steps: { text: string; shuttle?: boolean; noReturn?: boolean }[]; officialMinutes?: number }
type Route = Checked & { id: string; kind: 'rail'|'metro'|'bus'|'nightbus'|'taxi'|'ferry'; name: string; nameLocal: string
  number?: string; operator: string; toward: string; caution?: string; ticketPlace?: string; cards: string[]
  reservation: 'required'|'optional'|'none'|'unknown'; first?: string; last?: string; interval?: string
  officialUrl: string; services: { id: string; name: string }[]; reverse: 'same'|'separate'|'unknown'
  stops: Stop[]; boardings: Boarding[] }
type Stop = { nameKo: string; nameLocal: string; number?: string; terminalId?: string
  serves: string[] /* 정차하는 service id */; minutes?: Record<string, number>; fare?: string; transfers: string[] }
type Boarding = Checked & Place & { id: string; buildingExit?: string; platform?: string }
type Guide = Checked & { id: string; countryId: Country['id'] | null /* 공통 */; section: 'use'|'prep'|'howto'|'trouble'
  topic: string /* howto는 CategoryId */; title: string; situation: string[]; need: string[]; steps: string[] /* 최대 5 */
  cautions: string[]; links: { label: string; url: string }[]; dialogueId?: string
  compare?: { columns: string[]; rows: string[][] } }
type PrepItem = Checked & { id: string; countryId: Country['id']; flow: 'outbound'|'return'
  when: 'month'|'week'|'days3'|'day'|'airport'; title: string; level: 'required'|'conditional'|'optional'
  who?: string /* conditional이면 필수 */; how: string; link?: { label: string; url: string }
  online?: { operator: string; sector: 'government'|'private'; available: 'now'|'notyet'; opens?: string; deadline?: string
    needs: string[]; cost: 'free'|'paid'|'unknown'; duration?: string; result: string; fallback: string } }
type TransitCard = Checked & { id: string; countryId: Country['id']; nameKo: string; nameLocal: string
  kind: 'prepaid'|'mobile'|'contactless'|'pass'; goodFor: string[]; works: string[]; notWorks: string[]
  buy: { who: string; where: string[]; payment: string[]; upfront?: string; usable?: string; deposit?: string; facilityIds: string[] }
  charge: { where: string[]; payment: string[]; limits?: string }
  phone: { iphone: 'yes'|'no'|'unknown'; android: 'yes'|'no'|'unknown'; note?: string }
  ride: { rail: string[]; bus: string[]; transfer?: string; extraTicket: string[]; sharing: string }
  child?: string; expiry?: string; refund: { possible: 'yes'|'no'|'unknown'; where: string[]; fee?: string; note?: string }
  problems: { situation: string; steps: string[]; phraseId?: string }[]; officialUrl: string }
type CarryItem = Checked & { id: string; countryId: Country['id']; name: string; aliases: string[]
  cabin: 'yes'|'limited'|'no'; checkedBag: 'yes'|'limited'|'no'; rule: string }
type Phrase = { id: string; lang: Lang; situation: SituationId; kind: 'sign'|'say'|'reply'; ko: string; local: string
  altLocal?: string[]; reading: string; slot?: 'facility'|'days'|'place'|'number'|'time'
  sensitive: boolean; reviewed: boolean; reviewedBy?: string; reviewedAt?: string }
type Dialogue = { id: string; title: string; ask: string[]; replies: string[]; follow: string[] } // 값은 언어를 뺀 문장 키
type Content = { countries: Country[]; airports: Airport[]; guides: Guide[]; prep: PrepItem[]; carry: CarryItem[]; cards: TransitCard[]; phrases: Phrase[]; dialogues: Dialogue[] }
type AirportDetail = { airportId: string; terminals: Terminal[]; facilities: Facility[]; directions: Direction[]
  airlines: Airline[]; counters: Counter[]; gates: GateZone[]; routes: Route[] }
```

- `CategoryId`: 스펙 5-1 표의 시설을 모두 영어 id로 만들고 `CATEGORIES: { id: CategoryId; label: string; group: string }[]`로 순서까지 내보낸다. 이후 과제에서 쓰는 id: `exchange, atm, sim, info, toilet, rental, ticket, food, cafe, convenience, airline, pharmacy, clinic, shop, card, rail, bus, taxrefund, customs, quarantine, wifi`
- `SituationId`: 스펙 5-9 표의 11개. `basic, immigration, baggage, where, money, transit, taxi, food, airline, boarding, emergency`
- `guideFor(guides: Guide[], countryId: Country['id'], section: Guide['section'], topic: string): Guide | null` — 나라별 글이 없으면 공통 글
- `missingHowTo(content: Content): string[]` — 설명이 없는 `<나라>.<분류>` 목록. 스펙 5-11에 따라 첫 화면 11개 분류와 `card`는 공통 글로 대신할 수 없다
- `Phrase.id`는 `<문장 키>.<언어>` 형식이다. 예: `where.ask.ja`
- `buildData(input: { content: unknown; details: unknown[] }, mode: 'public' | 'preview'): { content: Content; details: AirportDetail[] }`
- 테스트 자료: `content`, `detail`(TST), `today = '2026-12-29'`. TST는 터미널 `T1`(출구 `N`, `S`)과 `T2`(출구 하나)를 가진다. 날짜, 영업시간, 위치는 각 과제 테스트가 필요한 대로 덮어쓴다.

- [ ] **Step 1: 저장소를 준비한다.** `git init -b main` 후 현재 문서를 커밋하고 `git switch -c feat/kansai-guide`로 옮긴다. `git config user.name`이 비어 있으면 멈추고 의뢰자에게 이름과 이메일을 묻는다.
- [ ] **Step 2: 패키지를 설치한다.** 루트에 `typescript`, `tsx`, `vitest`, `jsdom`, `zod`, `@testing-library/react`, `@testing-library/user-event`, `@playwright/test`, `@axe-core/playwright`, `workbox-build`, `serve`. 화면 패키지는 Task 5에서 설치한다. 루트 스크립트는 다음과 같다.

```json
{ "data": "tsx scripts/build-data.ts public", "data:preview": "tsx scripts/build-data.ts preview",
  "dev": "npm run data:preview && npm run dev -w apps/web",
  "build": "npm run data && npm run build -w apps/web && tsx scripts/build-sw.ts",
  "build:preview": "npm run data:preview && npm run build -w apps/web && tsx scripts/build-sw.ts",
  "preview": "serve apps/web/out -l 4173", "typecheck": "tsc --noEmit",
  "check:mobile": "npm run bundle -w apps/mobile",
  "test": "vitest run", "e2e": "playwright test", "review": "tsx scripts/review-list.ts" }
```

- [ ] **Step 3: 실패하는 테스트를 쓴다.**

```ts
const withFacility = (patch: object) => ({ ...detail, facilities: [{ ...detail.facilities[0], ...patch }] })

test('출처 없는 확인됨 항목은 거부한다', () => {
  expect(() => buildData({ content, details: [withFacility({ status: 'verified', sourceUrl: undefined })] }, 'public')).toThrow(/sourceUrl/)
})
test('확인 날짜 없는 확인됨 항목은 거부한다', () => {
  expect(() => buildData({ content, details: [withFacility({ status: 'verified', checkedAt: undefined })] }, 'public')).toThrow(/checkedAt/)
})
test('공개용은 초안의 위치를 내보내지 않는다', () => {
  const f = buildData({ content, details: [withFacility({ status: 'draft', floor: '1층', description: '비밀' })] }, 'public').details[0].facilities[0]
  expect(f.status).toBe('unverified'); expect(f.floor).toBeUndefined(); expect(f.description).toBeUndefined()
})
test('미리보기는 초안을 그대로 둔다', () => {
  expect(buildData({ content, details: [withFacility({ status: 'draft', floor: '1층' })] }, 'preview').details[0].facilities[0].floor).toBe('1층')
})
test('공개용은 검수 전 민감 문장만 뺀다', () => {
  const p = content.phrases[0]
  const phrases = [{ ...p, id: 'a.ja', sensitive: true, reviewed: false }, { ...p, id: 'b.ja', sensitive: false, reviewed: false }]
  expect(buildData({ content: { ...content, phrases, dialogues: [] }, details: [] }, 'public').content.phrases.map(x => x.id)).toEqual(['b.ja'])
})
test('이용 설명이 빠진 분류를 찾아낸다', () => {
  const without = (id: string) => ({ ...content, guides: content.guides.filter(g => g.topic !== id) })
  expect(missingHowTo(content)).toEqual([])
  expect(missingHowTo(without('pharmacy'))).toContain('JP.pharmacy')
})
test('첫 화면 분류는 공통 글로 대신할 수 없다', () => {
  const guides = content.guides.map(g => g.section === 'howto' && g.topic === 'rental' ? { ...g, countryId: null } : g)
  expect(missingHowTo({ ...content, guides })).toContain('JP.rental')
})
test('일부만 해당하는 준비 항목에는 대상이 있어야 한다', () =>
  expect(() => buildData({ content: { ...content, prep: [{ ...content.prep[0], level: 'conditional', who: undefined }] }, details: [] }, 'public')).toThrow(/who/))
test('없는 시설을 가리키는 방향은 거부한다', () => {
  expect(() => buildData({ content, details: [{ ...detail, directions: [{ ...detail.directions[0], targetId: 'nope' }] }] }, 'public')).toThrow(/nope/)
})
```

- [ ] **Step 4:** `npx vitest run tests/build-data.test.ts` → FAIL (`buildData` 없음)
- [ ] **Step 5: `schema.ts`와 `buildData`를 구현한다.** 공개용에서 `draft` 처리: 시설·카운터·타는 위치는 `status: 'unverified'`로 바꾸고 이름과 분류만 남긴다. 구매 방법은 `method: 'unknown'`으로 바꾼다. 노선은 이름, 종류, 공식 링크만 남기고 `stops: []`로 둔다. 방향, 탑승구 구역, 안내 글, 준비 항목, 반입 물건은 뺀다. 교통카드는 이름, 종류, 공식 링크만 남긴다. `missingHowTo`는 초안을 빼기 전 자료로 검사하고, 비어 있지 않으면 빌드를 멈춘다. 모든 참조 id(출구, 터미널, 대상, 항공사, 열차 종류, 대화 문장 키)와 id 중복을 검사하고, 오류에는 파일의 공항 id와 항목 id를 넣는다. 명령으로 실행하면 `apps/web/public/data/content.json`과 `apps/web/public/data/airports/<id>.json`을 쓴다.
- [ ] **Step 6:** 같은 테스트 → PASS. `npm run typecheck` → 오류 없음
- [ ] **Step 7: 커밋** `feat: add data schema and validated data build`. `apps/web/public/data/`는 `.gitignore`에 넣는다.

### Task 2: 현지 시각, 영업 여부, 정보 상태

**Files:** Create `packages/core/src/time.ts`, `packages/core/src/status.ts` · Test `tests/time.test.ts`, `tests/status.test.ts`

**Interfaces (Produces):**
- `localDate(now: Date, timeZone: string): string` (YYYY-MM-DD)
- `isOpen(hours: Hours, now: Date, timeZone: string): boolean | null` (`null`은 모름)
- `type Shown = 'verified' | 'stale' | 'draft' | 'unverified' | 'absent'`
- `shownStatus(item: Checked, maxDays: 90 | 180, today: string): Shown`

- [ ] **Step 1: 실패하는 테스트를 쓴다.**

```ts
const tz = 'Asia/Tokyo'
const at = (iso: string) => new Date(iso)
test.each([
  ['2026-12-29T14:30:00Z', true],   // 도쿄 23:30
  ['2026-12-29T16:30:00Z', true],   // 도쿄 01:30
  ['2026-12-29T17:00:00Z', false],  // 도쿄 02:00, 닫는 시각
  ['2026-12-29T03:00:00Z', false],  // 도쿄 12:00
])('18:00–02:00 영업 %s', (iso, open) =>
  expect(isOpen({ type: 'daily', open: '18:00', close: '02:00' }, at(iso), tz)).toBe(open))
test('24시간과 모름', () => {
  expect(isOpen({ type: 'always' }, at('2026-12-29T03:00:00Z'), tz)).toBe(true)
  expect(isOpen({ type: 'unknown' }, at('2026-12-29T03:00:00Z'), tz)).toBeNull()
  expect(isOpen({ type: 'text', text: '항공편에 따라 다름' }, at('2026-12-29T03:00:00Z'), tz)).toBeNull()
})
test('날짜는 홍콩 현지 기준', () => expect(localDate(at('2026-12-29T16:30:00Z'), 'Asia/Hong_Kong')).toBe('2026-12-30'))

const v = { status: 'verified', sourceUrl: 'https://example.com', checkedAt: '2026-01-01' } as const
test('90일째는 유효, 91일째는 오래됨', () => {
  expect(shownStatus(v, 90, '2026-04-01')).toBe('verified')
  expect(shownStatus(v, 90, '2026-04-02')).toBe('stale')
})
test('없음은 기한과 무관', () => expect(shownStatus({ ...v, status: 'absent' }, 180, '2030-01-01')).toBe('absent'))
```

- [ ] **Step 2:** `npx vitest run tests/time.test.ts tests/status.test.ts` → FAIL
- [ ] **Step 3: 구현한다.** 시간대 변환은 `Intl.DateTimeFormat`의 `formatToParts`를 쓴다. 닫는 시각이 여는 시각보다 이르면 자정을 넘긴 것으로 본다.
- [ ] **Step 4:** 같은 명령 → PASS
- [ ] **Step 5: 커밋** `feat: add airport local time and status rules`

### Task 3: 방향, 가까운 순서, 탑승구

**Files:** Create `packages/core/src/directions.ts`, `packages/core/src/gates.ts` · Test `tests/directions.test.ts`, `tests/gates.test.ts`

**Interfaces (Produces):**
- `directionFor(directions: Direction[], exitId: string | null, targetId: string): Direction | null`
- `directionText(d: Direction): string`
- `sortNearest<T extends { id: string; floor?: string; area: 'public'|'airside' }>(items: T[], directions: Direction[], exit: { id: string; floor: string } | null): T[]` — 일반구역 먼저, 그 안에서 거리, 출구와 같은 층, 원래 순서
- `parseGate(input: string): { number: number; suffix?: string } | null`
- `findGates(zones: GateZone[], input: string): GateZone[]` — 터미널끼리 번호가 겹칠 수 있어 배열로 돌려준다

- [ ] **Step 1: 실패하는 테스트를 쓴다.**

```ts
const d = { status: 'verified', sourceUrl: 'https://example.com', checkedAt: '2026-12-01', targetId: 'x' } as const
const dirs: Direction[] = [{ ...d, exitId: 'N', side: 'right', floorMove: '에스컬레이터로 3층' }, { ...d, exitId: 'S', side: 'left', distanceM: 50 }]
test('출구마다 방향이 다르다', () => {
  expect(directionText(directionFor(dirs, 'N', 'x')!)).toBe('출구에서 오른쪽, 에스컬레이터로 3층')
  expect(directionText(directionFor(dirs, 'S', 'x')!)).toBe('출구에서 왼쪽, 약 50m')
})
test('출구를 안 골랐거나 정보가 없으면 null', () => {
  expect(directionFor(dirs, null, 'x')).toBeNull(); expect(directionFor(dirs, 'N', 'y')).toBeNull()
})
test('일반구역, 거리, 같은 층 순', () => {
  const items = [{ id: 'air', floor: '1층', area: 'airside' }, { id: 'up', floor: '2층', area: 'public' },
    { id: 'same', floor: '1층', area: 'public' }, { id: 'x', floor: '2층', area: 'public' }] as const
  expect(sortNearest([...items], dirs, { id: 'S', floor: '1층' }).map(i => i.id)).toEqual(['x', 'same', 'up', 'air'])
})

const zone = (id: string, from: number, to: number, suffixes?: string[]) =>
  ({ id, terminalId: 'T1', from, to, suffixes, flights: 'both', steps: [], status: 'draft' }) as GateZone
const zones = [zone('a', 1, 15), zone('b', 80, 90, ['A', 'B'])]
test.each([['12', ['a']], ['１２', ['a']], [' 12 ', ['a']], ['81a', ['b']], ['81', ['b']], ['12A', []], ['16', []], ['0', []], ['abc', []], ['', []]])(
  '탑승구 %s', (q, ids) => expect(findGates(zones, q).map(z => z.id)).toEqual(ids))
```

- [ ] **Step 2:** `npx vitest run tests/directions.test.ts tests/gates.test.ts` → FAIL
- [ ] **Step 3: 구현한다.** 입력은 `normalize('NFKC')`, 공백 제거, 대문자 변환 후 `/^(\d{1,3})([A-Z])?$/`로 읽는다.
- [ ] **Step 4:** 같은 명령 → PASS
- [ ] **Step 5: 커밋** `feat: add exit directions and gate lookup`

### Task 4: 통합 검색과 노선 검색

**Files:** Create `packages/core/src/search.ts`, `packages/core/src/transit.ts` · Test `tests/search.test.ts`, `tests/transit.test.ts`

**Interfaces (Produces):**
- `normalize(text: string): string` — NFKC, 소문자, 공백·하이픈 제거
- `searchAirports(airports: Airport[], q: string): Airport[]` — 이름, 현지 이름, 도시, 코드. 국제선 공항 먼저
- `type Hit = { type: 'category'|'facility'|'airline'|'gate'|'route'|'stop'; id: string; label: string; to: string }`
- `searchDetail(detail: AirportDetail, q: string): Hit[]` — 종류 순서는 위 타입 순서, 최대 20개
- `routesTo(routes: Route[], q: string): { route: Route; stop: Stop; services: string[] }[]` — 정차하는 열차만
- `stopsFor(route: Route, serviceId: string | null): { stop: Stop; stopsHere: boolean }[]`

- [ ] **Step 1: 실패하는 테스트를 쓴다.** 노선 `r`에는 열차 종류 `exp`, `local`과 정류장 공항(둘 다), 중간역 `中間`(`local`만), 종점(둘 다)이 있다.

```ts
test('급행이 지나치는 역에는 완행만 나온다', () =>
  expect(routesTo([r], '중간').map(x => x.services)).toEqual([['local']]))
test('현지 글자로도 찾는다', () => expect(routesTo([r], '中間')).toHaveLength(1))
test('급행 표는 통과역을 표시한다', () => expect(stopsFor(r, 'exp').map(x => x.stopsHere)).toEqual([true, false, true]))
test.each(['KE', 'ke', 'ＫＥ', 'ke 723', '대한항공', 'korean air'])('항공사 %s', q =>
  expect(searchDetail(detailWithKoreanAir, q)[0]).toMatchObject({ type: 'airline', id: 'KE' }))
test('숫자는 확인된 탑승구 구역에서만 나온다', () => {
  expect(searchDetail(detailWithGates1to15, '12').some(h => h.type === 'gate')).toBe(true)
  expect(searchDetail(detailWithGates1to15, '99').some(h => h.type === 'gate')).toBe(false)
})
test('빈 검색어는 결과가 없다', () => expect(searchDetail(detail, '  ')).toEqual([]))
test('국제선 공항이 먼저', () => expect(searchAirports([domesticTest, internationalTest], '테스트')[0].international).toBe(true))
```

- [ ] **Step 2:** `npx vitest run tests/search.test.ts tests/transit.test.ts` → FAIL
- [ ] **Step 3: 구현한다.** 편명은 정규화 후 `/^([a-z0-9]{2})\d{1,4}$/`에 맞고 앞 두 글자가 등록된 항공사 코드일 때만 항공사로 본다. 편명으로 탑승구를 알려 주지는 않는다.
- [ ] **Step 4:** 같은 명령 → PASS
- [ ] **Step 5: 커밋** `feat: add airport and transit search`

### Task 5: 앱 틀과 공항 선택

**Files:** Create `apps/web/{package.json,next.config.ts,vercel.json}`, `apps/web/app/**`, `apps/web/src/platform.ts`, `apps/mobile/{package.json,app.json,metro.config.js}`, `apps/mobile/app/**`, `apps/mobile/src/platform.ts`, `packages/ui/package.json`(이름 `@guide/ui`), `packages/ui/src/{platform,theme,routes}.tsx`, `packages/ui/src/state/selection.tsx`, `packages/ui/src/screens/Picker.tsx`, `packages/ui/src/components/*` · Modify `vitest.config.ts` · Test `tests/picker.test.tsx`, `tests/components.test.tsx`

**Interfaces:**
- Consumes: Task 1–4의 함수
- Produces:

```ts
type Platform = {
  storage: { get(key: string): Promise<string | null>; set(key: string, value: string): Promise<void> }
  loadJson(path: string): Promise<unknown>
  useRoute(): { path: string; params: Record<string, string> }
  go(to: string): void; back(): void
  Link: React.ComponentType<{ to: string; children: React.ReactNode; accessibilityLabel?: string }>
  openUrl(url: string): void          // https와 tel만
  speech: { available(lang: Lang): Promise<boolean>; speak(text: string, lang: Lang): void }
  useOnline(): boolean
}
```

  - `<PlatformProvider value={platform}>`, `usePlatform(): Platform`
  - `loadContent(p: Platform): Promise<Content>`, `loadAirport(p: Platform, id: string): Promise<AirportDetail>` — 실패하면 `DataLoadError`
  - `useSelection(): { airport; detail; terminal; exit: Exit | null; setTerminal(id); setExit(id | null); reset() }`
  - `useNow(): Date` — 1분마다 갱신. 테스트는 `NowContext`로 고정한다
  - `<PlaceCard item name maxDays targetId>`는 상태, 층, 설명, 방향, 영업시간, 출처를 모두 그린다. 상태가 확인 중이거나 방향이 없으면 `/info` 링크 "가까운 안내소 보기"를 붙인다
  - `<AirlineLabel airline terminals>`는 코드 배지, 한글·영문 이름, 터미널, 일반/저비용, 항공동맹을 그린다
  - `<HowTo topic>`는 "이용 방법" 버튼이며, 누르면 이럴 때·준비물·순서·주의할 점·이어서를 펼친다
  - `renderApp(path: string, opts?: { content?; detail?; now?; selection?; platform? })` in `tests/render.tsx`
- 저장 키: `airport-guide:selection`, 값 `{ airportId, terminalId, exitId }`
- 경로: `/pick`, `/`, `/facilities`, `/facility?category=`, `/info`, `/food`, `/airlines`, `/gates`, `/transit`, `/transit/route?id=`, `/use`, `/use/security`, `/prep`, `/prep/checklist`, `/prep/online`, `/trouble?topic=`, `/cards`, `/cards/detail?id=`, `/howto?topic=`, `/phrases?situation=`, `/dialogue?id=`. 정적 내보내기와 오프라인 저장을 단순하게 하려고 바뀌는 값은 모두 `?` 뒤에 둔다

- [ ] **Step 1: 실패하는 테스트를 쓴다.** 이름과 단언:
  - `나라, 공항, 터미널을 고르면 첫 화면으로 간다` → 제목에 "테스트공항 · 제1터미널"
  - `도착 터미널이 하나면 터미널 선택을 건너뛴다`
  - `저장된 선택으로 바로 연다`
  - `저장된 공항이 없어졌으면 선택 화면을 보여준다` → "공항을 선택하세요"
  - `저장된 출구만 없어졌으면 공항은 유지하고 출구를 비운다`
  - `저장소가 예외를 던져도 고를 수 있다` → `platform.storage`의 `get/set`이 거부하게 한다
  - `데이터를 못 받으면 다시 시도할 수 있다` → "정보를 불러오지 못했습니다"와 버튼 "다시 시도", 두 번째 요청 성공 시 화면 표시
  - `운영 중단 공항은 상단에 알린다` → `notice` 문구가 `role="alert"`로 나온다
  - `PlaceCard` 다섯 상태의 문구: verified "확인 2026-12-01"과 "출처 보기", stale "오래된 정보일 수 있음", draft "사람 확인 전", unverified "확인 중"과 공식 사이트 링크, absent "이 터미널에는 없음"
  - `방향이 없으면 화살표가 없다` → "방향 확인 중"이 있고 `data-testid="arrow"`가 없다
  - `보안구역 시설은 "출국 심사 후 이용"을 표시한다`
  - `항공사 표시에는 코드, 두 이름, 터미널, 저비용 구분이 있다`
  - `이용 방법은 처음에 접혀 있고 누르면 네 부분이 보인다` → "이럴 때", "준비물", "이용 순서", "주의할 점"
  - `ui 패키지는 플랫폼 전용 코드를 쓰지 않는다` → `packages/ui/src` 파일에 `from 'next`, `from 'expo`, `window.`, `document.`, `localStorage`가 없다
- [ ] **Step 2:** `npx vitest run tests/picker.test.tsx tests/components.test.tsx` → FAIL. `vitest.config.ts`에서 `react-native`를 `react-native-web`으로 연결한다
- [ ] **Step 3: 웹과 앱의 틀을 만든다.** `npx expo install --check`로 Expo SDK 58이 지정한 버전을 맞춘다. `next.config.ts`는 `output: 'export'`, `trailingSlash: true`, `transpilePackages: ['@guide/ui', '@guide/core', 'react-native-web']`, Turbopack의 `react-native` → `react-native-web` 연결과 `.web.tsx` 우선 확장자를 정한다. react-native-web의 스타일이 첫 HTML에 들어가게 `useServerInsertedHTML`로 넣는다. `useSearchParams`를 쓰는 화면은 `Suspense`로 감싼다. 설정은 버전에 따라 다르므로 Next.js 16과 react-native-web 공식 문서를 먼저 확인한다.
- [ ] **Step 4: 공통 화면을 구현한다.** 하단 메뉴 이름은 "시설 · 공항 이용 · 여행 준비 · 회화". 출구가 하나인 터미널은 자동 선택한다. `Txt`는 휴대폰의 글자 크기 설정을 따르고, 웹에서는 루트 글자 크기에 비례한다. 화면 디자인은 `frontend-design` 스킬을 읽고 "이동 중 한 손으로 읽기 쉬움"을 기준으로 잡는다.
- [ ] **Step 5:** `npx vitest run tests/picker.test.tsx tests/components.test.tsx`, `npm run build -w apps/web`, `npm run check:mobile`(`expo export --platform android`)을 함께 실행한다 → 모두 성공. 이후 화면 과제(6–11)도 커밋 전에 `npm run check:mobile`을 실행한다.
- [ ] **Step 6: 커밋** `feat: add shared app shell and airport picker`

### Task 6: 첫 화면, 전체 시설, 안내소

**Files:** Create `packages/ui/src/screens/{Home,Facilities,InfoDesks}.tsx` · Test `tests/facilities.test.tsx`

**Interfaces:** Consumes `useSelection`, `useNow`, `PlaceCard`, `sortNearest`, `searchDetail`, `isOpen`, `CATEGORIES`

- [ ] **Step 1: 실패하는 테스트를 쓴다.**
  - `첫 화면 버튼은 11개 분류와 전체 보기다` → 순서대로 환전, 유심, 화장실, 렌터카, 대중교통, 매표소, 식당, 편의점, 항공권 구매, 안내소, 약국, 전체 시설
  - `모든 분류 화면에 위치 다음으로 "이용 방법"이 있다`
  - `약국이 닫혔거나 없으면 병원, 의약품 파는 가게, 안내소 순으로 안내한다` → "지금 문 연 약국이 없습니다"
  - `약국 화면에서 증상 문장과 응급 연락처로 갈 수 있다` → `/phrases?situation=emergency`, `/prep`
  - `약국 화면에 약 반입 확인 링크가 있다` → `/use/security`
  - `환전을 한 번 누르면 위치가 보인다` → "1층"과 위치 설명
  - `출구를 N에서 S로 바꾸면 방향 글이 바뀐다` → "출구에서 오른쪽" → "출구에서 왼쪽"
  - `출구를 고르지 않으면 층과 설명만 보인다`
  - `방향 기준 문구가 보인다`
  - `전체 시설은 9개 묶음으로 나오고 조사 상태를 표시한다` → 있음 / 없음 / 확인 중
  - `검색창에서 항공사를 찾으면 항공사 화면으로 간다`
  - `안내소는 출구를 바꾸면 순서가 바뀐다`
  - `영업이 끝난 안내소에는 공항 대표 전화가 tel 링크로 보인다`
  - `한국어 응대 구분이 보인다` → "한국어: 통역기·전화 통역"
  - `안내소에서 길 묻기 대화로 갈 수 있다` → `/dialogue?id=where`
- [ ] **Step 2:** `npx vitest run tests/facilities.test.tsx` → FAIL
- [ ] **Step 3: 구현한다.** 무인 안내기는 `category: 'info'`, `desk.kind: 'airport'`, `desk.topics`에 "무인 안내기"가 든 항목이다. 영업이 끝난 안내소가 있을 때 전화번호 옆에 보여준다. 의약품을 파는 가게는 `category: 'shop'`이고 이름이나 설명에 "의약품"이 든 항목이다.
- [ ] **Step 4:** 같은 명령 → PASS
- [ ] **Step 5: 커밋** `feat: add facility and information desk screens`

### Task 7: 음식점

**Files:** Create `packages/ui/src/screens/Food.tsx`, `packages/core/src/food.ts` · Test `tests/food.test.tsx`

**Interfaces (Produces):** `filterFood(items: Facility[], f: { area: 'public'|'airside'; kinds: FoodKind[]; openNow: boolean; time?: 'allday'|'late'|'early'; takeout: boolean; diet: ('vegetarian'|'halal')[] }, now: Date, timeZone: string): Facility[]`

- 심야는 현지 23:00에, 이른 아침은 06:00에 영업하는 곳이다. [계획에서 정함]
- "지금 영업 중"은 영업 여부를 모르는 곳을 뺀다. 마지막 주문 시각이 지났으면 영업 중으로 보지 않는다.

- [ ] **Step 1: 실패하는 테스트를 쓴다.**
  - `기본은 지금 갈 수 있는 곳만 보인다` → 보안구역 음식점이 없다
  - `출국 심사 후로 바꾸면 보안구역 음식점이 보인다`
  - `자정을 넘기는 음식점은 01:00에 영업 중이다`
  - `마지막 주문이 지난 곳은 영업 중 거르기에서 빠진다`
  - `채식 여부가 적히지 않은 곳은 채식 거르기에 나오지 않는다`
  - `푸드코트는 한 줄로 묶이고 누르면 매장이 펼쳐진다`
  - `문 연 음식점이 없으면 영업 중인 편의점을 보여준다` → "지금 문 연 음식점이 없습니다"
  - `알레르기 확인 문구와 식사 대화 링크가 있다` → "알레르기는 매장에 직접 확인하세요", `/dialogue?id=meal`
- [ ] **Step 2:** `npx vitest run tests/food.test.tsx` → FAIL
- [ ] **Step 3:** `filterFood`와 화면을 구현한다. 확인 기한은 90일이다.
- [ ] **Step 4:** 같은 명령 → PASS
- [ ] **Step 5: 커밋** `feat: add restaurant screen`

### Task 8: 항공권 구매, 체크인, 탑승구

**Files:** Create `packages/ui/src/screens/{Airlines,Gates}.tsx` · Test `tests/airlines.test.tsx`, `tests/gates-screen.test.tsx`

**Interfaces:** Consumes `findGates`, `PlaceCard`, `shownStatus`(90일), `normalize`

- [ ] **Step 1: 실패하는 테스트를 쓴다.**
  - `모든 항공사 줄은 AirlineLabel로 표시한다` → 코드 배지와 터미널
  - `구매·변경과 체크인·수하물을 나누어 보여준다`
  - `use가 both면 "같은 곳"이라고 적는다`
  - `판매하지 않는 항공사는 사이트와 전화를 보여주고 구매 가능 목록에서 빠진다` → "공항에서 판매하지 않음"
  - `체크인 카운터만 있고 구매 방법을 모르면 "확인 중"이다`
  - `대행사 이름이 보인다`
  - `구매 가능 목록은 고른 터미널의 항공사만 나온다`
  - `항상 "출발 당일 공항 안내 화면을 확인하세요"와 공동운항 안내가 보인다`
  - `탑승구 12를 찾으면 단계가 순서대로 나온다`
  - `셔틀 단계와 되돌아올 수 없는 구간을 글로 표시한다` → "셔틀 이용", "되돌아올 수 없음"
  - `없는 번호는 "확인되지 않은 탑승구"와 공식 운항 조회 링크만 보여준다`
  - `두 터미널에 같은 번호가 있으면 둘 다 터미널 이름과 함께 보여준다`
  - `결과에는 항상 "탑승구는 바뀔 수 있으니 공항 안내 화면을 확인하세요"가 있다`
- [ ] **Step 2:** `npx vitest run tests/airlines.test.tsx tests/gates-screen.test.tsx` → FAIL
- [ ] **Step 3:** 두 화면을 구현한다. 터미널 이동이 필요한 항공사는 고른 터미널과 다르다는 사실을 맨 위에 적는다.
- [ ] **Step 4:** 같은 명령 → PASS
- [ ] **Step 5: 커밋** `feat: add airline counter and gate screens`

### Task 9: 대중교통, 정류장 표, 교통카드

**Files:** Create `packages/ui/src/screens/{Transit,RouteStops,Cards,CardDetail}.tsx`, `packages/core/src/cards.ts` · Test `tests/transit-screen.test.tsx`, `tests/cards.test.tsx`

**Interfaces:** Consumes `routesTo`, `stopsFor`, `directionFor`, `shownStatus`(90일)

- [ ] **Step 1: 실패하는 테스트를 쓴다.**
  - `교통 화면에 교통카드 설명으로 가는 링크가 있다` → `/cards`
  - `공항에 있는 교통 종류만 묶어서 보여준다`
  - `목적지로 찾으면 가는 방법을 모두 비교해 보여준다` → 노선마다 열차 종류, 시간, 요금, 타는 위치
  - `터미널을 바꾸면 타는 위치가 바뀐다`
  - `그 터미널에 타는 곳이 없으면 다른 터미널로 가야 한다고 알린다` → "제1터미널에서 탑니다"
  - `급행을 고르면 통과역에 "통과"라고 적는다`
  - `정류장을 누르면 요금과 환승이 펼쳐진다` → 버튼의 `aria-expanded`가 `true`
  - `시간이나 요금이 없으면 "확인 중"이다`
  - `정류장이 없는 노선은 표 대신 공식 링크를 보여준다`
  - `reverse가 same이면 "공항으로 돌아올 때는 반대 순서"라고 적는다`
  - `공항 안 정류장 중 고른 터미널에 aria-current가 붙는다`
  - `노선이 빠졌을 수 있다는 안내와 공식 링크가 있다`
  - 교통카드(`tests/cards.test.tsx`):
    - `다섯 가지 방법의 비교를 먼저 보여준다` → 충전식, 휴대폰, 신용카드 바로 대기, 정기권·패스, 1회권
    - `상황을 고르면 맞는 카드가 먼저 나온다` → `recommendCards(cards, countryId, need)`, `need`는 `'short'|'multi'|'nocash'|'phone'|'child'`
    - `내 휴대폰을 고르면 지원하지 않는 휴대폰 카드에 "사용할 수 없음", 모르면 "확인 중"이 나온다`
    - `카드 상세는 고르기, 사기, 충전, 타기, 가게, 돌려받기 순서다`
    - `처음 내는 돈과 실제 쓸 수 있는 돈을 따로 보여준다`
    - `전철과 버스 타는 방법이 나뉘고 추가 표가 필요한 열차가 보인다`
    - `문제 상황을 누르면 할 일과 보여줄 문장이 나온다`
    - `사는 곳에는 고른 출구 기준 방향이 나온다` → `facilityIds`를 `PlaceCard`로 그린다
- [ ] **Step 2:** `npx vitest run tests/transit-screen.test.tsx tests/cards.test.tsx` → FAIL
- [ ] **Step 3:** 구현한다. 정류장 표는 `role="list"`와 `role="listitem"`으로 만들고, 순서 번호를 글로 적는다. 갈라지는 노선은 행선지별 `Route` 두 개로 저장한다. `reverse: 'separate'`면 반대 방향도 별도 `Route`로 저장한다.
- [ ] **Step 4:** 같은 명령 → PASS
- [ ] **Step 5: 커밋** `feat: add transit, stop table and transit card screens`

### Task 10: 공항 이용, 신고, 보안검색, 여행 준비

**Files:** Create `packages/ui/src/screens/{Guide,Prep,OnlineApply,Security,Trouble}.tsx`, `packages/core/src/prep.ts` · Test `tests/guide.test.tsx`, `tests/prep.test.tsx`

**Interfaces (Produces):**
- `USE_TOPICS`: arrival, declareIn, departure, declareOut, security, transfer, caution
- `PREP_TOPICS`: visa, customs, currency, power, emergency. 유심·렌터카·세금 환급은 `howto`의 `sim`, `rental`, `taxrefund`를, 교통카드는 `/cards`를 연결해 같은 설명을 두 번 쓰지 않는다
- `TROUBLE_TOPICS`: delay, missed, connection, baggage, lost, passport, secondary, ill, crime, money, disaster, lasttrain
- `groupPrep(items: PrepItem[], destination: 'KR'|'JP'|'HK', flow: 'outbound'|'return'): { when: PrepItem['when']; items: PrepItem[] }[]` — 돌아올 때는 목적지의 출국 항목과 한국 입국 항목을 합친다
- `onlineItems(items: PrepItem[], destination: 'KR'|'JP'|'HK', flow: 'outbound'|'return'): { now: PrepItem[]; notYet: PrepItem[] }` — `online`이 있는 항목만
- `searchCarry(items: CarryItem[], countryId: Country['id'], q: string): CarryItem[]`
- 체크 저장 키: `airport-guide:prep:<나라>:<outbound|return>`

- [ ] **Step 1: 실패하는 테스트를 쓴다.**
  - `공항의 나라가 먼저 선택되고 한국, 일본, 홍콩으로 바꿀 수 있다`
  - `입국 신고와 출국 신고를 따로 보여준다`
  - `신고 링크에 가짜 사이트 주의 문구가 있다` → "공식 사이트는 신고 비용을 받지 않습니다"는 그 나라 안내에 무료라고 확인된 경우에만, 그 외에는 "주소를 확인하세요"
  - `출국 순서에서 보안검색과 탑승구 찾기로 갈 수 있다` → `/use/security`, `/gates`
  - `보안검색 화면에 "현장 직원 안내가 우선입니다"가 있다`
  - `"파워뱅크"로 찾으면 보조배터리가 나오고 기내와 위탁이 따로 표시된다` → "기내: 조건부", "위탁: 불가"
  - `나라를 바꾸면 그 나라의 반입 규정이 나온다`, `없는 물건은 "확인되지 않은 물건"과 공식 링크를 보여준다`
  - `준비 목록은 시기 순서로 묶이고 필수 구분이 글로 보인다` → "꼭 해야 함", "해당하는 사람만", "하면 편함"
  - `돌아올 때 목록에는 한국 입국 항목이 들어간다`
  - `체크는 다시 열어도 남고 다른 나라 목록에는 영향이 없다`
  - `온라인 신청은 정부 절차와 민간 예약으로 나뉜다`
  - `시작하지 않은 제도에는 신청 버튼이 없다` → "아직 신청할 수 없음"
  - `온라인 신청에는 대상, 시기, 준비물, 비용, 결과물, 못 했을 때의 방법이 보인다`
  - `온라인 신청 화면에서 체크하면 준비 목록에도 체크된다`
  - `공항 이용 맨 위에 "문제가 생겼어요"가 있고 12개 상황이 나온다`
  - `문제 상황에는 지금 할 일, 찾아갈 곳, 연락할 곳, 보여줄 문장이 있다`
  - `비자, 신고, 세관, 반입에는 "출발 전에 공식 안내를 다시 확인하세요"가 붙는다`
  - `안내가 없는 주제는 "확인 중"으로 보인다`
- [ ] **Step 2:** `npx vitest run tests/guide.test.tsx tests/prep.test.tsx` → FAIL
- [ ] **Step 3:** 구현한다. 확인 기한은 180일이다. 단, 신고·비자·반입 규정·온라인 신청·세금 환급은 90일이다. `compare` 표는 좁은 화면에서 행마다 카드로 쌓는다.
- [ ] **Step 4:** 같은 명령과 `npm run check:mobile` → 성공
- [ ] **Step 5: 커밋** `feat: add declaration, security, online application and trouble screens`

### Task 11: 회화와 로비 대화

**Files:** Create `packages/ui/src/screens/{Phrases,Dialogue}.tsx`, `packages/core/src/phrases.ts` · Test `tests/phrases.test.tsx`

**Interfaces (Produces):**
- `fillSlot(local: string, value: string): string` — `○○`을 값으로 바꾼다
- `usePhraseLangs(): Lang[]` — JP `['ja','en']`, HK `['yue','en']`, KR은 고른 언어
- 즐겨찾기 키 `airport-guide:favorites`, 값은 문장 id 배열

- [ ] **Step 1: 실패하는 테스트를 쓴다.**
  - `순서는 응급, 로비 대화, 상황별 문장이다`
  - `공개되지 않은 응급 문장 대신 긴급 전화를 보여준다` → 문장이 없으면 "문장 준비 중"과 `/prep`의 긴급 연락처 링크
  - `로비 대화 12개가 정해진 순서로 나온다` → where, wifi, exchange, sim, ticket, taxi, rental, luggage, pickup, meal, latenight, airline
  - `대화는 묻기, 대답, 이어서 할 말을 모두 보여준다`
  - `일본 공항은 일본어와 엔, 홍콩 공항은 광둥어·영어와 홍콩달러로 바뀐다`
  - `○○ 자리에 화장실을 고르면 "トイレはどこですか？"가 된다`
  - `누르면 현지 글자가 큰 글씨로 뜨고 언어가 ja로 표시된다`, `닫으면 원래 화면으로 돌아온다`
  - `상대가 대답을 누르면 한국어 뜻이 크게 보인다`
  - `검수 전 문장에는 "검수 전"이 붙는다`
  - `해당 언어 음성이 없으면 듣기 버튼이 없다` → `platform.speech.available`이 `false`
  - `즐겨찾기는 다시 열어도 남아 있다`
- [ ] **Step 2:** `npx vitest run tests/phrases.test.tsx` → FAIL
- [ ] **Step 3:** 구현한다. 크게 보기는 React Native의 `Modal`을 쓴다. 환전 문장은 화폐별로 완성된 문장을 따로 둔다. 문장 키는 `exchange.ask.JPY`, `exchange.ask.HKD` 형식이며, 대화 자료의 `exchange.ask.{currency}`를 공항 나라의 화폐로 바꾼다. Task 1의 참조 검사도 이 자리표시를 이해하도록 고친다.
- [ ] **Step 4:** `npx vitest run tests/phrases.test.tsx tests/build-data.test.ts` → PASS
- [ ] **Step 5: 커밋** `feat: add phrases and lobby dialogues`

### Task 12: 오프라인

**Files:** Create `scripts/build-sw.ts`, `apps/web/src/OfflineStatus.tsx`, `apps/web/app/manifest.ts`, `playwright.config.ts`, `e2e/offline.spec.ts`, `apps/web/public/icon-192.png`, `apps/web/public/icon-512.png` · Modify `apps/web/app/layout.tsx`, `apps/web/vercel.json`

앱은 자료를 함께 담아 설치하므로 이 과제는 웹에만 해당한다.

- [ ] **Step 1: 실패하는 E2E를 쓴다.** Playwright는 `npm run build:preview` 결과를 `npm run preview`로 띄우고 360×740, `Asia/Seoul`로 실행한다. 데이터는 `E2E_FIXTURE=1`일 때 `build-data.ts`가 `tests/fixtures/content.ts`를 읽게 한다.
  - `저장이 끝나면 인터넷 없이 네 메뉴가 열린다` → "오프라인에서도 볼 수 있음" 확인 → `context.setOffline(true)` → 새로고침 → 네 메뉴 제목 확인
  - `저장 도중 끊기면 완료 표시가 없다` → `**/data/airports/*.json`의 서비스 워커 요청을 실패시키고 5초 동안 문구가 없는지 확인
  - `오프라인에서는 외부 링크에 안내가 붙는다` → "인터넷 연결 필요"
- [ ] **Step 2:** `npx playwright install chromium` 후 `npx playwright test e2e/offline.spec.ts` → FAIL
- [ ] **Step 3:** 구현한다. `build-sw.ts`는 `workbox-build`의 `generateSW`로 `apps/web/out`의 `**/*.{js,css,html,txt,json,png,svg,woff2}`를 모두 저장 목록에 넣고 `out/sw.js`를 쓴다. `ignoreURLParametersMatching: [/.*/]`로 `?` 뒤 값이 달라도 저장된 페이지를 쓰게 한다. Next.js가 화면을 옮길 때 받는 `.txt` 파일도 오프라인에서 열리는지 확인한다. 완료 표시는 서비스 워커가 활성화된 뒤에만 한다. 새 버전이 있으면 "새 정보가 있습니다 · 새로고침" 버튼을 보이고, 읽는 중에 저절로 새로고침하지 않는다. `vercel.json`에서 `/sw.js`는 캐시하지 않게 한다.
- [ ] **Step 4:** 같은 명령 → PASS
- [ ] **Step 5: 커밋** `feat: make the guide available offline`

### Task 13: 간사이공항 시설 자료

**Files:** Create `data/countries.json`, `data/airports.json`, `data/airports/KIX/{terminals,facilities,directions}.json`, `scripts/review-list.ts` · Test `tests/kix-data.test.ts`

**조사 규칙**
- 출처는 `kansai-airport.or.jp`와 해당 시설 운영사의 공식 페이지만 쓴다. 검색 요약만 보고 적지 않고 원문을 연다.
- 제1터미널은 개보수로 바뀌었고 국제선 새 구역이 2026년 6월에 열렸다는 보도가 있다. 페이지의 갱신일이나 현재 층별 지도로 지금 배치인지 확인한다.
- 방향은 공식 층별 지도에서 입국장 출구와 시설이 모두 보일 때만 적는다. 지도에 나온 출구 이름을 그대로 쓴다.
- 확인하지 못한 값은 비운다. 분류를 조사했지만 공식 자료가 없으면 `survey`를 `unknown`으로 둔다.
- 공항 사이트의 이용 조건을 읽는다. 목록을 자동으로 긁어 오는 것을 금지하면 필요한 페이지만 직접 열어 사실만 옮긴다.

- [ ] **Step 1: 실패하는 테스트를 쓴다.**

```ts
test('간사이 자료가 검증을 통과한다', () => expect(() => buildData(readAll(), 'preview')).not.toThrow())
test('두 터미널의 모든 분류에 조사 상태가 있다', () => {
  for (const t of kix.terminals) expect(Object.keys(t.survey).sort()).toEqual(CATEGORIES.map(c => c.id).sort())
})
test('"있음"인 분류에는 시설이 하나 이상 있다', () => {
  for (const t of kix.terminals) for (const [c, s] of Object.entries(t.survey))
    if (s === 'present' && !['airline', 'rail', 'bus'].includes(c))
      expect(kix.facilities.some(f => f.terminalId === t.id && f.category === c), `${t.id} ${c}`).toBe(true)
})
test('초안에도 출처와 확인 날짜가 있다', () => {
  for (const x of [...kix.facilities, ...kix.directions]) if (x.status === 'draft') { expect(x.sourceUrl).toBeTruthy(); expect(x.checkedAt).toBeTruthy() }
})
```

`readAll()`은 `scripts/build-data.ts`에서 내보내며 `data/`를 읽어 `buildData`의 입력을 만든다.

- [ ] **Step 2:** `npx vitest run tests/kix-data.test.ts` → FAIL
- [ ] **Step 3: 터미널, 입국장 출구, 공항 기본 정보를 입력한다.** 대표 전화, 공식 지도, 공식 운항 조회 링크를 포함한다.
- [ ] **Step 4: 첫 화면 11개 분류 중 시설에 해당하는 항목을 두 터미널에서 조사한다.** 환전, 유심, 화장실, 렌터카, 매표소, 식당, 편의점, 안내소, 약국. 약국이 닫혔을 때 안내할 병원과 의약품 파는 가게도 함께 조사한다.
- [ ] **Step 5: 나머지 분류를 5-1 표 순서대로 조사한다.**
- [ ] **Step 6: 확인된 것만 출구별 방향을 입력한다.**
- [ ] **Step 7: `npm run review`를 만든다.** `docs/review/KIX.md`에 `draft` 항목을 분류별 표(이름, 위치, 방향, 출처 링크, 확인란)로 쓰고, 맨 위에 초안·확인 중·방향 없음 개수를 적는다.
- [ ] **Step 8:** `npx vitest run tests/kix-data.test.ts` → PASS
- [ ] **Step 9: 커밋** `feat: add Kansai airport facility drafts`

### Task 14: 간사이공항 교통, 항공사, 탑승구 자료

**Files:** Create `data/airports/KIX/{transit,airlines,gates}.json` · Modify `tests/kix-data.test.ts`

- [ ] **Step 1: 테스트를 추가한다.**

```ts
test('철도 두 회사의 노선이 모두 있다', () =>
  expect(new Set(kix.routes.filter(r => r.kind === 'rail').map(r => r.operator))).toEqual(new Set(['난카이 전철', 'JR 서일본'])))
test('정류장 표가 있는 노선은 공항에서 시작하고 두 곳 이상이다', () => {
  for (const r of kix.routes.filter(r => r.stops.length)) { expect(r.stops.length).toBeGreaterThan(1); expect(r.stops[0].nameKo).toContain('간사이공항') }
})
test('모든 열차 종류는 두 정류장 이상에 선다', () => {
  for (const r of kix.routes.filter(r => r.stops.length)) for (const s of r.services)
    expect(r.stops.filter(x => x.serves.includes(s.id)).length, `${r.id} ${s.id}`).toBeGreaterThan(1)
})
test('같은 터미널의 탑승구 범위는 겹치지 않는다', () => {
  for (const a of kix.gates) for (const b of kix.gates)
    if (a.id < b.id && a.terminalId === b.terminalId && a.flights === b.flights) expect(a.to < b.from || b.to < a.from, `${a.id} ${b.id}`).toBe(true)
})
```

- [ ] **Step 2:** `npx vitest run tests/kix-data.test.ts` → FAIL
- [ ] **Step 3: 철도를 입력한다.** 난카이 전철과 JR 서일본 공식 사이트에서 공항발 열차 종류, 정류장 순서, 정차 여부, 시간, 요금, 승차권을 확인한다. 철도역이 제1터미널에만 연결되는지와 제2터미널 셔틀 타는 곳을 공항 공식 안내로 확인한다.
- [ ] **Step 4: 공항버스를 모두, 시내·시외버스는 주요 노선을 입력한다.** 정류장 번호는 공항 공식 버스 안내에서 터미널별로 옮긴다. 심야버스, 택시, 배도 공식 안내에 있으면 넣는다.
- [ ] **Step 5: 한국 노선을 운항하는 항공사부터, 이어서 나머지 여객 항공사를 입력한다.** 공항 공식 항공사 목록을 기준으로 한다. 판매 여부를 공식 안내에서 찾지 못하면 `unknown`으로 둔다. 이용 터미널, 일반·저비용 구분, 항공동맹을 함께 넣는다.
- [ ] **Step 6: 탑승구 구역을 입력한다.** 공식 층별 지도의 번호 범위와 셔틀 이용 여부를 따른다. 되돌아올 수 없는지 확인되지 않으면 `noReturn`을 적지 않는다.
- [ ] **Step 7:** `npm run review` 후 `npx vitest run tests/kix-data.test.ts` → PASS
- [ ] **Step 8: 커밋** `feat: add Kansai transit, airline and gate drafts`

### Task 15: 한국·일본·홍콩 안내 자료

**Files:** Create `data/guides/{common,KR,JP,HK}.json`, `data/prep/{KR,JP,HK}.json`, `data/carry/{KR,JP,HK}.json`, `data/cards/{KR,JP,HK}.json` · Test `tests/guide-content.test.ts`

**공식 출처**

| 내용 | 한국 | 일본 | 홍콩 |
|---|---|---|---|
| 출입국 | 법무부 출입국 | 출입국재류관리청, 디지털청(Visit Japan Web) | 입경사무처 |
| 검역 | 질병관리청(Q-CODE) | 후생노동성 | 위생서 |
| 세관 | 관세청 | 일본 세관 | 해관 |
| 보안·반입 | 국토교통부, 한국교통안전공단 | 국토교통성 | 민항처 |
| 약 반입 | 식품의약품안전처 | 후생노동성 | 위생서 |
| 운전 | 한국도로교통공단, 경찰청 | 경찰청 | 운수서 |
| 교통카드 | 각 카드 운영사, 서울시 | 각 카드 운영사(ICOCA는 JR 서일본) | 옥토퍼스, MTR |
| 세금 환급 | 관세청, 국세청 | 국세청, 세관, 관광청 | 해관 |
| 여권·병역·면허 | 외교부, 병무청, 한국도로교통공단 | — | — |
| 동식물 | 농림축산검역본부 | 동물검역소, 식물방역소 | 어농자연호리서 |

비자는 외교부 해외안전여행과 목적지 정부 안내를 함께 확인한다. 스펙 8의 조사 결과는 검색 요약이므로 출처로 쓰지 말고 원문을 연다. 서로 다르면 원문을 따르고, 스펙의 조사 결과도 고친다.

- [ ] **Step 1: 실패하는 테스트를 쓴다.**

```ts
const COUNTRIES = ['KR', 'JP', 'HK'] as const
test('모든 나라와 분류에 이용 설명이 있다', () => expect(missingHowTo(content)).toEqual([]))
test('나라마다 공항 이용 7개, 여행 준비 5개 주제가 있다', () => {
  for (const c of COUNTRIES) {
    for (const t of USE_TOPICS) expect(guideFor(content.guides, c, 'use', t), `${c} ${t}`).toBeTruthy()
    for (const t of PREP_TOPICS) expect(guideFor(content.guides, c, 'prep', t), `${c} ${t}`).toBeTruthy()
  }
})
test('모든 설명은 상황, 순서, 출처를 갖고 초안이다', () => {
  for (const g of content.guides) { expect(g.situation.length, g.id).toBeGreaterThan(0); expect(g.steps.length, g.id).toBeGreaterThan(0)
    expect(g.sourceUrl, g.id).toBeTruthy(); expect(g.status, g.id).toBe('draft') }
})
test('유심 설명은 네 가지 방법을 비교한다', () => {
  for (const c of COUNTRIES) expect(guideFor(content.guides, c, 'howto', 'sim')!.compare!.rows.map(r => r[0])).toEqual(['유심', 'eSIM', '포켓 와이파이', '로밍'])
})
test('나라마다 갈 때와 돌아올 때 준비 항목이 있다', () => {
  for (const c of ['JP', 'HK'] as const) for (const f of ['outbound', 'return'] as const) expect(groupPrep(content.prep, c, f).length, `${c} ${f}`).toBeGreaterThan(0)
})
test('나라마다 문제 상황 12개가 있다', () => {
  for (const c of COUNTRIES) for (const t of TROUBLE_TOPICS) expect(guideFor(content.guides, c, 'trouble', t), `${c} ${t}`).toBeTruthy()
})
test('스펙 5-14의 카드가 모두 있고 설명이 빠지지 않았다', () => {
  const names = content.cards.map(c => c.nameKo).join(' ')
  for (const n of ['티머니', '이즐', '기후동행카드', 'K-패스', 'ICOCA', 'Suica', 'PASMO', '옥토퍼스']) expect(names).toContain(n)
  for (const c of content.cards) { expect(c.goodFor.length, c.id).toBeGreaterThan(0); expect(c.ride.rail.length + c.ride.bus.length, c.id).toBeGreaterThan(0)
    expect(c.problems.length, c.id).toBeGreaterThanOrEqual(4); expect(c.officialUrl, c.id).toMatch(/^https:/) }
})
test('JESTA는 아직 신청할 수 없음이다', () => expect(content.prep.find(p => /JESTA/.test(p.title))!.online!.available).toBe('notyet'))
test('온라인 신청 가능 항목에는 공식 링크와 대신할 방법이 있다', () => {
  for (const p of content.prep.filter(p => p.online?.available === 'now')) { expect(p.link?.url, p.id).toMatch(/^https:/); expect(p.online!.fallback, p.id).toBeTruthy() }
})
test('나라마다 스펙의 반입 물건 10종이 있다', () => {
  for (const c of COUNTRIES) for (const q of ['액체', '보조배터리', '라이터', '칼', '약', '음식', '화장품', '노트북', '스프레이', '면세 액체'])
    expect(searchCarry(content.carry, c, q).length, `${c} ${q}`).toBeGreaterThan(0)
})
```

공통 설명처럼 공식 출처가 따로 없는 일반 안내는 관련 공항의 공식 시설 안내를 `sourceUrl`로 쓴다. 공식 원문에서 확인하지 못한 규정은 추측하지 않는다. 이 경우 `steps`에 "공식 안내에서 확인하세요"와 링크만 넣고, 확인하지 못한 내용을 `docs/review/`의 맨 위에 적는다. 반입 여부를 확인하지 못한 물건은 `limited`와 "공식 안내 확인 필요"로 적는다.

- [ ] **Step 2:** `npx vitest run tests/guide-content.test.ts` → FAIL
- [ ] **Step 3: 신고, 보안검색, 반입 물건을 세 나라 순서대로 쓴다.** 한국은 한국 국적자의 출국·귀국 기준이다.
- [ ] **Step 4: 준비 목록을 쓴다.** 스펙 5-17의 16개 항목을 빠짐없이 다루고, 어떤 나라에 해당하지 않는 항목은 넣지 않는다. 의무 여부는 공식 원문에 있는 표현을 따른다.
- [ ] **Step 5: 온라인 신청을 조사한다.** 스펙 5-20 표의 후보를 한 줄씩 공식 원문에서 확인한다. `docs/review/online.md`에 후보마다 결과(온라인 가능 / 방문만 가능 / 아직 시작 안 함 / 확인 못 함)와 출처를 적어, 빠뜨린 후보가 없음을 보인다. 표에 없는 절차를 찾으면 추가한다.
- [ ] **Step 6: 교통카드를 쓴다.** 스펙 5-14의 카드와 항목을 모두 다룬다. 신용카드 바로 대기도 카드 한 종류로 넣는다. 개찰구 문제는 `problems`에, 역무원에게 보여줄 문장은 Task 16에서 만들고 연결한다.
- [ ] **Step 7: 유심, 렌터카, 세금 환급, 문제 상황을 나라별로 쓴다.** 스펙 5-15, 5-16, 5-21, 5-22의 항목을 모두 담는다. 일본 세금 환급은 2026년 11월 1일 이후의 방식만 쓴다.
- [ ] **Step 8: 나머지 분류의 이용 설명을 쓴다.**
- [ ] **Step 9:** 같은 명령 → PASS. `npm run review`가 `docs/review/{KR,JP,HK}.md`를 쓰도록 넓힌다.
- [ ] **Step 10: 커밋** `feat: add country guide drafts for Korea, Japan and Hong Kong`

### Task 16: 일본어·영어 회화 자료

**Files:** Create `data/phrases/{ja,en,dialogues}.json` · Test `tests/phrase-content.test.ts`

- [ ] **Step 1: 실패하는 테스트를 쓴다.**

```ts
test('일본어와 영어의 문장 키가 같다', () => expect(keys('ja')).toEqual(keys('en')))
test('11개 상황마다 표지판 단어와 말할 문장이 있다', () => {
  for (const s of SITUATIONS) for (const kind of ['sign', 'say']) expect(phrases.some(p => p.situation === s && p.kind === kind), `${s} ${kind}`).toBe(true)
})
test('민감한 상황은 모두 표시되고 검수 전이다', () => {
  for (const p of phrases) { if (['emergency', 'immigration'].includes(p.situation) || /알레르기/.test(p.ko)) expect(p.sensitive, p.id).toBe(true)
    expect(p.reviewed, p.id).toBe(false) }
})
test('로비 대화는 12개다', () => expect(dialogues).toHaveLength(12))
```

`keys(lang)`은 `Phrase.id`에서 언어를 뺀 문장 키를 정렬해 돌려준다.

- [ ] **Step 2:** `npx vitest run tests/phrase-content.test.ts` → FAIL
- [ ] **Step 3:** 스펙 5-9와 5-10의 모든 단어, 문장, 대답을 넣는다. 약국에서 증상을 말하는 문장(머리·배가 아파요, 열이 나요, 약국은 어디예요?)과 보안검색에서 쓰는 문장(이것은 약이에요, 의료기기를 쓰고 있어요), 교통카드 문장(카드가 안 돼요, 충전해 주세요, 잔액이 부족해요, 환불해 주세요, 들어올 때 안 찍혔어요), 문제 상황 문장(비행기가 취소됐어요, 세금 환급은 어디에서 해요?)을 더하고 카드의 `phraseId`를 연결한다. 스펙의 번역 초안을 시작점으로 쓰고 모두 `reviewed: false`로 둔다.
- [ ] **Step 4:** 같은 명령 → PASS. `npm run review`가 `docs/review/phrases.md`도 쓰게 한다.
- [ ] **Step 5: 커밋** `feat: add Japanese and English phrase drafts`

### Task 17: 전체 확인과 의뢰자 확인

**Files:** Create `e2e/journey.spec.ts`, `e2e/a11y.spec.ts`, `README.md`

- [ ] **Step 1: 테스트용 자료로 E2E를 쓴다.**
  - `공항 선택 후 두 번 안에 환전 위치를 본다`
  - `목적지 검색에서 정류장 표까지 간다`
  - `스펙 5-23의 모든 단계에서 해당 화면으로 갈 수 있다`
  - `모든 경로에 360px와 루트 글자 크기 200%에서 가로 스크롤이 없다` → `document.documentElement.scrollWidth <= clientWidth`
  - `모든 경로에 axe의 serious, critical 위반이 없다`
  - `모든 버튼과 메뉴 링크가 44×44px 이상이다`
- [ ] **Step 2: 확인을 동시에 실행한다.** 서로 영향을 주지 않는 `npm test`, `npm run typecheck`, `npm run check:mobile`을 함께 돌리고, 이어서 `E2E_FIXTURE=1 npm run build:preview`와 `npm run e2e`를 실행한다. → 모두 PASS. 실패는 고치고 다시 실행한다.
- [ ] **Step 3: 공개용 빌드를 확인한다.** `npm run build` 후 `apps/web/out/data/`에 `"status":"draft"`가 없어야 한다.
- [ ] **Step 4: 실제 간사이 자료로 `npm run build:preview`를 만들고 직접 눌러 본다.** 네 메뉴와 첫 화면 버튼 12개를 휴대폰 크기로 확인하고 화면을 찍는다.
- [ ] **Step 5: `README.md`를 쓴다.** 실행 방법, 자료를 고치는 방법, `draft`를 `verified`로 바꾸는 조건을 적는다.
- [ ] **Step 6: 커밋** `test: verify the Kansai guide end to end`
- [ ] **Step 7: 의뢰자에게 보여준다.** 미리보기 주소, `docs/review/`의 확인 목록, 채우지 못한 항목의 개수를 전한다. 물어볼 것: 화면이 쓰기 편한가, 빠진 정보가 있는가, 어떤 초안을 확인됨으로 바꿀 것인가. 답을 받은 뒤 나머지 공항과 앱 계획을 쓴다. Vercel 배포는 이때 따로 승인을 받는다.

# 전체 공항 기본 정보와 인천공항 상세 Implementation Plan

> **상태:** 모든 작업이 끝나 `main`에 들어갔다(2027-01-01 확인). 아래 네모 칸은 작업하면서 표시하지 않은 것일 뿐, 남은 일이 아니다. 남은 일은 `docs/superpowers/specs/2026-12-30-five-airports-and-easy-arrival-design.md`의 6절에 있다.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 한국, 일본, 홍콩의 모든 공항을 고를 수 있게 하고, 인천공항을 간사이공항처럼 시설, 교통, 항공사, 탑승구까지 볼 수 있게 한다.

**Architecture:** 공항 목록(`data/airports.json`)에 기본 정보를 모두 싣고, `data/airports/<id>/` 폴더가 있는 공항만 상세 화면을 연다. 폴더가 없으면 기본 정보 화면을 보여준다. 인천공항 시설과 카운터는 이용 허락이 열린 공공데이터를 스크립트로 받아 초안으로 만들고, 방향은 공식 배치도의 출입구 번호로 계산한다.

**Tech Stack:** 기존과 같다. TypeScript, React Native, react-native-web, Expo SDK 58, Next.js 16, Vitest, zod 4, Playwright. 새 패키지는 넣지 않는다.

**Spec:** `docs/superpowers/specs/2026-12-29-airport-guide-design.md` (특히 5, 5-1, 5-2, 5-4, 7, 8, 9)

## 이번 계획의 범위

- **1부 (Task 1–5):** 공항 113곳의 기본 정보. 한국 15, 일본 97, 홍콩 1. 1부만 끝나도 쓸 수 있는 상태다.
- **2부 (Task 6–12):** 인천공항 제1·제2여객터미널과 탑승동 상세.
- **다음 계획:** 김포, 나리타, 하네다, 홍콩 상세와 광둥어 회화.
- Vercel 배포, 원격 저장소, 앱 출시는 하지 않는다.

## 의뢰자가 할 일

| 할 일 | 필요한 때 | 없으면 |
|---|---|---|
| 공공데이터포털(data.go.kr)에 가입해 아래 두 자료를 "활용신청"하고, 받은 인증키를 프로젝트 폴더의 `.env.local`에 `DATA_GO_KR_KEY=키`로 직접 적는다. 무료이고 개발용은 자동 승인이다 | Task 9 시작 전 | Task 11을 먼저 한다. 인천 시설과 카운터는 비어 있는 채로 남고, 완료 보고에 그 사실을 적는다 |
| (선택) 인천국제공항공사(1577-2600)에 홈페이지 자료 이용과 세부 페이지 연결을 문의한다 | 공개 전 | 홈페이지 첫 화면만 연결하고 목록은 옮기지 않는다 |

- [여객터미널 시설정보 현황 15095064](https://www.data.go.kr/data/15095064/openapi.do): 시설명, 위치, 층, 일반·면세 구역, 운영 시간
- [항공기 운항 현황 상세 조회 15140153](https://www.data.go.kr/data/15140153/openapi.do): 항공사, 터미널, 체크인 카운터, 탑승구

## Global Constraints

간사이 계획(`2026-12-29-kansai-airport-guide.md`)의 Global Constraints를 그대로 따르고, 아래를 더한다.

- `packages/ui`에는 HTML 태그, CSS, `window.`, `document.`, `localStorage`, `next/*`, `expo-*`를 쓰지 않는다.
- 조사하거나 자동으로 받은 정보는 모두 `draft`다. **의뢰자가 확인했다고 말한 항목만 `verified`로 바꾼다.**
- **인천공항 홈페이지(airport.kr)는 무단 복제와 배포를 금지하고 인용을 일부로 제한하며, 세부 화면 연결을 허용하지 않는다.** 필요한 사실만 옮기고 문장, 표, 그림, 목록을 통째로 옮기지 않는다. `sourceUrl`과 화면의 링크는 `https://www.airport.kr/`만 쓰고, 어느 메뉴인지는 `sourcePage`에 적는다.
- 시설과 카운터 목록은 이용허락범위가 "제한 없음"인 공공데이터에서만 받는다.
- 자동 접근을 거절하거나 `robots.txt`로 막은 곳은 읽지 않는다. 확인한 곳: 한국공항공사(airport.co.kr), 공항철도(arex.or.kr), 간사이공항. 다른 공식 자료를 쓰거나 비워 둔다.
- 인증키는 `.env.local`에만 둔다. 화면, 기록, 오류 문구, 커밋, `VITE_` 변수에 넣지 않는다. 파일 내용을 출력하지 않는다.
- 운항 자료에서 항공편별 탑승구와 시각은 저장하지 않는다. 항공사별로 자주 쓰는 카운터 구역만 저장한다.
- `service`는 지금 정기 여객편 기준이다: `international`, `domestic`, `none`.
- 가짜 자료는 `tests/fixtures/`에만 둔다.
- 오래 걸리는 확인은 서로 겹치지 않게 나누어 동시에 돌린다. 단, `npm run check:mobile`은 웹 빌드와 동시에 돌리지 않는다.

## Review Focus

1. 기본 정보만 있던 공항을 저장해 둔 사람에게 나중에 상세가 생긴 경우(또는 반대): 오류 대신 터미널 선택(또는 기본 정보)이 나온다. (Task 2)
2. "3층 11번 출입구"처럼 다른 층에도 출입구 번호가 적힌 시설: 1층 출구 기준 화살표가 나오지 않는다. (Task 6)
3. 같은 이름의 환전소가 여러 곳인 공항에서 검색한 경우: 한 이름이 결과를 다 차지하지 않는다. (Task 7)
4. 공공데이터가 오류 문서나 일부만 돌려준 경우: 기존 자료를 지우지 않고 멈추며, 인증키를 출력하지 않는다. (Task 8)
5. 의뢰자가 확인한 시설의 위치가 다음에 받은 자료에서 바뀐 경우: "확인됨"이 풀리고 바뀐 목록에 나온다. (Task 8)

## 파일 구조

```
packages/core/src/schema.ts            공항 기본 정보, sourcePage, doorMap, door
packages/core/src/directions.ts        출입구 번호로 방향 계산
packages/core/src/search.ts            공항 별칭, 같은 이름 묶기
packages/ui/src/state/selection.tsx    상세가 없는 공항 고르기, useAirport, useViewTerminal
packages/ui/src/screens/AirportBasic.tsx  (새 파일) 기본 정보 화면
scripts/icn/api.ts                     (새 파일) 공공데이터 받기
scripts/icn/facilities.ts              (새 파일) 시설 자료 바꾸기와 합치기
scripts/icn/departures.ts              (새 파일) 항공사별 터미널과 카운터 구역
scripts/icn/import.ts                  (새 파일) 실행 파일
data/airports.json                     113곳
data/airports/ICN/{terminals,facilities,directions,airlines,gates,transit}.json
tests/{airport-basic.test.tsx,airports-data.test.ts,icn-import.test.ts,icn-data.test.ts}
docs/review/{airports,ICN}.md          확인 목록
```

---

# 1부. 전체 공항 기본 정보

### Task 1: 공항 기본 정보의 자료형과 빌드

**Files:** Modify `packages/core/src/{schema,search}.ts`, `scripts/build-data.ts`, `data/airports.json`, `tests/fixtures/content.ts`, `tests/search.test.ts`, 설계 문서 5·7·8 · Test `tests/build-data.test.ts`

**Interfaces — Produces:**
- `checkedShape.sourcePage?: string` (모든 확인 항목 공통. 예: `교통·주차 > 버스정차장 안내`)
- `AirportSchema = checked({...})`: `international`을 없애고 `service: 'international' | 'domestic' | 'none'`, `aliases?: string[]`, `hasDetail: boolean`(기본값 `false`)을 더한다
- `SERVICE_LABELS = { international: '국제선', domestic: '국내선만', none: '정기 여객편 없음' }`
- `searchAirports(airports, q)`: 별칭도 찾고, 순서는 국제선, 국내선, 정기편 없음. 같은 묶음 안에서는 `hasDetail`이 먼저

- [ ] **Step 1: 실패하는 테스트를 쓴다.** 고정 자료에 기본 정보만 있는 공항 두 곳을 더한다: `TBS`(KR, `기본공항`, `domestic`, 별칭 `['옛기본']`, `phone`과 `transitSummary` 있음), `TNO`(JP, `중단공항`, `none`, `operating: false`, `notice: '활주로 공사로 쉽니다'`).

```ts
test('상세 폴더가 있는 공항만 hasDetail이 켜진다', () => {
  const { content: c } = buildData(input, 'preview')
  expect(Object.fromEntries(c.airports.map(a => [a.id, a.hasDetail]))).toEqual({ TST: true, THK: true, TBS: false, TNO: false })
})
test('운영하지 않는 공항에 안내가 없으면 빌드가 실패한다', () =>
  expect(() => buildData(withAirport('TNO', { notice: undefined }), 'preview')).toThrow(/TNO.*notice/))
test('공개용은 확인 전 공항의 이름과 공식 사이트만 남기고 운영 중단은 숨기지 않는다', () => {
  const a = buildData(withAirport('TNO', { status: 'draft', phone: '+81-1' }), 'public').content.airports.find(x => x.id === 'TNO')!
  expect(a).toMatchObject({ nameKo: '중단공항', operating: false, status: 'unverified', siteUrl: expect.any(String) })
  expect(a.notice ?? a.phone ?? a.transitSummary ?? a.mapUrl ?? a.flightStatusUrl).toBeUndefined()
})
test('시설이 있는 분류는 조사표에 적지 않아도 있음이 되고, 나머지는 확인 중이 된다', () => {
  const t = buildData(withSurvey('T1', {}), 'preview').details[0].terminals[0]
  expect(t.survey.exchange).toBe('present'); expect(t.survey.laundry).toBe('unknown')
  expect(Object.keys(t.survey)).toHaveLength(CATEGORIES.length)
})
test('별칭으로 공항을 찾고 국제선, 국내선, 정기편 없음 순으로 놓는다', () => {
  expect(searchAirports(content.airports, '옛기본').map(a => a.id)).toEqual(['TBS'])
  expect(searchAirports(content.airports, '').map(a => a.service)).toEqual(['international', 'international', 'domestic', 'none'])
})
```

- [ ] **Step 2:** `npx vitest run tests/build-data.test.ts tests/search.test.ts` → FAIL (`hasDetail` 없음)
- [ ] **Step 3: 자료형과 빌드를 구현한다.** `hasDetail`은 입력값을 믿지 않고 `buildData`가 `details`로 다시 정한다. 조사표는 시설(`absent` 제외)이 있으면 `present`, 아니면 적힌 값, 없으면 `unknown`으로 채운다. 간사이공항 기록은 `service: 'international'`, `status: 'draft'`, 출처, 날짜로 옮긴다.
- [ ] **Step 4: 설계 문서를 고친다.** 5에 "상세가 없는 공항은 기본 정보 화면을 보여준다", 7의 공항에 별칭·정기 여객편·상태·출처·확인 날짜, 8에 이 문서의 airport.kr 이용 조건과 공공데이터 두 건을 적는다.
- [ ] **Step 5:** `npm test`와 `npm run typecheck`를 동시에 → PASS
- [ ] **Step 6: 커밋** `feat: add basic airport data with service, source and detail flag`

### Task 2: 상세가 없는 공항도 고를 수 있게 하기

**Files:** Create `packages/ui/src/screens/AirportBasic.tsx`, `tests/airport-basic.test.tsx` · Modify `packages/ui/src/state/selection.tsx`, `packages/ui/src/app.tsx`, `packages/ui/src/screens/{Main,Dialogue}.tsx`, `packages/ui/src/components/{Page,HowTo,PhraseCard,StatusLine}.tsx`

**Interfaces**
- Consumes: `Airport.hasDetail`, `SERVICE_LABELS` (Task 1)
- Produces: `useAirport(): { airport: Airport; country: Country } | null` — 상세가 없어도 고른 공항을 돌려준다. `useOptionalSelection()`은 지금처럼 상세와 터미널이 있을 때만 값을 준다
- 나라, 오늘 날짜, 운영 중단 안내, 회화 언어, 이용 방법은 `useAirport()`를 쓴다. 회화 언어 선택(`LangPicker`)은 보고 있는 나라가 한국이면 공항을 고르지 않았어도 나온다

- [ ] **Step 1: 실패하는 테스트를 쓴다.**

```ts
const BASIC = { airportId: 'TBS', terminalId: null, exitId: null }
test('상세가 없는 공항은 기본 정보를 보여주고 없는 파일을 받지 않는다', async () => {
  const asked: string[] = []   // loadJson을 감싸 요청한 경로를 모은다
  renderApp('/airport', { selection: BASIC, platform: { loadJson: spy(asked) } })
  expect(await screen.findByRole('heading', { name: '기본공항' })).toBeTruthy()
  for (const t of ['상세 안내 준비 중', '국내선만', '공항 공식 사이트']) expect(screen.getByText(t)).toBeTruthy()
  expect(asked).toEqual(['content.json'])
})
test.each(['/transit', '/food', '/gates', '/airlines', '/facility?category=exchange'])('%s 도 오류 대신 기본 정보로 간다', async path => {
  renderApp(path, { selection: BASIC })
  expect(await screen.findByText('상세 안내 준비 중')).toBeTruthy()
})
test('나라별 안내는 고른 공항의 나라로 나온다', async () => {
  renderApp('/prep', { selection: BASIC }); expect(await screen.findByRole('button', { name: '한국', pressed: true })).toBeTruthy()
})
test('한국 공항에서는 회화 언어를 고를 수 있다', async () => {
  renderApp('/phrases', { selection: BASIC }); expect(await screen.findByText('볼 언어')).toBeTruthy()
})
test('운영하지 않는 공항은 모든 화면 위에 이유가 나온다', async () => {
  renderApp('/prep', { selection: { ...BASIC, airportId: 'TNO' } }); expect((await screen.findByRole('alert')).textContent).toContain('활주로 공사로 쉽니다')
})
test('저장해 둔 공항에 상세가 생기면 터미널을 고르게 한다', async () => {
  renderApp('/airport', { selection: { ...T1N, terminalId: null, exitId: null } }); expect(await screen.findByRole('heading', { name: '터미널을 선택하세요' })).toBeTruthy()
})
test('저장해 둔 공항의 상세가 없어지면 기본 정보가 나온다', async () => {
  renderApp('/airport', { selection: { airportId: 'TBS', terminalId: 'T1', exitId: 'N' } }); expect(await screen.findByText('상세 안내 준비 중')).toBeTruthy()
})
test('홈에는 고른 공항이 보이고 공항 선택으로 되돌아가지 않는다', async () => {
  renderApp('/', { selection: BASIC }); expect(await screen.findByText(/기본공항/)).toBeTruthy(); expect(screen.queryByText('공항을 선택하세요')).toBeNull()
})
```

- [ ] **Step 2:** `npx vitest run tests/airport-basic.test.tsx` → FAIL
- [ ] **Step 3: `selection.tsx`를 고친다.** 공항을 열 때 `hasDetail`이 아니면 파일을 받지 않고 `{ airportId, terminalId: null, exitId: null }`을 저장한 뒤 `ready`로 바꾼다. `useAirport()`를 만들고 위에 적은 곳에서 쓴다.
- [ ] **Step 4: `AirportBasic`을 만들고 `app.tsx`에서 연결한다.** 공항이 필요한 주소인데 상세가 없으면 이 화면을 그린다. 순서: 이름과 코드, "상세 안내 준비 중", 정기편 구분, 도시까지 가는 방법, 대표 전화, 공식 사이트·지도·운항 조회 링크(있는 것만), `StatusLine`(180일), 이 나라에서 볼 수 있는 안내(`/use?topic=arrival`, `/prep`, `/cards`, `/phrases`), `공항 바꾸기`. 홈의 공항 카드는 `기본 정보 보기`로 이 화면에 연결한다.
- [ ] **Step 5: `StatusLine`에 `sourcePage`를 보여준다.** "출처 보기" 옆에 `메뉴: 교통·주차 > 버스정차장 안내`처럼 적는다. 테스트를 `tests/components.test.tsx`에 하나 더한다.
- [ ] **Step 6:** `npm test`와 `npm run typecheck`를 동시에 → PASS
- [ ] **Step 7: 커밋** `feat: show a basic info screen for airports without detail`

### Task 3: 공항이 많을 때의 선택 화면

**Files:** Modify `packages/ui/src/screens/{Picker,Main}.tsx` · Test `tests/picker.test.tsx`, `tests/main.test.tsx`

**Interfaces — Consumes:** `searchAirports`, `SERVICE_LABELS`, `Airport.hasDetail`

- [ ] **Step 1: 실패하는 테스트를 쓴다.**

```ts
test('나라를 고르면 국제선, 국내선 순으로 나오고 정기편이 없는 공항은 접혀 있다', async () => {
  // 일본 공항을 국제선 2, 국내선 2, 없음 2로 만든 자료를 쓴다
  await user.click(await screen.findByRole('button', { name: '일본' }))
  expect(headings()).toEqual(['국제선이 오는 공항', '국내선 공항'])
  const fold = screen.getByRole('button', { name: '정기 여객편이 없는 공항 2곳' })
  expect(fold.getAttribute('aria-expanded')).toBe('false')
})
test('자세한 안내가 있는 공항과 쉬는 공항을 구분한다', async () => {
  expect((await airport(/테스트공항/)).textContent).toContain('자세한 안내')
  expect((await airport(/중단공항/)).textContent).toContain('운영 중단')
})
test('검색하면 접힌 공항도 바로 나온다', async () => { await type('중단공항'); expect(await airport(/중단공항/)).toBeTruthy() })
test('없는 공항을 찾으면 다시 찾는 방법을 알려준다', async () => {
  await type('없는공항'); expect(await screen.findByText('찾는 공항이 없습니다. 도시 이름이나 공항 코드로 찾아보세요.')).toBeTruthy()
})
test('홈은 자세한 안내가 있는 공항 이름을 알려준다', async () =>
  expect(await screen.findByText('자세한 안내가 있는 공항: 테스트공항, 홍콩테스트공항')).toBeTruthy())
```

- [ ] **Step 2:** `npx vitest run tests/picker.test.tsx tests/main.test.tsx` → FAIL
- [ ] **Step 3: 구현한다.** `간사이공항부터 안내합니다` 문구와 홈의 `airports.length <= 3` 조건을 없앤다. 누르는 영역 44px 이상과 360px 폭을 지킨다.
- [ ] **Step 4:** 같은 명령 → PASS
- [ ] **Step 5: 커밋** `feat: group airports by service in the picker`

### Task 4: 한국과 홍콩 공항 기본 정보

**Files:** Modify `data/airports.json` · Create `tests/airports-data.test.ts`

**조사 규칙**
- 출처: 국토교통부, 공공데이터포털(한국공항공사 제공 자료), 홍콩국제공항 `/en/` 페이지. airport.co.kr은 자동으로 읽지 않고 여행객이 누를 공식 링크로만 싣는다.
- `transitSummary`는 "공항철도와 버스로 서울 시내까지 간다"처럼 한 문장이다. 시간과 요금은 적지 않는다.
- 확인하지 못한 값은 비운다.
- 한글과 별칭을 함께 넣는다. 예: 포항경주(`포항`, `경주`), 사천(`진주`), 여수(`순천`).

- [ ] **Step 1: 실패하는 테스트를 쓴다.**

```ts
const { airports } = readContent()
const of = (c: string) => airports.filter(a => a.countryId === c)
test('한국 공항 15곳이 모두 있다', () => expect(of('KR').map(a => a.code).sort()).toEqual(
  ['CJJ','CJU','GMP','HIN','ICN','KPO','KUV','KWJ','MWX','PUS','RSU','TAE','USN','WJU','YNY']))
test('한국에서 국제선이 오는 공항', () => expect(of('KR').filter(a => a.service === 'international').map(a => a.code).sort()).toEqual(
  ['CJJ','CJU','GMP','ICN','PUS','TAE','YNY']))
test('무안공항은 쉬는 이유와 날짜를 알려준다', () => {
  const a = airports.find(a => a.id === 'MWX')!
  expect(a).toMatchObject({ operating: false, service: 'none' }); expect(a.notice).toMatch(/활주로.*20\d\d년/)
})
test('홍콩은 한 곳이다', () => expect(of('HK').map(a => a.code)).toEqual(['HKG']))
test('모든 공항에 출처와 확인 날짜가 있고, 사람이 확인하기 전에는 확인됨이 없다', () => {
  for (const a of airports) { expect(a.sourceUrl, a.id).toMatch(/^https:/); expect(a.checkedAt, a.id).toBeTruthy() }
  expect(airports.filter(a => a.status === 'verified').map(a => a.id)).toEqual([])
})
test('인천공항 링크는 홈페이지 첫 화면이다', () => {
  const a = airports.find(a => a.id === 'ICN')!
  for (const url of [a.siteUrl, a.mapUrl, a.flightStatusUrl]) if (url) expect(url).toBe('https://www.airport.kr/')
})
```

- [ ] **Step 2:** `npx vitest run tests/airports-data.test.ts` → FAIL
- [ ] **Step 3: 16곳을 입력한다.** 무안은 폐쇄 기간과 재개항 계획을 국토교통부 공지로, 양양은 국제선 재개(2026-12-21 보도)를 항공사나 정부 공지로 다시 확인한다. 확인 결과가 테스트와 다르면 사실에 맞게 테스트를 고치고 커밋 문구에 이유를 적는다.
- [ ] **Step 4:** 같은 명령 → PASS
- [ ] **Step 5: 커밋** `feat: add basic info for Korean and Hong Kong airports`

### Task 5: 일본 공항 기본 정보와 확인 목록

**Files:** Modify `data/airports.json`, `tests/airports-data.test.ts`, `scripts/review-list.ts`, `tests/review-list.test.ts` · Create `docs/review/airports.md`

**조사 규칙**
- 공항 목록: 국토교통성 [空港一覧](https://www.mlit.go.jp/koku/15_bf_000310.html)의 97곳. 헬기장과 비공공용 비행장은 뺀다.
- 국제선: 국토교통성 [2026년 겨울 국제선 정기편 발표](https://www.mlit.go.jp/report/press/kouku03_hh_000304.html)와 첨부 PDF. 국내선: 공항이나 관리 지자체의 공식 시간표.
- `nameLocal`은 여행객이 표지판에서 보는 통칭, 국토교통성 이름은 `aliases`에 넣는다. 예: `茨城空港` + `百里飛行場`. 한글 별칭도 넣는다. 예: 도쿄국제공항에 `하네다`, `羽田`.
- `id`는 IATA 코드, 없으면 `JP-`에 로마자 이름을 붙인다. 예: `JP-yao`.
- https 공식 사이트가 없으면 관리 지자체 페이지, 그것도 없으면 국토교통성 목록 주소를 `siteUrl`로 쓴다.
- 지토세(千歳)는 `service: 'none'`으로 싣고 `transitSummary`에 "여객기는 신치토세공항에서 탄다"고 적는다.

- [ ] **Step 1: 실패하는 테스트를 추가한다.**

```ts
const MLIT = {
  会社管理: '成田国際 中部国際 関西国際 大阪国際',
  国管理: '東京国際 新千歳 稚内 釧路 函館 仙台 新潟 広島 高松 松山 高知 福岡 北九州 長崎 熊本 大分 宮崎 鹿児島 那覇',
  特定地方: '旭川 帯広 秋田 山形 山口宇部',
  地方: '利尻 礼文 奥尻 中標津 紋別 女満別 青森 花巻 大館能代 庄内 福島 大島 新島 神津島 三宅島 八丈島 佐渡 富山 能登 福井 松本 静岡 神戸 南紀白浜 鳥取 隠岐 出雲 石見 岡山 佐賀 対馬 小値賀 福江 上五島 壱岐 種子島 屋久島 奄美 喜界 徳之島 沖永良部 与論 粟国 久米島 慶良間 南大東 北大東 伊江島 宮古 下地島 多良間 石垣 波照間 与那国',
  その他: '調布 名古屋 但馬 岡南 天草 大分県央 八尾',
  共用: '札幌 千歳 三沢 百里 小松 美保 岩国 徳島',
}
const names = Object.values(MLIT).join(' ').split(' ')
test('국토교통성 목록의 97곳이 한 번씩 있다', () => {
  expect(names).toHaveLength(97); expect(of('JP')).toHaveLength(97)
  for (const n of names) expect(of('JP').filter(a => [a.nameLocal, ...(a.aliases ?? [])].some(x => x === `${n}空港` || x === `${n}飛行場`)), n).toHaveLength(1)
})
test.each([['하네다', 'HND'], ['오사카', 'KIX'], ['삿포로', 'CTS'], ['이바라키', 'IBR'], ['이타미', 'ITM']])('%s로 찾으면 %s가 나온다', (q, id) =>
  expect(searchAirports(airports, q).map(a => a.id)).toContain(id))
test('한글 이름과 id는 겹치지 않는다', () => { for (const key of ['id', 'nameKo'] as const) expect(new Set(airports.map(a => a[key])).size).toBe(113) })
```

- [ ] **Step 2:** `npx vitest run tests/airports-data.test.ts` → FAIL
- [ ] **Step 3: 97곳을 입력한다.** 국제선이 오는 공항, 국내선 공항, 정기편 없는 공항 순서로 한다.
- [ ] **Step 4: 확인 목록을 만든다.** `reviewAirports(content): string`이 나라별로 공항, 코드, 정기편, 운영, 공식 사이트, 전화, 시내 교통, 출처, 확인란을 표로 쓰고 `docs/review/airports.md`로 저장한다. 맨 위에 비어 있는 전화와 교통 요약 개수를 적는다.
- [ ] **Step 5:** `npm test`, `npm run typecheck`, `npm run review`를 동시에 → PASS, `docs/review/airports.md` 생성
- [ ] **Step 6: 화면에서 확인한다.** `npm run build:preview` 후 360px 폭에서 일본을 골라 목록, 검색, 기본 정보, 홈으로 돌아오기를 본다. `content.json`이 400KB 이하인지 본다.
- [ ] **Step 7: 커밋** `feat: add basic info for all Japanese airports`

---

# 2부. 인천공항 상세

### Task 6: 출입구 번호로 방향 계산

공식 1층 배치도에서 입국장 출구와 건물 출입구의 순서를 두 터미널 모두 확인했다. 출구를 등지고 로비를 보면 **작은 번호가 왼쪽, 큰 번호가 오른쪽**이다.

| 터미널 | 출구 앞의 출입구 |
|---|---|
| 제1 | A 1–2, B 3–4, C 5–6, D 9–10, E 11–12, F 13–14 |
| 제2 | A 3–4, B 7–8 |

**Files:** Modify `packages/core/src/{schema,directions}.ts`, `scripts/build-data.ts` · Test `tests/directions.test.ts`, `tests/build-data.test.ts`

**Interfaces — Produces:**
- 시설, 카운터, 타는 곳에 `door?: number`
- `TerminalSchema.doorMap?: checked({ lowSide: 'left' | 'right', spans: Record<exitId, [number, number]> })`
- `doorDirections(terminals: Terminal[], places: Place[]): Direction[]` (`Place = Checked & { id; terminalId; floor?; area; door? }`)
- `buildData`가 결과를 `directions`에 더한다. 직접 적은 방향이 있으면 그것을 쓴다

- [ ] **Step 1: 실패하는 테스트를 쓴다.**

```ts
const map = { ...ok, lowSide: 'left' as const, spans: { B: [3, 4], E: [11, 12] } }
test.each([['B', 1, 'left'], ['B', 4, 'front'], ['B', 9, 'right'], ['E', 9, 'left'], ['E', 12, 'front'], ['E', 14, 'right']])(
  '%s 출구에서 %i번 출입구는 %s', (exit, door, side) => expect(sides(map, door)[exit]).toBe(side))
test('큰 번호가 왼쪽인 터미널은 반대로 나온다', () => expect(sides({ ...map, lowSide: 'right' }, 9).B).toBe('left'))
test('다른 층, 보안구역, 확인 중인 곳은 출입구 번호가 있어도 방향을 만들지 않는다', () => {
  for (const patch of [{ floor: '3층' }, { floor: undefined }, { area: 'airside' }, { status: 'unverified' }]) expect(from(map, patch)).toEqual([])
})
test('배치도와 시설이 모두 확인됐을 때만 확인된 방향이다', () => {
  expect(from(map, {})[0].status).toBe('verified')
  expect(from({ ...map, status: 'draft' }, {})[0].status).toBe('draft'); expect(from(map, { status: 'draft' })[0].status).toBe('draft')
})
test('직접 적은 방향이 계산한 방향보다 먼저다', () => expect(built.directions.filter(d => d.exitId === 'N' && d.targetId === 'ex1')).toEqual([written]))
test('배치도에 없는 출구를 적으면 빌드가 실패한다', () => expect(() => buildData(withSpan('없음', [1, 2]), 'preview')).toThrow(/없는 출구 없음/))
```

- [ ] **Step 2:** `npx vitest run tests/directions.test.ts tests/build-data.test.ts` → FAIL
- [ ] **Step 3: 구현한다.** 방향의 `sourceUrl`과 `checkedAt`은 배치도의 것을 쓴다. 거리는 만들지 않는다. 확인 목록에는 계산한 방향을 줄마다 쓰지 않고 배치도 표 하나로 보여준다.
- [ ] **Step 4:** 같은 명령 → PASS
- [ ] **Step 5: 커밋** `feat: derive directions from official door numbers`

### Task 7: 시설이 많은 공항에 맞는 화면

**Files:** Modify `packages/core/src/search.ts`, `packages/ui/src/state/selection.tsx`, `packages/ui/src/screens/{Facilities,Food,InfoDesks,Home,Airlines}.tsx` · Test `tests/{search.test.ts,facilities.test.tsx,food.test.tsx,airlines.test.tsx}`

**Interfaces — Produces:**
- `useViewTerminal(): [Terminal, (id: string) => void]` — 처음 값은 주소의 `terminal`, 없으면 고른 터미널. 저장된 선택은 바꾸지 않는다
- `searchDetail(detail, q, opts?: { terminalId?: string; limit?: number }): Hit[]`. 시설은 이름·분류·터미널로 묶고 `Hit.count`를 준다. 고른 터미널이 먼저다. 기본 `limit`은 20

- [ ] **Step 1: 실패하는 테스트를 쓴다.**

```ts
test('같은 이름의 시설은 한 줄로 묶여 다른 결과를 밀어내지 않는다', () => {
  const hits = searchDetail(withFacilities(repeat('시험환전소', 'exchange', 30)), '시험')
  expect(hits.filter(h => h.type === 'facility' && h.label.startsWith('시험환전소'))).toEqual([expect.objectContaining({ label: '시험환전소 30곳', count: 30 })])
  expect(hits.some(h => h.id === 'ex1')).toBe(true)
})
test('다른 터미널의 시설은 터미널 이름을 붙이고 그 터미널로 연결한다', () =>
  expect(searchDetail(detail, '둘째환전', { terminalId: 'T1' })[0]).toMatchObject({ label: '둘째환전 (제2터미널)', to: '/facility?category=exchange&terminal=T2' }))
test('항공사 화면은 20곳이 넘어도 모두 보여준다', async () => { /* 항공사 25곳, "항공" 검색 */ expect(await screen.findAllByTestId('airline-result')).toHaveLength(25) })
test('탑승동처럼 도착하지 않는 건물의 시설도 볼 수 있다', async () => {
  await user.click(await screen.findByRole('button', { name: '탑승동' }))
  expect(places()).toContain('탑승동환전'); expect(screen.queryByTestId('arrow')).toBeNull()
  expect(JSON.parse(store.get(SELECTION_KEY)!).terminalId).toBe('T1')
})
test('지금 갈 수 있는 곳만 펼치고 나머지는 구역별로 접는다', async () => {
  expect(await screen.findByRole('button', { name: '출국 심사 후 이용 3곳', expanded: false })).toBeTruthy()
  expect(await screen.findByRole('button', { name: '로비로 나오기 전에만 이용 1곳', expanded: false })).toBeTruthy()
})
test('로비에 없고 보안구역에만 있으면 펼쳐서 보여준다', async () => expect(await screen.findByRole('button', { name: /출국 심사 후 이용/, expanded: true })).toBeTruthy())
```

- [ ] **Step 2:** `npx vitest run tests/search.test.ts tests/facilities.test.tsx tests/food.test.tsx tests/airlines.test.tsx` → FAIL
- [ ] **Step 3: 구현한다.** 터미널이 둘 이상이면 시설, 음식점, 안내소, 전체 시설 화면 위에 `볼 터미널` 선택을 둔다. 전체 시설에서 분류로 갈 때 `terminal`을 주소에 붙인다. 홈 검색 결과가 20개를 넘으면 "결과가 더 있습니다. 더 긴 낱말로 찾아보세요"를 보여준다.
- [ ] **Step 4:** `npm test`와 `npm run typecheck`를 동시에 → PASS
- [ ] **Step 5: 커밋** `feat: handle airports with many places and terminals`

### Task 8: 공공데이터를 초안으로 바꾸는 스크립트

**Files:** Create `scripts/icn/{api,facilities,departures,import}.ts`, `tests/fixtures/icn.ts`, `tests/icn-import.test.ts` · Modify `package.json` (`"import:icn": "tsx scripts/icn/import.ts"`)

**Interfaces — Produces:**

```ts
// api.ts — 모든 쪽을 받는다. JSON이 아니거나 결과 코드가 00이 아니거나 받은 수가 totalCount와 다르면 예외
fetchAll(path: string, params: Record<string, string>, opts: { key: string; fetch?: typeof fetch }): Promise<Record<string, string>[]>
// facilities.ts
type Row = { sn; facilitynm; lcnm; lcategorynm; mcategorynm; scategorynm; servicetime; lcduty; terminalid; floorinfo; tel; arrordep }  // 모두 string
toFacility(ko: Row, en: Row | undefined, today: string): Facility | { skipped: string }
mergeFacilities(old: Facility[], next: Facility[]): { list: Facility[]; added: string[]; changed: string[]; removed: string[] }
// departures.ts
type Departure = { code: string; airline: string; codeshare: boolean; terminalId: 'T1' | 'CA' | 'T2'; counters: string }
toDeparture(raw: Record<string, string>): Departure
summarize(rows: Departure[]): { code: string; airline: string; terminalIds: string[]; zones: string[] }[]
```

**바꾸는 규칙**

| 항목 | 규칙 |
|---|---|
| `id` | `ICN.` + `sn` |
| 터미널 | `P01`·`G02` → `T1`, `P03`·`G03` → `T2`, `G01`·`P02` → `CA` |
| 층 | `1B` → `지하 1층`, `1F` → `1층` |
| 구역 | `N` → `public`. `Y`이고 위치에 `입국장`이나 `수하물수취`가 있으면 `arrival`, `국내선`이면 `domestic`, 그 외 `Y`는 `airside`. 값이 없으면 싣지 않는다 |
| 출입구 | `N번 출입구` → `door`. 없고 `F 입국장 부근`이면 그 출구 앞 첫 번호. 일반구역 1층만 |
| 시간 | `00:00 ~ 24:00` → `always`, `06:00 ~ 22:00` → `daily`, 끝이 `24:00`이면 `00:00`, 두 값이 같거나 비면 `unknown`, 다른 글이면 `text` |
| 분류 | 이름을 먼저, 그다음 소·중·대분류를 본다. 정하지 못하면 싣지 않고 `skipped`로 돌려준다 |
| 상태 | `draft`, 출처 `https://www.data.go.kr/data/15095064/openapi.do`, 날짜는 받은 날 |

- [ ] **Step 1: 실패하는 테스트를 쓴다.** `tests/fixtures/icn.ts`에는 가짜 이름만 쓴다.

```ts
test.each([['시험은행 환전소', 'exchange'], ['시험은행 ATM', 'atm'], ['시험통신 로밍센터', 'sim'], ['AED(T1 F4)', 'aed'], ['시험약국', 'pharmacy'],
  ['여행자보험 시험화재', 'insurance'], ['시험라운지(서편)', 'lounge'], ['기도실', 'prayer'], ['유아휴게실', 'nursing'], ['종합안내데스크', 'info']])('%s → %s', (name, category) =>
  expect(toFacility(row({ facilitynm: name }), undefined, today)).toMatchObject({ category }))
test('위치 글에서 층, 구역, 출입구를 나누고 되풀이되는 말을 뺀다', () =>
  expect(toFacility(row({ lcnm: '제1여객터미널 1층 일반지역 4번 출입구 부근', floorinfo: '1F', lcduty: 'N', terminalid: 'P01' }), undefined, today))
    .toMatchObject({ terminalId: 'T1', floor: '1층', area: 'public', door: 4, description: '4번 출입구 부근' }))
test('3층 출입구 번호는 door로 옮기지 않는다', () => expect(toFacility(row({ lcnm: '제1여객터미널 3층 일반지역 11번 출입구 부근', floorinfo: '3F' }), undefined, today)).not.toHaveProperty('door'))
test('분류를 정하지 못하면 싣지 않고 이름을 알려준다', () => expect(toFacility(row({ facilitynm: '알 수 없는 곳', lcategorynm: '없는분류' }), undefined, today)).toEqual({ skipped: expect.stringContaining('알 수 없는 곳') }))

test('확인된 시설이 그대로면 확인됨을 지킨다', () => expect(mergeFacilities([verified], [same]).list[0].status).toBe('verified'))
test('확인된 시설의 위치가 바뀌면 초안으로 돌아가고 바뀐 목록에 나온다', () => {
  const out = mergeFacilities([verified], [{ ...same, floor: '3층' }])
  expect(out.list[0]).toMatchObject({ status: 'draft', floor: '3층' }); expect(out.changed).toEqual([verified.id])
})
test('직접 넣은 시설은 남고, 없어진 시설은 빠지면서 목록에 나온다', () => {
  const out = mergeFacilities([{ ...same, id: 'ICN.rental.sk' }, verified], [])
  expect(out.list.map(f => f.id)).toEqual(['ICN.rental.sk']); expect(out.removed).toEqual([verified.id])
})
test.each([['오류 문서', '<OpenAPI_ServiceResponse/>'], ['실패 코드', body({ resultCode: '30' })], ['일부만 온 응답', body({ totalCount: 50, items: ten })]])('%s면 멈추고 인증키를 말하지 않는다', async (_, text) => {
  const error = await fetchAll('/x', {}, { key: 'SECRET-KEY', fetch: reply(text) }).catch(e => e)
  expect(error).toBeInstanceOf(Error); expect(String(error) + JSON.stringify(error)).not.toContain('SECRET-KEY')
})
test('공동운항을 빼고 항공사별 터미널과 자주 쓰는 카운터 구역만 남긴다', () =>
  expect(summarize([dep('XX', 'T1', 'A01-A18'), dep('XX', 'T1', 'A05-A10'), dep('XX', 'T1', 'C01-C04'), dep('YY', 'T2', 'B01', true)])).toEqual([{ code: 'XX', airline: expect.any(String), terminalIds: ['T1'], zones: ['A', 'C'] }]))
```

- [ ] **Step 2:** `npx vitest run tests/icn-import.test.ts` → FAIL
- [ ] **Step 3: 구현한다.** `import.ts`는 `process.loadEnvFile('.env.local')`로 키를 읽고, 없으면 "의뢰자가 할 일"의 신청 방법을 알려주고 끝낸다. 시설은 `lang=K`와 `lang=E`를 받아 `sn`으로 짝지어 음식점의 `nameLocal`에 영문 이름을 넣는다. 모두 받은 뒤에만 파일을 쓰고, 새 자료가 기존 자동 수집분의 절반보다 적으면 쓰지 않는다. 끝나면 추가, 바뀜, 없어짐, 싣지 못함을 개수와 이름으로 출력한다.
- [ ] **Step 4:** 같은 명령 → PASS. 키 없이 `npm run import:icn` → 신청 안내를 출력하고 종료 코드 1, `data/`는 그대로
- [ ] **Step 5: 커밋** `feat: import Incheon facilities and counters from open data`

### Task 9: 인천공항 터미널과 시설 자료

**Files:** Create `data/airports/ICN/{terminals,facilities,directions}.json`, 빈 목록의 `airlines.json`(`{"airlines":[],"counters":[]}`)·`gates.json`·`transit.json`, `tests/icn-data.test.ts`

**Interfaces — Produces:** 터미널 `T1`(제1여객터미널), `CA`(탑승동, `handlesArrivals: false`, 출구 없음), `T2`(제2여객터미널). 출구 `T1A`–`T1F`, `T2A`·`T2B`, 이름은 `A 입국장`, 층은 `1층`. `doorMap`은 Task 6의 표, `lowSide: 'left'`, `sourcePage: '도착 > 환영안내'`

- [ ] **Step 1: 실패하는 테스트를 쓴다.** `tests/kix-data.test.ts`의 공통 검사(출처와 날짜, 있음인 분류, 확인됨 목록)를 `ICN`에도 돌리고 아래를 더한다.

```ts
test('터미널과 출구', () => expect(icn.terminals.map(t => [t.id, t.handlesArrivals, t.exits.length])).toEqual([['T1', true, 6], ['CA', false, 0], ['T2', true, 2]]))
test('첫 화면의 시설이 두 터미널에 모두 있다', () => {
  for (const t of ['T1', 'T2']) for (const c of ['exchange', 'atm', 'sim', 'info', 'food', 'cafe', 'convenience', 'pharmacy', 'rental'])
    expect(icn.facilities.some(f => f.terminalId === t && f.category === c), `${t} ${c}`).toBe(true)
})
test('1층 출입구가 적힌 시설은 그 터미널의 모든 출구에서 방향이 나온다', () => {
  const near = icn.facilities.filter(f => f.door)
  expect(near.length).toBeGreaterThan(0)
  for (const f of near) for (const e of icn.terminals.find(t => t.id === f.terminalId)!.exits) expect(directionFor(icn.directions, e.id, f.id), `${e.id} ${f.id}`).toBeTruthy()
})
test('탑승동 시설은 로비에서 갈 수 있는 곳으로 나오지 않는다', () => expect(icn.facilities.filter(f => f.terminalId === 'CA' && f.area === 'public')).toEqual([]))
test('인천 홈페이지를 출처로 쓰면 첫 화면으로 연결하고 메뉴를 적는다', () => {
  for (const x of everyChecked(icn)) if (x.sourceUrl?.includes('airport.kr')) { expect(x.sourceUrl).toBe('https://www.airport.kr/'); expect(x.sourcePage).toBeTruthy() }
})
test('사람이 확인하기 전에는 확인됨이 없다', () => expect(everyChecked(icn).filter(x => x.status === 'verified')).toEqual([]))
```

- [ ] **Step 2:** `npx vitest run tests/icn-data.test.ts` → FAIL
- [ ] **Step 3: 터미널, 출구, 배치도를 입력하고 `npm run import:icn`을 실행한다.** 실제 응답의 항목 이름이나 분류 이름이 Task 8의 가정과 다르면 바꾸는 규칙과 그 테스트를 먼저 고친다. 싣지 못한 이름이 남으면 분류 규칙을 더한다.
- [ ] **Step 4: 공공데이터에 없는 것을 직접 더한다.** 렌터카(제1 1층 13·14번 출입구 사이, 제2 교통센터 지하 1층 서편), 터미널 간 셔틀, 유실물관리소, 공항의료센터, 화장실. 공식 안내에서 위치를 찾지 못한 분류는 비워 둔다.
- [ ] **Step 5: 임의로 고른 20곳을 원래 자료와 비교한다.** 이름, 터미널, 층, 구역, 시간이 모두 같아야 한다. 다르면 규칙을 고치고 다시 받는다.
- [ ] **Step 6:** `npm test`와 `npm run review`를 동시에 → PASS, `docs/review/ICN.md` 생성
- [ ] **Step 7: 커밋** `feat: add Incheon terminals and facility drafts`

### Task 10: 인천공항 탑승구, 항공사, 카운터

**Files:** Modify `data/airports/ICN/{gates,airlines}.json`, `tests/icn-data.test.ts`

- [ ] **Step 1: 실패하는 테스트를 추가한다.**

```ts
test.each([['50', 'T1'], ['101', 'CA'], ['132', 'CA'], ['208', 'T2'], ['290', 'T2']])('탑승구 %s은 %s', (q, t) => expect(findGates(icn.gates, q).map(g => g.terminalId)).toEqual([t]))
test.each(['60', '133', '200', '291'])('공식 표에 없는 탑승구 %s은 추측하지 않는다', q => expect(findGates(icn.gates, q)).toEqual([]))
test('탑승동은 셔틀트레인을 타고 되돌아올 수 없다고 알린다', () => {
  const steps = findGates(icn.gates, '110')[0].steps
  expect(steps.some(s => s.shuttle)).toBe(true); expect(steps.some(s => s.noReturn)).toBe(true)
})
test('공식 안내대로 항공사가 두 터미널에 나뉜다', () => {
  const at = (t: string) => icn.airlines.filter(a => a.terminalIds.includes(t)).map(a => a.code)
  expect(at('T2')).toEqual(expect.arrayContaining(['KE', 'LJ', 'RS', 'BX', 'DL'])); expect(at('T1')).toEqual(expect.arrayContaining(['7C', 'TW', 'ZE', 'YP', 'WE']))
})
test('간사이에도 있는 항공사는 이름과 주소가 같다', () => {
  for (const a of icn.airlines) { const k = kix.airlines.find(x => x.code === a.code); if (k) expect(pick(a)).toEqual(pick(k)) } // nameKo, nameEn, siteUrl, carrier, alliance, formerly
})
test('카운터는 3층 구역까지만 적고 항공편 정보를 담지 않는다', () => {
  for (const c of icn.counters) { expect(c.floor).toBe('3층'); expect(c.zone).toMatch(/^[A-N]$/); expect(JSON.stringify(c)).not.toMatch(/\d{2}:\d{2}/) }
})
```

- [ ] **Step 2:** `npx vitest run tests/icn-data.test.ts` → FAIL
- [ ] **Step 3: 탑승구를 입력한다.** 제1 1–50, 탑승동 101–132, 제2 208–290. 출처 메뉴는 `출발 > 출국절차`. 공항 시설 안내에 291번 탑승구 언급이 있으므로 `docs/review/ICN.md`의 확인할 것에 적는다.
- [ ] **Step 4: `npm run import:icn`으로 7일치 출발편에서 항공사, 터미널, 카운터 구역을 받는다.** 카운터는 `use: 'checkin'`, `description`은 `2026-12-29부터 7일 동안 쓴 구역`처럼 실제 조회 기간을 적는다. 간사이에 있는 항공사는 그 기록을 옮기고, 나머지는 항공사 공식 사이트에서 이름, 구분, 동맹을 확인한다. 구매 방법은 공식 안내에서 찾지 못하면 `unknown`이다.
- [ ] **Step 5: 국내선 카운터가 제1터미널 1층이라는 공식 안내를 반영한다.** 국내선이 운항 중인지 확인하고, 운항 중이면 `terminals` 설명과 3층 검사에서 국내선을 예외로 둔다.
- [ ] **Step 6:** `npm test`와 `npm run review`를 동시에 → PASS
- [ ] **Step 7: 커밋** `feat: add Incheon gates, airlines and counter drafts`

### Task 11: 인천공항 교통

**Files:** Modify `data/airports/ICN/{transit,facilities}.json`, `tests/icn-data.test.ts`

**조사 규칙**
- 공항철도 홈페이지는 자동 접근을 거절하므로 읽지 않는다. 인천공항 안내와 공공데이터를 쓰고, 요금과 첫차·막차를 찾지 못하면 비운다.
- 버스는 운수회사 공식 사이트를 쓴다. 공항리무진(airportlimousine.co.kr), K공항리무진(klimousine.com), 도심공항(calt.co.kr)은 자동 읽기를 허용한다. 각 사이트의 이용 조건을 먼저 확인한다.
- 정류장의 `nameLocal`에는 공식 영문 이름을 넣는다. 찾지 못하면 그 노선의 정류장 표를 싣지 않는다.

- [ ] **Step 1: 실패하는 테스트를 추가한다.** `kix-data`의 노선 공통 검사(두 정류장 이상, 시간 순서, 카드 자료, 터미널별 첫차·막차)도 `ICN`에 돌린다.

```ts
test('공항철도 일반열차의 정류장과 시간', () => expect(stopsOf('arex')).toEqual([['인천공항2터미널', undefined], ['인천공항1터미널', 6], ['공항화물청사', 10], ['운서', 14], ['영종', 18],
  ['청라국제도시', 27], ['검암', 31], ['계양', 37], ['김포공항', 44], ['마곡나루', 47], ['디지털미디어시티', 54], ['홍대입구', 58], ['공덕', 62], ['서울역', 66]]))
test('직통열차는 공항 두 곳과 서울역에만 선다', () => expect(stopsOf('arex-express').map(([n]) => n)).toEqual(['인천공항2터미널', '인천공항1터미널', '서울역']))
test('서울 심야버스 네 노선', () => {
  expect(icn.routes.filter(r => r.kind === 'nightbus').map(r => r.number)).toEqual(expect.arrayContaining(['N6000', 'N6002', 'N6701', 'N6703']))
  expect(stopsOf('bus-N6000').slice(1)).toEqual([['송정역', 40], ['염창역', 50], ['강남고속버스터미널', 70]])
})
test.each([['서울역', ['arex', 'arex-express', 'bus-N6701']], ['홍대입구역', ['arex', 'bus-N6002']]])('%s 가는 노선', (q, ids) =>
  expect(routesTo(icn.routes, q).map(w => w.route.id)).toEqual(expect.arrayContaining(ids)))
test('버스와 택시 타는 곳은 터미널마다 있고 1층은 방향이 나온다', () => {
  for (const r of icn.routes.filter(r => ['bus', 'nightbus', 'taxi'].includes(r.kind))) for (const b of r.boardings) if (b.door && b.floor === '1층')
    expect(directionFor(icn.directions, icn.terminals.find(t => t.id === b.terminalId)!.exits[0].id, b.id), b.id).toBeTruthy()
})
```

- [ ] **Step 2:** `npx vitest run tests/icn-data.test.ts` → FAIL
- [ ] **Step 3: 철도를 입력한다.** 타는 곳은 두 터미널의 교통센터 지하 1층. 터미널 사이는 공항철도(유료)와 무료 셔틀버스를 구분해 적는다.
- [ ] **Step 4: 심야버스를 입력한다.** 제1과 제2의 서울·경기 심야버스 안내를 각각 확인한다. 요금, 정류장, 첫차·막차, 표 사는 방법.
- [ ] **Step 5: 낮 버스를 입력한다.** 서울 방면을 먼저 하고, 운수회사 공식 페이지에서 정류장 순서를 확인한 노선만 표를 넣는다. 확인하지 못한 노선은 번호, 방면, 공식 링크만 싣고 `unverified`로 둔다. 지방 버스는 방면별 타는 구역과 통합예매 링크를 안내한다.
- [ ] **Step 6: 택시를 입력한다.** 서울, 인천, 경기, 모범·대형, 외국인 전용 택시의 승차장 번호를 터미널별로 적는다. 대기 차량 수는 싣지 않는다.
- [ ] **Step 7:** `npm test`와 `npm run review`를 동시에 → PASS
- [ ] **Step 8: 커밋** `feat: add Incheon transit drafts`

### Task 12: 앱 묶음, 오프라인, 전체 확인

**Files:** Modify `apps/mobile/src/platform.tsx`, `e2e/{journey,a11y}.spec.ts` · Test `tests/icn-data.test.ts`

- [ ] **Step 1: 실패하는 테스트를 쓴다.**

```ts
test('상세 자료가 있는 공항은 모두 앱에도 담긴다', () => {
  const source = readFileSync('apps/mobile/src/platform.tsx', 'utf8')
  for (const id of readdirSync('data/airports')) expect(source, id).toContain(`'airports/${id}.json'`)
})
```

E2E(가짜 자료): 기본 정보만 있는 공항을 고르고 홈에서 `대중교통`을 누르면 기본 정보가 나오고, 인터넷을 끊어도 다시 열린다. 실제 자료 접근성 검사는 `KIX`, `ICN`, `GMP`(기본 정보) 세 공항으로 돌린다.

- [ ] **Step 2:** `npx vitest run tests/icn-data.test.ts` → FAIL (`ICN` 없음)
- [ ] **Step 3: `FILES`에 `airports/ICN.json`을 더하고 E2E를 고친다.**
- [ ] **Step 4: 빠른 확인을 동시에 돌린다.** `npm test`, `npm run typecheck` → PASS
- [ ] **Step 5: 빌드가 필요한 확인을 차례로 돌린다.** `npm run check:mobile` → `npx playwright test` → `E2E_REAL=1 npx playwright test` → 모두 PASS
- [ ] **Step 6: 크기를 잰다.** 오프라인 저장 목록이 4MB 이하, `ICN.json`이 400KB 이하. 넘으면 무엇이 큰지 적고 의뢰자에게 알린다.
- [ ] **Step 7: 공개용을 확인한다.** `npm run build` 결과에 인천공항의 시설 위치, 카운터, 방향이 나오지 않는다(아직 `draft`). 확인 뒤 미리보기 빌드로 되돌린다.
- [ ] **Step 8: 인천공항으로 직접 써 본다.** 360px 폭에서 제1터미널 B 입국장으로 나온 여행객이 환전, 약국, 홍대 가는 방법, 탑승구 110을 찾는다. 찾는 데 막히거나 지어낸 정보가 보이면 고친다.
- [ ] **Step 9: 커밋** `feat: bundle Incheon data and cover it in end-to-end checks`

## 의뢰자 확인 순서

자료가 많으므로 틀렸을 때 피해가 큰 것부터 묶어서 확인한다. 묶음마다 "모두 맞음"이라고 말하면 그 묶음만 `verified`로 바꾼다.

1. 무안공항 운영 중단 안내, 한국 공항 15곳 (`docs/review/airports.md`)
2. 인천 출입구 배치도 두 장. 맞으면 1층 시설의 방향이 한꺼번에 확정된다 (시설 위치도 확인된 곳만 공개된다)
3. 인천 공항철도와 심야버스
4. 인천 첫 화면 시설: 환전, 유심, 안내소, 약국, 렌터카
5. 탑승구와 항공사 터미널
6. 나머지

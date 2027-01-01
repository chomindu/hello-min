# 구루무 · 공항 이용 안내

한국·일본·홍콩 공항에 도착한 한국어 여행자를 위한 안내입니다. 세 나라 공항 113곳의 기본 정보와 인천·김포·김해·하네다·나리타·간사이·후쿠오카·홍콩국제공항의 상세 자료가 들어 있습니다.
화면은 휴대폰 앱을 기준으로 만들었고(React Native), 웹이 먼저입니다(Next.js). 한 번 열면 인터넷 없이도 볼 수 있습니다.

## 나의 여행

홈의 ‘나의 여행 만들기’에서 가는 편과 오는 편의 출발·도착 공항 및 터미널을 각각 고릅니다. 8개 상세 공항 중 한 곳만 정해져도 저장할 수 있습니다. 편별 출발 날짜는 현지 날짜로 적으며 운항 항공사와 함께 비워 둘 수 있습니다. 공항과 터미널은 항공권을 보고 직접 선택합니다.

| 여행 단계 | 저장한 일정에서 사용하는 정보 |
|---|---|
| 출발 준비 | 가는 편 도착지의 나라 |
| 한국 출국 | 가는 편 출발 공항 |
| 여행지 입국·시내 이동 | 가는 편 도착 공항 |
| 귀국편 탑승 | 오는 편 출발 공항 |
| 한국 도착 | 오는 편 도착 공항 |

여행 한 건을 웹에서는 현재 브라우저, 모바일에서는 앱의 문서 폴더에 저장합니다. 기기 간에 동기화되지 않습니다. 일정에 공항이나 터미널이 비어 있으면 단계별 안내에서 직접 선택할 수 있습니다. 이때 임시로 고른 공항은 저장한 일정을 바꾸지 않습니다. 영구 변경은 홈의 ‘여행 수정’에서 합니다. 여행을 삭제해도 기존 터미널별 도착 계획은 남습니다.

## 실행

```bash
npm install
npm run dev              # 만들면서 보기 (확인 전 자료 포함)
npm run build:preview    # 확인 전 자료까지 담은 미리보기
npm run preview          # http://localhost:4173 에서 열기
npm run build            # 공개용. 확인 전 자료는 "확인 중"으로 나온다
```

## 자료 고치기

자료는 모두 `data/` 폴더의 JSON입니다.

| 폴더 | 내용 |
|---|---|
| `data/airports.json` | 모든 공항의 기본 정보 |
| `data/airports/공항코드/` (`ICN`, `GMP`, `PUS`, `HND`, `NRT`, `KIX`, `FUK`, `HKG`) | 시설, 출구별 방향, 항공사, 탑승구, 교통 |
| `data/guides`, `data/prep`, `data/carry`, `data/cards` | 나라별 안내, 준비 목록, 반입 물건, 교통카드 |
| `data/phrases` | 일본어·영어·광둥어 문장과 대화 |

1. JSON을 고칩니다.
2. `npm run data:preview`로 형식과 빠진 연결을 확인합니다. 틀린 곳이 있으면 어느 항목인지 알려 줍니다.
3. `npm run review`로 `docs/review/`의 확인 목록을 새로 만듭니다.

시설 항목 하나가 여러 곳을 나타내면(예: 한 층의 흡연실 6곳) `places`에 실제 곳 수를 적습니다. 화면의 "N곳"은 이 수를 더한 값입니다. 이용할 수 있는 구역(`area`)이 다르면 항목을 나눕니다.

### 상태(`status`)

| 값 | 뜻 | 공개용 화면 |
|---|---|---|
| `draft` | 조사했지만 공식 출처와 맞춰 보지 않음 | 확인 중 |
| `verified` | 공식 출처와 맞춰 봄 | 그대로 보임 |
| `unverified` | 공식 자료를 찾지 못함 | 확인 중 |
| `absent` | 없다는 것을 확인함 | 없음 |

`draft`를 `verified`로 바꾸기 전에 `sourceUrl`의 내용과 항목을 맞춰 봅니다. 같으면 `checkedAt`을 그날로 고치고 바꿉니다. 누가 맞춰 보아도 되지만, 출처를 열지 못했거나 공식 자료끼리 다르면 `draft`로 둡니다.
홍콩 버스 정류장과 항공사 카운터 구역은 홍콩 정부 공개 자료(DATA.GOV.HK)의 시티버스, 카우룽버스·롱윈버스, 홍콩공항관리국 자료로 만들었습니다. 버스 요금은 운수국(Transport Department)의 [노선·요금 자료](https://static.data.gov.hk/td/routes-fares-xml/ROUTE_BUS.xml)에 적힌 전 구간 어른 요금입니다. 정류장의 한글 이름은 영어 이름을 소리 나는 대로 옮긴 것입니다.
김해·김포의 입점 업체는 공공데이터포털의 한국공항공사 자료([김해](https://www.data.go.kr/data/15118981/fileData.do), [김포](https://www.data.go.kr/data/15118613/fileData.do))로 만들었습니다. 보안검색 앞뒤와 영업시간은 이 자료에 없습니다.
외국어 문장은 그 언어를 잘 아는 사람이 보고 `reviewed`를 `true`로 바꿉니다.

## 확인

```bash
npm test                 # 자료와 화면
npm run typecheck
npm run check:mobile     # 앱으로도 묶이는지
npm run e2e              # 가짜 자료로 실제 브라우저 검사 (apps/web/out을 덮어씀)
E2E_REAL=1 npm run e2e   # 실제 자료로 화면 넘침과 접근성 검사
```

검사 뒤 실제 자료로 보려면 `npm run build:preview`를 다시 실행하세요.

## 수파베이스

자료의 원본은 `data/` 폴더이고, 수파베이스에는 그 사본을 비공개로 보관합니다. 여행객 화면은 수파베이스에 접속하지 않습니다.

```bash
npm run supabase:check   # 연결, 비공개 상태, 파일과 같은지 확인
npm run supabase:push    # 자료를 검사한 뒤 올리고 다시 읽어 견줌
```

주소와 키는 `.env.local`에만 적습니다. 키가 없으면 두 명령이 설정 순서를 알려 줍니다. 표의 모양은 `supabase/migrations/`에 있고 `npx supabase db push --remote`로 적용합니다.
올릴 때는 수파베이스의 같은 자료를 파일 내용으로 덮어씁니다. 파일에 없는 자료는 지우지 않고 알려 주기만 합니다.

## 문서

- 설계: `docs/superpowers/specs/2026-12-29-airport-guide-design.md`
- 공항 5곳 추가와 도착 편의 기능: `docs/superpowers/specs/2026-12-30-five-airports-and-easy-arrival-design.md`
- 확인할 자료: `docs/review/`

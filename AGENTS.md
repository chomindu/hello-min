# 작업 규칙

한국인 여행객을 위한 공항 도착 안내 앱입니다. 사용자에게는 한국어 존댓말로 쉽게 답합니다.

## 먼저 읽을 것

- `README.md`: 실행 방법, 자료 폴더, `status`의 뜻
- `docs/superpowers/specs/2026-12-30-five-airports-and-easy-arrival-design.md`의 5~6장: 공항별 자료 범위와 남은 일
- `tests/verified-data.test.ts`: 확인됨과 확인 전 자료의 정확한 목록

## 공항 자료 (`data/`)

- 공식 출처를 직접 열어 내용이 같을 때만 `status`를 `verified`로 바꾸고 `checkedAt`을 그날 날짜로 고칩니다.
- 확인하지 못했거나 공식 자료끼리 다르면 지우지 말고 `draft`로 둡니다. 추측해서 채우지 않습니다.
- `robots.txt`나 봇 확인이 막는 사이트는 열거나 우회하지 않습니다.

## 고치는 순서

1. 실패하는 시험을 먼저 쓰고, 실패하는 것을 확인합니다.
2. 자료나 코드를 고칩니다.
3. `npx vitest run`과 `npx tsc --noEmit`을 모두 통과시킵니다.

## 하지 않을 것

- `.env.local`을 열지 않습니다.
- `npm run supabase:push`를 실행하지 않습니다.
- 사용자에게 물어보고 허락받기 전에는 커밋하거나 푸시하지 않습니다. `main`에 푸시하면 사이트에 바로 배포됩니다.

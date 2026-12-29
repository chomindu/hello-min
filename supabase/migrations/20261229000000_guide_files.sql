-- data 폴더의 자료 파일을 하나씩 담는 표. 여행객 화면은 이 표에 접속하지 않는다.
create table public.guide_files (
  path text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- 정책을 만들지 않아서, 권한을 실수로 주어도 줄이 보이지 않는다.
alter table public.guide_files enable row level security;

-- 새 표에 저절로 붙는 권한을 모두 걷고, 비밀 키를 쓰는 서버에만 읽기와 쓰기를 준다.
revoke all on table public.guide_files from anon, authenticated, service_role;
grant select, insert, update on table public.guide_files to service_role;

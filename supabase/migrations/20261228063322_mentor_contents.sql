-- 멘토별 콘텐츠 관리 (마케팅 집행 > 멘토별 콘텐츠 관리)
-- main 에 머지되면 Supabase GitHub 연동이 운영 DB 에 자동 적용한다.

-- 멘토 DB 의 멘토 · 파트너를 다룬 업로드 콘텐츠 한 건과 그 성과.
-- mentor_id 는 LetsOperation 멘토 DB 의 mentorId.
create table if not exists public.mentor_contents (
  id uuid primary key default gen_random_uuid(),
  mentor_id text not null,
  mentor_name text not null,          -- 저장 시점 이름(멘토 DB 에서 빠져도 보이도록)
  category text not null,             -- letscareer: 렛츠커리어 콘텐츠 · collab: 협업 콘텐츠
  channel text not null,              -- instagram · youtube · blog · linkedin · newsletter · etc
  title text not null,
  url text,
  published_on date,
  utm_campaign text,                  -- 이 캠페인으로 들어온 결제를 성과로 센다(Redash 479 의 구매_캠페인)
  memo text,

  -- Instagram 성과. 렛츠커리어 계정 게시물만 Graph API 로 받는다. 버튼으로 갱신한 마지막 값.
  ig_media_id text,                   -- url 의 게시물을 렛츠커리어 계정 미디어에서 찾은 id
  views int,
  reach int,
  likes int,
  comments int,
  saves int,
  shares int,
  metrics_fetched_at timestamptz,
  metrics_error text,                 -- 마지막 갱신이 실패한 까닭. 성공하면 비운다.

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mentor_contents_category_check check (category in ('letscareer', 'collab')),
  constraint mentor_contents_channel_check
    check (channel in ('instagram', 'youtube', 'blog', 'linkedin', 'newsletter', 'etc'))
);

create index if not exists mentor_contents_mentor_id_idx on public.mentor_contents (mentor_id);

-- 서버(service role)만 접근한다. 정책을 두지 않아 anon/authenticated 키로는 읽기·쓰기 불가.
alter table public.mentor_contents enable row level security;

-- Beyond The Scoreline MVP schema
-- Run this file in the Supabase SQL editor.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  channel_name text not null default 'Beyond The Scoreline',
  timezone text not null default 'Europe/Stockholm',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.video_ideas (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  category text not null check (category in (
    'Club Stories',
    'Player Stories',
    'Football Business',
    'Tactics',
    'Historical Moments',
    'Transfers',
    'Controversies'
  )),
  status text not null default 'Idea' check (status in (
    'Idea',
    'Research',
    'Script',
    'Voiceover',
    'Editing',
    'Thumbnail',
    'Uploaded',
    'Published'
  )),
  premise text not null default '',
  angle text not null default '',
  research_notes text not null default '',
  research_sources text[] not null default '{}',
  priority text not null default 'Medium' check (priority in ('Low', 'Medium', 'High')),
  target_duration_minutes numeric(4,1) not null default 10.0,
  published_url text,
  published_at timestamptz,
  uploaded_at timestamptz,
  youtube_video_id text,
  youtube_title text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search_vector tsvector generated always as (
    to_tsvector(
      'english',
      coalesce(title, '') || ' ' ||
      coalesce(category, '') || ' ' ||
      coalesce(premise, '') || ' ' ||
      coalesce(angle, '') || ' ' ||
      coalesce(research_notes, '') || ' ' ||
      coalesce(array_to_string(research_sources, ' '), '')
    )
  ) stored
);

alter table public.video_ideas
  add column if not exists research_notes text not null default '';

alter table public.video_ideas
  add column if not exists research_sources text[] not null default '{}';

alter table public.video_ideas
  add column if not exists uploaded_at timestamptz;

alter table public.video_ideas
  add column if not exists youtube_video_id text;

alter table public.video_ideas
  add column if not exists youtube_title text;

drop index if exists video_ideas_search_idx;

alter table public.video_ideas
  drop column if exists search_vector;

alter table public.video_ideas
  add column search_vector tsvector generated always as (
    to_tsvector(
      'english',
      coalesce(title, '') || ' ' ||
      coalesce(category, '') || ' ' ||
      coalesce(premise, '') || ' ' ||
      coalesce(angle, '') || ' ' ||
      coalesce(research_notes, '') || ' ' ||
      coalesce(array_to_string(research_sources, ' '), '')
    )
  ) stored;

create table if not exists public.script_drafts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  idea_id bigint not null references public.video_ideas(id) on delete cascade,
  version integer not null default 1,
  target_duration_minutes numeric(4,1) not null default 10.0,
  hook text not null,
  introduction text not null,
  body jsonb not null default '[]'::jsonb,
  conclusion text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.title_options (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  idea_id bigint not null references public.video_ideas(id) on delete cascade,
  title text not null,
  rationale text not null default '',
  score integer not null default 70 check (score between 0 and 100),
  selected boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.thumbnail_concepts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  idea_id bigint not null references public.video_ideas(id) on delete cascade,
  concept text not null,
  visual_direction text not null,
  emotional_angle text not null,
  text_options text[] not null default '{}',
  saved boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.production_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  idea_id bigint not null references public.video_ideas(id) on delete cascade,
  from_status text,
  to_status text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.analytics_snapshots (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  idea_id bigint not null references public.video_ideas(id) on delete cascade,
  views integer not null default 0 check (views >= 0),
  likes integer not null default 0 check (likes >= 0),
  comments integer not null default 0 check (comments >= 0),
  watch_time_hours numeric(10,2) not null default 0 check (watch_time_hours >= 0),
  ctr numeric(5,2) not null default 0 check (ctr >= 0),
  average_view_duration_seconds integer not null default 0 check (average_view_duration_seconds >= 0),
  impressions integer not null default 0 check (impressions >= 0),
  subscribers_gained integer not null default 0 check (subscribers_gained >= 0),
  source text not null default 'manual' check (source in ('manual', 'youtube')),
  recorded_at timestamptz not null default now()
);

alter table public.analytics_snapshots
  add column if not exists likes integer not null default 0 check (likes >= 0);

alter table public.analytics_snapshots
  add column if not exists comments integer not null default 0 check (comments >= 0);

alter table public.analytics_snapshots
  add column if not exists impressions integer not null default 0 check (impressions >= 0);

alter table public.analytics_snapshots
  add column if not exists subscribers_gained integer not null default 0 check (subscribers_gained >= 0);

alter table public.analytics_snapshots
  add column if not exists source text not null default 'manual' check (source in ('manual', 'youtube'));

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists video_ideas_set_updated_at on public.video_ideas;
create trigger video_ideas_set_updated_at
before update on public.video_ideas
for each row execute function public.set_updated_at();

drop trigger if exists script_drafts_set_updated_at on public.script_drafts;
create trigger script_drafts_set_updated_at
before update on public.script_drafts
for each row execute function public.set_updated_at();

drop trigger if exists thumbnail_concepts_set_updated_at on public.thumbnail_concepts;
create trigger thumbnail_concepts_set_updated_at
before update on public.thumbnail_concepts
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create index if not exists video_ideas_user_id_idx on public.video_ideas (user_id);
create index if not exists video_ideas_user_status_idx on public.video_ideas (user_id, status);
create index if not exists video_ideas_user_category_idx on public.video_ideas (user_id, category);
create index if not exists video_ideas_search_idx on public.video_ideas using gin (search_vector);
create index if not exists script_drafts_user_id_idx on public.script_drafts (user_id);
create index if not exists script_drafts_idea_id_idx on public.script_drafts (idea_id);
create index if not exists title_options_user_id_idx on public.title_options (user_id);
create index if not exists title_options_idea_id_idx on public.title_options (idea_id);
create index if not exists thumbnail_concepts_user_id_idx on public.thumbnail_concepts (user_id);
create index if not exists thumbnail_concepts_idea_id_idx on public.thumbnail_concepts (idea_id);
create index if not exists production_events_user_id_idx on public.production_events (user_id);
create index if not exists production_events_idea_id_idx on public.production_events (idea_id);
create index if not exists analytics_snapshots_user_id_idx on public.analytics_snapshots (user_id);
create index if not exists analytics_snapshots_idea_id_idx on public.analytics_snapshots (idea_id);
create index if not exists analytics_snapshots_recorded_at_idx on public.analytics_snapshots (recorded_at desc);

alter table public.profiles enable row level security;
alter table public.video_ideas enable row level security;
alter table public.script_drafts enable row level security;
alter table public.title_options enable row level security;
alter table public.thumbnail_concepts enable row level security;
alter table public.production_events enable row level security;
alter table public.analytics_snapshots enable row level security;

drop policy if exists profiles_owner_policy on public.profiles;
create policy profiles_owner_policy on public.profiles
for all to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists video_ideas_owner_policy on public.video_ideas;
create policy video_ideas_owner_policy on public.video_ideas
for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists script_drafts_owner_policy on public.script_drafts;
create policy script_drafts_owner_policy on public.script_drafts
for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists title_options_owner_policy on public.title_options;
create policy title_options_owner_policy on public.title_options
for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists thumbnail_concepts_owner_policy on public.thumbnail_concepts;
create policy thumbnail_concepts_owner_policy on public.thumbnail_concepts
for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists production_events_owner_policy on public.production_events;
create policy production_events_owner_policy on public.production_events
for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists analytics_snapshots_owner_policy on public.analytics_snapshots;
create policy analytics_snapshots_owner_policy on public.analytics_snapshots
for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- ============================================================
-- CivicEye AI — initial schema (Phase 6)
-- 11 normalized tables, UUID PKs, FKs, timestamps, indexes,
-- constraints, RLS policies and SECURITY DEFINER RPCs.
-- Apply via Supabase SQL editor or supabase CLI.
-- ============================================================

create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- 1. profiles
-- ------------------------------------------------------------
create table if not exists public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  display_name        text not null check (char_length(display_name) between 2 and 60),
  bio                 text check (bio is null or char_length(bio) <= 300),
  avatar_url          text,
  contribution_points integer not null default 0 check (contribution_points >= 0),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), 'CivicEye user')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------
-- 2. reports
-- ------------------------------------------------------------
create type public.report_status as enum (
  'Submitted', 'Under Review', 'Accepted', 'In Progress',
  'Resolved', 'Rejected', 'Needs More Information'
);
create type public.priority_level as enum ('Critical', 'High', 'Medium', 'Low');

create table if not exists public.reports (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid not null references public.profiles (id) on delete cascade,
  category                 text not null check (char_length(category) between 1 and 60),
  description              text not null check (char_length(description) between 10 and 1000),
  status                   public.report_status not null default 'Submitted',
  priority                 public.priority_level not null default 'Medium',
  priority_score           integer not null default 50 check (priority_score between 0 and 100),
  priority_explanation     jsonb not null default '[]'::jsonb,
  -- Stored at ~11m precision; public serialization coarsens to ~110m.
  latitude                 double precision check (latitude is null or (latitude between -90 and 90)),
  longitude                double precision check (longitude is null or (longitude between -180 and 180)),
  location_precision       text not null default 'approximate'
                           check (location_precision in ('approximate', 'none')),
  image_hash               text,
  resolution_verified      boolean not null default false,
  points_awarded_accepted  boolean not null default false,
  points_awarded_resolution boolean not null default false,
  resolution_note          text,
  resolved_at              timestamptz,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

create index if not exists idx_reports_user on public.reports (user_id);
create index if not exists idx_reports_status on public.reports (status);
create index if not exists idx_reports_priority on public.reports (priority);
create index if not exists idx_reports_category on public.reports (category);
create index if not exists idx_reports_created on public.reports (created_at desc);
create index if not exists idx_reports_geo on public.reports (latitude, longitude);
create index if not exists idx_reports_hash on public.reports (image_hash);

-- ------------------------------------------------------------
-- 3. report_images
-- ------------------------------------------------------------
create table if not exists public.report_images (
  id            uuid primary key default gen_random_uuid(),
  report_id     uuid not null references public.reports (id) on delete cascade,
  storage_path  text not null unique,
  mime_type     text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes    integer not null check (size_bytes > 0 and size_bytes <= 8388608),
  width         integer,
  height        integer,
  created_at    timestamptz not null default now()
);
create index if not exists idx_report_images_report on public.report_images (report_id);

-- ------------------------------------------------------------
-- 4. report_analysis
-- ------------------------------------------------------------
create table if not exists public.report_analysis (
  id                   uuid primary key default gen_random_uuid(),
  report_id            uuid not null unique references public.reports (id) on delete cascade,
  category             text not null,
  confidence           numeric(4,3) not null check (confidence >= 0 and confidence <= 1),
  severity             text not null check (severity in ('Low', 'Medium', 'High', 'Critical')),
  priority_score       integer not null check (priority_score between 0 and 100),
  description          text,
  suggested_action     text,
  requires_human_review boolean not null default false,
  ai_model             text,
  raw_response         jsonb,
  created_at           timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 5. report_status_history
-- ------------------------------------------------------------
create table if not exists public.report_status_history (
  id          uuid primary key default gen_random_uuid(),
  report_id   uuid not null references public.reports (id) on delete cascade,
  from_status public.report_status,
  to_status   public.report_status not null,
  changed_by  uuid references public.profiles (id) on delete set null,
  note        text check (note is null or char_length(note) <= 500),
  created_at  timestamptz not null default now()
);
create index if not exists idx_status_history_report on public.report_status_history (report_id, created_at);

-- ------------------------------------------------------------
-- 6. report_duplicates (human review required — never auto-merge)
-- ------------------------------------------------------------
create table if not exists public.report_duplicates (
  id                  uuid primary key default gen_random_uuid(),
  primary_report_id   uuid not null references public.reports (id) on delete cascade,
  duplicate_report_id uuid not null references public.reports (id) on delete cascade,
  confidence          numeric(4,3) not null check (confidence >= 0 and confidence <= 1),
  method              text not null,
  status              text not null default 'suggested'
                      check (status in ('suggested', 'confirmed', 'rejected')),
  reviewed_by         uuid references public.profiles (id) on delete set null,
  reviewed_at         timestamptz,
  created_at          timestamptz not null default now(),
  check (primary_report_id <> duplicate_report_id),
  unique (primary_report_id, duplicate_report_id)
);
create index if not exists idx_dup_primary on public.report_duplicates (primary_report_id);
create index if not exists idx_dup_status on public.report_duplicates (status);

-- ------------------------------------------------------------
-- 7. report_votes
-- ------------------------------------------------------------
create table if not exists public.report_votes (
  id          uuid primary key default gen_random_uuid(),
  report_id   uuid not null references public.reports (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  vote        text not null check (vote in ('useful', 'not_useful')),
  created_at  timestamptz not null default now(),
  unique (report_id, user_id)
);

-- ------------------------------------------------------------
-- 8. leaderboard_scores (server-computed only)
-- ------------------------------------------------------------
create table if not exists public.leaderboard_scores (
  user_id             uuid primary key references public.profiles (id) on delete cascade,
  total_accepted      integer not null default 0 check (total_accepted >= 0),
  verified_resolved   integer not null default 0 check (verified_resolved >= 0),
  contribution_points integer not null default 0 check (contribution_points >= 0),
  monthly_points      integer not null default 0 check (monthly_points >= 0),
  monthly_period      date not null default date_trunc('month', now())::date,
  updated_at          timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 9. notifications (dedupe_key prevents duplicates)
-- ------------------------------------------------------------
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  type        text not null check (type in
              ('report_submitted', 'report_accepted', 'status_changed',
               'issue_resolved', 'account_update')),
  title       text not null check (char_length(title) between 1 and 120),
  body        text not null check (char_length(body) <= 500),
  report_id   uuid references public.reports (id) on delete cascade,
  read        boolean not null default false,
  dedupe_key  text unique,
  created_at  timestamptz not null default now()
);
create index if not exists idx_notifications_user on public.notifications (user_id, read, created_at desc);

-- ------------------------------------------------------------
-- 10. admin_roles (server-side enforcement only)
-- ------------------------------------------------------------
create table if not exists public.admin_roles (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  role       text not null check (role in ('admin', 'moderator')),
  granted_by uuid references public.profiles (id) on delete set null,
  granted_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 11. audit_logs
-- ------------------------------------------------------------
create table if not exists public.audit_logs (
  id          uuid primary key default gen_random_uuid(),
  actor_id    uuid references public.profiles (id) on delete set null,
  action      text not null,
  target_type text not null,
  target_id   text,
  metadata    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists idx_audit_created on public.audit_logs (created_at desc);
create index if not exists idx_audit_actor on public.audit_logs (actor_id);

-- ============================================================
-- ROW LEVEL SECURITY
-- Principle: the app talks to tables only through the backend
-- (service role). Client roles get least-privilege access.
-- ============================================================
alter table public.profiles enable row level security;
alter table public.reports enable row level security;
alter table public.report_images enable row level security;
alter table public.report_analysis enable row level security;
alter table public.report_status_history enable row level security;
alter table public.report_duplicates enable row level security;
alter table public.report_votes enable row level security;
alter table public.leaderboard_scores enable row level security;
alter table public.notifications enable row level security;
alter table public.admin_roles enable row level security;
alter table public.audit_logs enable row level security;

-- profiles: everyone authenticated may read public display info; owner updates own.
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated using (true);
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid()
    and contribution_points = (select contribution_points from public.profiles p where p.id = auth.uid()));

-- reports: no direct client access — read/modify only via backend service role.
-- (Kept explicit for defense in depth.)

-- report_images / analysis / history / duplicates: backend-only.
-- report_votes: authenticated users vote on any report, only their own row.
drop policy if exists votes_select on public.report_votes;
create policy votes_select on public.report_votes for select to authenticated using (true);
drop policy if exists votes_insert_own on public.report_votes;
create policy votes_insert_own on public.report_votes
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists votes_delete_own on public.report_votes;
create policy votes_delete_own on public.report_votes
  for delete to authenticated using (user_id = auth.uid());

-- leaderboard: public read of aggregate rows.
drop policy if exists leaderboard_select on public.leaderboard_scores;
create policy leaderboard_select on public.leaderboard_scores for select to authenticated using (true);
drop policy if exists leaderboard_select_anon on public.leaderboard_scores;
create policy leaderboard_select_anon on public.leaderboard_scores for select to anon using (true);

-- notifications: strictly own-row access.
drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications
  for select to authenticated using (user_id = auth.uid());
drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications
  for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- admin_roles: a user may see only their own role row.
drop policy if exists admin_roles_select_own on public.admin_roles;
create policy admin_roles_select_own on public.admin_roles
  for select to authenticated using (user_id = auth.uid());

-- audit_logs / others: no client policies (backend service role only).

-- ============================================================
-- RPC: create_report — atomic report + image + analysis + history
-- ============================================================
create or replace function public.create_report(
  p_user_id          uuid,
  p_category         text,
  p_description      text,
  p_priority         text,
  p_priority_score   integer,
  p_priority_explanation jsonb,
  p_latitude         double precision,
  p_longitude        double precision,
  p_image_path       text,
  p_mime_type        text,
  p_size_bytes       integer,
  p_width            integer,
  p_height           integer,
  p_image_hash       text,
  p_analysis         jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_report_id uuid;
begin
  insert into public.reports (
    user_id, category, description, priority, priority_score,
    priority_explanation, latitude, longitude, image_hash
  ) values (
    p_user_id, p_category, p_description,
    p_priority::public.priority_level, greatest(0, least(100, p_priority_score)),
    coalesce(p_priority_explanation, '[]'::jsonb),
    case when p_latitude is null then null else round(p_latitude::numeric, 4)::double precision end,
    case when p_longitude is null then null else round(p_longitude::numeric, 4)::double precision end,
    p_image_hash
  ) returning id into v_report_id;

  insert into public.report_images (report_id, storage_path, mime_type, size_bytes, width, height)
  values (v_report_id, p_image_path, p_mime_type, p_size_bytes, p_width, p_height);

  if p_analysis is not null then
    insert into public.report_analysis (
      report_id, category, confidence, severity, priority_score,
      description, suggested_action, requires_human_review, ai_model, raw_response
    ) values (
      v_report_id,
      p_analysis ->> 'category',
      greatest(0, least(1, (p_analysis ->> 'confidence')::numeric)),
      p_analysis ->> 'severity',
      greatest(0, least(100, (p_analysis ->> 'priority_score')::integer)),
      p_analysis ->> 'description',
      p_analysis ->> 'suggested_action',
      coalesce((p_analysis ->> 'requires_human_review')::boolean, false),
      p_analysis ->> 'ai_model',
      p_analysis -> 'raw'
    );
  end if;

  insert into public.report_status_history (report_id, from_status, to_status, note)
  values (v_report_id, null, 'Submitted', 'Report created');

  insert into public.notifications (user_id, type, title, body, report_id, dedupe_key)
  values (
    p_user_id, 'report_submitted', 'Report submitted',
    'Your report has been created and is queued for review.', v_report_id,
    'submitted:' || v_report_id::text
  );

  insert into public.audit_logs (actor_id, action, target_type, target_id, metadata)
  values (p_user_id, 'report.created', 'report', v_report_id::text,
          jsonb_build_object('category', p_category, 'priority', p_priority));

  return v_report_id;
end;
$$;

-- ============================================================
-- RPC: update_report_status — validated state machine
-- ============================================================
create or replace function public.update_report_status(
  p_report_id  uuid,
  p_new_status text,
  p_note       text default null,
  p_actor      uuid default null,
  p_verify_resolution boolean default false
)
returns public.report_status
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old public.report_status;
  v_new public.report_status := p_new_status::public.report_status;
  v_user uuid;
  v_allowed boolean;
begin
  select status, user_id into v_old, v_user from public.reports where id = p_report_id for update;
  if not found then
    raise exception 'Report not found';
  end if;

  v_allowed := (v_old, v_new) in (
    ('Submitted', 'Under Review'), ('Submitted', 'Rejected'), ('Submitted', 'Needs More Information'),
    ('Under Review', 'Accepted'), ('Under Review', 'Rejected'), ('Under Review', 'Needs More Information'),
    ('Accepted', 'In Progress'), ('Accepted', 'Rejected'),
    ('In Progress', 'Resolved'), ('In Progress', 'Needs More Information'),
    ('Needs More Information', 'Under Review'), ('Needs More Information', 'Rejected'),
    ('Resolved', 'Under Review'), ('Rejected', 'Under Review')
  ) or v_old = v_new;
  if not v_allowed then
    raise exception 'Invalid status transition: % -> %', v_old, v_new;
  end if;

  update public.reports set
    status = v_new,
    resolution_verified = case when v_new = 'Resolved' then (resolution_verified or p_verify_resolution) else resolution_verified end,
    resolution_note = case when v_new = 'Resolved' then coalesce(p_note, resolution_note) else resolution_note end,
    resolved_at = case when v_new = 'Resolved' and resolved_at is null then now() else resolved_at end,
    updated_at = now()
  where id = p_report_id;

  insert into public.report_status_history (report_id, from_status, to_status, changed_by, note)
  values (p_report_id, v_old, v_new, p_actor, p_note);

  -- Notifications: deduplicated via unique dedupe_key.
  if v_new = 'Accepted' then
    insert into public.notifications (user_id, type, title, body, report_id, dedupe_key)
    values (v_user, 'report_accepted', 'Report accepted',
            'Your report was accepted for review.', p_report_id, 'accepted:' || p_report_id::text)
    on conflict (dedupe_key) do nothing;
  elsif v_new = 'Resolved' then
    insert into public.notifications (user_id, type, title, body, report_id, dedupe_key)
    values (v_user, 'issue_resolved', 'Issue resolved',
            'The issue you reported has been marked resolved.', p_report_id, 'resolved:' || p_report_id::text)
    on conflict (dedupe_key) do nothing;
  elsif v_old <> v_new then
    insert into public.notifications (user_id, type, title, body, report_id, dedupe_key)
    values (v_user, 'status_changed', 'Status updated',
            'Your report status changed to ' || v_new || '.', p_report_id,
            'status:' || p_report_id::text || ':' || v_new::text)
    on conflict (dedupe_key) do nothing;
  end if;

  -- Contribution points: 10 for accepted, +20 for verified resolution. Once each.
  if v_new = 'Accepted' then
    update public.reports set points_awarded_accepted = true
    where id = p_report_id and not points_awarded_accepted;
    if found then
      update public.leaderboard_scores set
        total_accepted = total_accepted + 1,
        contribution_points = contribution_points + 10,
        monthly_points = monthly_points + 10,
        updated_at = now()
      where user_id = v_user;
      if not found then
        insert into public.leaderboard_scores (user_id, total_accepted, contribution_points, monthly_points)
        values (v_user, 1, 10, 10);
      end if;
      update public.profiles set contribution_points = contribution_points + 10, updated_at = now()
      where id = v_user;
    end if;
  end if;

  if v_new = 'Resolved' and p_verify_resolution then
    update public.reports set points_awarded_resolution = true
    where id = p_report_id and not points_awarded_resolution;
    if found then
      update public.leaderboard_scores set
        verified_resolved = verified_resolved + 1,
        contribution_points = contribution_points + 20,
        monthly_points = monthly_points + 20,
        updated_at = now()
      where user_id = v_user;
      if not found then
        insert into public.leaderboard_scores (user_id, verified_resolved, contribution_points, monthly_points)
        values (v_user, 1, 20, 20);
      end if;
      update public.profiles set contribution_points = contribution_points + 20, updated_at = now()
      where id = v_user;
    end if;
  end if;

  insert into public.audit_logs (actor_id, action, target_type, target_id, metadata)
  values (p_actor, 'report.status_changed', 'report', p_report_id::text,
          jsonb_build_object('from', v_old, 'to', v_new, 'note', p_note));

  return v_new;
end;
$$;

-- ============================================================
-- RPC: leaderboard — server-computed ranking (anti-manipulation)
-- ============================================================
create or replace function public.leaderboard(p_scope text default 'overall')
returns table (
  rank bigint,
  user_id uuid,
  display_name text,
  contribution_points bigint,
  accepted_reports bigint,
  verified_resolved bigint,
  monthly_points bigint
)
language sql
security definer
set search_path = public
as $$
  select
    row_number() over (order by points desc, s.updated_at asc) as rank,
    s.user_id,
    p.display_name,
    points as contribution_points,
    s.total_accepted as accepted_reports,
    s.verified_resolved,
    case when p_scope = 'monthly' then s.monthly_points else s.monthly_points end as monthly_points
  from public.leaderboard_scores s
  join public.profiles p on p.id = s.user_id
  cross join lateral (
    select case when p_scope = 'monthly' then s.monthly_points else s.contribution_points end as points
  ) x
  where x.points > 0
  order by points desc, s.updated_at asc
  limit 100;
$$;

-- Reset monthly points at the start of each month (run via pg_cron if enabled,
-- otherwise call manually or from a scheduled Render job).
create or replace function public.reset_monthly_points()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.leaderboard_scores
  set monthly_points = 0,
      monthly_period = date_trunc('month', now())::date,
      updated_at = now()
  where monthly_period < date_trunc('month', now())::date;
end;
$$;

-- updated_at maintenance
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists reports_touch on public.reports;
create trigger reports_touch before update on public.reports
  for each row execute function public.touch_updated_at();
drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

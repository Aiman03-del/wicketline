-- Wicketline Phase 2 schema. Run once in the SQL editor of the existing
-- "brainiacs" Supabase project (ap-southeast-1), which hosts Wicketline
-- alongside Brainiacs: every object is wl_-prefixed so nothing collides
-- with Brainiacs tables and the auth pool is shared. Nothing is paused.
-- Free tier friendly: entity state stored as jsonb, RLS on every table.
create extension if not exists pgcrypto;

create table if not exists public.wl_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text, display_name text, created_at timestamptz default now()
);
create table if not exists public.wl_teams (
  id text primary key, owner_id uuid not null references auth.users(id) on delete cascade,
  state jsonb not null, updated_at timestamptz default now()
);
create table if not exists public.wl_tournaments (
  id text primary key, owner_id uuid not null references auth.users(id) on delete cascade,
  slug text unique, is_public boolean default true,
  state jsonb not null, updated_at timestamptz default now()
);
create table if not exists public.wl_matches (
  id text primary key, owner_id uuid not null references auth.users(id) on delete cascade,
  tournament_id text, slug text unique, is_public boolean default true,
  state jsonb not null, -- { match, teams: [Team, Team] } snapshot for public page
  scorer_id uuid, scorer_name text, lock_expires_at timestamptz,
  updated_at timestamptz default now()
);
create table if not exists public.wl_match_members (
  match_id text not null references public.wl_matches(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('scorer','viewer')),
  created_at timestamptz default now(), primary key (match_id, user_id)
);
create table if not exists public.wl_match_invites (
  code text primary key, match_id text not null references public.wl_matches(id) on delete cascade,
  role text not null check (role in ('scorer','viewer')),
  created_by uuid not null, expires_at timestamptz default now() + interval '7 days',
  created_at timestamptz default now()
);

alter table public.wl_profiles enable row level security;
alter table public.wl_teams enable row level security;
alter table public.wl_tournaments enable row level security;
alter table public.wl_matches enable row level security;
alter table public.wl_match_members enable row level security;
alter table public.wl_match_invites enable row level security;


-- RLS helpers (security definer = bypass RLS inside, prevents the
-- wl_matches <-> wl_match_members policy infinite recursion 42P17).
create or replace function public.wl_is_match_owner(p_match text)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from wl_matches m where m.id = p_match and m.owner_id = auth.uid());
$$;
create or replace function public.wl_is_match_member(p_match text)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from wl_match_members mm
    where mm.match_id = p_match and mm.user_id = auth.uid());
$$;
create or replace function public.wl_is_match_scorer(p_match text)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from wl_match_members mm
    where mm.match_id = p_match and mm.user_id = auth.uid() and mm.role = 'scorer');
$$;

-- profiles: own row only
drop policy if exists wl_profiles_own on public.wl_profiles;
create policy wl_profiles_own on public.wl_profiles for all
  using (auth.uid() = id) with check (auth.uid() = id);
-- teams: owner only
drop policy if exists wl_teams_owner on public.wl_teams;
create policy wl_teams_owner on public.wl_teams for all
  using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
-- tournaments: public read when published, owner write
drop policy if exists wl_tournaments_public_read on public.wl_tournaments;
create policy wl_tournaments_public_read on public.wl_tournaments for select
  using (is_public or auth.uid() = owner_id);
drop policy if exists wl_tournaments_owner_write on public.wl_tournaments;
create policy wl_tournaments_owner_write on public.wl_tournaments for insert
  with check (auth.uid() = owner_id);
drop policy if exists wl_tournaments_owner_update on public.wl_tournaments;
create policy wl_tournaments_owner_update on public.wl_tournaments for update
  using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists wl_tournaments_owner_delete on public.wl_tournaments;
create policy wl_tournaments_owner_delete on public.wl_tournaments for delete
  using (auth.uid() = owner_id);
-- matches: public read when published; owner + members read; owner write;
-- appointed scorer may update state (scoring) but not ownership columns via app code.
drop policy if exists wl_matches_read on public.wl_matches;
create policy wl_matches_read on public.wl_matches for select using (
  is_public or auth.uid() = owner_id or public.wl_is_match_member(wl_matches.id));
drop policy if exists wl_matches_owner_insert on public.wl_matches;
create policy wl_matches_owner_insert on public.wl_matches for insert
  with check (auth.uid() = owner_id);
drop policy if exists wl_matches_update on public.wl_matches;
create policy wl_matches_update on public.wl_matches for update using (
  auth.uid() = owner_id or public.wl_is_match_scorer(wl_matches.id))
  with check (true);
drop policy if exists wl_matches_owner_delete on public.wl_matches;
create policy wl_matches_owner_delete on public.wl_matches for delete
  using (auth.uid() = owner_id);
-- members: owner manages; member can see own membership
drop policy if exists wl_members_read on public.wl_match_members;
create policy wl_members_read on public.wl_match_members for select using (
  auth.uid() = user_id or public.wl_is_match_owner(match_id));
drop policy if exists wl_members_owner_write on public.wl_match_members;
create policy wl_members_owner_write on public.wl_match_members for all using (
  public.wl_is_match_owner(match_id))
  with check (public.wl_is_match_owner(match_id));
-- invites: owner creates/reads; redemption goes through RPC below
drop policy if exists wl_invites_owner on public.wl_match_invites;
create policy wl_invites_owner on public.wl_match_invites for all using (
  public.wl_is_match_owner(match_id))
  with check (public.wl_is_match_owner(match_id));

-- Scorer lock: atomic claim. Only owner or appointed scorer may claim.
create or replace function public.wl_claim_scorer(p_match text, p_name text)
returns table (claimed boolean, holder text) language plpgsql security definer
set search_path = public as $$
declare v_owner uuid; v_role text; v_scorer uuid; v_name text; v_exp timestamptz;
begin
  select owner_id, scorer_id, scorer_name, lock_expires_at
    into v_owner, v_scorer, v_name, v_exp from wl_matches where id = p_match;
  if v_owner is null then return query select false, 'Match not found'; return; end if;
  select role into v_role from wl_match_members
    where match_id = p_match and user_id = auth.uid();
  if auth.uid() <> v_owner and coalesce(v_role,'') <> 'scorer' then
    return query select false, coalesce(v_name,'Another scorer'); return;
  end if;
  if v_scorer is null or v_scorer = auth.uid() or v_exp < now() then
    update wl_matches set scorer_id = auth.uid(), scorer_name = p_name,
      lock_expires_at = now() + interval '45 seconds' where id = p_match;
    return query select true, p_name; return;
  end if;
  return query select false, coalesce(v_name,'Another scorer');
end $$;

create or replace function public.wl_release_scorer(p_match text)
returns void language sql security definer set search_path = public as $$
  update wl_matches set scorer_id = null, scorer_name = null, lock_expires_at = null
  where id = p_match and scorer_id = auth.uid();
$$;

-- Invite redemption: logged-in user joins match with the invite role.
create or replace function public.wl_redeem_invite(p_code text)
returns table (match_id text, role text) language plpgsql security definer
set search_path = public as $$
declare v_match text; v_role text;
begin
  select i.match_id, i.role into v_match, v_role from wl_match_invites i
    where i.code = p_code and i.expires_at > now();
  if v_match is null then return; end if;
  insert into wl_match_members (match_id, user_id, role) values (v_match, auth.uid(), v_role)
    on conflict (match_id, user_id) do update set role = excluded.role;
  return query select v_match, v_role;
end $$;

-- Realtime for live score updates on public page.
do $$ begin
  alter publication supabase_realtime add table public.wl_matches;
exception when duplicate_object then null; end $$;

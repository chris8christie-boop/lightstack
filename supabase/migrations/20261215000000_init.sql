-- LightStack: initial schema
--
-- Rules this file follows:
-- 1. Every table has row level security. The apps use the public key and a user session.
--    Only server jobs (verification, screening, age checks, account deletion) use the service role.
-- 2. Anything a member could fake from their own device is decided here or by a server job:
--    post times, the one post a day limit, counts, verification results, roles and age status.
-- 3. Names and limits match the prototype (design/prototype) so the apps can port its logic.

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create type public.app_role as enum ('founder', 'admin', 'moderator');

-- True for server jobs using the service role, and for direct admin connections (migrations, SQL editor).
-- It reads the request's token and the session user, never current_user, so it stays false inside
-- security definer functions called by members.
create or replace function public.is_service()
returns boolean
language sql stable
set search_path = ''
as $$
  select case
    when nullif(current_setting('request.jwt.claims', true), '') is not null
      then (current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role'
    else session_user in ('postgres', 'supabase_admin')
  end;
$$;

create table public.user_roles (
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       public.app_role not null,
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);

create or replace function public.has_role(uid uuid, r public.app_role)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.user_roles where user_id = uid and role = r);
$$;

create or replace function public.is_staff(uid uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.user_roles where user_id = uid);
$$;

create or replace function public.is_founder(uid uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.user_roles where user_id = uid and role = 'founder');
$$;

-- One row of app wide switches, changed by the founder or an admin.
create table public.app_settings (
  id                 smallint primary key default 1 check (id = 1),
  signups_open       boolean not null default false,  -- false: an invite code is needed to join
  require_screening  boolean not null default true,   -- posts wait for the automatic image check
  updated_at         timestamptz not null default now()
);
insert into public.app_settings (id) values (1);

-- Private account state. Members can read their own row; only server jobs write it.
create table public.account_private (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  country        text check (country is null or country ~ '^[A-Z]{2}$'),
  age_status     text not null default 'unchecked'
                 check (age_status in ('unchecked', 'declared', 'over16', 'under16', 'exempt')),
  age_method     text check (age_method is null or char_length(age_method) <= 40),
  age_checked_at timestamptz,
  created_at     timestamptz not null default now()
);

-- Australians need a completed age check (law: no under 16s holding accounts).
-- Everyone else confirms they are 16 or older. Exempt is for staff test accounts.
create or replace function public.age_ok(uid uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.account_private a
    where a.user_id = uid
      and case when a.country = 'AU' then a.age_status in ('over16', 'exempt')
               else a.age_status in ('declared', 'over16', 'exempt') end
  );
$$;

create table public.invites (
  code       text primary key check (code ~ '^[A-Za-z0-9]{8,32}$'),
  created_by uuid references auth.users (id) on delete set null,
  note       text not null default '' check (char_length(note) <= 120),
  max_uses   int not null default 1 check (max_uses between 1 and 1000),
  uses       int not null default 0 check (uses >= 0),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  handle        text not null unique check (handle ~ '^[a-z0-9_.]{3,30}$'),
  name          text not null check (char_length(name) between 1 and 60),
  bio           text not null default '' check (char_length(bio) <= 280),
  location      text not null default '' check (char_length(location) <= 60),
  website       text not null default '' check (website = '' or website ~ '^https://[^[:space:]"''<>]{4,115}$'),
  genres        text[] not null default '{}' check (cardinality(genres) <= 3),
  commissions   boolean not null default false,
  contact_email text not null default '' check (char_length(contact_email) <= 100),
  avatar_path   text check (avatar_path is null or char_length(avatar_path) <= 200),
  public_page   boolean not null default true,   -- profile and posts can appear on the website
  suspended_at  timestamptz,                     -- set by staff only
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- A member has a profile and is not suspended.
create or replace function public.is_member(uid uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = uid and p.suspended_at is null);
$$;

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- Blocking works both ways: neither person sees the other.
create or replace function public.blocked(a uuid, b uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;

create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);

-- ---------------------------------------------------------------------------
-- Posts and photos
-- ---------------------------------------------------------------------------

create table public.posts (
  id            uuid primary key default gen_random_uuid(),
  author_id     uuid not null references public.profiles (id) on delete cascade,
  caption       text not null default '' check (char_length(caption) <= 2200),
  tags          text[] not null default '{}',            -- hashtags, filled from the caption
  lighting      text not null default '' check (char_length(lighting) <= 300),
  location      text not null default '' check (char_length(location) <= 60),
  genre         text check (genre is null or genre in ('Portrait', 'Landscape', 'Street', 'Documentary', 'Fashion',
                       'Architecture', 'Wildlife', 'Fine art', 'Commercial', 'Sport', 'Wedding', 'Travel')),
  series        text not null default '' check (char_length(series) <= 50),
  series_key    text generated always as (btrim(lower(regexp_replace(series, '[^A-Za-z0-9]+', '_', 'g')), '_')) stored,
  white_border  boolean not null default false,
  ai_label      text not null default 'none' check (ai_label in ('none', 'self', 'file')),
  ai_reason     text not null default '' check (char_length(ai_reason) <= 120),
  capture_type  text not null default '' check (char_length(capture_type) <= 40),
  status        text not null default 'processing'
                check (status in ('processing', 'screening', 'live', 'held', 'removed')),
  photo_count   smallint not null default 0 check (photo_count between 0 and 10),
  like_count    int not null default 0 check (like_count >= 0),
  comment_count int not null default 0 check (comment_count >= 0),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.photos (
  id            uuid primary key default gen_random_uuid(),
  post_id       uuid not null references public.posts (id) on delete cascade,
  author_id     uuid not null references public.profiles (id) on delete cascade,
  position      smallint not null check (position between 0 and 9),
  display_path  text not null check (char_length(display_path) <= 200),  -- 1600 px, bucket photos (public)
  thumb_path    text check (thumb_path is null or char_length(thumb_path) <= 200), -- 800 px, bucket photos
  large_path    text not null check (char_length(large_path) <= 200),    -- 3200 px, bucket large (signed links)
  width         int not null check (width between 16 and 4096),
  height        int not null check (height between 16 and 4096),
  large_width   int not null check (large_width between 16 and 4096),
  large_height  int not null check (large_height between 16 and 4096),
  mono          boolean not null default false,
  blurhash      text check (blurhash is null or char_length(blurhash) <= 60),  -- placeholder while the photo loads
  camera        jsonb not null default '{}'::jsonb check (pg_column_size(camera) <= 4096),
  verification  text not null default 'none'
                check (verification in ('none', 'pending', 'raw', 'content_credentials', 'failed')),
  raw_score     real check (raw_score is null or (raw_score >= 0 and raw_score <= 1)),
  raw_hash      text check (raw_hash is null or char_length(raw_hash) <= 64),
  credentials   jsonb check (credentials is null or pg_column_size(credentials) <= 8192),
  created_at    timestamptz not null default now(),
  unique (post_id, position)
);
-- One RAW file can verify one photo, ever.
create unique index photos_raw_hash_once on public.photos (raw_hash) where raw_hash is not null;

create table public.likes (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  post_id    uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

-- Saves are private to the person who saved.
create table public.saves (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  post_id    uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table public.comments (
  id              uuid primary key default gen_random_uuid(),
  post_id         uuid not null references public.posts (id) on delete cascade,
  author_id       uuid not null references public.profiles (id) on delete cascade,
  body            text not null check (char_length(btrim(body)) between 1 and 400),
  hidden_by_owner boolean not null default false,  -- the photographer removed it from their post
  created_at      timestamptz not null default now()
);

create table public.picks (
  post_id   uuid primary key references public.posts (id) on delete cascade,
  picked_by uuid references public.profiles (id) on delete set null,
  picked_at timestamptz not null default now()
);

-- A photographer's title and foreword for one series (monograph).
create table public.monograph_notes (
  author_id  uuid not null references public.profiles (id) on delete cascade,
  series_key text not null check (series_key ~ '^[a-z0-9_]{1,60}$'),
  title      text not null check (char_length(title) between 1 and 50),
  foreword   text not null default '' check (char_length(foreword) <= 1200),
  updated_at timestamptz not null default now(),
  primary key (author_id, series_key)
);

-- ---------------------------------------------------------------------------
-- Activity, safety and admin
-- ---------------------------------------------------------------------------

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  type       text not null check (type in ('like', 'comment', 'follow', 'pick', 'system')),
  actor_id   uuid references public.profiles (id) on delete cascade,
  post_id    uuid references public.posts (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  body       text not null default '' check (char_length(body) <= 200),
  created_at timestamptz not null default now(),
  read_at    timestamptz
);

create table public.push_tokens (
  token        text primary key check (char_length(token) between 10 and 300),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  platform     text not null check (platform in ('ios', 'android', 'web')),
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment', 'profile')),
  target_id   uuid not null,
  reason      text not null check (reason in ('spam', 'nudity', 'harassment', 'not_their_work',
                                              'ai_generated', 'illegal', 'underage', 'other')),
  details     text not null default '' check (char_length(details) <= 500),
  status      text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  action      text not null default '' check (char_length(action) <= 200),
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  created_at  timestamptz not null default now()
);

create table public.audit_log (
  id          bigint generated always as identity primary key,
  actor_id    uuid references auth.users (id) on delete set null,
  action      text not null check (char_length(action) <= 60),
  target_type text not null check (char_length(target_type) <= 30),
  target_id   uuid,
  note        text not null default '' check (char_length(note) <= 500),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

create index posts_live_recent    on public.posts (created_at desc) where status = 'live';
create index posts_author_recent  on public.posts (author_id, created_at desc);
create index posts_series         on public.posts (author_id, series_key) where series_key <> '';
create index posts_tags           on public.posts using gin (tags);
create index posts_caption_search on public.posts using gin (to_tsvector('simple', caption));
create index photos_post          on public.photos (post_id, position);
create index likes_post           on public.likes (post_id);
create index saves_user           on public.saves (user_id, created_at desc);
create index comments_post        on public.comments (post_id, created_at);
create index comments_author      on public.comments (author_id, created_at desc);
create index follows_followee     on public.follows (followee_id);
create index blocks_blocked       on public.blocks (blocked_id);
create index notifications_user   on public.notifications (user_id, created_at desc);
create index reports_open         on public.reports (created_at) where status = 'open';
create index profiles_name_search on public.profiles using gin (name extensions.gin_trgm_ops);
create index profiles_handle_search on public.profiles using gin (handle extensions.gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- Triggers: times, limits and counts are decided here, never by the device
-- ---------------------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger posts_touch before update on public.posts
  for each row execute function public.touch_updated_at();
create trigger monograph_notes_touch before update on public.monograph_notes
  for each row execute function public.touch_updated_at();

create or replace function public.post_tags(caption text)
returns text[]
language sql immutable
set search_path = ''
as $$
  select coalesce(array_agg(distinct lower(m[1])), '{}')
  from regexp_matches(caption, '#([[:alnum:]_]{1,40})', 'g') as m;
$$;

-- New posts: server time, start as processing, counts at zero, one post a day unless founder.
create or replace function public.posts_before_insert()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if public.is_service() then
    return new;
  end if;
  new.created_at    := now();
  new.updated_at    := now();
  new.status        := 'processing';
  new.photo_count   := 0;
  new.like_count    := 0;
  new.comment_count := 0;
  new.tags          := public.post_tags(new.caption);
  if not public.is_founder(new.author_id) and exists (
       select 1 from public.posts p
       where p.author_id = new.author_id
         and p.status in ('processing', 'screening', 'live', 'held')
         and p.created_at > now() - interval '24 hours') then
    raise exception 'one_post_a_day' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger posts_before_insert before insert on public.posts
  for each row execute function public.posts_before_insert();

-- Edits: the AI label found in the files can't be removed, and tags follow the caption.
create or replace function public.posts_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.ai_label = 'file' and not public.is_service() then
    new.ai_label := 'file';
  end if;
  if new.caption is distinct from old.caption then
    new.tags := public.post_tags(new.caption);
  end if;
  return new;
end;
$$;
create trigger posts_before_update before update on public.posts
  for each row execute function public.posts_before_update();

-- New photos: verification results come only from the server job.
create or replace function public.photos_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_service() then
    new.verification := case when new.verification = 'pending' then 'pending' else 'none' end;
    new.raw_score    := null;
    new.raw_hash     := null;
    new.credentials  := null;
    new.created_at   := now();
  end if;
  return new;
end;
$$;
create trigger photos_before_insert before insert on public.photos
  for each row execute function public.photos_before_insert();

create or replace function public.photos_count()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.posts
     set photo_count = (select count(*) from public.photos where post_id = coalesce(new.post_id, old.post_id))
   where id = coalesce(new.post_id, old.post_id);
  return null;
end;
$$;
create trigger photos_count after insert or delete on public.photos
  for each row execute function public.photos_count();

-- Likes keep the count and tell the photographer.
create or replace function public.likes_after()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  owner uuid;
begin
  if tg_op = 'INSERT' then
    update public.posts set like_count = like_count + 1 where id = new.post_id returning author_id into owner;
    if owner is not null and owner <> new.user_id then
      insert into public.notifications (user_id, type, actor_id, post_id) values (owner, 'like', new.user_id, new.post_id);
    end if;
  else
    update public.posts set like_count = greatest(like_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end;
$$;
create trigger likes_after after insert or delete on public.likes
  for each row execute function public.likes_after();

-- Comments: server time, a rate limit, the count, and a notification.
create or replace function public.comments_before_insert()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if public.is_service() then
    return new;
  end if;
  new.created_at := now();
  new.hidden_by_owner := false;
  new.body := btrim(new.body);
  if (select count(*) from public.comments c
       where c.author_id = new.author_id and c.created_at > now() - interval '1 minute') >= 10 then
    raise exception 'slow_down' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger comments_before_insert before insert on public.comments
  for each row execute function public.comments_before_insert();

create or replace function public.comments_after()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  owner uuid;
begin
  if tg_op = 'INSERT' then
    update public.posts set comment_count = comment_count + 1 where id = new.post_id returning author_id into owner;
    if owner is not null and owner <> new.author_id then
      insert into public.notifications (user_id, type, actor_id, post_id, comment_id)
      values (owner, 'comment', new.author_id, new.post_id, new.id);
    end if;
  elsif tg_op = 'DELETE' then
    if not old.hidden_by_owner then
      update public.posts set comment_count = greatest(comment_count - 1, 0) where id = old.post_id;
    end if;
  elsif tg_op = 'UPDATE' and new.hidden_by_owner and not old.hidden_by_owner then
    update public.posts set comment_count = greatest(comment_count - 1, 0) where id = new.post_id;
  end if;
  return null;
end;
$$;
create trigger comments_after after insert or update or delete on public.comments
  for each row execute function public.comments_after();

create or replace function public.follows_after()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, type, actor_id) values (new.followee_id, 'follow', new.follower_id);
  return null;
end;
$$;
create trigger follows_after after insert on public.follows
  for each row execute function public.follows_after();

create or replace function public.picks_after()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  owner uuid;
begin
  select author_id into owner from public.posts where id = new.post_id;
  if owner is not null then
    insert into public.notifications (user_id, type, actor_id, post_id) values (owner, 'pick', new.picked_by, new.post_id);
  end if;
  return null;
end;
$$;
create trigger picks_after after insert on public.picks
  for each row execute function public.picks_after();

-- Blocking ends follows in both directions.
create or replace function public.blocks_after()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  delete from public.follows
   where (follower_id = new.blocker_id and followee_id = new.blocked_id)
      or (follower_id = new.blocked_id and followee_id = new.blocker_id);
  return null;
end;
$$;
create trigger blocks_after after insert on public.blocks
  for each row execute function public.blocks_after();

create or replace function public.reports_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_service() then
    return new;
  end if;
  new.status := 'open';
  new.action := '';
  new.resolved_by := null;
  new.resolved_at := null;
  new.created_at := now();
  if (select count(*) from public.reports r
       where r.reporter_id = new.reporter_id and r.created_at > now() - interval '1 day') >= 30 then
    raise exception 'slow_down' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger reports_before_insert before insert on public.reports
  for each row execute function public.reports_before_insert();

-- ---------------------------------------------------------------------------
-- Functions the apps call
-- ---------------------------------------------------------------------------

-- Join with an invite code (or freely once sign ups open). Works for anonymous sessions too,
-- so a photographer can tap the invite link, type a name and be in.
create or replace function public.join_lightstack(p_name text, p_handle text, p_code text default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  inv public.invites%rowtype;
begin
  if uid is null then
    raise exception 'not_signed_in' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.profiles where id = uid) then
    raise exception 'already_joined' using errcode = 'P0001';
  end if;
  if not public.age_ok(uid) then
    raise exception 'age_check_needed' using errcode = 'P0001';
  end if;
  if not (select signups_open from public.app_settings where id = 1) then
    select * into inv from public.invites where code = p_code for update;
    if not found or inv.uses >= inv.max_uses or (inv.expires_at is not null and inv.expires_at < now()) then
      raise exception 'invite_invalid' using errcode = 'P0001';
    end if;
    update public.invites set uses = uses + 1 where code = inv.code;
  end if;
  insert into public.profiles (id, name, handle) values (uid, btrim(p_name), lower(btrim(p_handle)));
end;
$$;

-- A post goes live (or waits for the automatic image check) once its photos are uploaded.
create or replace function public.publish_post(p_post uuid)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  p public.posts%rowtype;
  n int;
  next_status text;
begin
  select * into p from public.posts where id = p_post for update;
  if not found or p.author_id <> auth.uid() then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if p.status <> 'processing' then
    raise exception 'already_published' using errcode = 'P0001';
  end if;
  select count(*) into n from public.photos where post_id = p_post;
  if n < 1 or n > 10 or exists (
       select 1 from generate_series(0, n - 1) g(i)
       where not exists (select 1 from public.photos where post_id = p_post and position = g.i)) then
    raise exception 'photos_incomplete' using errcode = 'P0001';
  end if;
  next_status := case when (select require_screening from public.app_settings where id = 1) then 'screening' else 'live' end;
  update public.posts set status = next_status where id = p_post;
  return next_status;
end;
$$;

-- The photographer removes someone's comment from their own post.
create or replace function public.hide_comment(p_comment uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.comments c
     set hidden_by_owner = true
    from public.posts p
   where c.id = p_comment and p.id = c.post_id and p.author_id = auth.uid();
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
end;
$$;

-- How many people saved this post. Only its photographer can ask.
create or replace function public.save_count(p_post uuid)
returns int
language sql stable security definer
set search_path = ''
as $$
  select case when exists (select 1 from public.posts where id = p_post and author_id = auth.uid())
              then (select count(*)::int from public.saves where post_id = p_post) end;
$$;

-- Staff actions, each written to the audit log.
create or replace function public.moderate_post(p_post uuid, p_status text, p_note text default '')
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.is_staff(auth.uid()) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if p_status not in ('live', 'held', 'removed') then
    raise exception 'bad_status' using errcode = 'P0001';
  end if;
  update public.posts set status = p_status where id = p_post;
  insert into public.audit_log (actor_id, action, target_type, target_id, note)
  values (auth.uid(), 'post_' || p_status, 'post', p_post, left(coalesce(p_note, ''), 500));
end;
$$;

create or replace function public.set_suspended(p_user uuid, p_on boolean, p_note text default '')
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.is_staff(auth.uid()) or public.is_founder(p_user) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  update public.profiles set suspended_at = case when p_on then now() end where id = p_user;
  insert into public.audit_log (actor_id, action, target_type, target_id, note)
  values (auth.uid(), case when p_on then 'suspend' else 'unsuspend' end, 'profile', p_user, left(coalesce(p_note, ''), 500));
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges: nothing for signed out visitors; members get only what the policies allow
-- ---------------------------------------------------------------------------

revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon;
revoke all on all tables in schema public from authenticated;
revoke execute on all functions in schema public from public;

grant select on public.app_settings, public.account_private, public.user_roles, public.invites to authenticated;
grant update (signups_open, require_screening) on public.app_settings to authenticated;
grant insert, delete on public.invites to authenticated;
grant select on public.profiles to authenticated;
grant update (name, handle, bio, location, website, genres, commissions, contact_email, avatar_path, public_page)
  on public.profiles to authenticated;
grant select, insert, delete on public.follows, public.blocks, public.likes, public.saves, public.picks to authenticated;
grant select, insert, delete on public.posts to authenticated;
grant update (caption, lighting, location, genre, series, white_border, ai_label) on public.posts to authenticated;
grant select, insert, delete on public.photos to authenticated;
grant select, insert, delete on public.comments to authenticated;
grant select, insert, update, delete on public.monograph_notes to authenticated;
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant select, insert, update, delete on public.push_tokens to authenticated;
grant select, insert on public.reports to authenticated;
grant update (status, action, resolved_by, resolved_at) on public.reports to authenticated;
grant select on public.audit_log to authenticated;

grant execute on function public.is_service(), public.has_role(uuid, public.app_role), public.is_staff(uuid),
  public.is_founder(uuid), public.is_member(uuid), public.blocked(uuid, uuid), public.age_ok(uuid),
  public.post_tags(text), public.join_lightstack(text, text, text), public.publish_post(uuid),
  public.hide_comment(uuid), public.save_count(uuid), public.moderate_post(uuid, text, text),
  public.set_suspended(uuid, boolean, text)
  to authenticated, service_role;
grant all on all tables in schema public to service_role;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.user_roles      enable row level security;
alter table public.app_settings    enable row level security;
alter table public.account_private enable row level security;
alter table public.invites         enable row level security;
alter table public.profiles        enable row level security;
alter table public.blocks          enable row level security;
alter table public.follows         enable row level security;
alter table public.posts           enable row level security;
alter table public.photos          enable row level security;
alter table public.likes           enable row level security;
alter table public.saves           enable row level security;
alter table public.comments        enable row level security;
alter table public.picks           enable row level security;
alter table public.monograph_notes enable row level security;
alter table public.notifications   enable row level security;
alter table public.push_tokens     enable row level security;
alter table public.reports         enable row level security;
alter table public.audit_log       enable row level security;

create policy "roles: own or staff" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.is_staff(auth.uid()));

create policy "settings: members read" on public.app_settings for select to authenticated using (true);
create policy "settings: founder or admin change" on public.app_settings for update to authenticated
  using (public.has_role(auth.uid(), 'founder') or public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'founder') or public.has_role(auth.uid(), 'admin'));

create policy "account: own row" on public.account_private for select to authenticated
  using (user_id = auth.uid());

create policy "invites: staff read" on public.invites for select to authenticated
  using (public.has_role(auth.uid(), 'founder') or public.has_role(auth.uid(), 'admin'));
create policy "invites: staff create" on public.invites for insert to authenticated
  with check ((public.has_role(auth.uid(), 'founder') or public.has_role(auth.uid(), 'admin')) and created_by = auth.uid());
create policy "invites: staff delete" on public.invites for delete to authenticated
  using (public.has_role(auth.uid(), 'founder') or public.has_role(auth.uid(), 'admin'));

create policy "profiles: members see members" on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or public.is_staff(auth.uid())
    or (public.is_member(auth.uid()) and suspended_at is null and not public.blocked(auth.uid(), id))
  );
create policy "profiles: edit own" on public.profiles for update to authenticated
  using (id = auth.uid() and suspended_at is null)
  with check (id = auth.uid());

create policy "blocks: own" on public.blocks for select to authenticated using (blocker_id = auth.uid());
create policy "blocks: add own" on public.blocks for insert to authenticated
  with check (blocker_id = auth.uid() and public.is_member(auth.uid()) and not public.is_founder(blocked_id));
create policy "blocks: remove own" on public.blocks for delete to authenticated using (blocker_id = auth.uid());

create policy "follows: members see" on public.follows for select to authenticated
  using (public.is_member(auth.uid()));
create policy "follows: follow" on public.follows for insert to authenticated
  with check (follower_id = auth.uid() and public.is_member(auth.uid()) and public.is_member(followee_id)
              and not public.blocked(auth.uid(), followee_id));
create policy "follows: unfollow" on public.follows for delete to authenticated using (follower_id = auth.uid());

create policy "posts: live for members, own always" on public.posts for select to authenticated
  using (
    author_id = auth.uid()
    or public.is_staff(auth.uid())
    or (status = 'live' and public.is_member(auth.uid()) and public.is_member(author_id)
        and not public.blocked(auth.uid(), author_id))
  );
create policy "posts: create own" on public.posts for insert to authenticated
  with check (author_id = auth.uid() and public.is_member(auth.uid()));
create policy "posts: edit own" on public.posts for update to authenticated
  using (author_id = auth.uid() and public.is_member(auth.uid()))
  with check (author_id = auth.uid());
create policy "posts: delete own or staff" on public.posts for delete to authenticated
  using (author_id = auth.uid() or public.is_staff(auth.uid()));

create policy "photos: follow their post" on public.photos for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id));
create policy "photos: add to own processing post" on public.photos for insert to authenticated
  with check (
    author_id = auth.uid()
    and exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid() and p.status = 'processing')
  );
create policy "photos: delete own" on public.photos for delete to authenticated using (author_id = auth.uid());

create policy "likes: members see" on public.likes for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id));
create policy "likes: like" on public.likes for insert to authenticated
  with check (user_id = auth.uid() and public.is_member(auth.uid())
              and exists (select 1 from public.posts p where p.id = post_id and p.status = 'live'));
create policy "likes: unlike" on public.likes for delete to authenticated using (user_id = auth.uid());

create policy "saves: own only" on public.saves for select to authenticated using (user_id = auth.uid());
create policy "saves: save" on public.saves for insert to authenticated
  with check (user_id = auth.uid() and public.is_member(auth.uid())
              and exists (select 1 from public.posts p where p.id = post_id and p.status = 'live'));
create policy "saves: unsave" on public.saves for delete to authenticated using (user_id = auth.uid());

create policy "comments: visible ones" on public.comments for select to authenticated
  using (
    public.is_staff(auth.uid())
    or (not hidden_by_owner
        and exists (select 1 from public.posts p where p.id = post_id)
        and not public.blocked(auth.uid(), author_id))
  );
create policy "comments: write" on public.comments for insert to authenticated
  with check (author_id = auth.uid() and public.is_member(auth.uid())
              and exists (select 1 from public.posts p where p.id = post_id and p.status = 'live'
                          and not public.blocked(auth.uid(), p.author_id)));
create policy "comments: delete own or staff" on public.comments for delete to authenticated
  using (author_id = auth.uid() or public.is_staff(auth.uid()));

create policy "picks: members see" on public.picks for select to authenticated using (public.is_member(auth.uid()));
create policy "picks: founder or admin add" on public.picks for insert to authenticated
  with check ((public.has_role(auth.uid(), 'founder') or public.has_role(auth.uid(), 'admin')) and picked_by = auth.uid());
create policy "picks: founder or admin remove" on public.picks for delete to authenticated
  using (public.has_role(auth.uid(), 'founder') or public.has_role(auth.uid(), 'admin'));

create policy "notes: members read" on public.monograph_notes for select to authenticated using (public.is_member(auth.uid()));
create policy "notes: own add" on public.monograph_notes for insert to authenticated
  with check (author_id = auth.uid() and public.is_member(auth.uid()));
create policy "notes: own edit" on public.monograph_notes for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "notes: own delete" on public.monograph_notes for delete to authenticated using (author_id = auth.uid());

create policy "notifications: own" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "notifications: mark read" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notifications: clear" on public.notifications for delete to authenticated using (user_id = auth.uid());

create policy "push: own" on public.push_tokens for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "reports: file" on public.reports for insert to authenticated
  with check (reporter_id = auth.uid() and public.is_member(auth.uid()));
create policy "reports: own or staff" on public.reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_staff(auth.uid()));
create policy "reports: staff resolve" on public.reports for update to authenticated
  using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));

create policy "audit: staff read" on public.audit_log for select to authenticated using (public.is_staff(auth.uid()));

-- ---------------------------------------------------------------------------
-- Storage: photos (public, web sizes), large (private, loupe), avatars (public), incoming (private, RAW and
-- originals waiting for verification, deleted by the job). Each member writes only inside a folder named
-- with their user id.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('photos',   'photos',   true,  8388608,   array['image/jpeg']),
  ('large',    'large',    false, 16777216,  array['image/jpeg']),
  ('avatars',  'avatars',  true,  2097152,   array['image/jpeg']),
  ('incoming', 'incoming', false, 314572800, null)
on conflict (id) do nothing;

create policy "storage: members upload to own folder" on storage.objects for insert to authenticated
  with check (
    bucket_id in ('photos', 'large', 'avatars', 'incoming')
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_member(auth.uid())
  );
create policy "storage: replace own avatar" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "storage: delete own files" on storage.objects for delete to authenticated
  using (bucket_id in ('photos', 'large', 'avatars') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "storage: members read large" on storage.objects for select to authenticated
  using (bucket_id = 'large' and public.is_member(auth.uid()));

-- ---------------------------------------------------------------------------
-- Live updates
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.posts, public.comments, public.likes, public.notifications;

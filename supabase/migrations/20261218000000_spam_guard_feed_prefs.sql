-- The 15 December kit update, as a new migration because the first one already ran on staging.
-- 1. No daily posting rule, only a spam guard: 20 posts in 24 hours. The founder is exempt.
-- 2. A new report reason: an unlabelled AI edit.
-- 3. feed_prefs: the feed tab and genres a member chose, private to them, so they follow them to every device.

-- ---------------------------------------------------------------------------
-- 1. Spam guard instead of one post a day
-- ---------------------------------------------------------------------------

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
  -- No daily posting rule, only a spam guard: 20 posts in 24 hours. The founder is exempt.
  if not public.is_founder(new.author_id) and (
       select count(*) from public.posts p
       where p.author_id = new.author_id
         and p.status in ('processing', 'screening', 'live', 'held')
         and p.created_at > now() - interval '24 hours') >= 20 then
    raise exception 'post_limit' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Report reasons
-- ---------------------------------------------------------------------------

alter table public.reports drop constraint reports_reason_check;
alter table public.reports add constraint reports_reason_check
  check (reason in ('spam', 'nudity', 'harassment', 'not_their_work',
                    'ai_generated', 'unlabelled_ai', 'illegal', 'underage', 'other'));

-- ---------------------------------------------------------------------------
-- 3. Feed choices: the tab and genres a member picked follow them to every device. Private to the member.
-- ---------------------------------------------------------------------------

create table public.feed_prefs (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  tab        text not null default 'everyone' check (tab in ('following', 'friends', 'everyone')),
  genres     text[] not null default '{}'
             check (cardinality(genres) <= 12 and genres <@ array['Portrait', 'Landscape', 'Street', 'Documentary', 'Fashion', 'Architecture', 'Wildlife', 'Fine art', 'Commercial', 'Sport', 'Wedding', 'Travel']::text[]),
  updated_at timestamptz not null default now()
);
alter table public.feed_prefs enable row level security;
create policy "feed prefs: own row" on public.feed_prefs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update on public.feed_prefs to authenticated;

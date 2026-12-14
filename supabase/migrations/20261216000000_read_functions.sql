-- LightStack: read functions for the apps.
--
-- Each function runs with the caller's rights (security invoker), so row level security decides
-- what it returns, exactly as a direct select would: members see live posts from members who
-- haven't blocked them, and signed out visitors see nothing.

-- Search matches captions, hashtags, place, series, lighting notes, genre, camera and lens,
-- and the photographer's name and place, as the prototype's search does.
create index posts_caption_trgm on public.posts using gin (caption extensions.gin_trgm_ops);

create or replace function public.search_posts(
  p_query  text default '',
  p_filter text default '',          -- '', 'raw', 'noai', 'mono', or a genre
  p_before timestamptz default null, -- keyset paging: posts older than this
  p_limit  int default 30
)
returns setof public.posts
language sql stable security invoker
set search_path = ''
as $$
  with q as (
    select
      nullif(btrim(lower(coalesce(p_query, ''))), '') as t,
      '%' || replace(replace(replace(btrim(lower(coalesce(p_query, ''))), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pat
  )
  select p.*
  from public.posts p, q
  where p.status = 'live'
    and (p_before is null or p.created_at < p_before)
    and case
          when coalesce(p_filter, '') = '' then true
          when p_filter = 'raw' then exists (
            select 1 from public.photos ph
            where ph.post_id = p.id and ph.verification in ('raw', 'content_credentials'))
          when p_filter = 'noai' then p.ai_label = 'none'
          when p_filter = 'mono' then p.photo_count > 0 and not exists (
            select 1 from public.photos ph where ph.post_id = p.id and not ph.mono)
          else p.genre = p_filter
        end
    and (
      q.t is null
      or (left(q.t, 1) = '#' and substr(q.t, 2) = any (p.tags))
      or (left(q.t, 1) <> '#' and (
            p.caption ilike q.pat
         or p.location ilike q.pat
         or p.series ilike q.pat
         or p.lighting ilike q.pat
         or coalesce(p.genre, '') ilike q.pat
         or exists (select 1 from public.profiles a
                    where a.id = p.author_id and (a.name ilike q.pat or a.location ilike q.pat))
         or exists (select 1 from public.photos ph
                    where ph.post_id = p.id
                      and (coalesce(ph.camera ->> 'cam', '') ilike q.pat or coalesce(ph.camera ->> 'lens', '') ilike q.pat))
      ))
    )
  order by p.created_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 60);
$$;

-- Monographs: a photographer's series with three or more live photos, newest first.
-- The title and foreword come from monograph_notes when the photographer wrote them,
-- otherwise the series name on their latest post. The cover is the first photo of the first post.
create or replace function public.monographs(p_author uuid default null)
returns table (
  author_id    uuid,
  series_key   text,
  title        text,
  foreword     text,
  photo_count  int,
  post_count   int,
  first_at     timestamptz,
  last_at      timestamptz,
  first_post   uuid,
  cover_path   text,
  cover_thumb  text,
  cover_width  int,
  cover_height int
)
language sql stable security invoker
set search_path = ''
as $$
  with g as (
    select p.author_id,
           p.series_key,
           (array_agg(p.series order by p.created_at desc))[1] as series,
           sum(p.photo_count)::int as photo_count,
           count(*)::int as post_count,
           min(p.created_at) as first_at,
           max(p.created_at) as last_at,
           (array_agg(p.id order by p.created_at))[1] as first_post
    from public.posts p
    where p.status = 'live'
      and p.series_key <> ''
      and (p_author is null or p.author_id = p_author)
    group by p.author_id, p.series_key
    having sum(p.photo_count) >= 3
  )
  select g.author_id, g.series_key, coalesce(n.title, g.series), coalesce(n.foreword, ''),
         g.photo_count, g.post_count, g.first_at, g.last_at, g.first_post,
         ph.display_path, ph.thumb_path, ph.width, ph.height
  from g
  left join public.monograph_notes n on n.author_id = g.author_id and n.series_key = g.series_key
  left join public.photos ph on ph.post_id = g.first_post and ph.position = 0
  order by g.last_at desc;
$$;

-- "Liked by <name> and others": one liker per post, someone the viewer follows when possible,
-- then anyone else, then the viewer.
create or replace function public.liked_by(p_posts uuid[])
returns table (post_id uuid, user_id uuid, name text, handle text, avatar_path text)
language sql stable security invoker
set search_path = ''
as $$
  select distinct on (l.post_id) l.post_id, l.user_id, pr.name, pr.handle, pr.avatar_path
  from public.likes l
  join public.profiles pr on pr.id = l.user_id
  where l.post_id = any (p_posts[1:60])
  order by l.post_id,
           (l.user_id <> auth.uid() and exists (
              select 1 from public.follows f where f.follower_id = auth.uid() and f.followee_id = l.user_id)) desc,
           (l.user_id <> auth.uid()) desc,
           l.created_at desc;
$$;

-- New functions get execute for everyone by default; these are for signed in callers only.
revoke execute on function public.search_posts(text, text, timestamptz, int) from public, anon;
revoke execute on function public.monographs(uuid) from public, anon;
revoke execute on function public.liked_by(uuid[]) from public, anon;
grant execute on function public.search_posts(text, text, timestamptz, int) to authenticated, service_role;
grant execute on function public.monographs(uuid) to authenticated, service_role;
grant execute on function public.liked_by(uuid[]) to authenticated, service_role;

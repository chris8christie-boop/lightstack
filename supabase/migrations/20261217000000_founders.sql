-- Who carries the Founder pill on profiles and in lists.
-- Roles stay private (members can't read user_roles); this shows members only who the founder is.
create or replace function public.founders()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select r.user_id
  from public.user_roles r
  join public.profiles p on p.id = r.user_id
  where r.role = 'founder'
    and p.suspended_at is null
    and public.is_member(auth.uid());
$$;

revoke execute on function public.founders() from public, anon;
grant execute on function public.founders() to authenticated, service_role;

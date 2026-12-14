-- Local development only (supabase start and supabase db reset run this file).
-- Posts go live without the image check, and an invite code lets you test joining.
update public.app_settings set require_screening = false;
insert into public.invites (code, note, max_uses) values ('LOCALTEST2026', 'Local testing', 100) on conflict (code) do nothing;

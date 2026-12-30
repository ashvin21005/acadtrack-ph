-- Optional. Only for a NEW installation after schema.sql. Leaves the allowlist empty.
begin;
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create schema if not exists acadtrack_private;
revoke all on schema acadtrack_private from public,anon,authenticated;
create table acadtrack_private.recipient(owner uuid primary key references auth.users(id) on delete cascade, address text not null);
create function public.can_use_reminder_mail() returns boolean language sql stable security definer set search_path='' as $$
select exists(select from acadtrack_private.recipient r join auth.users u on u.id=r.owner and u.email=r.address where r.owner=auth.uid() and u.email_confirmed_at is not null);
$$;
revoke all on function public.can_use_reminder_mail() from public,anon;
grant execute on function public.can_use_reminder_mail() to authenticated;
select vault.create_secret(gen_random_uuid()::text||gen_random_uuid()::text,'acadtrack_cron');
create function public.acadtrack_mail_target(token text) returns table(owner uuid,address text) language sql stable security definer set search_path='' as $$
select r.owner,r.address from acadtrack_private.recipient r join auth.users u on u.id=r.owner and u.email=r.address join public.workspaces w on w.owner=r.owner
where u.email_confirmed_at is not null and w.payload->'profile'->'dailyMail'='true'::jsonb
and token=(select decrypted_secret from vault.decrypted_secrets where name='acadtrack_cron')
$$;
revoke all on function public.acadtrack_mail_target(text) from public,anon,authenticated;
grant execute on function public.acadtrack_mail_target(text) to service_role;
commit;
-- In a private SQL editor only, replace YOUR_VERIFIED_USER_UUID and run these two lines without comment markers.
-- insert into acadtrack_private.recipient(owner,address) select id,email from auth.users
-- where id='YOUR_VERIFIED_USER_UUID'::uuid and email_confirmed_at is not null;

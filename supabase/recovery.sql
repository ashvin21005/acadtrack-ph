-- Run once as database owner. Daily recovery points complement off-site exports.
begin;
create schema if not exists acadtrack_private;
revoke all on schema acadtrack_private from public,anon,authenticated;
create table acadtrack_private.snapshots(
 owner uuid references auth.users(id) on delete cascade,
 day date not null, version integer not null, payload jsonb not null,
 primary key(owner,day)
);
alter table acadtrack_private.snapshots enable row level security;
revoke all on acadtrack_private.snapshots from public,anon,authenticated;
create function acadtrack_private.snapshot_workspaces() returns void
language plpgsql set search_path='' as $$
declare today date := (now() at time zone 'Asia/Manila')::date;
begin
 insert into acadtrack_private.snapshots(owner,day,version,payload)
 select owner,today,version,payload from public.workspaces
 on conflict(owner,day) do nothing;
 delete from acadtrack_private.snapshots where day < today-6;
end $$;
revoke all on function acadtrack_private.snapshot_workspaces() from public,anon,authenticated;
create function public.recovery_days() returns table(day date,version integer)
language sql stable security definer set search_path='' as $$
 select s.day,s.version from acadtrack_private.snapshots s
 where s.owner=(select auth.uid()) order by s.day desc
$$;
create function public.recovery_copy(snapshot_day date) returns jsonb
language sql stable security definer set search_path='' as $$
 select s.payload from acadtrack_private.snapshots s
 where s.owner=(select auth.uid()) and s.day=snapshot_day
$$;
revoke all on function public.recovery_days(),public.recovery_copy(date) from public,anon;
grant execute on function public.recovery_days(),public.recovery_copy(date) to authenticated;
-- Hosted scheduling
select cron.schedule('acadtrack-recovery','15 18 * * *','select acadtrack_private.snapshot_workspaces()');
select acadtrack_private.snapshot_workspaces();
commit;

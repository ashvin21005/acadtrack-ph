-- Fresh Supabase project. The browser only reads its own row and writes through the versioned RPC.
create table public.workspaces(
 owner uuid primary key references auth.users(id) on delete cascade,
 version integer not null default 1,
 payload jsonb not null check(jsonb_typeof(payload)='object' and jsonb_typeof(payload->'rows')='array' and octet_length(payload::text)<=3000000),
 updated_at timestamptz not null default now()
);
alter table public.workspaces enable row level security;
revoke all on public.workspaces from anon,authenticated;
grant select on public.workspaces to authenticated;
grant select,delete on public.workspaces to service_role;
create policy own_read on public.workspaces for select to authenticated using ((select auth.uid())=owner);
create function public.save_workspace(doc jsonb,expected integer) returns integer
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); v integer;
begin
 if u is null then raise exception 'Sign in first'; end if;
 if not (doc ?& array['profile','rows','terms','term']) then raise exception 'Invalid workspace'; end if;
 if expected=0 then
  insert into public.workspaces(owner,payload) values(u,doc) on conflict do nothing returning version into v;
 else
  update public.workspaces set payload=doc,version=version+1,updated_at=now()
   where owner=u and version=expected returning version into v;
 end if;
 if v is null then raise exception 'Save conflict. Reload before editing.'; end if;
 return v;
end $$;
revoke all on function public.save_workspace(jsonb,integer) from public,anon;
grant execute on function public.save_workspace(jsonb,integer) to authenticated;
create table public.mail_dispatch(owner uuid references auth.users(id) on delete cascade,slot date not null, sent boolean default false,primary key(owner,slot));
alter table public.mail_dispatch enable row level security;
revoke all on public.mail_dispatch from anon,authenticated;
grant all on public.mail_dispatch to service_role;
-- Supabase-specific storage and realtime
alter publication supabase_realtime add table public.workspaces;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('student-files','student-files',false,5242880,array['application/pdf','image/png','image/jpeg','image/webp','text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.presentationml.presentation','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
create policy private_read on storage.objects for select to authenticated using(bucket_id='student-files' and (storage.foldername(name))[1]=auth.uid()::text);
create policy private_insert on storage.objects for insert to authenticated with check(bucket_id='student-files' and (storage.foldername(name))[1]=auth.uid()::text and array_length(storage.foldername(name),1)=1);
create policy private_delete on storage.objects for delete to authenticated using(bucket_id='student-files' and (storage.foldername(name))[1]=auth.uid()::text);

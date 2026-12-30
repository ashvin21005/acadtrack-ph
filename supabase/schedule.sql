-- Fresh installations only. Run reminder-setup.sql first. Set project_url in Vault.
select cron.schedule('acadtrack-digest','*/5 * * * *',$job$
select net.http_post(
 url:=(select decrypted_secret from vault.decrypted_secrets where name='project_url')||'/functions/v1/reminders',
 headers:=jsonb_build_object('Content-Type','application/json','x-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='acadtrack_cron')),
 body:='{}'::jsonb,timeout_milliseconds:=30000
) where exists(select from acadtrack_private.recipient r join auth.users u on u.id=r.owner and u.email=r.address join public.workspaces w on w.owner=r.owner where u.email_confirmed_at is not null and w.payload->'profile'->'dailyMail'='true'::jsonb and not exists(select from public.mail_dispatch d where d.owner=r.owner and d.slot=(now() at time zone 'Asia/Manila')::date));
$job$);

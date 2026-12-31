import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
test("Daily recovery is immutable, owner-only, expires after seven days and follows account deletion", async () => {
  const pg = new PGlite();
  try {
    const a = crypto.randomUUID(),
      b = crypto.randomUUID();
    await pg.exec(`create schema auth;create role anon;create role authenticated;create role service_role;
 create table auth.users(id uuid primary key);insert into auth.users values ('${a}'),('${b}');
 create function auth.uid() returns uuid language sql as $$select current_setting('mock.uid')::uuid$$;
 grant usage on schema auth to authenticated;`);
    await pg.exec(
      readFileSync("supabase/schema.sql", "utf8").split(
        "-- Supabase-specific",
      )[0],
    );
    await pg.exec(
      readFileSync("supabase/recovery.sql", "utf8").split(
        "-- Hosted scheduling",
      )[0] + "commit;",
    );
    await pg.exec(`insert into public.workspaces(owner,payload) values ('${a}','{"rows":[],"term":"original"}');
 insert into acadtrack_private.snapshots values ('${a}',current_date-10,1,'{}');
 select acadtrack_private.snapshot_workspaces();
 update public.workspaces set version=2,payload='{"rows":[],"term":"new"}';
 select acadtrack_private.snapshot_workspaces();
 set role authenticated;set mock.uid='${a}'`);
    assert.deepEqual(
      (await pg.query("select version from public.recovery_days()")).rows,
      [{ version: 1 }],
    );
    assert.equal(
      (
        await pg.query(
          "select public.recovery_copy(day)->>'term' as term from public.recovery_days()",
        )
      ).rows[0].term,
      "original",
    );
    await pg.exec(`set mock.uid='${b}'`);
    assert.equal(
      (await pg.query("select * from public.recovery_days()")).rows.length,
      0,
    );
    assert.equal(
      (
        await pg.query(
          "select public.recovery_copy((now() at time zone 'Asia/Manila')::date) as doc",
        )
      ).rows[0].doc,
      null,
    );
    await assert.rejects(pg.query("select * from acadtrack_private.snapshots"));
    await pg.exec("reset role; set role anon");
    await assert.rejects(pg.query("select * from public.recovery_days()"));
    await pg.exec(`reset role;delete from auth.users where id='${a}'`);
    assert.equal(
      (await pg.query("select * from acadtrack_private.snapshots")).rows.length,
      0,
    );
  } finally {
    await pg.close();
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
test("database isolation and optimistic conflict detection", async () => {
  const pg = new PGlite();
  const a = crypto.randomUUID(),
    b = crypto.randomUUID();
  await pg.exec(`create schema auth;create role anon;create role authenticated;create role service_role;
 create table auth.users(id uuid primary key); insert into auth.users values ('${a}'),('${b}');
 create function auth.uid() returns uuid language sql as $$ select current_setting('mock.uid')::uuid $$;
 grant usage on schema auth to authenticated;`);
  await pg.exec(
    readFileSync("supabase/schema.sql", "utf8").split(
      "-- Supabase-specific",
    )[0],
  );
  await pg.exec(`set role authenticated;set mock.uid='${a}'`);
  const save = (n) =>
    pg.query(
      `select public.save_workspace('{"term":"","profile":{},"terms":[],"rows":[]}',${n})`,
    );
  await save(0);
  await save(1);
  await assert.rejects(save(1), /conflict/);
  await assert.rejects(pg.query("delete from public.workspaces"));
  await pg.exec(`set mock.uid='${b}'`);
  assert.equal(
    (await pg.query("select * from public.workspaces")).rows.length,
    0,
  );
  await save(0);
  assert.equal(
    (await pg.query("select owner from public.workspaces")).rows[0].owner,
    b,
  );
  await pg.close();
});

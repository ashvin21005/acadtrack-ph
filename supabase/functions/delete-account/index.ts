import { createClient } from "npm:@supabase/supabase-js@2";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  const out = (status: number) =>
    Response.json({ success: status === 200 }, { headers, status });
  if (
    req.method !== "POST" ||
    (await req.json().catch(() => null))?.confirm !== "DELETE"
  )
    return out(400);
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  const {
    data: { user },
    error,
  } = await admin.auth.getUser(
    (req.headers.get("authorization") || "").replace(/^Bearer /i, ""),
  );
  if (error || !user) return out(401);
  const storage = admin.storage.from("student-files");
  for (;;) {
    const files = await storage.list(user.id, { limit: 100 });
    if (files.error) return out(500);
    if (!files.data.length) break;
    if (
      (await storage.remove(files.data.map((x) => user.id + "/" + x.name)))
        .error
    )
      return out(500);
  }
  return out((await admin.auth.admin.deleteUser(user.id)).error ? 500 : 200);
});

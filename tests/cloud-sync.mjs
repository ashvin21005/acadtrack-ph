// Serve a demo build on 5197 and a production build on 5198 compiled with
// VITE_SUPABASE_URL=https://qa.invalid VITE_SUPABASE_PUBLISHABLE_KEY=test-only.
import { chromium, devices } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage(devices["Pixel 5"]);
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.routeWebSocket("**/*", () => {});
  await p.goto("http://127.0.0.1:5197");
  await p.locator(".hero").waitFor();
  let payload = await p.evaluate(() =>
    JSON.parse(localStorage.getItem("acad-demo")),
  );
  assert(payload.rows.length);
  let version = 1,
    saves = 0,
    conflicts = 0;
  const user = {
    id: crypto.randomUUID(),
    email: "student@example.invalid",
    role: "authenticated",
    app_metadata: {},
    user_metadata: {},
  };
  await p.route("**/*", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin === "http://127.0.0.1:5198") return route.continue();
    if (url.origin !== "https://qa.invalid") return route.abort();
    const respond = (json, status = 200) =>
      route.fulfill({
        json,
        status,
        headers: { "Access-Control-Allow-Origin": "*" },
      });
    if (url.pathname === "/auth/v1/token")
      return respond({
        access_token: "test-session",
        refresh_token: "test-refresh",
        expires_in: 3600,
        token_type: "bearer",
        user,
      });
    if (url.pathname === "/auth/v1/user") return respond(user);
    if (req.headers().authorization !== "Bearer test-session")
      return respond({ message: "Missing session" }, 401);
    if (
      url.pathname === "/rest/v1/workspaces" &&
      url.searchParams.get("owner") === "eq." + user.id
    )
      return respond([{ payload, version }]);
    if (url.pathname === "/rest/v1/rpc/save_workspace") {
      const { expected, doc } = req.postDataJSON();
      if (expected !== version) {
        conflicts++;
        return respond({ message: "conflict" }, 409);
      }
      payload = doc;
      saves++;
      return respond(++version);
    }
    return respond({ message: "Unexpected request" }, 400);
  });
  await p.goto("http://127.0.0.1:5198");
  await p.locator("[name=email]").fill(user.email);
  await p.locator("[name=password]").fill("only-for-local-tests");
  await p.locator(".access-submit").tap();
  await p.locator(".mobile-tabs").getByText("Tasks", { exact: true }).tap();
  const complete = p.getByLabel("Complete Lab report", { exact: true });
  await complete.tap();
  await p.getByRole("button", { name: "Undo", exact: true }).waitFor();
  assert.equal(saves, 1);
  await p.reload();
  await p.locator(".task-detail").waitFor({ state: "attached" });
  assert.equal(await complete.count(), 0);
  version++;
  const untouched = JSON.stringify(payload);
  await p.locator('[aria-label^="Complete "]').first().tap();
  await p.getByText("Newer data exists.", { exact: false }).waitFor();
  assert.equal(conflicts, 1);
  assert.equal(JSON.stringify(payload), untouched);
  await p.getByRole("button", { name: "Reload", exact: true }).tap();
  await p.locator(".task-detail").waitFor({ state: "attached" });
  assert.deepEqual(errors, []);
  console.log(
    "Simulated cloud login, scoped load, save, reload and stale write recovery passed",
  );
} finally {
  await browser.close();
}

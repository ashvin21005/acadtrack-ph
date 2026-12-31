import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--no-sandbox", "--disable-gpu"],
});
try {
  const p = await b.newPage();
  p.setDefaultTimeout(25000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  await p.route("**/*.supabase.co/**", (r) => r.abort());
  await p.goto("http://127.0.0.1:5173/", { timeout: 90000 });
  await p.locator(".hero").waitFor({ timeout: 90000 });
  const screens = {
    Today: ".hero",
    Subjects: ".chip",
    Tasks: ".toolbar",
    Calendar: ".fc",
    Study: ".dial",
    Progress: ".recharts-wrapper",
    Resources: ".toolbar",
    Settings: ".split",
  };
  const check = async (name) => {
    const overflow = await p.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    if (overflow > 1) errors.push(name + " overflow " + overflow);
  };
  for (const width of [390, 320, 768, 1366]) {
    await p.setViewportSize({ width, height: 820 });
    const nav = async (name) => {
      if (width > 980)
        await p.locator("aside button").filter({ hasText: name }).click();
      else if (Object.keys(screens).indexOf(name) > 3) {
        await p.locator(".mobile-tabs").getByText("More").click();
        await p.locator(".menu-links").getByText(name, { exact: true }).click();
      } else
        await p
          .locator(".mobile-tabs")
          .getByText(name, { exact: true })
          .click();
    };
    for (const [name, selector] of Object.entries(screens)) {
      await nav(name);
      await p
        .locator('main[data-page="' + name + '"] ' + selector)
        .first()
        .waitFor();
      await check(name + width);
      if (name === "Today" && (width === 390 || width === 1366))
        await p.screenshot({ path: "test-results/today" + width + ".png" });
      if (width === 390) {
        if (name === "Calendar")
          await p
            .getByRole("button", { name: "Add event", exact: true })
            .click();
        else await p.locator(".heading button.primary").click();
        await p.locator("dialog").waitFor();
        if (
          await p
            .locator("dialog")
            .evaluate((d) => d.scrollWidth > d.clientWidth + 1)
        )
          errors.push(name + " dialog overflow");
        await p.getByRole("button", { name: "Close", exact: true }).click();
        if (name === "Calendar")
          assert(await p.locator(".fc-timeGridDay-view").count());
        if (name === "Tasks")
          assert(
            await p
              .getByRole("button", { name: "List", exact: true })
              .evaluate((e) => e.classList.contains("active")),
          );
      }
    }
    console.log(width, errors);
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}

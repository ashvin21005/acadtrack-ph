import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage({ viewport: { width: 320, height: 710 } });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    window.Notification = class {
      static permission = "granted";
      static async requestPermission() {
        return "granted";
      }
      constructor(title, opts) {
        window.lastAlert = opts.body;
      }
      close() {}
    };
  });
  await p.goto("http://127.0.0.1:5173");
  await p.locator(".hero").waitFor();
  const btn = (name) => p.getByRole("button", { name, exact: true }).first();
  await btn("Search planner").click();
  await p.getByLabel("Find records or pages").fill("Lab report");
  await p.locator(".planner-results button").first().click();
  await p.getByLabel("Task title").waitFor();
  await p.keyboard.press("Escape");
  await p.keyboard.press("Control+k");
  await p
    .locator(".planner-results")
    .getByText("Settings", { exact: true })
    .click();
  await btn("Enable browser alerts").click();
  await btn("Disable browser alerts").waitFor();
  assert(await p.evaluate(() => window.lastAlert.length > 0));
  await btn("Disable browser alerts").click();
  const file = p.waitForEvent("download");
  await btn("Download backup").click();
  const backup = await file;
  p.once("dialog", (d) => d.accept());
  const copy = p.waitForEvent("download");
  await p.locator('input[accept=".json"]').setInputFiles(await backup.path());
  assert.match((await copy).suggestedFilename(), /before-restore/);
  await p.getByText(/Backup restored/).waitFor();
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.locator('button[title="Notifications"]').click();
  const read = btn("Mark read");
  if (await read.count()) {
    await read.click();
    await btn("Mark unread").waitFor();
  }
  await btn("Reminder settings").click();
  await p.getByText("Edit reminders", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log("Search, mobile keyboard, alerts, backup and restore passed");
} finally {
  await b.close();
}

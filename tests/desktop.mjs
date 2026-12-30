import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1380, height: 900 } });
  p.setDefaultTimeout(45000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on("console", (e) => {
    if (e.type() === "error") console.log(e.text().slice(0, 300));
  });
  await p.goto("http://127.0.0.1:5173/");
  const btn = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const nav = (name) =>
    p.locator("aside button").filter({ hasText: name }).click();
  await p.locator(".hero").waitFor();
  await p.screenshot({ path: "desktop-test.png" });
  for (const [name, selector] of Object.entries({
    Subjects: ".chip",
    Tasks: "tbody",
    Calendar: ".fc",
    Study: ".dial",
    Progress: ".recharts-wrapper",
    Resources: "section",
    Settings: "section",
  })) {
    await nav(name);
    await p.locator(selector).first().waitFor();
    console.log(name, "ok");
  }
  await nav("Tasks");
  await btn("Add task");
  await p.getByLabel("Task title").fill("Test assignment");
  await btn("Save changes");
  await btn("Test assignment");
  await btn("Edit task");
  await p.getByLabel("Work status").selectOption("Submitted");
  await btn("Save changes");
  await p.locator("dialog").waitFor({ state: "hidden" });
  await p.reload();
  await nav("Tasks");
  await p.locator(".toolbar select").last().selectOption("Submitted");
  await btn("Test assignment");
  assert.match(await p.locator("main").innerText(), /Score not released/i);
  await btn("Board");
  await p.locator(".lane").first().waitFor();
  await nav("Study");
  await btn("Suggest next 7 days");
  await btn("Accept schedule");
  await nav("Progress");
  for (const name of ["CSV", "PDF", "Excel"]) {
    const [dl] = await Promise.all([p.waitForEvent("download"), btn(name)]);
    assert.equal(await dl.failure(), null);
    console.log(dl.suggestedFilename());
  }
  await nav("Subjects");
  await btn("Import enrollment");
  await p.locator("textarea").fill("CS-210");
  await btn("Read codes");
  await p.locator("dialog section").waitFor();
  await p.keyboard.press("Escape");
  await nav("Calendar");
  await btn("Calendar options");
  await Promise.all([
    p.waitForEvent("download"),
    btn("Export semester (.ics)"),
  ]);
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("acad-demo"));
    db.terms = [];
    db.rows = [];
    db.term = "";
    localStorage.setItem("acad-demo", JSON.stringify(db));
  });
  await p.reload();
  await btn("2. Create semester");
  await p.getByLabel("Semester and academic year").fill("First semester");
  await p.getByLabel("Ends").fill("2030-12-01");
  await btn("Save changes");
  await nav("Subjects");
  await btn("Import enrollment");
  await btn("Use sample LNU classes");
  await btn("Confirm subjects");
  await p.getByText("7 subjects · 12 classes · 21 units").first().waitFor();
  await p.locator(".chip").first().click();
  await btn("Record attendance");
  await btn("Save changes");
  await p
    .getByText(/· Present/)
    .first()
    .waitFor();
  await nav("Settings");
  await btn("Appearance & study");
  await p.getByLabel("Theme").selectOption("Dark");
  await btn("Save changes");
  await p.locator(".layout.dark").waitFor();
  assert.deepEqual(errors, []);
  console.log("Desktop scenarios passed");
} finally {
  await browser.close();
}

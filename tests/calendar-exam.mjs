import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  args: ["--no-sandbox"],
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
try {
  const p = await b.newPage({ viewport: { width: 360, height: 760 } });
  p.setDefaultTimeout(60000);
  p.on("pageerror", (e) => console.log(e.message));
  await p.clock.setFixedTime(new Date("2026-06-30T05:00:00Z"));
  await p.goto("http://127.0.0.1:5173");
  await p.locator(".hero").waitFor();
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const fits = async () =>
    assert(
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll("dialog")].every(
            (d) => d.scrollWidth <= d.clientWidth + 1,
          ),
      ),
    );
  await click("Calendar");
  await p.locator(".fc").waitFor();
  await click("Add exam");
  const form = p.locator(".exam-form");
  await form.locator("select").selectOption("IT-121");
  await form.getByLabel("Exam name", { exact: false }).fill("Midterm exam");
  await form.getByLabel("Exam date").fill("2026-07-02");
  await form.getByLabel("Start time").fill("10:30");
  await form.getByLabel("Room or platform").fill("Room 204");
  await form.getByLabel("Exam coverage").fill("Chapters 1–5");
  await fits();
  await click("Save exam");
  await p.locator(".calendar-exams button").first().waitFor();
  const exams = () =>
    p.evaluate(() =>
      JSON.parse(localStorage.getItem("acad-demo")).rows.filter(
        (r) => r.type === "Examination",
      ),
    );
  let [r] = await exams();
  assert.equal(r.due, "2026-07-02T10:30");
  assert.equal(r.platform, "Room 204");
  assert.equal(r.notes, "Chapters 1–5");
  assert.equal(r.kind, "task");
  await p
    .locator(".fc-timegrid-event")
    .filter({ hasText: "Room 204" })
    .first()
    .waitFor();
  await fits();
  await p.locator(".calendar-exams button").first().click();
  await form.getByLabel("Room or platform").fill("New room");
  await click("Save exam");
  await form.waitFor({ state: "hidden" });
  assert.equal((await exams()).length, 1);
  assert.equal((await exams())[0].platform, "New room");
  await click("Add exam");
  await form.locator("select").selectOption("IT-121");
  assert.equal(await form.getByLabel("Exam date").inputValue(), "2026-07-02");
  await form.getByLabel("Start time").fill("10:30");
  await click("Save exam");
  await p.getByText("This subject already has an exam at that time.").waitFor();
  await click("Cancel");
  assert.equal((await exams()).length, 1);
  await click("Calendar options");
  await p.getByRole("combobox", { name: "Holidays" }).waitFor();
  await click("Calendar options");
  await click("Add event");
  await p.getByLabel("Event title", { exact: false }).waitFor();
  await click("Cancel");
  await p.setViewportSize({ width: 1366, height: 850 });
  await p.reload();
  await p.locator("aside button").filter({ hasText: "Calendar" }).click();
  await p.locator(".fc").waitFor();
  await fits();
  await click("Add exam");
  await fits();
  await click("Cancel");
  await p.locator("aside button").filter({ hasText: "Progress" }).click();
  await click("Exams");
  await p.locator("tbody").getByText("Midterm exam").first().waitFor();
  console.log(
    "Exam create, timed event, edit, reload, options, event, desktop, Progress exams passed",
  );
} finally {
  await b.close();
}

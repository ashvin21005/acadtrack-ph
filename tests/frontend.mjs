import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  args: ["--no-sandbox"],
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
try {
  const p = await browser.newPage({ viewport: { width: 360, height: 760 } });
  p.setDefaultTimeout(40000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  await p.clock.setFixedTime(new Date("2026-06-30T05:00:00Z"));
  await p.goto(process.env.DEMO_URL || "http://127.0.0.1:5173");
  await p.locator(".hero").waitFor();
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const fits = async (name) => {
    const w = await p.evaluate(() => [
      document.documentElement.scrollWidth,
      innerWidth,
    ]);
    if (process.env.SCREENSHOTS)
      await p.screenshot({
        path: process.env.SCREENSHOTS + "/" + name + ".png",
      });
    console.log(name, w);
    assert(w[0] <= w[1] + 1);
  };
  const db = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("acad-demo")));
  await click("Calendar");
  await click("Add exam");
  const form = p.locator(".exam-form");
  await form.locator("select").selectOption("IT-121");
  await form.getByLabel("Exam name").fill("Final defense");
  await form.getByLabel("Exam date").fill("2026-07-03");
  await form.getByLabel("Start time").fill("10:30");
  await form.getByLabel("Duration").fill("90");
  await form.getByLabel("Exam coverage").fill("Week 1, Week 2");
  await click("Save exam");
  await p
    .getByText(/90 min/)
    .first()
    .waitFor();
  await fits("calendar");
  await p.locator(".mobile-tabs").getByText("Today", { exact: true }).click();
  await p.locator(".exam-count").waitFor();
  await fits("today");
  await click("Plan review");
  await click("Plan exam review");
  await fits("study");
  await click("Save review sessions");
  await p.getByText("Review sessions added to Calendar.").waitFor();
  const data = await db(),
    exam = data.rows.find((r) => r.title === "Final defense");
  assert.equal(exam.examDuration, 90);
  assert(data.rows.some((r) => r.kind === "session" && r.task === exam.id));
  await click("Subjects");
  await p.getByLabel("Search subjects").fill("IT-121");
  await click("Expand all");
  await click("Collapse all");
  await fits("subjects");
  await click("Expand all");
  await click("Tasks");
  await click("Add task");
  await p.getByLabel("Task title").fill("Prepare notes");
  await click("More details, checklist & files");
  await click("Hide details");
  await click("Save changes");
  await p.getByLabel("Complete Prepare notes").click();
  assert(
    (await db()).rows.some(
      (r) => r.title === "Prepare notes" && r.status === "Completed",
    ),
  );
  await fits("tasks");
  await click("More");
  await click("Progress");
  await click("Attendance");
  await click("Monthly");
  await p.locator(".month-grid input:enabled").first().check();
  await p
    .locator(".month-class b")
    .filter({ hasText: "100%" })
    .first()
    .waitFor();
  await fits("month");
  await click("Chart Minutes");
  await click("Completed tasks");
  await p.getByLabel("Subject breakdown").selectOption({ index: 1 });
  await click("More");
  await click("Resources");
  await fits("resources");
  await click("More");
  await click("Settings");
  await click("Dark");
  await p.locator(".layout.dark").waitFor();
  await p.getByLabel("Tab 2").selectOption("Study");
  await fits("settings");
  await p.reload();
  await p.locator("nav").getByText("Study", { exact: true }).waitFor();
  await click("More");
  await click("Subjects");
  await p.getByRole("heading", { name: "Subject directory" }).waitFor();
  await p.setViewportSize({ width: 1366, height: 860 });
  await fits("laptop");
  assert.deepEqual(errors, []);
  console.log("Frontend scenarios passed");
} finally {
  await browser.close();
}

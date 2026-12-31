import { chromium, devices } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage({
    ...devices["Pixel 5"],
    viewport: { width: 390, height: 800 },
  });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(process.env.DEMO_URL || "http://127.0.0.1:5173");
  await p.locator(".hero").waitFor();
  assert(
    await p.evaluate(
      () =>
        !!localStorage.getItem("acad-demo") ||
        !!document.querySelector(".sync")?.textContent?.includes("Local demo"),
    ),
  );
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const nav = async (name) => {
    const tabs = p.locator(".mobile-tabs");
    if (["Study", "Progress", "Resources", "Settings"].includes(name)) {
      await tabs.getByText("More").click();
      await p.locator(".menu-links").getByText(name, { exact: true }).click();
    } else await tabs.getByText(name, { exact: true }).click();
    await p.locator('main[data-page="' + name + '"]').waitFor();
  };
  await nav("Tasks");
  await click("Lab report");
  await p.getByLabel("Task title").waitFor();
  await p.keyboard.press("Escape");
  assert.equal(await p.locator(".task-detail h2").innerText(), "Lab report");
  const input = p.getByPlaceholder("Search tasks");
  await input.fill("Lab report");
  await p.getByLabel("Task subject", { exact: true }).selectOption("IT-121L");
  await nav("Today");
  await p.goBack();
  assert.equal(await input.inputValue(), "Lab report");
  await p.reload();
  assert.equal(
    await p.getByLabel("Task subject", { exact: true }).inputValue(),
    "IT-121L",
  );
  assert.equal(await input.inputValue(), "Lab report");
  await p.getByLabel("Complete Lab report", { exact: true }).click();
  await click("Undo");
  await p.getByLabel("Complete Lab report", { exact: true }).waitFor();
  await click("Dismiss notification");
  await click("Reset filters");
  await nav("Subjects");
  assert.equal(await p.locator(".chosen").count(), 1);
  assert.equal(
    await p
      .locator("#subject-directory")
      .locator("..")
      .locator(".week-slots")
      .count(),
    0,
  );
  console.log(
    "Subjects height",
    await p.evaluate(() => document.documentElement.scrollHeight),
  );
  const details = p.locator("#class-details");
  assert.equal(await details.isVisible(), false);
  const chip = p.locator(".subject-browser .chip").last();
  await chip.tap();
  await details.waitFor();
  assert.equal(await p.locator("#subject-directory").isVisible(), false);
  await p.locator(".directory-return").tap();
  await chip.waitFor();
  assert.equal(await details.isVisible(), false);
  await p.waitForFunction(() => document.activeElement.matches(".chip.chosen"));
  await nav("Study");
  const timer = await p.locator(".dial").boundingBox();
  console.log("Timer top", timer.y);
  assert(timer.y + timer.height < 730);
  await nav("Calendar");
  await p.locator(".fc").waitFor();
  await click("Agenda");
  await p.locator(".calendar-agenda").waitFor();
  assert(!(await p.locator(".fc-view-harness").isVisible()));
  await click("Grid");
  await p.locator(".fc-view-harness").waitFor();
  await nav("Progress");
  await p.locator(".report-rows td").first().waitFor();
  for (const width of [320, 390, 768]) {
    await p.setViewportSize({ width, height: 800 });
    assert(
      await p
        .locator(".report-rows")
        .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
    );
  }
  await nav("Resources");
  await p.getByText("Read note", { exact: true }).first().click();
  await p.locator(".md").first().waitFor();
  await nav("Settings");
  await p.locator(".settings-jump select").selectOption("4");
  assert((await p.locator("#settings-4").boundingBox()).y < 750);
  assert.deepEqual(errors, []);
  console.log("Planner regression scenarios passed");
} finally {
  await browser.close();
}

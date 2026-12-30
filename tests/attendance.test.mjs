import test from "node:test";
import assert from "node:assert/strict";
import { scheduledClasses, togglePresent } from "../src/attendanceRules.ts";
import { holiday } from "../src/holidays.ts";
test("attendance follows class and makeup dates without duplicate checkboxes", () => {
  const term = { id: "a", start: "2026-06-01", end: "2026-06-30" };
  const date = "2026-06-30";
  const rows = [
    { id: "lab", kind: "class", code: "IT-101L", days: [2, 5], start: "09:00" },
    { id: "lec", kind: "class", code: "IT-101", days: [3], start: "10:00" },
  ];
  const codes = (extra = []) =>
    scheduledClasses([...rows, ...extra], date, term).map((x) => x.code);
  assert.deepEqual(codes(), ["IT-101L"]);
  assert.deepEqual(
    codes([{ kind: "event", date, type: "Cancellation", cancel: "lab" }]),
    [],
  );
  assert.deepEqual(
    codes([{ kind: "event", date, type: "Holiday", start: "00:00" }]),
    [],
  );
  const makeup = {
    kind: "event",
    type: "Makeup",
    date,
    start: "11:00",
    code: "IT-101",
  };
  assert.deepEqual(codes([makeup, makeup]), ["IT-101L", "IT-101"]);
  assert.deepEqual(scheduledClasses(rows, "2026-07-01", term), []);
});
test("quick checks undo cleanly and preserve manual notes and statuses", () => {
  const toggle = (r) => togglePresent(r, "term", "IT-101", "2026-08-05");
  const r = toggle();
  assert.equal(r.status, "Present");
  assert.equal(toggle(r), null);
  assert.deepEqual(toggle({ ...r, notes: "Verified" }), {
    ...r,
    notes: "Verified",
    status: "Unrecorded",
  });
  assert.throws(() => toggle({ ...r, status: "Excused" }));
});
test("regional and national dates have independent visibility", () => {
  assert.equal(holiday("2026-06-30", "local"), "Tacloban Day");
  assert.equal(holiday("2026-06-30", "ph"), undefined);
  assert.equal(holiday("2027-10-20", "local"), "Leyte Landing Day");
  assert.equal(holiday("2027-03-26", "ph"), "Good Friday");
  assert.equal(holiday("2026-12-30", "off"), undefined);
  assert.equal(holiday("2026-02-25", "local"), undefined);
});

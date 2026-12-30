import test from "node:test";
import assert from "node:assert/strict";
import {
  done,
  overdue,
  meetings,
  gaps,
  plan,
  alerts,
  shift,
  priority,
} from "../supabase/functions/_shared/core.ts";
import { demo } from "../src/data.ts";
const now = "2026-10-05T08:00",
  term = { id: "term", start: "2026-09-01", end: "2026-12-31" },
  p = demo().profile;
const t = {
    id: "1",
    kind: "task",
    term: "term",
    due: "2026-10-05T14:00",
    title: "Demo",
    status: "Not started",
    minutes: 40,
  },
  c = {
    id: "2",
    kind: "class",
    days: [1],
    code: "IT-122",
    start: "08:00",
    end: "10:00",
  };
test("unknown score and revisions", () => {
  assert.ok(done({ ...t, status: "Submitted" }));
  assert.ok(!done({ ...t, status: "Needs revision" }));
  assert.ok(!overdue({ ...t, status: "Submitted" }, "2026-10-06T08:00"));
  assert.ok(overdue(t, "2026-10-06T08:00"));
});
test("sample classes", () => {
  const list = demo().rows.filter((r) => r.kind === "class");
  assert.equal(list.length, 12);
  assert.equal(
    list.reduce((n, r) => n + r.units, 0),
    21,
  );
});
test("class exceptions", () => {
  assert.equal(meetings([c], now.slice(0, 10), term).length, 1);
  assert.equal(
    meetings(
      [
        c,
        {
          kind: "event",
          cancel: "2",
          date: "2026-10-05",
          type: "Cancellation",
        },
      ],
      "2026-10-05",
      term,
    ).length,
    0,
  );
});
test("planning avoids class and splits work", () => {
  const { list, missing } = plan([t, c], term, p, now);
  assert.equal(list[0].start, "10:00");
  assert.equal(list.length, 2);
  assert.equal(missing, 0);
});
test("scheduled work is deducted", () => {
  const { list } = plan([t, c], term, p, now);
  assert.equal(plan([t, c, ...list], term, p, now).list.length, 0);
});
test("deadline reminders stop at submission", () => {
  const db = { terms: [term], rows: [t], profile: p };
  assert.ok(alerts(db, now).length);
  assert.equal(
    alerts({ ...db, rows: [{ ...t, status: "Submitted" }] }, now).length,
    0,
  );
});
test("urgency and year boundary", () => {
  assert.ok(
    priority(t, now) > priority({ ...t, due: "2026-11-01T11:00" }, now),
  );
  assert.equal(shift("2026-12-31", 1), "2027-01-01");
});
test("IT-119 lab stays on Monday and Thursday", () =>
  assert.deepEqual(demo().rows.find((r) => r.code === "IT-119L").days, [1, 4]));
test("trashed tasks do not create reminders", () =>
  assert.deepEqual(
    alerts(
      { terms: [term], rows: [{ ...t, deleted: "2026-10-04" }], profile: p },
      now,
    ),
    [],
  ));
import { parseLine } from "../src/enrollment.ts";
test("enrollment matching preserves lab, room, weekdays and noon", () => {
  const row = parseLine(
    "A185 IT-121L Information Management I 1 1 10:30-12 pm TF LAB2 A34 Professor Example",
    "x",
    [],
  );
  assert.equal(row.start, "10:30");
  assert.equal(row.end, "12:00");
  assert.deepEqual(row.days, [2, 5]);
  assert.equal(row.type, "Lab");
  assert.equal(row.room, "LAB2");
  assert.equal(row.instructor, "Professor Example");
  assert.equal(
    parseLine("IT-125 Security 2 2:30-3:30 pm MTh LAB1", "x", []).start,
    "14:30",
  );
});

import test from "node:test";
import assert from "node:assert/strict";
import { planImport, readEnrollment, printedUnits } from "../src/enrollment.ts";
test("separate lab, lecture and repeated codes keep their source order and units", () => {
  const text = [
    "A101 IT-101L Data 1 1 7:30-9:am MTh ROOM1",
    "A102 IT-102L Networks 1 1 10:30 am-12 pm MTh ROOM2",
    "A103 IT-101 Design 1 1 1-2:30 pm MTh ROOM3",
    "A104 IT-103 Design 2 2:30-3:30 pm MTh ROOM3",
    "A105 GE-101 Art 3 4:5:30 pm MTh ROOM4",
    "A106 IT-104L Systems 1 1 7:30-9 am TF ROOM5",
    "A107 IT-104 Systems 2 9-10 am TF ROOM5",
    "A108 GE-102 Ideas 3 2:30-4 pm TF ROOM6",
    "A109 IT-105L Security 1 4-530 pm TF ROOM7",
    "A110 IT-101 Data 2 8-10 am W ROOM8",
    "A111 IT-102 Networks 2 1-3 pm W ROOM2",
    "A112 IT-105 Security 2 3-5 pm W ROOM9",
    "Total Units: 21 4",
  ].join("\n");
  const rows = readEnrollment(text, "t");
  assert.equal(rows.length, 12);
  assert.deepEqual(
    rows.map((x) => x.units),
    [1, 1, 1, 2, 3, 1, 2, 3, 1, 2, 2, 2],
  );
  assert.equal(
    rows.reduce((n, x) => n + x.units, 0),
    +printedUnits(text),
  );
  assert.equal(rows[2].code, rows[9].code);
  assert.equal(rows[2].group, "IT-103");
  assert.equal(rows[2].type, "Lab");
  assert.equal(rows[4].end, "17:30");
  assert.equal(rows[8].end, "17:30");
  assert.deepEqual(rows[10].days, [3]);
});
test("partial scans don't fill in sample classes", () => {
  const [r] = readEnrollment("IT-121L", "t");
  assert.deepEqual([r.title, r.units, r.start, r.days], ["", 0, "", []]);
});

test("repeat upload keeps existing data unless the specific update is selected", () => {
  const rows = readEnrollment(
    "IT-101 Data 2 8-10 am W ROOM8\nIT-101L Data 1 1 1-2:30 pm MTh ROOM1",
    "first",
  );
  const saved = [
    { ...rows[0], code: "it-101", room: "OLD", id: "saved", color: "blue" },
    { ...rows[1], term: "second" },
  ];
  const plan = planImport(rows, saved, {});
  assert.equal(plan[0].keep, true);
  assert.equal(plan[0].value, null);
  assert.equal(plan[1].value.code, "IT-101L");
  const update = planImport(rows, saved, { [rows[0].id]: "saved" })[0].value;
  assert.equal(update.id, "saved");
  assert.equal(update.room, "ROOM8");
  assert.equal(update.color, "blue");
  assert.equal(update.code, "it-101");
  assert.equal(saved[0].room, "OLD");
  const conflicts = planImport(
    [rows[0], { ...rows[1], code: " it-101 " }],
    saved,
    {},
  );
  assert.ok(conflicts.every((r) => r.issue && !r.value));
});

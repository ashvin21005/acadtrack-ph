import test from "node:test";
import assert from "node:assert/strict";
import {
  examEnd,
  countdown,
  upcomingExams,
  reviewPlan,
} from "../src/planner.ts";
const exam = {
  id: "exam",
  kind: "task",
  type: "Examination",
  code: "IT-101",
  title: "Midterm",
  notes: "Network,Security",
  due: "2027-01-06T10:00",
  examDuration: 90,
};
const term = { id: "a", start: "2027-01-01", end: "2027-02-01" };
const prefs = {
  focus: 30,
  short: 5,
  limit: 60,
  from: "08:00",
  to: "14:00",
  breakStart: "12:00",
  breakEnd: "13:00",
};
test("Exam end, countdown, cancelled and finished exams", () => {
  assert.equal(examEnd("2026-12-31T23:30", 90), "2027-01-01T01:00");
  assert.equal(countdown(exam.due, "2027-01-05T09:55"), "1d 0h 5m");
  assert.deepEqual(
    upcomingExams(
      [
        exam,
        { ...exam, status: "Cancelled" },
        { ...exam, status: "Completed" },
      ],
      "2027-01-01T12:00",
    ),
    [exam],
  );
});
test("Review schedules avoid class and exam slots and repeated accepts", () => {
  const now = "2027-01-04T08:00";
  const rows = [
    exam,
    { ...exam, id: "other", due: "2027-01-04T10:00" },
    {
      id: "class-1",
      kind: "class",
      days: [1, 2, 3],
      start: "08:00",
      end: "10:00",
    },
  ];
  const result = reviewPlan(rows, term, prefs, now, exam, 120);
  assert.equal(result.missing, 0);
  assert.equal(result.list.length, 4);
  assert.equal(result.list[0].start, "11:30");
  assert(
    result.list.every(
      (r) =>
        r.date + "T" + r.end <= exam.due &&
        (r.end <= "12:00" || r.start >= "13:00"),
    ),
  );
  assert.equal(
    reviewPlan([...rows, ...result.list], term, prefs, now, exam, 120).list
      .length,
    0,
  );
  assert.equal(
    reviewPlan(rows, term, prefs, "2027-01-06T09:30", exam, 120).missing,
    120,
  );
});

import test from "node:test";
import assert from "node:assert/strict";
import { trashSemester, restoreSemester } from "../src/semesters.ts";
const db = {
  term: "a",
  profile: { id: "student" },
  terms: [{ id: "a" }, { id: "b", archived: true }, { id: "c" }],
  rows: [
    { id: "1", term: "a", kind: "class" },
    { id: "2", term: "a", kind: "task", deleted: "yesterday" },
    { id: "3", term: "a", kind: "resource", path: "private/file" },
    { id: "4", term: "a", kind: "course" },
    { id: "5", term: "c", kind: "class" },
  ],
};
test("Deleting a selected term keeps curriculum and selects the next active semester", () => {
  const next = trashSemester(db, "a", "today");
  assert.equal(next.term, "c");
  assert.deepEqual(next.rows, db.rows.slice(3));
  assert.deepEqual(next.semesterTrash[0].records, db.rows.slice(0, 3));
  const restored = restoreSemester(JSON.parse(JSON.stringify(next)), "a");
  assert.equal(restored.term, "c");
  assert.deepEqual(restored.rows.slice(-3), db.rows.slice(0, 3));
  assert.equal(db.terms.length, 3);
});
test("Deleting archived and last semesters supports recovery", () => {
  const next = trashSemester(db, "b", "today");
  assert.equal(next.term, "a");
  const empty = trashSemester(trashSemester(next, "a", "today"), "c", "today");
  assert.equal(empty.term, "");
  const restored = restoreSemester(empty, "b");
  assert.equal(restored.term, "b");
  assert.equal(restored.terms[0].archived, true);
  assert.throws(() => restoreSemester(restored, "b"));
});

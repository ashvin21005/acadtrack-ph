import type { DB, Row } from "../supabase/functions/_shared/core.ts";

export type Workspace = DB & {
  semesterTrash?: { semester: Row; records: Row[]; date: string }[];
};

export function trashSemester(
  db: Workspace,
  id: string,
  date: string,
): Workspace {
  const semester = db.terms.find((t) => t.id === id);
  if (!semester) throw Error("Semester not found.");
  const terms = db.terms.filter((t) => t.id !== id);
  const term =
    db.term === id
      ? ((terms.find((t) => !t.archived) ?? terms[0])?.id ?? "")
      : db.term;
  // Curriculum courses belong to the student across semesters.
  const belongs = (r: Row) => r.term === id && r.kind !== "course";
  return {
    ...db,
    terms,
    term,
    rows: db.rows.filter((r) => !belongs(r)),
    semesterTrash: [
      { semester, records: db.rows.filter(belongs), date },
      ...(db.semesterTrash ?? []),
    ],
  };
}

export function restoreSemester(db: Workspace, id: string): Workspace {
  const entry = db.semesterTrash?.find((x) => x.semester.id === id);
  if (!entry || db.terms.some((t) => t.id === id))
    throw Error("Cannot restore this semester.");
  return {
    ...db,
    term: db.term || id,
    terms: [...db.terms, entry.semester],
    rows: [...db.rows, ...entry.records],
    semesterTrash: db.semesterTrash?.filter((x) => x !== entry),
  };
}

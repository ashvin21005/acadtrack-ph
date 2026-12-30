import { id, meetings, type Row } from "../supabase/functions/_shared/core.ts";

export function scheduledClasses(rows: Row[], date: string, term: Row) {
  if (date < term.start || date > term.end) return [];
  const seen = new Set<string>();
  return meetings(rows, date, term).filter((r) => {
    if (
      r.kind !== "class" &&
      !(
        r.kind === "event" &&
        r.type === "Makeup" &&
        rows.some((c) => c.kind === "class" && c.code === r.code)
      )
    )
      return false;
    if (seen.has(r.code)) return false;
    seen.add(r.code);
    return true;
  });
}

export function togglePresent(
  record: Row | undefined,
  term: string,
  code: string,
  date: string,
): Row | null {
  if (record?.status === "Present") {
    if (record.quickCheck && !record.notes) return null;
    return { ...record, status: "Unrecorded" };
  }
  if (record && record.status !== "Unrecorded")
    throw Error("Edit this attendance status first.");
  return record
    ? { ...record, status: "Present" }
    : {
        id: id(),
        kind: "attendance",
        term,
        code,
        date,
        status: "Present",
        quickCheck: true,
      };
}

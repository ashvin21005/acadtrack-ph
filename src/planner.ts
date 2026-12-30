import {
  type Row,
  id,
  shift,
  clock,
  minutes,
  meetings,
  gaps,
  done,
} from "../supabase/functions/_shared/core.ts";

export const isExam = (r: Row) =>
  r.kind === "task" &&
  /exam/i.test(r.type) &&
  !!r.due &&
  r.status !== "Cancelled";
export const upcomingExams = (rows: Row[], now: string) =>
  rows
    .filter((r) => isExam(r) && !done(r) && r.due >= now)
    .sort((a, b) => a.due.localeCompare(b.due));
export function examEnd(due: string, duration = 60) {
  const start = Date.parse(due + "Z");
  return new Date(start + duration * 60000).toISOString().slice(0, 16);
}
export function countdown(due: string, now: string) {
  const m = Math.max(
    0,
    Math.floor((Date.parse(due + "Z") - Date.parse(now + "Z")) / 60000),
  );
  return m === 0
    ? "Starting now"
    : [
        m >= 1440 ? Math.floor(m / 1440) + "d" : "",
        m >= 60 ? (Math.floor(m / 60) % 24) + "h" : "",
        (m % 60) + "m",
      ]
        .filter(Boolean)
        .join(" ");
}
export function examBlocks(rows: Row[]) {
  return rows.filter(isExam).flatMap((r) => {
    const date = r.due.slice(0, 10),
      end = examEnd(r.due, r.examDuration);
    const block = {
      id: "block-" + r.id,
      kind: "event",
      type: "Exam",
      date,
      start: r.due.slice(11, 16),
      end: end.slice(11),
      title: r.title,
    };
    return end.startsWith(date)
      ? [block]
      : [
          { ...block, end: "24:00" },
          { ...block, date: end.slice(0, 10), start: "00:00" },
        ];
  });
}

// Spread review sessions over available days in the week before an exam.
// Existing calendar commitments and time already spent reduce capacity.
export function reviewPlan(
  rows: Row[],
  term: Row,
  p: Row,
  now: string,
  exam: Row,
  target: number,
) {
  const end = exam.due.slice(0, 10);
  const all = [...rows, ...examBlocks(rows)];
  const credited = rows
    .filter(
      (r) =>
        r.task === exam.id &&
        (r.kind === "log" ||
          (r.kind === "session" &&
            r.date + "T" + r.end > now &&
            r.date + "T" + r.end <= exam.due)),
    )
    .reduce(
      (n, r) =>
        n + (r.kind === "log" ? +r.minutes : minutes(r.end) - minutes(r.start)),
      0,
    );
  const buckets: Row[][] = [];
  for (let i = 7; i >= 0; i--) {
    const date = shift(end, -i);
    if (date < now.slice(0, 10) || date < term.start || date > term.end)
      continue;
    const events = meetings(all, date, term);
    const occupied = events
      .filter((r) => r.kind === "session")
      .reduce((n, r) => n + minutes(r.end) - minutes(r.start), 0);
    let capacity = +p.limit - occupied;
    if (p.breakStart && p.breakEnd)
      events.push({ id: "break", start: p.breakStart, end: p.breakEnd });
    const start = Math.max(
      minutes(p.from),
      date === now.slice(0, 10) ? minutes(now.slice(11)) + 1 : 0,
    );
    const stop = Math.min(
      minutes(p.to),
      i ? 1440 : minutes(exam.due.slice(11)),
    );
    const slots: Row[] = [];
    for (let [a, b] of gaps(events, start, stop)) {
      b = Math.min(b, stop);
      while (a < b && capacity > 0) {
        const length = Math.min(Math.max(1, +p.focus), b - a, capacity);
        if (length < 5) break;
        slots.push({
          id: id(),
          date,
          start: clock(a),
          end: clock(a + length),
          task: exam.id,
          code: exam.code,
          term: term.id,
          kind: "session",
          title: "Review · " + exam.title,
        });
        capacity -= length;
        a += length + Math.max(0, +p.short);
      }
    }
    if (slots.length) buckets.push(slots);
  }
  let missing = Math.max(0, target - credited);
  const list: Row[] = [];
  while (missing > 0 && buckets.some((day) => day.length)) {
    const available = buckets.filter((d) => d.length);
    const count = Math.min(
      available.length,
      Math.ceil(missing / Math.max(1, +p.focus)),
    );
    for (let j = 0; j < count && missing > 0; j++) {
      const slot =
        available[
          count === 1
            ? 0
            : Math.round((j * (available.length - 1)) / (count - 1))
        ].shift()!;
      const n = Math.min(missing, minutes(slot.end) - minutes(slot.start));
      slot.end = clock(minutes(slot.start) + n);
      list.push(slot);
      missing -= n;
    }
  }
  list.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const topics = String(exam.notes || "")
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (topics.length)
    list.forEach((r, i) => (r.title += " · " + topics[i % topics.length]));
  return { list, missing, credited };
}

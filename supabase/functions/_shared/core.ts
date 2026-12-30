export type Row = { id: string; [key: string]: any };
export type DB = { profile: Row; terms: Row[]; term: string; rows: Row[] };
export const id = () => crypto.randomUUID();
export const dateIn = (tz: string, now = new Date()) =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(now)
    .replace(" ", "T");
export const shift = (date: string, n: number) =>
  new Date(Date.parse(date.slice(0, 10)) + n * 86400000)
    .toISOString()
    .slice(0, 10);
export const day = (d: string) => new Date(d.slice(0, 10)).getUTCDay();
export const minutes = (s: string) =>
  Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
export const clock = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
export const done = (r: Row) => ["Submitted", "Completed"].includes(r.status);
export const due = (r: Row) =>
  r.due ? r.due + (r.due.length === 10 ? "T23:59" : "") : "";
export const overdue = (r: Row, now: string) =>
  !!due(r) && due(r) < now && !done(r) && r.status !== "Cancelled";
export const pct = (n: number, d: number) =>
  d ? Math.round((n / d) * 100) : 0;
export function priority(t: Row, now: string) {
  const hours = due(t)
    ? (Date.parse(due(t) + "Z") - Date.parse(now + "Z")) / 3600000
    : Infinity;
  const remaining =
    1 -
    pct((t.steps || []).filter((x: Row) => x.done).length, t.steps?.length) /
      100;
  return Math.round(
    40 * Math.max(0, 1 - Math.max(0, hours) / 168) +
      (t.priority === "High" ? 25 : t.priority === "Low" ? 5 : 15) +
      20 * Math.min(1, (+t.minutes || 30) / 60 / Math.max(1, hours)) +
      15 * remaining,
  );
}
export function meetings(rows: Row[], d: string, term: Row) {
  const out: Row[] = [];
  for (const r of rows) {
    if (
      r.kind === "class" &&
      d >= term.start &&
      d <= term.end &&
      r.days.includes(day(d)) &&
      !rows.some(
        (x) =>
          x.kind === "event" &&
          x.date === d &&
          (x.type === "Holiday" || x.cancel === r.id),
      )
    )
      out.push({ ...r, date: d, title: r.code });
    if (
      ["event", "session"].includes(r.kind) &&
      r.date === d &&
      r.type !== "Cancellation"
    )
      out.push(r);
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}
export function gaps(events: Row[], a: number, b: number) {
  let cursor = a;
  const result: number[][] = [];
  for (const e of [...events].sort((x, y) => x.start.localeCompare(y.start))) {
    const s = minutes(e.start),
      end = minutes(e.end);
    if (s > cursor && cursor < b) result.push([cursor, Math.min(s, b)]);
    cursor = Math.max(cursor, end);
  }
  if (cursor < b) result.push([cursor, b]);
  return result;
}
export function plan(rows: Row[], term: Row, p: Row, now: string) {
  const todo: Row[] = rows
    .filter((t) => t.kind === "task" && !done(t) && t.status !== "Cancelled")
    .sort((a, b) => priority(b, now) - priority(a, now))
    .map((t) => ({
      ...t,
      left: Math.max(
        0,
        (+t.minutes || 30) -
          rows
            .filter(
              (x) =>
                x.task === t.id &&
                (x.kind === "log" ||
                  (x.kind === "session" && x.date + "T" + x.end > now)),
            )
            .reduce(
              (n, x) =>
                n +
                (x.kind === "log"
                  ? +x.minutes
                  : minutes(x.end) - minutes(x.start)),
              0,
            ),
      ),
    }));
  const list: Row[] = [];
  for (let i = 0; i < 7; i++) {
    const d = shift(now, i);
    if (d > term.end || d < term.start) continue;
    const events = meetings(rows, d, term);
    if (p.breakStart && p.breakEnd)
      events.push({ id: "break", start: p.breakStart, end: p.breakEnd });
    let cap =
      +p.limit -
      events
        .filter((x) => x.kind === "session")
        .reduce((n, x) => n + minutes(x.end) - minutes(x.start), 0);
    for (let [a, b] of gaps(
      events,
      Math.max(i ? 0 : minutes(now.slice(11)) + 1, minutes(p.from)),
      minutes(p.to),
    )) {
      for (const t of todo) {
        while (t.left > 0 && cap > 0 && b > a) {
          const until =
            due(t) && !overdue(t, now)
              ? Math.round(
                  (Date.parse(due(t) + "Z") - Date.parse(d + "T00:00Z")) /
                    60000,
                )
              : 1440;
          const n = Math.min(t.left, +p.focus, b - a, cap, until - a);
          if (n <= 0) break;
          list.push({
            id: id(),
            kind: "session",
            term: term.id,
            date: d,
            start: clock(a),
            end: clock(a + n),
            task: t.id,
            title: t.title,
            code: t.code,
          });
          a += n + Number(p.short);
          cap -= n;
          t.left -= n;
        }
      }
    }
  }
  return { list, missing: todo.reduce((n, x) => n + x.left, 0) };
}
export function alerts(db: DB, now: string) {
  const p = db.profile,
    d = now.slice(0, 10),
    time = Date.parse(now + "Z") / 60000;
  const result: { key: string; text: string; at: number }[] = [];
  const add = (key: string, text: string, at: string, lead = 0) => {
    const start = Date.parse(at + "Z") / 60000 - lead;
    if (time >= start && time - start < 1440)
      result.push({ key: key + at + lead, text, at: start });
  };
  db = { ...db, rows: db.rows.filter((r) => !r.deleted) };
  for (const term of db.terms.filter((t) => !t.archived)) {
    const rows = db.rows.filter((r) => r.term === term.id);
    const tasks = rows.filter(
      (r) => r.kind === "task" && r.status !== "Cancelled",
    );
    for (const r of tasks.filter((x) => !done(x))) {
      if (r.remind) add(r.id + "personal", r.title, r.remind);
      if (!r.due) continue;
      if (p.deadlines) {
        add(
          r.id,
          r.title + " · " + r.due,
          r.due,
          /exam|quiz/i.test(r.type) ? +p.examLead : +p.taskLead,
        );
        add(r.id, r.title + " due soon", r.due, +p.urgentLead);
      }
      if (p.overdue && overdue(r, now))
        add(r.id + "late", "Overdue · " + r.title, d + "T08:00");
    }
    for (const date of [shift(d, -1), d, shift(d, 1)]) {
      for (const r of meetings(rows, date, term)) {
        if (r.kind === "class" && p.classes)
          add(
            r.id,
            r.code + " · " + r.start,
            date + "T" + r.start,
            +p.classLead,
          );
        if (
          r.kind === "class" &&
          p.attend &&
          !rows.some(
            (x) =>
              x.kind === "attendance" && x.date === date && x.code === r.code,
          )
        )
          add(
            r.id + "attendance",
            "Record attendance · " + r.code,
            date + "T" + r.end,
          );
        if (r.kind === "event") add(r.id, r.title, date + "T" + r.start);
        if (r.kind === "session" && p.study)
          add(r.id, "Study · " + r.title, date + "T" + r.start, +p.studyLead);
      }
    }
    if (day(d) === 0 && p.weekly)
      add(
        term.id,
        "Weekly review · " +
          tasks.filter((t) => done(t) && t.finished >= shift(d, -6)).length +
          " completed this week",
        d + "T18:00",
      );
  }
  return result.sort((a, b) => b.at - a.at);
}

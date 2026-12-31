import { useState } from "react";
import { useApp, shift, fmt, day, days, type Row } from "./model";
import { scheduledClasses, togglePresent } from "./attendanceRules";

export function subjectName(classes: Row[], code: string): string {
  return classes.find((c) => c.code === code)?.title?.trim() || "";
}

export function AttendanceSubject({ meeting }: { meeting: Row }) {
  const a = useApp();
  return (
    <div className="grow attendance-subject">
      <strong>{subjectName(a.classes, meeting.code)}</strong>
      <div>
        {a.tag(meeting.code)}{" "}
        <small>
          {a.time(meeting.start)}
          {meeting.type === "Makeup" ? " · Makeup" : ""}
          {meeting.room ? " · " + meeting.room : ""}
        </small>
      </div>
    </div>
  );
}

export function AttendanceCheck({
  meeting,
  date,
  compact = false,
}: {
  meeting: Row;
  date: string;
  compact?: boolean;
}) {
  const a = useApp(),
    code = meeting.code;
  const record = a.rows.find(
    (x) => x.kind === "attendance" && x.code === code && x.date === date,
  );
  const status = record?.status || "Unrecorded",
    present = status === "Present";
  const locked = a.term.archived || date > a.today;
  const label = [code, subjectName(a.classes, code), date]
    .filter(Boolean)
    .join(" · ");
  async function toggle() {
    if (locked || a.saving) return;
    try {
      const next = togglePresent(record, a.term.id, code, date);
      if (next) await a.put(next);
      else if (record)
        await a.commit({
          ...a.db,
          rows: a.db.rows.filter((x) => x.id !== record.id),
        });
    } catch (e: any) {
      a.message(e.message);
    }
  }
  return (
    <div className="line roll-actions">
      {(present || status === "Unrecorded") && (
        <label className="roll-check">
          <input
            type="checkbox"
            checked={present}
            aria-label={"Present · " + label}
            disabled={locked || a.saving}
            onChange={toggle}
          />
          {!compact && (date > a.today ? "Upcoming" : "Present")}
        </label>
      )}
      {(!compact || (!present && status !== "Unrecorded")) && (
        <button
          disabled={locked || a.saving}
          aria-label={"Edit attendance · " + label}
          onClick={() => a.open("attendance", record || { code, date })}
        >
          {status === "Unrecorded" ? "Other status" : present ? "Edit" : status}
        </button>
      )}
    </div>
  );
}

export function AttendanceWeek({
  start,
  end,
  codes,
}: {
  start: string;
  end: string;
  codes: string[];
}) {
  const a = useApp();
  const min = start < a.term.start ? a.term.start : start,
    max = end > a.term.end ? a.term.end : end;
  const focus = a.today < min ? min : a.today > max ? max : a.today;
  const [date, setDate] = useState(focus);
  if (min > max) return <p>No semester dates in this range.</p>;
  const anchor = date < min || date > max ? focus : date;
  const first = shift(
    anchor,
    -((day(anchor) + (a.p.week === "Monday" ? 6 : 0)) % 7),
  );
  const last = shift(first, 6);
  const dates = Array.from({ length: 7 }, (_, i) => shift(first, i)).filter(
    (d) => d >= min && d <= max,
  );
  const groups = dates
    .map((d) => ({
      d,
      items: scheduledClasses(a.rows, d, a.term).filter((r) =>
        codes.includes(r.code),
      ),
    }))
    .filter((x) => x.items.length);
  return (
    <div className="roll">
      <div className="between">
        <h3>Scheduled attendance</h3>
        <small>
          {fmt(dates[0])} – {fmt(dates.at(-1)!)}
        </small>
      </div>
      <div className="line">
        <button
          aria-label="Previous week"
          disabled={first <= min}
          onClick={() => setDate(shift(first, -1))}
        >
          ←
        </button>
        <input
          aria-label="Attendance week"
          type="date"
          min={min}
          max={max}
          value={anchor}
          onChange={(e) => e.target.value && setDate(e.target.value)}
        />
        <button
          aria-label="Next week"
          disabled={last >= max}
          onClick={() => setDate(shift(last, 1))}
        >
          →
        </button>
      </div>
      <p>Check to mark present. Leave blank if unrecorded.</p>
      {!groups.length && <p>No scheduled classes this week.</p>}
      {groups.map(({ d, items }) => (
        <div key={d} className="roll-day">
          <strong>
            {days[day(d)]} · {fmt(d)}
          </strong>
          {items.map((r) => (
            <div className="entry" key={r.code}>
              <AttendanceSubject meeting={r} />
              <AttendanceCheck meeting={r} date={d} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function MonthGrid({
  start,
  end,
  codes,
}: {
  start: string;
  end: string;
  codes: string[];
}) {
  const a = useApp();
  const min = start > a.term.start ? start : a.term.start,
    max = end < a.term.end ? end : a.term.end;
  const [month, setMonth] = useState(
    (a.today < min ? min : a.today > max ? max : a.today).slice(0, 7),
  );
  if (min > max) return <p>No semester dates in this range.</p>;
  const first = month + "-01",
    prev = shift(first, -1).slice(0, 7),
    next = shift(first, 31).slice(0, 7);
  const slots = new Map<string, { date: string; meeting: Row }[]>();
  for (let d = first; d.startsWith(month) && d <= max; d = shift(d, 1)) {
    if (d < min) continue;
    for (const meeting of scheduledClasses(a.rows, d, a.term)) {
      if (!codes.includes(meeting.code)) continue;
      const list = slots.get(meeting.code) || [];
      list.push({ meeting, date: d });
      slots.set(meeting.code, list);
    }
  }
  return (
    <>
      <div className="line month-pager">
        <button
          aria-label="Previous month"
          disabled={prev < min.slice(0, 7)}
          onClick={() => setMonth(prev)}
        >
          ←
        </button>
        <strong>
          {new Date(first + "T12:00").toLocaleDateString("en", {
            month: "long",
            year: "numeric",
          })}
        </strong>
        <button
          aria-label="Next month"
          disabled={next > max.slice(0, 7)}
          onClick={() => setMonth(next)}
        >
          →
        </button>
      </div>
      <p>
        Check scheduled days to mark present. Blank days do not count toward
        your rate.
      </p>
      {!slots.size && <p>No scheduled meetings this month.</p>}
      {[...slots].map(([code, items]) => {
        const records = a.rows.filter(
          (x) =>
            x.kind === "attendance" &&
            x.code === code &&
            items.some((i) => i.date === x.date) &&
            ![
              "Cancelled",
              "Unrecorded",
              a.p.excludeExcused ? "Excused" : "",
            ].includes(x.status),
        );
        const attended = records.filter(
          (r) =>
            r.status === "Present" || (a.p.countLate && r.status === "Late"),
        ).length;
        return (
          <div className="month-class" key={code}>
            <div className="between">
              <div className="grow">
                <strong>{subjectName(a.classes, code)}</strong> {a.tag(code)}
              </div>
              <b>
                {records.length
                  ? Math.round((attended * 100) / records.length) +
                    "% · " +
                    attended +
                    "/" +
                    records.length
                  : "No marks"}
              </b>
            </div>
            <small>
              {records.length} of {items.length} scheduled days counted in this
              rate
            </small>
            <div className="month-grid">
              {items.map(({ meeting, date }) => (
                <div key={date} className={date === a.today ? "is-today" : ""}>
                  <small>
                    {days[day(date)]} {+date.slice(-2)}
                  </small>
                  <AttendanceCheck compact meeting={meeting} date={date} />
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </>
  );
}
export function AttendancePanel(props: {
  start: string;
  end: string;
  codes: string[];
}) {
  const [monthly, set] = useState(false);
  return (
    <>
      <div className="line view-pick">
        <button aria-pressed={!monthly} onClick={() => set(false)}>
          Weekly
        </button>
        <button aria-pressed={monthly} onClick={() => set(true)}>
          Monthly
        </button>
      </div>
      {monthly ? <MonthGrid {...props} /> : <AttendanceWeek {...props} />}
    </>
  );
}

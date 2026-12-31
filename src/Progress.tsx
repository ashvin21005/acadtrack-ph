import { AttendancePanel, subjectName } from "./Attendance";
import { useState } from "react";
import {
  BarChart,
  Bar,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
} from "recharts";
import {
  useApp,
  done,
  overdue,
  pct,
  shift,
  statuses,
  fmt,
  type Row,
} from "./model";
import { groupList } from "./Views";
export function Progress() {
  const a = useApp(),
    { tasks, rows, classes, term, now, today, p } = a;
  const [start, S] = useState(term.start),
    [end, E] = useState(term.end),
    [code, C] = useState(""),
    [type, T] = useState("Requirements");
  const [metric, metricSet] = useState("Tasks");
  const [trend, trendSet] = useState("Minutes");
  const [detail, pick] = useState("");
  const inRange = (d: string) => d >= start && d < shift(end, 1),
    match = (r: Row) => !code || r.code === code;
  const ts = tasks.filter(
      (t) =>
        t.status !== "Cancelled" && match(t) && inRange(t.due || t.assigned),
    ),
    ds = ts.filter(done),
    late = ds.filter((t) => t.due && t.finished > t.due),
    on = ds.filter((t) => t.due && t.finished <= t.due);
  const att = rows.filter(
      (r) => r.kind === "attendance" && match(r) && inRange(r.date),
    ),
    logs = rows.filter((r) => r.kind === "log" && match(r) && inRange(r.date));
  const valid = att.filter(
    (t) =>
      !["Cancelled", "Unrecorded", p.excludeExcused ? "Excused" : ""].includes(
        t.status,
      ),
  );
  const abs = classes.filter(
    (c) =>
      att.filter((t) => t.code === c.code && t.status === "Absent").length >=
      p.threshold,
  );
  const summary = groupList(classes.filter(match)).map((g) => {
    const l = ts.filter((t) => g.some((c) => t.code === c.code));
    const marked = valid.filter((r) => g.some((c) => c.code === r.code));
    const rate = marked.filter(
      (r) => r.status === "Present" || (p.countLate && r.status === "Late"),
    ).length;
    return {
      name: g[0].code,
      title: g[0].title,
      Attendance: marked.length ? pct(rate, marked.length) : null,
      Minutes: logs
        .filter((r) => g.some((c) => c.code === r.code))
        .reduce((n, r) => n + Number(r.minutes), 0),
      Done: l.filter(done).length,
      Open: l.filter((t) => !done(t)).length,
    };
  });
  const duration = Math.max(
    1,
    Math.ceil(((Date.parse(end) - Date.parse(start)) / 86400000 + 1) / 14),
  );
  const series = Array.from({ length: 14 }, (_, i) =>
    shift(start, i * duration),
  )
    .filter((d) => d <= end)
    .map((d) => ({
      name: fmt(d),
      Minutes: logs
        .filter((t) => t.date >= d && t.date < shift(d, duration))
        .reduce((n, t) => n + t.minutes, 0),
      Completed: ds.filter(
        (t) => t.finished >= d && t.finished < shift(d, duration),
      ).length,
    }));
  const exam = ts.filter((t) => /exam|quiz/i.test(t.type)),
    projects = ts.filter((t) => /project|research/i.test(t.type));
  const statusCounts = statuses
    .map((name, i) => ({
      name,
      value: ts.filter((t) => t.status === name).length,
      fill: [
        "#c1cddd",
        "#e19848",
        "#92aed0",
        "#237454",
        "#87cb92",
        "#c28bcd",
        "#aaa",
      ][i],
    }))
    .filter((r) => r.value);
  const by: Record<string, Row[]> = {
    Requirements: ts,
    Attendance: att,
    "Study time": logs,
    Exams: exam,
    Projects: projects,
    Submissions: ds,
  };
  const data = by[type],
    fields =
      type === "Attendance"
        ? ["date", "code", "subject", "status", "notes"]
        : type === "Study time"
          ? ["date", "title", "code", "minutes"]
          : [
              "title",
              "code",
              "type",
              "assigned",
              "due",
              "status",
              "finished",
              "scoreStatus",
              "score",
              "max",
            ];
  return (
    <>
      <div className="toolbar">
        <input
          aria-label="From"
          type="date"
          value={start}
          onChange={(e) => e.target.value && S(e.target.value)}
        />
        <input
          aria-label="Through"
          type="date"
          value={end}
          onChange={(e) => e.target.value && E(e.target.value)}
        />
        <select onChange={(e) => C(e.target.value)}>
          <option value="">All subjects</option>
          {classes.map((c) => (
            <option key={c.id} value={c.code}>
              {c.code} · {c.title}
            </option>
          ))}
        </select>
        {[7, 30].map((n) => (
          <button
            key={n}
            onClick={() => {
              S(shift(today, 1 - n));
              E(today);
            }}
          >
            {n} days
          </button>
        ))}
        <button
          onClick={() => {
            S(term.start);
            E(term.end);
          }}
        >
          Semester
        </button>
      </div>
      <div className="toolbar">
        {Object.keys(by).map((k) => (
          <button
            key={k}
            className={type === k ? "active" : ""}
            onClick={() => T(k)}
          >
            {k}
          </button>
        ))}
      </div>
      {type === "Attendance" && (
        <section>
          <AttendancePanel
            key={start + end}
            start={start}
            end={end}
            codes={classes.filter(match).map((c) => c.code)}
          />
        </section>
      )}
      <div className="split">
        <section>
          <h2>
            {ds.length} of {ts.length} tasks done
          </h2>
          <p>
            By deadline, or assignment date if undated. Submitted work counts
            without a score.
          </p>
          <p>
            {on.length} on time · {late.length} late ·{" "}
            {ts.filter((t) => overdue(t, now)).length} overdue
          </p>
          <div className="line view-pick">
            {["Tasks", "Attendance", "Minutes"].map((m) => (
              <button
                key={m}
                aria-label={"Chart " + m}
                aria-pressed={metric === m}
                onClick={() => metricSet(m)}
              >
                {m === "Attendance" ? "Attendance %" : m}
              </button>
            ))}
          </div>
          <ResponsiveContainer width="100%" height={225}>
            <BarChart
              data={summary}
              onClick={(x) => pick(String(x.activeLabel ?? ""))}
            >
              <CartesianGrid vertical={false} />
              <XAxis dataKey="name" fontSize={10} />
              <YAxis allowDecimals={false} width={26} />
              <Tooltip />
              {metric === "Tasks" ? (
                <>
                  <Bar dataKey="Done" stackId="1" fill="#268763" />
                  <Bar dataKey="Open" stackId="1" fill="#d7c1fc" />
                </>
              ) : (
                <Bar dataKey={metric} fill="#268763" />
              )}
            </BarChart>
          </ResponsiveContainer>
          <label>
            Subject breakdown
            <select value={detail} onChange={(e) => pick(e.target.value)}>
              <option value="">Select a subject or tap a bar</option>
              {summary.map((r) => (
                <option value={r.name} key={r.name}>
                  {r.name} · {r.title}
                </option>
              ))}
            </select>
          </label>
          {summary
            .filter((r) => r.name === detail)
            .map((r) => (
              <p role="status" key={r.name}>
                {r.title} · {r.Done} done · {r.Open} open · {r.Minutes} min ·{" "}
                {r.Attendance === null
                  ? "No attendance marks"
                  : r.Attendance + "% attendance"}
              </p>
            ))}
        </section>
        <section>
          <h2>Activity trends</h2>
          <div className="line view-pick">
            {["Minutes", "Completed"].map((m) => (
              <button
                key={m}
                aria-pressed={trend === m}
                onClick={() => trendSet(m)}
              >
                {m === "Minutes" ? "Study minutes" : "Completed tasks"}
              </button>
            ))}
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={series}>
              <XAxis dataKey="name" fontSize={11} />
              <YAxis width={32} />
              <Tooltip />
              <Line
                dataKey={trend}
                stroke={trend === "Minutes" ? "#268763" : "#9773c5"}
                strokeWidth={3}
              />
            </LineChart>
          </ResponsiveContainer>
          <p>
            Attendance ·{" "}
            {valid.length
              ? pct(
                  valid.filter(
                    (r) =>
                      r.status === "Present" ||
                      (p.countLate && r.status === "Late"),
                  ).length,
                  valid.length,
                ) + "%"
              : "No data"}{" "}
            · {valid.length} counted
          </p>
          {abs.map((c) => (
            <p key={c.id} className="red">
              {c.title} ({c.code}) reached your absence threshold.
            </p>
          ))}
        </section>
      </div>
      <section>
        <div className="line">
          <div className="grow">
            <h2>Status breakdown</h2>
            {statusCounts.map((x) => (
              <p key={x.name}>
                <span style={{ color: x.fill }}>●</span> {x.name} · {x.value}
              </p>
            ))}
          </div>
          <PieChart width={210} height={145}>
            <Pie
              data={statusCounts}
              dataKey="value"
              innerRadius={35}
              outerRadius={65}
            />
            <Tooltip />
          </PieChart>
          <div className="grow">
            <h2>Submission consistency</h2>
            <p>
              {on.length + late.length
                ? pct(on.length, on.length + late.length) + "% on time"
                : "No dated submissions"}
            </p>
            <p>
              {ds.length - on.length - late.length} undated ·{" "}
              {ts.filter((t) => t.status === "Needs revision").length} need
              revision
            </p>
          </div>
        </div>
      </section>
      <section>
        <div className="line">
          <h2 className="grow">
            {type} · {data.length}
          </h2>
          {["PDF", "Excel", "CSV"].map((t) => (
            <button
              key={t}
              onClick={() =>
                import("./reports")
                  .then((m) =>
                    m.report(
                      type,
                      t,
                      fields,
                      type === "Attendance"
                        ? data.map((r) => ({
                            ...r,
                            subject: subjectName(classes, r.code),
                          }))
                        : data,
                      start,
                      end,
                    ),
                  )
                  .catch((e) => a.message(e.message))
              }
            >
              {t}
            </button>
          ))}
          <button onClick={() => window.print()}>Print</button>
        </div>
        <div className="scroll report-rows">
          <table>
            <thead>
              <tr>
                {fields.map((f) => (
                  <th key={f}>{f}</th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.id}>
                  {fields.map((f) => (
                    <td
                      data-label={f === "scoreStatus" ? "Score status" : f}
                      key={f}
                    >
                      {f === "subject"
                        ? subjectName(classes, r.code) || "—"
                        : String(r[f] ?? "—")}
                    </td>
                  ))}
                  <td>
                    <button onClick={() => a.open(r.kind, r)}>Edit</button>
                    {r.kind === "attendance" && (
                      <button onClick={() => a.remove(r)}>Delete</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

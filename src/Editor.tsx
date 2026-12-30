import { useEffect, useState } from "react";
import {
  useApp,
  days,
  statuses,
  categories,
  templates,
  names,
  init,
  id,
  done,
  meetings,
  day,
  shift,
  type Row,
} from "./model";
import { cloud, upload, bucket } from "./cloud";
import { Button } from "./components/ui/button";
const fields: Record<string, string[]> = {
  profile: [
    "name|Preferred name*",
    "school|School",
    "college|College",
    "program|Program",
    "year|Year level|number",
    "section|Section",
    "tz|Time zone*",
    "avatar|Profile image URL|url",
  ],
  term: [
    "title|Semester and academic year*",
    "start|Starts*|date",
    "end|Ends*|date",
  ],
  class: [
    "code|Class code*",
    "title|Subject name*",
    "type|Component|Lecture,Lab",
    "group|Group code (optional)",
    "units|Units*|number",
    "color|Subject color|color",
    "instructor|Instructor",
    "room|Room",
    "start|Starts*|time",
    "end|Ends*|time",
    "notes|Notes|area",
  ],
  task: [
    "title|Task title*",
    "code|Subject*|classes",
    "type|Category*|categories",
    "assigned|Assigned*|date",
    "due|Deadline or exam time|datetime-local",
    "priority|Priority|High,Normal,Low",
    "minutes|Work estimate (min)*|number",
    "status|Work status|statuses",
    "platform|Platform or room",
    "link|Instructions or repository|url",
    "notes|Details, exam coverage or meeting notes|area",
    "team|Members, roles and deadlines|area",
    "feedback|Instructor feedback|area",
    "scoreStatus|Score (optional)|Not released,Awaiting,Released,Not applicable",
  ],
  event: [
    "title|Event title*",
    "type|Type|Personal,Meeting,Makeup,Holiday,Cancellation,Reminder",
    "date|Date*|date",
    "code|Related class|classes",
    "start|Starts*|time",
    "end|Ends*|time",
    "room|Room",
  ],
  attendance: [
    "code|Subject*|classes",
    "date|Class date*|date",
    "status|Status|Present,Late,Absent,Excused,Cancelled,Unrecorded",
    "notes|Notes|area",
  ],
  session: [
    "title|Session title*",
    "task|Related task|tasks",
    "code|Subject|classes",
    "date|Date*|date",
    "start|Starts*|time",
    "end|Ends*|time",
  ],
  log: [
    "title|Activity*",
    "task|Related task|tasks",
    "code|Subject|classes",
    "date|Date*|date",
    "minutes|Minutes*|number",
  ],
  goal: [
    "title|Goal*",
    "type|Measure|Tasks,Study minutes,Study days",
    "target|Target*|number",
    "start|From*|date",
    "end|Until*|date",
  ],
  resource: [
    "title|Title*",
    "type|Type|Note,File,Link,Proof",
    "code|Subject|classes",
    "task|Related task|tasks",
    "link|Resource URL|url",
    "tags|Tags",
    "notes|Notes, Markdown or code|area",
    "pinned|Pin resource|check",
  ],
  proof: [
    "title|Title*",
    "link|Submission URL|url",
    "notes|Feedback or notes|area",
  ],
  course: [
    "code|Code*",
    "title|Subject title*",
    "units|Units*|number",
    "year|Year*|number",
    "period|Semester",
    "prereq|Prerequisites",
    "status|Status|Planned,Enrolled,Passed,Incomplete,Retake,Credited,Dropped",
  ],
  prefs: [
    "theme|Theme|System,Light,Dark",
    "accent|Accent|color",
    "week|Week starts|Monday,Sunday",
    "format|Time format|12h,24h",
    "compact|Compact layout|check",
    "goal|Daily study goal (min)*|number",
    "from|Study from*|time",
    "to|Study until*|time",
    "breakStart|Break starts*|time",
    "breakEnd|Break ends*|time",
    "limit|Max planned min per day*|number",
    "focus|Focus minutes*|number",
    "short|Break minutes*|number",
    "long|Long break minutes*|number",
    "rounds|Rounds before long break*|number",
    "threshold|Absence warning*|number",
    "countLate|Count late as present|check",
    "excludeExcused|Exclude excused|check",
    "sound|Timer chime|check",
  ],
  reminders: [
    "dailyMail|Email me a planner link via Brevo when reminders are due (once daily, after setup)|check",
    "classes|Classes|check",
    "classLead|Class lead (min)*|number",
    "deadlines|Deadlines|check",
    "taskLead|Task lead (min)*|number",
    "urgentLead|Urgent lead (min)*|number",
    "examLead|Exam lead (min)*|number",
    "attend|Attendance prompts|check",
    "study|Study sessions|check",
    "studyLead|Study lead (min)*|number",
    "overdue|Overdue digest|check",
    "weekly|Sunday summary|check",
  ],
};
export function Editor({
  kind: k,
  item,
}: {
  kind: string;
  item: Partial<Row>;
}) {
  const a = useApp(),
    { db, rows, term, classes, tasks, today, now } = a;
  const [r, set] = useState<Row>(
      () => ({ id: id(), ...init(k, a), ...item }) as Row,
    ),
    [err, error] = useState(""),
    [busy, wait] = useState(false),
    [file, attach] = useState<File>();
  const [canMail, setCanMail] = useState(false);
  useEffect(() => {
    if (k !== "reminders" || !cloud) return;
    let active = true;
    cloud.rpc("can_use_reminder_mail").then(({ data }) => {
      if (active) setCanMail(data === true);
    });
    return () => {
      active = false;
    };
  }, [k]);
  const patch = (x: Partial<Row>) => set({ ...r, ...x });
  const profile = ["profile", "prefs", "reminders"].includes(k),
    isTask = k === "task";
  const extra = isTask
    ? [
        ...(done(r)
          ? ["finished|Submitted or finished at*|datetime-local"]
          : []),
        ...(r.scoreStatus === "Released"
          ? ["score|Received*|number", "max|Out of*|number"]
          : []),
        ...(!["Submitted", "Completed", "Cancelled"].includes(r.status)
          ? ["remind|Personal reminder|datetime-local"]
          : []),
      ]
    : [];
  const changes = (key: string, v: any) => {
    let x: Partial<Row> = { [key]: v };
    if (key === "status" && isTask && done({ ...r, status: v }) && !done(r))
      x.finished = now;
    if (key === "task") {
      let t = tasks.find((t) => t.id === v);
      if (t) Object.assign(x, { code: t.code, title: r.title || t.title });
    }
    patch(x);
  };
  const [advanced, expand] = useState(!!item.id);
  async function save() {
    const x: Row = { ...r, updated: now };
    if (r.avatar && !/^https:\/\//i.test(r.avatar))
      throw Error("Use an HTTPS image URL.");
    if (profile) {
      new Intl.DateTimeFormat("en", { timeZone: r.tz });
      if (r.from >= r.to || r.breakStart >= r.breakEnd)
        throw Error("Check your study and break hours.");
      const next = { ...db.profile };
      for (const f of fields[k]) {
        const key = f.split("|")[0];
        if (key === "dailyMail" && !canMail) continue;
        next[key] = r[key];
      }
      await a.commit({ ...db, profile: next });
      return;
    }
    if (r.start && r.end && r.start >= r.end)
      throw Error("End must follow start.");
    if (k === "term") {
      await a.commit({
        ...db,
        term: r.id,
        terms: [
          ...db.terms.filter((t) => t.id !== r.id),
          { id: r.id, start: r.start, end: r.end, title: r.title },
        ],
      });
      return;
    }
    if (k === "class") {
      r.code = r.code.trim().toUpperCase();
      x.code = r.code;
      if (!r.code || !r.days.length)
        throw Error("Enter a class code and meeting days.");
      if (classes.some((c) => c.id !== r.id && c.code === r.code))
        throw Error("Class code already exists.");
    }
    if (k === "attendance") {
      if (r.date > today) throw Error("Choose a past or current class date.");
      if (
        rows.some(
          (t) =>
            t.kind === k &&
            t.id !== r.id &&
            t.date === r.date &&
            t.code === r.code,
        )
      )
        throw Error("Edit the existing attendance entry instead.");
    }
    if (k === "event" && r.type === "Cancellation" && !r.code)
      throw Error("Select a class to cancel.");
    if (k === "event")
      x.cancel =
        r.type === "Cancellation"
          ? classes.find((c) => c.code === r.code)?.id
          : "";
    if (
      ["event", "session", "class"].includes(k) &&
      !["Cancellation", "Holiday", "Reminder"].includes(r.type)
    ) {
      const conflict =
        k === "class"
          ? classes.find(
              (c) =>
                c.id !== r.id &&
                c.days.some((n: number) => r.days.includes(n)) &&
                r.start < c.end &&
                r.end > c.start,
            )
          : meetings(rows, r.date, term).find(
              (c) => c.id !== r.id && r.start < c.end && r.end > c.start,
            );
      if (conflict && !confirm("Overlaps " + conflict.title + ". Save anyway?"))
        return false;
    }
    if (isTask) {
      if (r.task) delete x.task;
      if (r.scoreStatus !== "Released") {
        delete x.score;
        delete x.max;
      }
      if (r.due && r.due.slice(0, 10) < r.assigned)
        throw Error("Deadline precedes assignment.");
      if (done(r) && r.finished > now)
        throw Error("Submission cannot be in the future.");
      if (!done(r)) delete x.finished;
      if (r.steps.some((s: Row) => !s.title.trim()))
        throw Error("Name each checklist item.");
      x.history = [
        ...(item.history || []),
        {
          date: now,
          status: r.status,
          feedback: r.feedback,
          finished: x.finished,
          due: r.due,
        },
      ];
    }
    if (k === "resource" && r.type === "Link" && !r.link)
      throw Error("Enter a link.");
    for (const key of ["link", "avatar"])
      if (r[key] && !/^https?:\/\//i.test(r[key]))
        throw Error("Use an HTTP or HTTPS link.");
    if (k === "class" && item.code && item.code !== x.code) {
      await a.commit({
        ...db,
        rows: db.rows.map((t) =>
          t.id === x.id
            ? x
            : t.term === term.id && t.code === item.code
              ? { ...t, code: x.code }
              : t,
        ),
      });
      return;
    }
    if (file) {
      if (
        db.rows.some((t) => t.fileName === file.name) &&
        !confirm("A file with this name exists. Upload another copy?")
      )
        return false;
      let source = file;
      if (file.type.startsWith("image/") && file.size > 500000) {
        const compress = (await import("browser-image-compression")).default;
        source = await compress(file, {
          maxSizeMB: 0.48,
          maxWidthOrHeight: 2000,
          useWebWorker: false,
        });
      }
      const u = await upload(source, a.user);
      try {
        if (isTask)
          await a.put(x, {
            ...u,
            id: id(),
            kind: "resource",
            term: term.id,
            title: file.name,
            date: today,
            type: done(r) ? "Proof" : "File",
            task: r.id,
            code: r.code,
          });
        else await a.put({ ...x, ...u });
      } catch (e) {
        await cloud?.storage.from(bucket).remove([u.path]);
        throw e;
      }
    } else await a.put(x);
  }
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        wait(true);
        try {
          if ((await save()) !== false) a.close();
        } catch (e: any) {
          if (isTask) expand(true);
          error(e.message);
        } finally {
          wait(false);
        }
      }}
    >
      <h2>
        {profile ? "Edit" : item.id ? "Update" : "Add"} {names[k]}
      </h2>
      <div className="fields">
        {[...fields[k], ...extra].map((f) => {
          const [key, label, t = "text"] = f.split("|"),
            value = r[key] ?? "",
            required = label.endsWith("*");
          if (
            isTask &&
            !advanced &&
            ![
              "title",
              "code",
              "type",
              "due",
              "priority",
              "minutes",
              "status",
            ].includes(key)
          )
            return null;
          if (key === "dailyMail" && !canMail) return null;
          const props = {
            value,
            required,
            onChange: (e: any) =>
              changes(
                key,
                t === "number" && e.target.value !== ""
                  ? Number(e.target.value)
                  : e.target.value,
              ),
          };
          const opts =
            t === "classes"
              ? classes.map((c) => [c.code, c.code + " · " + c.title])
              : t === "tasks"
                ? tasks.map((c) => [c.id, c.title])
                : (t === "statuses" ? statuses : t.split(",")).map((c) => [
                    c,
                    c,
                  ]);
          return (
            <label key={key} className={t === "area" ? "full" : ""}>
              {label}
              {t === "check" ? (
                <input
                  type="checkbox"
                  checked={!!value}
                  onChange={(e) => changes(key, e.target.checked)}
                />
              ) : t === "area" ? (
                <textarea rows={3} {...props} />
              ) : t.includes(",") ||
                ["classes", "tasks", "statuses"].includes(t) ? (
                <select {...props}>
                  <option value="">Select…</option>
                  {opts.map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  {...props}
                  type={t === "categories" ? "text" : t}
                  list={t === "categories" ? "categories" : undefined}
                  min={key === "score" || key.endsWith("Lead") ? 0 : 1}
                  max={
                    t === "number"
                      ? key === "classLead" || key === "studyLead"
                        ? 1440
                        : 100000
                      : undefined
                  }
                  step={
                    ["score", "max", "units"].includes(key) ? "any" : undefined
                  }
                  readOnly={
                    !!item.id &&
                    k === "class" &&
                    key === "code" &&
                    term.archived
                  }
                />
              )}
            </label>
          );
        })}
      </div>
      <datalist id="categories">
        {categories.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </datalist>
      {k === "class" && (
        <div className="line">
          Meeting days{" "}
          {days.map((d, i) => (
            <button
              type="button"
              className={r.days.includes(i) ? "primary" : ""}
              key={d}
              onClick={() =>
                patch({
                  days: r.days.includes(i)
                    ? r.days.filter((n: number) => n !== i)
                    : [...r.days, i],
                })
              }
            >
              {d}
            </button>
          ))}
        </div>
      )}
      {isTask && (
        <button
          type="button"
          aria-expanded={advanced}
          onClick={() => expand(!advanced)}
        >
          {advanced ? "Hide details" : "More details, checklist & files"}
        </button>
      )}
      {isTask && advanced && (
        <>
          <h3>Checklist · topics or milestones</h3>
          <div className="line">
            Add template{" "}
            {Object.entries(templates).map(([n, l]) => (
              <button
                key={n}
                type="button"
                onClick={() =>
                  patch({
                    steps: [
                      ...r.steps,
                      ...l.map((title) => ({ title, weight: 1 })),
                    ],
                  })
                }
              >
                {n}
              </button>
            ))}
          </div>
          {r.steps.map((s: Row, i: number) => {
            const edit = (v: any) =>
              patch({
                steps: r.steps.map((x: Row, j: number) =>
                  i === j ? { ...x, ...v } : x,
                ),
              });
            return (
              <div key={i} className="line">
                <input
                  type="checkbox"
                  aria-label="Done"
                  checked={!!s.done}
                  onChange={(e) => edit({ done: e.target.checked })}
                />
                <input
                  placeholder="Milestone or topic"
                  className="grow"
                  required
                  value={s.title}
                  onChange={(e) => edit({ title: e.target.value })}
                />
                <label>
                  Weight
                  <input
                    style={{ width: 70 }}
                    type="number"
                    min="1"
                    required
                    value={s.weight ?? 1}
                    onChange={(e) => edit({ weight: e.target.value })}
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    patch({
                      steps: r.steps.filter((_: any, j: number) => i !== j),
                    })
                  }
                >
                  Remove
                </button>
              </div>
            );
          })}
          <button
            type="button"
            onClick={() =>
              patch({ steps: [...r.steps, { title: "", weight: 1 }] })
            }
          >
            + Add step
          </button>
          <details>
            <summary>Status history</summary>
            {r.history?.map((h: Row, i: number) => (
              <p key={i}>
                {h.date} · {h.status} {h.feedback} {h.finished}
              </p>
            ))}
          </details>
        </>
      )}
      {((isTask && advanced) || k === "resource" || k === "proof") &&
        !r.path && (
          <label>
            Attach a file · private cloud only, 5 MB max
            <input
              type="file"
              disabled={!cloud}
              accept=".png,.jpg,.jpeg,.pdf,.webp,.docx,.pptx,.txt,.xlsx"
              onChange={(e) => attach(e.target.files?.[0])}
            />
          </label>
        )}
      <footer>
        {err && <span role="alert">{err}</span>}
        <button type="button" onClick={a.close}>
          Cancel
        </button>
        <Button disabled={busy}>Save changes</Button>
      </footer>
    </form>
  );
}

import { usePlannerState } from "./usePlannerState";
import { upcomingExams, countdown, isExam } from "./planner";
import {
  AttendanceCheck,
  AttendanceSubject,
  AttendanceWeek,
} from "./Attendance";

import {
  CalendarDays,
  Clock3,
  ListChecks,
  NotebookPen,
  Bell,
  Timer,
  BookOpen,
  CheckCheck,
  ArrowUpRight,
} from "lucide-react";
import { useState, lazy, Suspense } from "react";
import {
  useApp,
  id,
  alerts,
  done,
  overdue,
  priority,
  meetings,
  day,
  days,
  shift,
  fmt,
  pct,
  group,
  type Row,
} from "./model";
import { Bar, TaskLine } from "./Tasks";
import { download, link } from "./cloud";
import { widgets } from "./data";
export const groupList = (classes: Row[]) =>
  Array.from(new Set(classes.map(group))).map((code) =>
    classes.filter((c) => group(c) === code),
  );
const tileIcons: Record<string, typeof Bell> = {
  "Next class": Clock3,
  Priorities: ListChecks,
  Schedule: CalendarDays,
  "Recent work": CheckCheck,
  "Study time": Timer,
  Semester: BookOpen,
  Reminders: Bell,
};
function TileTitle({ name }: { name: string }) {
  const Icon = tileIcons[name] || NotebookPen;
  return (
    <h2>
      <Icon size={18} />
      {name}
    </h2>
  );
}
export function Today() {
  const a = useApp(),
    { today, now, p, rows, term, open, tasks, go } = a;
  const week = shift(
    today,
    -((day(today) + (p.week === "Monday" ? 6 : 0)) % 7),
  );
  const weekly = tasks.filter(
      (t) =>
        t.status !== "Cancelled" && t.due >= week && t.due < shift(week, 7),
    ),
    complete = weekly.filter(done).length;
  const schedule = meetings(rows, today, term),
    upcoming = schedule.find(
      (e) => e.kind === "class" && e.end > now.slice(11),
    );
  const until = upcoming
    ? Math.ceil(
        (Date.parse(today + "T" + upcoming.start + "Z") -
          Date.parse(now + "Z")) /
          60000,
      )
    : 0;
  const elapsed = Math.max(
    0,
    Math.min(
      100,
      pct(
        Date.parse(today) - Date.parse(term.start),
        Date.parse(term.end) - Date.parse(term.start),
      ),
    ),
  );
  const study = rows
    .filter((r) => r.kind === "log" && r.date === today)
    .reduce((s, r) => s + r.minutes, 0);
  const todo = tasks
    .filter((t) => !done(t) && t.status !== "Cancelled")
    .sort((a, b) => priority(b, now) - priority(a, now));
  const nextExam = upcomingExams(todo, now)[0];
  const agenda = [
    ...schedule,
    ...todo
      .filter((t) => t.due?.startsWith(today))
      .map((t) => ({ ...t, start: t.due.slice(11, 16) || "23:59" }) as Row),
  ].sort((a, b) => a.start.localeCompare(b.start));
  const panels: Record<string, React.ReactNode> = {
    "Weekly progress": (
      <div className="hero">
        <div>
          <small>
            THIS WEEK · {fmt(week)} – {fmt(shift(week, 6))}
          </small>
          <h2>
            {weekly.length
              ? complete + " of " + weekly.length + " tasks done"
              : "No deadlines this week"}
          </h2>
          {weekly.length > 0 && <Bar value={pct(complete, weekly.length)} />}
          <p>
            {todo.filter((t) => overdue(t, now)).length} overdue ·{" "}
            {todo.filter((t) => t.due?.startsWith(today)).length} due today ·{" "}
            Exams & quizzes ·{" "}
            {todo.filter((t) => /exam|quiz/i.test(t.type)).length}
          </p>
        </div>
        <img src="/campus.svg" alt="" />
      </div>
    ),
    "Next class": (
      <>
        {upcoming ? (
          <>
            {a.tag(upcoming.code)}
            <h3>{a.classes.find((c) => c.code === upcoming.code)?.title}</h3>
            <div>
              {a.time(upcoming.start)} – {a.time(upcoming.end)}
              {upcoming.room && " · " + upcoming.room}
            </div>
            <small>
              {until <= 0
                ? "In class"
                : until < 60
                  ? "Starts in " + until + " min"
                  : "Starts in " +
                    Math.floor(until / 60) +
                    "h " +
                    (until % 60) +
                    "m"}
            </small>
          </>
        ) : (
          <p>No more classes today.</p>
        )}
        <button className="textlink" onClick={() => go("Calendar")}>
          View timetable →
        </button>
      </>
    ),
    Priorities: (
      <>
        {todo.slice(0, 5).map((t) => (
          <TaskLine key={t.id} t={t} />
        ))}
        {!todo.length && <p>You're all caught up.</p>}
        <button className="textlink" onClick={() => go("Tasks")}>
          All requirements →
        </button>
      </>
    ),
    Schedule: (
      <>
        {agenda.map((r) => (
          <div className="entry" key={r.id}>
            {r.kind === "task" ? (
              <>
                <small>{a.time(r.start)}</small>
                <button
                  className="plain grow"
                  onClick={() =>
                    isExam(r)
                      ? open("exam", { examId: r.id })
                      : open(
                          "task",
                          tasks.find((t) => t.id === r.id),
                        )
                  }
                >
                  {r.title}
                  <p>
                    {isExam(r) ? "Exam" : "Due"} · {r.code} {r.platform}
                  </p>
                </button>
              </>
            ) : r.kind === "class" ? (
              <>
                <AttendanceSubject meeting={r} />
                <AttendanceCheck meeting={r} date={today} compact />
              </>
            ) : (
              <>
                <small>{a.time(r.start)}</small>
                {r.title}
                <span className="grow">{r.room}</span>
              </>
            )}
          </div>
        ))}
        {!agenda.length && <p>No classes or deadlines today.</p>}
      </>
    ),
    "Recent work": (
      <>
        {tasks
          .filter(done)
          .sort((x, y) => y.finished.localeCompare(x.finished))
          .slice(0, 4)
          .map((t) => (
            <TaskLine key={t.id} t={t} />
          ))}
        {!tasks.some(done) && <p>Submitted work appears here.</p>}
      </>
    ),
    "Study time": (
      <>
        <h3>
          {study} / {p.goal} min today
        </h3>
        <Bar value={pct(study, p.goal)} />
        <button className="textlink" onClick={() => go("Study")}>
          Start a session →
        </button>
      </>
    ),
    Semester: (
      <>
        <p>
          {term.title} · {a.classes.length} classes ·{" "}
          {a.classes.reduce((s, t) => s + t.units, 0)} units
        </p>
        <Bar value={elapsed} />
        <p>
          {elapsed}% elapsed ·{" "}
          {Math.max(0, (Date.parse(term.end) - Date.parse(today)) / 86400000)}{" "}
          days remaining
        </p>
      </>
    ),
    Reminders: (
      <>
        {alerts(a.db, now)
          .filter((x) => !p.read.includes(x.key))
          .slice(0, 4)
          .map((x) => (
            <p key={x.key}>{x.text}</p>
          ))}
        <button className="textlink" onClick={() => open("inbox")}>
          Open inbox →
        </button>
      </>
    ),
  };
  return (
    <>
      <div className="overview">
        {[
          {
            title: "Subjects",
            value: groupList(a.classes).length,
            Icon: BookOpen,
            to: "Subjects",
          },
          {
            title: "Classes today",
            value: schedule.filter((x) => x.kind === "class").length,
            Icon: CalendarDays,
            to: "Calendar",
          },
          {
            title: "Open tasks",
            value: todo.length,
            Icon: ListChecks,
            to: "Tasks",
          },
          {
            title: "Study today",
            value: study + " min",
            Icon: Timer,
            to: "Study",
          },
        ].map(({ title, value, Icon, to }) => (
          <button key={title} onClick={() => go(to)}>
            <span>
              <Icon size={21} />
            </span>
            <div>
              <small>{title}</small>
              <strong>{value}</strong>
            </div>
            <ArrowUpRight size={15} />
          </button>
        ))}
      </div>
      {todo.some((t) => overdue(t, now) || t.due?.startsWith(today)) && (
        <div className="due-strip">
          <strong>Needs attention</strong>
          {todo
            .filter((t) => overdue(t, now) || t.due?.startsWith(today))
            .slice(0, 3)
            .map((t) => (
              <button key={t.id} onClick={() => open("task", t)}>
                <span>{t.title}</span>
                <small className={overdue(t, now) ? "red" : ""}>
                  {overdue(t, now)
                    ? "Overdue"
                    : "Today · " + a.time(t.due.slice(11, 16))}
                </small>
              </button>
            ))}
        </div>
      )}
      {nextExam && (
        <section className="exam-count">
          <div className="grow">
            <small>NEXT EXAM · {nextExam.code}</small>
            <h2>{nextExam.title}</h2>
            <span>
              {fmt(nextExam.due)} · {a.time(nextExam.due.slice(11))}{" "}
              {nextExam.platform}
            </span>
          </div>
          <div>
            <small>Starts in</small>
            <strong>{countdown(nextExam.due, now)}</strong>
          </div>
          <button onClick={() => go("Study")}>Plan review</button>
        </section>
      )}
      <div className="dash">
        {(p.widgets as string[]).map((n) => (
          <section
            key={n}
            data-widget={n}
            className={
              n === "Weekly progress"
                ? "banner"
                : p.wide?.includes(n)
                  ? "full"
                  : ""
            }
          >
            {n !== "Weekly progress" && (
              <TileTitle name={n === "Schedule" ? "Daily agenda" : n} />
            )}
            {panels[n]}
          </section>
        ))}
      </div>
    </>
  );
}
export function Widgets() {
  const { p, patch } = useApp(),
    list: string[] = p.widgets;
  return (
    <>
      <h2>Customize Today</h2>
      {[...list, ...widgets.filter((w) => !list.includes(w))].map((n, i) => (
        <div key={n} className="entry">
          <input
            type="checkbox"
            checked={list.includes(n)}
            onChange={() =>
              patch({
                widgets: list.includes(n)
                  ? list.filter((s) => s !== n)
                  : [...list, n],
              })
            }
          />
          <b className="grow">{n}</b>
          {list.includes(n) && (
            <>
              <button
                onClick={() =>
                  patch({
                    wide: p.wide?.includes(n)
                      ? p.wide.filter((x: string) => x !== n)
                      : [...(p.wide || []), n],
                  })
                }
              >
                Toggle width
              </button>
              <button
                disabled={!i}
                onClick={() => {
                  let next = [...list];
                  next.splice(i, 1);
                  next.splice(i - 1, 0, n);
                  patch({ widgets: next });
                }}
              >
                ↑ Move up
              </button>
            </>
          )}
        </div>
      ))}
      <button onClick={() => patch({ widgets, wide: [] })}>
        Restore defaults
      </button>
    </>
  );
}
function WeeklyMeetings({ components }: { components: Row[] }) {
  const a = useApp();
  const order = (day: number) => (day + (a.p.week === "Monday" ? 6 : 0)) % 7;
  const slots = components
    .flatMap(
      (component) =>
        component.days.map((day: number) => ({ day, component })) as {
          day: number;
          component: Row;
        }[],
    )
    .sort(
      (a, b) =>
        order(a.day) - order(b.day) ||
        a.component.start.localeCompare(b.component.start),
    );
  const count = new Set(slots.map((s) => s.day)).size;
  return (
    <div className="week-slots">
      <strong>
        {count} {count === 1 ? "day" : "days"} · {slots.length}{" "}
        {slots.length === 1 ? "meeting" : "meetings"} per week
      </strong>
      {slots.map(({ day, component: t }) => (
        <div className="meeting-slot" key={t.id + "-" + day}>
          <b style={{ backgroundColor: t.color || "#dff4e4" }}>{days[day]}</b>
          <div>
            <span>
              {a.time(t.start)} – {a.time(t.end)}
            </span>
            <div>
              {t.type}
              {t.room && " · " + t.room}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
export function Subjects() {
  const a = useApp(),
    { classes, selected, select, rows, tasks, open, go } = a;
  const [query, search] = usePlannerState("subject-query", "");
  const [folded, fold] = useState<string[]>(() =>
    groupList(classes).map((g) => g[0].id),
  );
  const [opened, setOpened] = useState("");
  const choose = (code: string) => {
    setOpened(code);
    select(code);
    if (matchMedia("(max-width: 800px)").matches)
      requestAnimationFrame(() =>
        document.querySelector<HTMLButtonElement>(".directory-return")?.focus(),
      );
  };
  const groups = groupList(classes),
    visible = groups.filter((g) =>
      g.some((t) =>
        [t.title, t.code, t.instructor, t.room]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase().trim()),
      ),
    ),
    c = visible.flat().find((t) => t.code === selected) ?? visible[0]?.[0],
    courses = rows.filter((r) => r.kind === "course"),
    units = (arr: Row[]) => arr.reduce((n, x) => n + x.units, 0);
  return (
    <>
      <div className="toolbar">
        <b className="grow">
          {groups.length} subjects · {classes.length} classes · {units(classes)}{" "}
          units
        </b>
        <button onClick={() => open("scan")}>Import enrollment</button>
        <button onClick={() => open("course")}>+ Curriculum entry</button>
      </div>
      <div
        className={
          "split subject-browser" +
          (opened && opened === c?.code ? " class-open" : "")
        }
      >
        <section>
          <h2 id="subject-directory">Subject directory</h2>
          <input
            className="directory-search"
            type="search"
            placeholder="Search subjects, rooms or instructors"
            aria-label="Search subjects"
            value={query}
            onChange={(e) => {
              setOpened("");
              search(e.target.value);
            }}
          />
          {groups.length > 0 && (
            <div className="between">
              <small>
                {visible.length} of {groups.length} subjects
              </small>
              <button
                onClick={() =>
                  fold(folded.length ? [] : groups.map((g) => g[0].id))
                }
              >
                {folded.length ? "Expand all" : "Collapse all"}
              </button>
            </div>
          )}
          {!visible.length && query && (
            <p>
              No subjects match.{" "}
              <button onClick={() => search("")}>Clear search</button>
            </p>
          )}
          {visible.map((g) => (
            <div key={g[0].code} className="entry">
              <div className="grow">
                <button className="plain" onClick={() => choose(g[0].code)}>
                  {g[0].title}
                </button>
                <p>
                  {g.map((t) => t.type).join(" + ")} · {units(g)} units
                </p>
                <button
                  className="textlink"
                  aria-expanded={!folded.includes(g[0].id)}
                  onClick={() =>
                    fold(
                      folded.includes(g[0].id)
                        ? folded.filter((x) => x !== g[0].id)
                        : [...folded, g[0].id],
                    )
                  }
                >
                  {folded.includes(g[0].id)
                    ? "Show schedule ▾"
                    : "Hide schedule ▴"}
                </button>
                {!folded.includes(g[0].id) && <WeeklyMeetings components={g} />}
              </div>
              {g.map((t) => (
                <button
                  className={"chip " + (c?.code === t.code ? "chosen" : "")}
                  key={t.id}
                  onClick={() => choose(t.code)}
                >
                  {a.tag(t.code)}
                </button>
              ))}
            </div>
          ))}
          {!classes.length && (
            <p>Add a class or import your enrollment form.</p>
          )}
        </section>
        <section id="class-details">
          <button
            className="directory-return"
            onClick={() => {
              setOpened("");
              requestAnimationFrame(() =>
                document
                  .querySelector<HTMLButtonElement>(
                    ".subject-browser .chip.chosen",
                  )
                  ?.focus(),
              );
            }}
          >
            ← Subject directory
          </button>
          {c ? (
            <>
              <div className="between">
                {a.tag(c.code)}
                <button onClick={() => open("class", c)}>Edit class</button>
              </div>
              <h2>{c.title}</h2>
              <p>
                {c.type} · {c.units} units · {c.instructor}
              </p>
              <p>
                {c.days.map((n: number) => days[n]).join(" & ")} ·{" "}
                {a.time(c.start)} – {a.time(c.end)} {c.room}
              </p>
              <p>{c.notes}</p>
              <h3>Full subject schedule</h3>
              <WeeklyMeetings
                components={classes.filter((t) => group(t) === group(c))}
              />
              <h3>
                {c.code} · {c.type}
              </h3>
              <div className="line">
                <button onClick={() => open("attendance", { code: c.code })}>
                  Record attendance
                </button>
                <button onClick={() => go("Resources", c.code)}>
                  Resources
                </button>
              </div>
              <h3>Requirements</h3>
              {tasks
                .filter((t) => t.code === c.code)
                .map((t) => (
                  <TaskLine key={t.id} t={t} />
                ))}
              <button className="textlink" onClick={() => go("Tasks", c.code)}>
                All tasks & exams →
              </button>
              <AttendanceWeek
                start={a.term.start}
                end={a.term.end}
                codes={classes
                  .filter((t) => group(t) === group(c))
                  .map((t) => t.code)}
              />
              <h3>Attendance history</h3>
              {rows
                .filter((t) => t.kind === "attendance" && t.code === c.code)
                .map((r) => (
                  <button key={r.id} onClick={() => open("attendance", r)}>
                    {r.date} · {r.status}
                  </button>
                ))}
              <hr />
              <button onClick={() => a.remove(c)}>Remove class</button>
            </>
          ) : (
            <p>Select a matching subject to see its schedule.</p>
          )}
        </section>
      </div>
      <section>
        <h2>Curriculum · across semesters</h2>
        <p>
          {units(
            courses.filter((t) => ["Passed", "Credited"].includes(t.status)),
          )}{" "}
          earned / {units(courses)} listed units · Only confirmed passes and
          credits count.
        </p>
        {courses.map((r) => (
          <div className="entry" key={r.id}>
            <button className="plain grow" onClick={() => open("course", r)}>
              Year {r.year} · {r.period} · {r.code} {r.title}
            </button>
            <span>
              {r.prereq} · {r.units} units · {r.status}
            </span>
            <button onClick={() => a.remove(r)}>Delete</button>
          </div>
        ))}
      </section>
    </>
  );
}
const NoteBody = lazy(() => import("./NoteBody"));
function ResourceNote({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <details onToggle={(e) => setExpanded(e.currentTarget.open)}>
      <summary>Read note</summary>
      {expanded && (
        <Suspense fallback={<p>Opening note…</p>}>
          <NoteBody text={text} />
        </Suspense>
      )}
    </details>
  );
}
export function Resources() {
  const a = useApp(),
    [q, Q] = usePlannerState("resource-query", ""),
    [type, T] = usePlannerState("resource-type", "All");
  const list = a.rows
    .filter(
      (r) =>
        r.kind === "resource" &&
        (!a.selected || a.selected === r.code) &&
        (type === "All" || type === r.type) &&
        [
          r.title,
          r.notes,
          r.tags,
          r.code,
          a.classes.find((c) => c.code === r.code)?.title,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));
  return (
    <>
      <div className="toolbar">
        <input
          type="search"
          aria-label="Search resources"
          placeholder="Search notes, files and tags"
          value={q}
          onChange={(e) => Q(e.target.value)}
        />
        <select
          aria-label="Resource subject"
          value={a.selected}
          onChange={(e) => a.select(e.target.value)}
        >
          <option value="">All subjects</option>
          {a.classes.map((c) => (
            <option key={c.id} value={c.code}>
              {c.code} · {c.title}
            </option>
          ))}
        </select>
        {["All", "Note", "File", "Link", "Proof"].map((t) => (
          <button
            className={t === type ? "active" : ""}
            key={t}
            onClick={() => T(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <section>
        <h2>
          {list.length} {list.length === 1 ? "resource" : "resources"}
        </h2>
        {!list.length && (q || type !== "All" || a.selected) && (
          <button
            onClick={() => {
              Q("");
              T("All");
              a.select("");
            }}
          >
            Clear filters
          </button>
        )}
        <p>
          {(a.db.rows.reduce((n, r) => n + (r.size || 0), 0) / 1048576).toFixed(
            2,
          )}{" "}
          MB in recorded attachments · Use links for large files.
        </p>
        {list.map((r) => (
          <div key={r.id} className="entry">
            {a.tag(r.code)}
            <div className="grow">
              <button className="plain" onClick={() => a.open("resource", r)}>
                {r.pinned ? "★ " : ""}
                {r.title}
              </button>
              <p>
                {r.type} · {fmt(r.date)} {r.tags}
              </p>
              {r.notes && <ResourceNote text={r.notes} />}
            </div>
            {a.tasks.some((t) => t.id === r.task) && (
              <button
                onClick={() =>
                  a.open(
                    "task",
                    a.tasks.find((t) => t.id === r.task),
                  )
                }
              >
                Linked task
              </button>
            )}
            {link(r.link) && (
              <a target="_blank" rel="noreferrer" href={link(r.link)}>
                Open ↗
              </a>
            )}
            {r.path && (
              <button
                onClick={() =>
                  download(r.path, r.fileName).catch((e) =>
                    a.message(e.message),
                  )
                }
              >
                Download
              </button>
            )}
            <button onClick={() => a.remove(r)}>Delete</button>
          </div>
        ))}
      </section>
    </>
  );
}

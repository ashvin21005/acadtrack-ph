import { ReviewPlanner } from "./ReviewPlanner";
import { examBlocks } from "./planner";
import { useState, useEffect } from "react";
import { useApp, plan, id, shift, done, type Row } from "./model";
import { Bar } from "./Tasks";
export function Study() {
  const a = useApp(),
    { rows, today, tasks, p, term, open } = a,
    key = "focus:" + a.user + term.id;
  const [preview, P] = useState<ReturnType<typeof plan>>(),
    [timer, T] = useState(
      () =>
        JSON.parse(localStorage.getItem(key) || "null") || {
          seconds: p.focus * 60,
          task: "",
          round: 0,
        },
    ),
    [ms, M] = useState(Date.now);
  const left = timer.until
    ? Math.max(0, Math.ceil((timer.until - ms) / 1000))
    : timer.seconds;
  const logs = rows.filter((r) => r.kind === "log"),
    sum = (l: Row[]) => l.reduce((s, r) => s + r.minutes, 0);
  const task = tasks.find((t) => t.id === timer.task);
  function set(v: any) {
    const next = { ...timer, ...v };
    T(next);
    localStorage.setItem(key, JSON.stringify(next));
    M(Date.now());
  }
  useEffect(() => {
    const t = setInterval(() => M(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (left === 0 && timer.until && p.sound) {
      const c = new AudioContext(),
        o = c.createOscillator();
      o.connect(c.destination);
      o.start();
      o.stop(c.currentTime + 0.25);
      o.onended = () => c.close();
    }
  }, [left]);
  function reset() {
    set({ until: 0, seconds: p.focus * 60, rest: false });
  }
  async function record() {
    const round = timer.round + 1;
    await a.put({
      kind: "log",
      term: term.id,
      id: id(),
      task: timer.task,
      title: task?.title || "Focus",
      minutes: p.focus,
      date: today,
      code: task?.code,
    });
    set({
      rest: true,
      seconds: (round % p.rounds ? p.short : p.long) * 60,
      until: 0,
      round,
    });
  }
  const dates = new Set(logs.map((l) => l.date));
  let streak = 0;
  while (dates.has(shift(today, -streak))) streak++;
  return (
    <>
      <div className="toolbar">
        <button
          className="primary"
          onClick={() =>
            P(plan([...rows, ...examBlocks(rows)], term, p, a.now))
          }
        >
          Suggest next 7 days
        </button>
        <button onClick={() => open("log")}>Log time</button>
        <button onClick={() => open("goal")}>Add goal</button>
        <button onClick={() => open("prefs")}>Study hours</button>
      </div>

      {preview && (
        <section>
          <h2>Suggested sessions</h2>
          <p>
            Based on current priorities, breaks and existing meetings. Overdue
            tasks get catch-up time.{" "}
            {preview.missing
              ? "Workload warning · " +
                preview.missing +
                " minutes cannot fit before deadlines or within this week."
              : "All estimated work fits this week."}
          </p>
          {preview.list.map((r) => (
            <div key={r.id}>
              {r.date} · {r.start} – {r.end} · {r.title}
            </div>
          ))}
          <button
            disabled={!preview.list.length}
            onClick={() =>
              a
                .put(...preview.list)
                .then(() => P(undefined))
                .catch(() => {})
            }
          >
            Accept schedule
          </button>
          <button onClick={() => P(undefined)}>Discard</button>
        </section>
      )}
      <div className="split study-layout">
        <section className="timer">
          <div className="between">
            <h2>
              {timer.rest ? "Break" : "Focus"} · {timer.round} done
            </h2>
            <button
              onClick={(e) =>
                document.fullscreenElement
                  ? document.exitFullscreen()
                  : e.currentTarget.closest("section")?.requestFullscreen()
              }
            >
              Full screen
            </button>
          </div>
          <select
            aria-label="Focus task"
            value={timer.task}
            disabled={!!timer.until}
            onChange={(e) => set({ task: e.target.value })}
          >
            <option value="">Independent study</option>
            {tasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
          <div className="dial">
            {String(Math.floor(left / 60)).padStart(2, "0")}:
            {String(left % 60).padStart(2, "0")}
          </div>
          {left ? (
            <button
              className="primary"
              onClick={() =>
                timer.until
                  ? set({ seconds: left, until: 0 })
                  : set({ until: Date.now() + left * 1000 })
              }
            >
              {timer.until ? "Pause" : "Start / resume"}
            </button>
          ) : (
            !timer.rest && (
              <button
                className="primary"
                onClick={() => record().catch(() => {})}
              >
                Log session & break
              </button>
            )
          )}{" "}
          <button onClick={reset}>{timer.rest ? "Skip break" : "Reset"}</button>
        </section>
        <div className="agenda-stack">
          {!preview && <ReviewPlanner />}
          <section>
            <h2>Planned sessions</h2>
            {!rows.some((r) => r.kind === "session") && (
              <p>
                No sessions planned. Select “Suggest next 7 days” to build a
                schedule.
              </p>
            )}
            {rows
              .filter((r) => r.kind === "session")
              .sort((a, b) =>
                (a.date + a.start).localeCompare(b.date + b.start),
              )
              .map((r) => (
                <div className="entry" key={r.id}>
                  <button
                    className="plain grow"
                    onClick={() => open("session", r)}
                  >
                    {r.title}
                    <p>
                      {r.date} · {r.start} – {r.end}
                    </p>
                  </button>
                  <button
                    disabled={!!timer.until}
                    onClick={() => {
                      set({ task: r.task || "" });
                      document.querySelector(".timer")?.scrollIntoView();
                    }}
                  >
                    Select
                  </button>
                  <button onClick={() => a.remove(r)}>Remove</button>
                </div>
              ))}
            <h3>Personal goals</h3>
            {rows
              .filter((r) => r.kind === "goal")
              .map((r) => {
                const l = logs.filter(
                  (x) => x.date >= r.start && x.date <= r.end,
                );
                const n =
                  r.type === "Tasks"
                    ? tasks.filter(
                        (t) =>
                          done(t) &&
                          t.finished >= r.start &&
                          t.finished < shift(r.end, 1),
                      ).length
                    : r.type === "Study days"
                      ? new Set(l.map((x) => x.date)).size
                      : sum(l);
                return (
                  <div key={r.id}>
                    <button className="plain" onClick={() => open("goal", r)}>
                      {r.title} · {n}/{r.target}
                    </button>
                    <button onClick={() => a.remove(r)}>Delete</button>
                    <Bar value={(100 * n) / r.target} />
                  </div>
                );
              })}
            <h3>Last 12 weeks · {streak} day streak</h3>
            <div className="heat">
              {Array.from({ length: 84 }, (_, i) => {
                const d = shift(today, i - 83),
                  n = sum(logs.filter((l) => l.date === d));
                return (
                  <button
                    key={d}
                    title={d + " · " + n + " min"}
                    style={{
                      background: n
                        ? "rgba(22,145,91," + Math.min(1, 0.3 + n / 120) + ")"
                        : "var(--soft)",
                    }}
                    onClick={() =>
                      a.message(
                        d +
                          " · " +
                          n +
                          " min " +
                          logs
                            .filter((l) => l.date === d)
                            .map((l) => l.title)
                            .join(", "),
                      )
                    }
                  />
                );
              })}
            </div>
          </section>
        </div>
      </div>
      <section>
        <h2>Study log · {sum(logs)} min</h2>
        {logs.map((r) => (
          <div key={r.id} className="entry">
            <button className="plain grow" onClick={() => open("log", r)}>
              {r.date} · {r.title} · {r.minutes} min
            </button>
            <button onClick={() => a.remove(r)}>Delete</button>
          </div>
        ))}
      </section>
    </>
  );
}

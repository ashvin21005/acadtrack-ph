import { useState } from "react";
import { useApp, fmt } from "./model";
import { reviewPlan, upcomingExams } from "./planner";
export function ReviewPlanner() {
  const a = useApp();
  const exams = upcomingExams(a.tasks, a.now);
  const [choice, setChoice] = useState(""),
    [target, setTarget] = useState(120),
    [show, preview] = useState(false);
  const exam = exams.find((r) => r.id === choice) || exams[0];
  const result =
    show && exam ? reviewPlan(a.rows, a.term, a.p, a.now, exam, target) : null;
  return (
    <section className="review-plan">
      <h2>Exam review planner</h2>
      {!exam ? (
        <div className="between">
          <span>No upcoming exams.</span>
          <button onClick={() => a.go("Calendar")}>Open Calendar</button>
        </div>
      ) : (
        <>
          <p>
            Find study time in the seven days before the exam and on exam day,
            around your classes and breaks.
          </p>
          <form
            className="line"
            onSubmit={(e) => {
              e.preventDefault();
              preview(true);
            }}
          >
            <label className="grow">
              Upcoming exam
              <select
                value={exam.id}
                onChange={(e) => {
                  setChoice(e.target.value);
                  preview(false);
                }}
              >
                {exams.map((r) => (
                  <option key={r.id} value={r.id}>
                    {fmt(r.due)} · {r.code} · {r.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Total minutes
              <input
                type="number"
                min={5}
                max={1440}
                required
                value={target || ""}
                onChange={(e) => {
                  setTarget(+e.target.value);
                  preview(false);
                }}
              />
            </label>
            <button className="primary" disabled={a.term.archived}>
              Plan exam review
            </button>
          </form>
          {result && (
            <>
              <p role="status">
                {result.credited} min already logged or scheduled ·{" "}
                {result.missing} min unplaced
              </p>
              {result.list.map((r) => (
                <div className="entry" key={r.id}>
                  <strong>{fmt(r.date)}</strong>
                  <span>
                    {a.time(r.start)} – {a.time(r.end)}
                  </span>
                  <span className="grow">{r.title}</span>
                </div>
              ))}
              <div className="line">
                <button
                  className="primary"
                  disabled={!result.list.length || a.saving}
                  onClick={() =>
                    a
                      .put(...result.list)
                      .then(() => {
                        preview(false);
                        a.message("Review sessions added to Calendar.");
                      })
                      .catch(() => {})
                  }
                >
                  Save review sessions
                </button>
                <button onClick={() => preview(false)}>Discard review</button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}

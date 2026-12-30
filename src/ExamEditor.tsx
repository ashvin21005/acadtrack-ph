import { examEnd } from "./planner";
import { useState } from "react";
import { useApp, init, id, type Row } from "./model";
import { Button } from "./components/ui/button";

export function ExamEditor({ item }: { item: Partial<Row> }) {
  const a = useApp();
  const existing = a.tasks.find((t) => t.id === item.examId);
  const [code, choose] = useState<string>(existing?.code || "");
  const [date, setDate] = useState<string>(
    existing?.due?.slice(0, 10) || item.examDate,
  );
  const [time, setTime] = useState<string>(existing?.due?.slice(11, 16) || "");
  const [duration, setDuration] = useState<number>(
    existing?.examDuration || 60,
  );
  const [room, setRoom] = useState<string>(existing?.platform || "");
  const [error, warn] = useState("");
  const [busy, wait] = useState(false);
  const subject = a.classes.find((c) => c.code === code);
  const due = date + "T" + time;
  const clashes = a.tasks.filter(
    (t) =>
      t.id !== existing?.id &&
      /exam/i.test(t.type) &&
      t.status !== "Cancelled" &&
      date &&
      time &&
      t.due &&
      t.due < examEnd(due, duration) &&
      examEnd(t.due, t.examDuration) > due,
  );
  const clash = clashes.find((t) => t.code === code) ?? clashes[0];
  if (!a.classes.length)
    return (
      <>
        <h2>Add exam</h2>
        <p>
          Add a subject to this semester first. Then return to Calendar to
          schedule your exam.
        </p>
        <Button onClick={() => a.go("Subjects")}>Open Subjects</Button>
      </>
    );
  return (
    <form
      className="exam-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || a.saving) return;
        if (!subject) return warn("Choose a subject in this semester.");
        if (clash?.code === code)
          return warn("This subject already has an exam at that time.");
        const form = new FormData(e.currentTarget);
        const title =
          String(form.get("title")).trim() || "Exam · " + subject.title;
        const base = existing || {
          ...init("task", a),
          id: id(),
          type: "Examination",
          priority: "High",
          date,
        };
        const task: Row = {
          ...base,
          code,
          title,
          due,
          examDuration: duration,
          platform: room.trim(),
          notes: String(form.get("coverage")).trim(),
          updated: a.now,
          assigned: base.assigned > date ? date : base.assigned,
          history: [
            ...(base.history || []),
            {
              date: a.now,
              status: base.status,
              feedback: base.feedback,
              finished: base.finished,
              due,
            },
          ],
        };
        wait(true);
        warn("");
        try {
          await a.put(task);
          a.close();
          item.onSaved?.(date, time);
          a.message(
            existing ? "Exam updated." : "Exam added to Calendar and Tasks.",
          );
        } catch (err: any) {
          warn(err.message);
        } finally {
          wait(false);
        }
      }}
    >
      <h2>{existing ? "Edit exam" : "Add exam"}</h2>
      <small>
        {a.term.title} · {a.p.tz}
      </small>
      <div className="fields">
        <label className="full">
          Subject
          <select
            required
            value={code}
            onChange={(e) => {
              const next = a.classes.find((c) => c.code === e.target.value);
              if (!room || room === subject?.room) setRoom(next?.room || "");
              choose(e.target.value);
              warn("");
            }}
          >
            <option value="">Choose a subject</option>
            {a.classes.map((c) => (
              <option key={c.id} value={c.code}>
                {c.code} · {c.title}
              </option>
            ))}
          </select>
        </label>
        <label className="full">
          Exam name (optional)
          <input
            name="title"
            defaultValue={existing?.title}
            placeholder="e.g. Midterm exam"
          />
        </label>
        <label>
          Exam date
          <input
            type="date"
            min={a.term.start}
            max={a.term.end}
            required
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              warn("");
            }}
          />
        </label>
        <label>
          Start time
          <input
            type="time"
            required
            value={time}
            onChange={(e) => {
              setTime(e.target.value);
              warn("");
            }}
          />
        </label>
        <label className="full">
          Duration (minutes)
          <input
            type="number"
            min="1"
            max="720"
            required
            value={duration || ""}
            onChange={(e) => {
              setDuration(+e.target.value);
              warn("");
            }}
          />
        </label>
        <label className="full">
          Room or platform
          <input
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            placeholder="Room number or online meeting"
          />
        </label>
        <label className="full">
          Exam coverage
          <textarea
            name="coverage"
            defaultValue={existing?.notes}
            rows={3}
            placeholder="Chapters, topics or materials to review"
          />
        </label>
      </div>
      {clash && (
        <p role="alert">
          Overlapping exam · {clash.code} · {clash.title}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <footer>
        <button type="button" onClick={a.close}>
          Cancel
        </button>
        <Button type="submit" disabled={busy || a.saving || a.term.archived}>
          {busy ? "Saving…" : "Save exam"}
        </Button>
      </footer>
    </form>
  );
}

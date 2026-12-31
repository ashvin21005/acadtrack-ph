import { examEnd } from "./planner";
import { holiday } from "./holidays";
import FullCalendar from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/timegrid";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import { GraduationCap, Plus, SlidersHorizontal } from "lucide-react";
import { Button } from "./components/ui/button";
import { useRef, useState } from "react";
import { useApp, shift, meetings, type Row } from "./model";
export function Calendar() {
  const a = useApp(),
    [range, set] = useState([shift(a.today, -8), shift(a.today, 8)]);
  const calendar = useRef<FullCalendar>(null);
  const [options, setOptions] = useState(false);
  const [agenda, showAgenda] = useState(false);
  function calendarDate() {
    const current = calendar.current?.getApi().getDate();
    const d = current
      ? [
          current.getFullYear(),
          String(current.getMonth() + 1).padStart(2, "0"),
          String(current.getDate()).padStart(2, "0"),
        ].join("-")
      : a.today;
    return d < a.term.start ? a.term.start : d > a.term.end ? a.term.end : d;
  }
  function openExam(examId?: string) {
    a.open("exam", {
      examDate: calendarDate(),
      examId,
      onSaved: (date: string, time: string) => {
        const api = calendar.current?.getApi();
        api?.gotoDate(date);
        const hour = Math.max(0, Number(time.slice(0, 2)) - 1);
        requestAnimationFrame(() => api?.scrollToTime({ hours: hour }));
      },
    });
  }
  const area = a.p.holidayArea ?? "local";
  const holidayAt = (d: string) =>
    a.rows.some(
      (r) => r.kind === "event" && r.type === "Holiday" && r.date === d,
    )
      ? undefined
      : holiday(d, area);
  const events: any[] = [];
  const color = (r: Row) =>
    a.classes.find((c) => c.code === r.code)?.color || "#dceee7";
  for (let d = range[0]; d < range[1]; d = shift(d, 1)) {
    const name = holidayAt(d);
    if (name)
      events.push({
        title: name,
        start: d,
        allDay: true,
        color: "#ffe3ab",
        extendedProps: { observance: true },
      });
    for (const r of meetings(a.rows, d, a.term))
      events.push({
        title: r.title + " " + (r.room || ""),
        ...(r.type === "Holiday"
          ? { start: d, allDay: true, color: "#ffe3ab" }
          : {
              start: d + "T" + r.start,
              end: d + "T" + r.end,
              color:
                r.kind === "session"
                  ? "#c6e5ff"
                  : r.kind === "class"
                    ? color(r)
                    : "#fddbc7",
            }),
        extendedProps: { r },
      });
  }
  function examLabel(r: Row) {
    const name = a.classes.find((c) => c.code === r.code)?.title;
    return [r.title, r.code, name && !r.title.includes(name) ? name : ""]
      .filter(Boolean)
      .join(" · ");
  }
  const exams: Row[] = [];
  for (const r of a.tasks) {
    if (!r.due || r.status === "Cancelled") continue;
    const exam = /exam/i.test(r.type);
    const date = r.due.slice(0, 10);
    if (exam && date >= range[0] && date < range[1]) exams.push(r);
    events.push({
      title: exam
        ? ["Exam", r.code, r.platform].filter(Boolean).join(" · ")
        : r.title + " · " + r.code,
      start: exam ? r.due : date,
      ...(exam ? { end: examEnd(r.due, r.examDuration) } : {}),
      allDay: !exam,
      color: exam ? "#dfd4ff" : "#ffccd6",
      extendedProps: { r, exam },
    });
  }
  function selectEvent(event: {
    title: string;
    startStr: string;
    extendedProps: Record<string, any>;
  }) {
    if (event.extendedProps.observance) {
      const date = event.startStr.slice(0, 10);
      if (
        !a.term.archived &&
        date >= a.term.start &&
        date <= a.term.end &&
        confirm(
          event.title +
            " · " +
            date +
            " — No school? Open a Holiday event to cancel regular classes for this date. Save the event to apply.",
        )
      ) {
        a.open("event", {
          type: "Holiday",
          title: event.title,
          date,
          start: "00:00",
          end: "23:59",
        });
      }
      return;
    }
    const r = event.extendedProps.r;
    if (event.extendedProps.exam) return openExam(r.id);
    a.open(r.kind, a.rows.find((z) => z.id === r.id) || r);
  }
  const agendaItems = agenda
    ? events
        .filter(
          (e) =>
            e.start.slice(0, 10) >= range[0] && e.start.slice(0, 10) < range[1],
        )
        .sort((l, r) => l.start.localeCompare(r.start))
    : [];
  return (
    <section>
      <div className="calendar-actions">
        <Button disabled={a.term.archived} onClick={() => openExam()}>
          <GraduationCap size={18} />
          Add exam
        </Button>
        <Button
          variant="outline"
          disabled={a.term.archived}
          onClick={() => a.open("event", { date: calendarDate() })}
        >
          <Plus size={17} />
          Add event
        </Button>
        <button
          aria-label="Calendar options"
          title="Calendar options"
          aria-expanded={options}
          onClick={() => setOptions(!options)}
        >
          <SlidersHorizontal size={17} />
        </button>
      </div>
      {options && (
        <>
          <div className="toolbar">
            <button
              onClick={async () => {
                const { saveFile } = await import("./reports");
                const clean = (s: string) => s.replace(/[;,\\\n\r]/g, " ");
                const events: string[] = [];
                const stamp =
                  new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) +
                  "Z";
                function add(
                  title: string,
                  key: string,
                  date: string,
                  start: string,
                  end: string,
                  endDate = date,
                ) {
                  const ts = (s: string, day = date) =>
                    day.replaceAll("-", "") + "T" + s.replace(":", "") + "00";
                  events.push(
                    "BEGIN:VEVENT",
                    "UID:" + clean(key) + "-" + date + "@acadtrack",
                    "DTSTAMP:" + stamp,
                    "DTSTART:" + ts(start),
                    ...(end ? ["DTEND:" + ts(end, endDate)] : []),
                    "SUMMARY:" + clean(title),
                    "END:VEVENT",
                  );
                }
                for (
                  let d = a.term.start, i = 0;
                  d <= a.term.end && i < 730;
                  d = shift(d, 1), i++
                ) {
                  const name = holidayAt(d);
                  const allDay = (title: string, key: string) =>
                    events.push(
                      "BEGIN:VEVENT",
                      "UID:" + clean(key) + "-" + d + "@acadtrack",
                      "DTSTAMP:" + stamp,
                      "DTSTART;VALUE=DATE:" + d.replaceAll("-", ""),
                      "SUMMARY:" + clean(title),
                      "TRANSP:TRANSPARENT",
                      "END:VEVENT",
                    );
                  if (name) allDay(name, "holiday");
                  for (const r of meetings(a.rows, d, a.term))
                    if (r.type === "Holiday") allDay(r.title, r.id);
                    else add(r.title, r.id, d, r.start, r.end);
                }
                for (const t of a.tasks)
                  if (t.due && t.status !== "Cancelled")
                    add(
                      /exam/i.test(t.type)
                        ? [examLabel(t), t.platform].filter(Boolean).join(" · ")
                        : t.title,
                      t.id,
                      t.due.slice(0, 10),
                      t.due.slice(11, 16),
                      /exam/i.test(t.type)
                        ? examEnd(t.due, t.examDuration).slice(11)
                        : "",
                      /exam/i.test(t.type)
                        ? examEnd(t.due, t.examDuration).slice(0, 10)
                        : undefined,
                    );
                saveFile(
                  [
                    "BEGIN:VCALENDAR",
                    "VERSION:2.0",
                    "PRODID:-//AcadTrack PH//EN",
                    ...events,
                    "END:VCALENDAR",
                    "",
                  ].join("\r\n"),
                  "AcadTrack.ics",
                );
              }}
            >
              Export semester (.ics)
            </button>
            <label>
              Holidays
              <select
                value={area}
                disabled={a.saving}
                onChange={(e) => a.patch({ holidayArea: e.target.value })}
              >
                <option value="local">
                  Philippines + Tacloban &amp; Leyte
                </option>
                <option value="ph">Philippines only</option>
                <option value="off">Hide built-in holidays</option>
              </select>
            </label>
          </div>
          {area !== "off" && (
            <p>
              Holidays are shown in gold. Tap a holiday to mark a school
              closure. National dates cover 2026–2027, excluding pending
              proclamations.
            </p>
          )}
        </>
      )}
      {exams.length > 0 && (
        <div className="calendar-exams">
          <strong>Exams in view · {exams.length}</strong>
          {exams
            .sort((x, y) => x.due.localeCompare(y.due))
            .map((r) => (
              <button key={r.id} onClick={() => openExam(r.id)}>
                <span>{examLabel(r)}</span>
                <small>
                  {r.due.slice(0, 10)} · {a.time(r.due.slice(11, 16))}
                  {" · "}
                  {r.examDuration || 60} min
                  {r.platform ? " · " + r.platform : ""}
                </small>
              </button>
            ))}
        </div>
      )}
      <div className="line cal-mode">
        <button
          aria-pressed={!agenda}
          onClick={() => {
            showAgenda(false);
            requestAnimationFrame(() =>
              calendar.current?.getApi().updateSize(),
            );
          }}
        >
          Grid
        </button>
        <button aria-pressed={agenda} onClick={() => showAgenda(true)}>
          Agenda
        </button>
      </div>
      <details className="legend">
        <summary>Calendar colors & holidays</summary>
        <p>
          Gold observances keep classes scheduled. Select an observance and save
          a Holiday event to cancel regular classes.
        </p>
        <div className="calendar-key" aria-label="Calendar legend">
          {[
            ["Exam", "#dfd4ff"],
            ["Deadline", "#ffccd6"],
            ["Study", "#c6e5ff"],
            ["Event", "#fddbc7"],
            ["Holiday", "#ffe3ab"],
            [
              "Class · subject color",
              "linear-gradient(120deg,#acdecc 50%,#decafa 50%)",
            ],
          ].map(([name, color]) => (
            <span key={name}>
              <i style={{ background: color }} />
              {name}
            </span>
          ))}
        </div>
      </details>
      <div className={agenda ? "agenda-mode" : ""}>
        <FullCalendar
          ref={calendar}
          plugins={[timeGridPlugin, dayGridPlugin, interactionPlugin]}
          initialView={
            matchMedia("(max-width: 680px)").matches
              ? "timeGridDay"
              : "timeGridWeek"
          }
          initialDate={
            a.term.archived || a.today < a.term.start || a.today > a.term.end
              ? a.term.start
              : a.today
          }
          firstDay={a.p.week === "Monday" ? 1 : 0}
          headerToolbar={{
            left: "prev,next today",
            center: "title",
            right: "timeGridDay,timeGridWeek,dayGridMonth",
          }}
          height={660}
          scrollTime="07:00:00"
          allDayText="All day"
          slotMinTime="00:00:00"
          slotMaxTime="24:00:00"
          eventTextColor="#16241e"
          nowIndicator
          events={events}
          datesSet={(x) => {
            const s = x.startStr.slice(0, 10),
              e = x.endStr.slice(0, 10);
            if (s !== range[0] || e !== range[1]) set([s, e]);
          }}
          dateClick={(x) =>
            a.open("event", {
              date: x.dateStr.slice(0, 10),
              ...(!x.allDay ? { start: x.dateStr.slice(11, 16) } : {}),
            })
          }
          eventClick={(x) => {
            selectEvent(x.event);
          }}
        />
      </div>
      {agenda && (
        <div className="calendar-agenda">
          {!agendaItems.length && <p>No events in this period.</p>}
          {agendaItems.map((event, i) => {
            const day = event.start.slice(0, 10),
              record = event.extendedProps.r;
            return (
              <div key={day + "-" + i}>
                {agendaItems[i - 1]?.start.slice(0, 10) !== day && (
                  <h3>
                    {new Date(day + "T12:00").toLocaleDateString("en-PH", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}
                  </h3>
                )}
                <button
                  style={{ borderLeft: "5px solid " + event.color }}
                  onClick={() =>
                    selectEvent({ ...event, startStr: event.start })
                  }
                >
                  <b>
                    {event.extendedProps.observance
                      ? "Observance"
                      : record?.kind === "task" && !event.extendedProps.exam
                        ? "Due " + a.time(record.due.slice(11, 16))
                        : event.allDay
                          ? "All day"
                          : a.time(event.start.slice(11, 16))}
                  </b>
                  <span>
                    {event.extendedProps.exam
                      ? examLabel(record)
                      : record?.kind === "class"
                        ? [
                            record.code,
                            a.classes.find((c) => c.code === record.code)
                              ?.title,
                            record.room,
                          ]
                            .filter(Boolean)
                            .join(" · ")
                        : event.title}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}
      <h3>Events & exceptions</h3>
      {a.rows
        .filter((r) => r.kind === "event")
        .map((r) => (
          <div className="entry" key={r.id}>
            <button className="plain grow" onClick={() => a.open("event", r)}>
              {r.date} · {r.title} · {r.type}
            </button>
            <button onClick={() => a.remove(r)}>Delete</button>
          </div>
        ))}
    </section>
  );
}

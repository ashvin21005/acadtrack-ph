import { holiday } from "./holidays";
import FullCalendar from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/timegrid";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import { useState } from "react";
import { useApp, shift, meetings, type Row } from "./model";
export function Calendar() {
  const a = useApp(),
    [range, set] = useState([shift(a.today, -8), shift(a.today, 8)]);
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
              color: color(r),
            }),
        extendedProps: { r },
      });
  }
  a.tasks
    .filter((t) => t.due && t.status !== "Cancelled")
    .forEach((r) =>
      events.push({
        title: r.title + " · " + r.code,
        start: r.due.slice(0, 10),
        allDay: true,
        color: color(r),
        extendedProps: { r },
      }),
    );
  return (
    <section>
      <div className="toolbar">
        <button
          onClick={async () => {
            const { saveFile } = await import("./reports");
            const clean = (s: string) => s.replace(/[;,\\\n\r]/g, " ");
            const events: string[] = [];
            const stamp =
              new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
            function add(
              title: string,
              key: string,
              date: string,
              start: string,
              end: string,
            ) {
              const ts = (s: string) =>
                date.replaceAll("-", "") + "T" + s.replace(":", "") + "00";
              events.push(
                "BEGIN:VEVENT",
                "UID:" + clean(key) + "-" + date + "@acadtrack",
                "DTSTAMP:" + stamp,
                "DTSTART:" + ts(start),
                ...(end ? ["DTEND:" + ts(end)] : []),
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
                add(t.title, t.id, t.due.slice(0, 10), t.due.slice(11), "");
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
            <option value="local">Philippines + Tacloban &amp; Leyte</option>
            <option value="ph">Philippines only</option>
            <option value="off">Hide built-in holidays</option>
          </select>
        </label>
      </div>
      {area !== "off" && (
        <p>
          Holidays are shown in gold. Tap a holiday to mark a school closure.
          National dates cover 2026–2027, excluding pending proclamations.
        </p>
      )}
      <FullCalendar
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
        height="auto"
        contentHeight={610}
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
          if (x.event.extendedProps.observance) {
            const date = x.event.startStr.slice(0, 10);
            if (
              !a.term.archived &&
              date >= a.term.start &&
              date <= a.term.end &&
              confirm(
                x.event.title +
                  " · " +
                  date +
                  " — No school? Open a Holiday event to cancel regular classes for this date. Save the event to apply.",
              )
            ) {
              a.open("event", {
                type: "Holiday",
                title: x.event.title,
                date,
                start: "00:00",
                end: "23:59",
              });
            }
            return;
          }
          const r = x.event.extendedProps.r;
          a.open(r.kind, a.rows.find((z) => z.id === r.id) || r);
        }}
      />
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

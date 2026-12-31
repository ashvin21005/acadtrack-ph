import { useEffect, useState } from "react";
import { useApp, destinations, names } from "./model";
import { cloud } from "./cloud";
import { saveFile } from "./reports";

export function SearchPlanner() {
  const { rows, go, open } = useApp();
  const [query, set] = useState("");
  const q = query.trim().toLowerCase();
  const pages = destinations.filter((n) => n.toLowerCase().includes(q));
  const hits = q
    ? rows.filter(
        (r) =>
          [
            "task",
            "class",
            "event",
            "session",
            "resource",
            "course",
            "goal",
          ].includes(r.kind) &&
          [r.title, r.code, r.instructor, r.room, r.notes, r.type]
            .join(" ")
            .toLowerCase()
            .includes(q),
      )
    : [];
  return (
    <>
      <h2>Search planner</h2>
      <input
        type="search"
        autoFocus
        aria-label="Find records or pages"
        placeholder="Task, subject, resource or page"
        value={query}
        onChange={(e) => set(e.target.value)}
      />
      <div className="planner-results">
        {pages.map((n) => (
          <button key={n} onClick={() => go(n)}>
            {n}
          </button>
        ))}
        {q && (
          <small role="status">
            {hits.length > 30 ? "First 30 of " : ""}
            {hits.length} matching records in this semester
          </small>
        )}
        {hits.slice(0, 30).map((r) => (
          <button key={r.id} onClick={() => open(r.kind, r)}>
            <strong>{r.title || r.code || names[r.kind]}</strong>
            <small>
              {[names[r.kind], r.code, r.due || r.date]
                .filter(Boolean)
                .join(" · ")}
            </small>
          </button>
        ))}
      </div>
    </>
  );
}

type Point = { day: string; version: number };
export function Recovery() {
  const [points, set] = useState<Point[]>([]);
  const [status, note] = useState("Loading recovery points…");
  const [busy, wait] = useState(false);
  useEffect(() => {
    let active = true;
    cloud?.rpc("recovery_days").then(({ data, error }) => {
      if (!active) return;
      set(data || []);
      note(
        error
          ? "Recovery points unavailable. Download a manual backup below."
          : data?.length
            ? ""
            : "Your first recovery point will appear after the next nightly backup.",
      );
    });
    return () => {
      active = false;
    };
  }, []);
  async function download(day: string) {
    wait(true);
    try {
      const { data, error } = await cloud!.rpc("recovery_copy", {
        snapshot_day: day,
      });
      if (error || !data?.profile) throw Error();
      saveFile(JSON.stringify(data), "AcadTrack-recovery-" + day + ".json");
      note("Use Restore backup below to apply the downloaded copy.");
    } catch {
      note("Could not download this copy. Refresh and try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <details className="recovery">
      <summary>Nightly recovery points ({points.length})</summary>
      <p>
        Saved at 2:15 AM Manila time for seven days in the same database. Keep a
        separate backup before replacing your records.
      </p>
      <div role="status">{status}</div>
      {points.map((x) => (
        <div className="between" key={x.day}>
          <span>
            {x.day} · v{x.version}
          </span>
          <button
            disabled={busy}
            aria-label={"Download " + x.day}
            onClick={() => download(x.day)}
          >
            Download
          </button>
        </div>
      ))}
    </details>
  );
}

export function DeviceAlerts({
  unread,
}: {
  unread: { key: string; at: number }[];
}) {
  const { user, now } = useApp();
  useEffect(() => {
    if (!("Notification" in window) || Notification.permission !== "granted")
      return;
    const key = "acad-alerts:" + user;
    try {
      if (localStorage.getItem(key) !== "on") return;
      const minute = Date.parse(now + "Z") / 60000;
      const recent = unread.filter((x) => minute >= x.at && minute - x.at < 5);
      if (!recent.length) return;
      const seen: string[] = JSON.parse(
        localStorage.getItem(key + ":seen") || "[]",
      );
      const fresh = recent.filter((x) => !seen.includes(x.key));
      if (!fresh.length) return;
      const notification = new Notification("AcadTrack PH", {
        body: "You have new planner reminders. Open Notifications to review them.",
        tag: "acadtrack-reminder",
      });
      notification.onclick = () => {
        window.focus();
        notification.close();
      };
      localStorage.setItem(
        key + ":seen",
        JSON.stringify(recent.map((x) => x.key)),
      );
    } catch {
      /* The in-app inbox remains available. */
    }
  }, [user, now, unread]);
  return null;
}

export function DevicePreferences() {
  const { user } = useApp();
  const key = "acad-alerts:" + user;
  const [enabled, set] = useState(() => {
    try {
      return (
        "Notification" in window &&
        Notification.permission === "granted" &&
        localStorage.getItem(key) === "on"
      );
    } catch {
      return false;
    }
  });
  const [hint, note] = useState("");
  async function toggle() {
    try {
      if (!enabled) {
        if (
          !("Notification" in window) ||
          (await Notification.requestPermission()) !== "granted"
        )
          throw Error();
        const test = new Notification("AcadTrack PH", {
          body: "Alerts enabled while your planner is open.",
        });
        setTimeout(() => test.close(), 4000);
      }
      localStorage.setItem(key, enabled ? "off" : "on");
      set(!enabled);
      note("");
    } catch {
      note(
        "Browser alerts unavailable. Check site permissions or use the in-app inbox.",
      );
    }
  }
  return (
    <div className="device-alerts">
      <button aria-pressed={enabled} onClick={toggle}>
        {enabled ? "Disable" : "Enable"} browser alerts
      </button>
      <p>
        While the planner is open on this device, show a private alert when
        reminders are due. Background tabs may delay alerts.
      </p>
      <small role="status">{hint}</small>
    </div>
  );
}

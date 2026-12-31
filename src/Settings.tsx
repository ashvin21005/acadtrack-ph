import { Recovery, DevicePreferences } from "./WorkspaceTools";
import { useState } from "react";
import { trashSemester, restoreSemester, type Workspace } from "./semesters";
import { useApp, shortcuts, destinations } from "./model";
import { cloud, bucket, link } from "./cloud";
import { saveFile } from "./reports";
import { Auth } from "./Auth";
const sections = [
  "Profile",
  "Appearance",
  "Shortcuts",
  "Semesters",
  "Data & recovery",
  "Account",
];
export function Settings() {
  const a = useApp(),
    { p, term, db, open, commit, message } = a;
  const tabs = shortcuts(p);
  const [pwd, set] = useState(false);
  const { semesterTrash = [] }: Workspace = db;
  async function changeSemester(id: string, action: "delete" | "restore") {
    try {
      const next =
        action === "delete"
          ? trashSemester(db, id, a.today)
          : restoreSemester(db, id);
      await commit(next);
      if (next.term !== db.term) a.select("");
      message(
        action === "delete" ? "Semester moved to Trash." : "Semester restored.",
      );
    } catch (e: any) {
      message(e.message);
    }
  }
  async function restore(file: File) {
    try {
      if (file.size > 3000000) throw Error("Backup exceeds 3 MB");
      const next: Workspace = JSON.parse(await file.text());
      if (
        !next.profile?.id ||
        !Array.isArray(next.rows) ||
        !Array.isArray(next.terms) ||
        (next.terms.length
          ? !next.terms.some((t) => t.id === next.term)
          : next.term !== "") ||
        (next.semesterTrash !== undefined &&
          (!Array.isArray(next.semesterTrash) ||
            next.semesterTrash.some(
              (x) => !x.semester?.id || !Array.isArray(x.records),
            ))) ||
        next.rows.some((r) => !r.id || !r.kind) ||
        file.size > 3000000
      )
        throw Error("Invalid backup");
      new Intl.DateTimeFormat("en", { timeZone: next.profile.tz });
      if (
        confirm(
          "Replace your workspace with this trusted backup? Download your current data first.",
        )
      ) {
        saveFile(
          JSON.stringify(db),
          "AcadTrack-before-restore-" + a.today + ".json",
        );
        await commit({
          ...next,
          profile: {
            ...next.profile,
            dailyMail: db.profile.dailyMail === true,
          },
        });
        message("Backup restored. Email preferences kept.");
      }
    } catch (e: any) {
      message(e.message);
    }
  }
  return (
    <>
      <div className="line settings-nav" id="preferences-menu">
        <label className="settings-jump">
          Jump to
          <select
            value=""
            onChange={(e) =>
              document
                .getElementById("settings-" + e.target.value)
                ?.scrollIntoView()
            }
          >
            <option value="" disabled>
              Choose a section
            </option>
            {sections.map((label, i) => (
              <option key={label} value={i}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {sections.map((name, i) => (
          <button
            key={name}
            onClick={() =>
              document
                .getElementById("settings-" + i)
                ?.scrollIntoView({ block: "start" })
            }
          >
            {name}
          </button>
        ))}
      </div>
      <div className="split" id="settings-0">
        <section>
          <h2>Academic profile</h2>
          {link(p.avatar) && <img width={50} src={p.avatar} alt="" />}
          <h3>{p.name}</h3>
          <p>
            {p.school} · {p.college}
          </p>
          <p>
            {p.program} · Year {p.year} · {p.section}
          </p>
          <button onClick={() => open("profile")}>Edit profile</button>
        </section>
        <section>
          <h2>Preferences</h2>
          <DevicePreferences />
          <p>
            {p.tz} · {p.theme} · {p.format}
          </p>
          <div className="line">
            <button onClick={() => open("prefs")}>Appearance & study</button>
            <button onClick={() => open("reminders")}>Reminders</button>
            <button onClick={() => open("widgets")}>Dashboard</button>
          </div>
        </section>
      </div>
      <div className="split">
        <section id="settings-1">
          <h2>Appearance</h2>
          <div className="theme-options">
            {["Light", "Dark", "System"].map((mode) => (
              <button
                key={mode}
                disabled={a.saving}
                aria-pressed={p.theme === mode}
                onClick={() => a.patch({ theme: mode })}
              >
                <span className={"preview preview-" + mode}>
                  <i />
                  <i />
                  <i />
                </span>
                {mode}
              </button>
            ))}
          </div>
          <p>System follows the theme on your device.</p>
        </section>
        <section id="settings-2">
          <div className="between">
            <h2>Mobile shortcuts</h2>
            <button
              disabled={a.saving}
              onClick={() => a.patch({ mobileTabs: destinations.slice(0, 4) })}
            >
              Reset tabs
            </button>
          </div>
          <p>Choose four tabs. The other pages stay in More.</p>
          <div className="shortcut-grid">
            {tabs.map((tab, i) => (
              <label key={i}>
                Tab {i + 1}
                <select
                  disabled={a.saving}
                  value={tab}
                  onChange={(e) => {
                    const next = [...tabs],
                      other = next.indexOf(e.target.value);
                    if (other !== -1) next[other] = tab;
                    next[i] = e.target.value;
                    a.patch({ mobileTabs: next });
                  }}
                >
                  {destinations.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </section>
      </div>
      <section id="settings-3">
        <div className="between">
          <h2>Semesters</h2>
          <button onClick={() => open("term")}>+ New semester</button>
        </div>
        {!db.terms.length && (
          <p>Create a semester or restore one from Trash below.</p>
        )}
        {db.terms.map((t) => (
          <div className="entry" key={t.id}>
            <button
              className="plain grow"
              onClick={() => commit({ ...db, term: t.id })}
            >
              {t.title} {term.id === t.id ? "· Selected" : ""}
              <p>
                {t.start} to {t.end} ·{" "}
                {
                  db.rows.filter(
                    (r) => !r.deleted && r.kind === "class" && r.term === t.id,
                  ).length
                }{" "}
                classes
              </p>
            </button>
            <div className="line">
              {!t.archived && (
                <button onClick={() => open("term", t)}>Edit</button>
              )}
              <button
                onClick={() => {
                  if (
                    confirm(
                      t.archived
                        ? "Restore this semester?"
                        : "Archive this semester including unfinished work? You can restore it here.",
                    )
                  )
                    commit({
                      ...db,
                      terms: db.terms.map((x) =>
                        x === t ? { ...t, archived: !t.archived } : x,
                      ),
                    });
                }}
              >
                {t.archived ? "Restore" : "Archive"}
              </button>
              <button
                className="danger"
                onClick={() => {
                  if (
                    confirm(
                      "Move “" +
                        t.title +
                        "” (" +
                        t.start +
                        " to " +
                        t.end +
                        ") to Trash? Its classes, tasks, attendance and other semester records will move with it. Reminders will stop. You can restore it in Settings.",
                    )
                  )
                    void changeSemester(t.id, "delete");
                }}
              >
                Delete semester
              </button>
            </div>
          </div>
        ))}
      </section>
      <section id="settings-4">
        <h2>Data & recovery</h2>
        {cloud && <Recovery />}
        <p>
          JSON contains your private records and file references. Download
          attachments separately before deleting files or accounts.
        </p>
        <div className="line">
          <button
            onClick={() =>
              saveFile(JSON.stringify(db), "AcadTrack-" + a.today + ".json")
            }
          >
            Download backup
          </button>
          <label>
            Restore backup
            <input
              type="file"
              accept=".json"
              onChange={(e) => {
                if (e.target.files?.[0]) restore(e.target.files[0]);
              }}
            />
          </label>
        </div>
        <h3>Trash</h3>
        {semesterTrash.map(({ semester, records, date }) => (
          <div className="entry" key={semester.id}>
            <span className="grow">
              <strong>{semester.title}</strong>
              <br />
              {semester.start} to {semester.end}
              <br />
              {records.length} records · Deleted {date}
            </span>
            <button onClick={() => changeSemester(semester.id, "restore")}>
              Restore semester
            </button>
          </div>
        ))}
        {db.rows
          .filter((r) => r.deleted)
          .map((r) => (
            <div key={r.id} className="entry">
              <span className="grow">
                {r.title || r.code} · {r.deleted}
              </span>
              <button
                onClick={() =>
                  commit({
                    ...db,
                    rows: db.rows.map((x) =>
                      x.id === r.id ? { ...x, deleted: false } : x,
                    ),
                  })
                }
              >
                Restore
              </button>
              <button
                onClick={async () => {
                  if (
                    !confirm(
                      "Permanently delete this record and any associated attachment?",
                    )
                  )
                    return;
                  if (r.path && cloud) {
                    const { error } = await cloud.storage
                      .from(bucket)
                      .remove([r.path]);
                    if (error) return message(error.message);
                  }
                  await commit({
                    ...db,
                    rows: db.rows.filter((x) => x.id !== r.id),
                  });
                }}
              >
                Purge
              </button>
            </div>
          ))}
      </section>
      <button className="settings-return" onClick={() => window.scrollTo(0, 0)}>
        ↑ Back to settings menu
      </button>
      <section id="settings-5">
        <h2>Account</h2>
        {cloud ? (
          <>
            <button onClick={() => set(!pwd)}>Change password</button>
            {pwd && <Auth reset finish={() => set(false)} />}{" "}
            <button
              className="danger"
              onClick={async () => {
                if (
                  prompt(
                    "Permanently delete your account, data and files? Type DELETE to proceed.",
                  ) !== "DELETE"
                )
                  return;
                const { error } = await cloud!.functions.invoke(
                  "delete-account",
                  { body: { confirm: "DELETE" } },
                );
                if (error)
                  return message(
                    "Deletion failed. Check the Edge Function and sign in again.",
                  );
                await cloud!.auth.signOut({ scope: "local" });
                location.reload();
              }}
            >
              Delete account
            </button>
          </>
        ) : (
          <button
            onClick={() => {
              if (confirm("Reset demo records?")) {
                localStorage.removeItem("acad-demo");
                location.reload();
              }
            }}
          >
            Reset local demo
          </button>
        )}
      </section>
    </>
  );
}

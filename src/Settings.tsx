import { useState } from "react";
import { useApp, id, type DB } from "./model";
import { cloud, bucket, link } from "./cloud";
import { saveFile } from "./reports";
import { Auth } from "./Auth";
export function Settings() {
  const a = useApp(),
    { p, term, db, open, commit, message } = a;
  const [pwd, set] = useState(false);
  async function restore(file: File) {
    try {
      const next: DB = JSON.parse(await file.text());
      if (
        !next.profile?.id ||
        !Array.isArray(next.rows) ||
        !next.terms.some((t) => t.id === next.term) ||
        next.rows.some((r) => !r.id || !r.kind) ||
        file.size > 3000000
      )
        throw Error("Invalid backup");
      new Intl.DateTimeFormat("en", { timeZone: next.profile.tz });
      if (
        confirm(
          "Replace your workspace with this trusted backup? Download your current data first.",
        )
      )
        await commit(next);
    } catch (e: any) {
      message(e.message);
    }
  }
  return (
    <>
      <div className="split">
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
      <section>
        <div className="between">
          <h2>Semesters</h2>
          <button onClick={() => open("term")}>+ New semester</button>
        </div>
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
                  db.rows.filter((r) => r.kind === "class" && r.term === t.id)
                    .length
                }{" "}
                classes
              </p>
            </button>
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
          </div>
        ))}
      </section>
      <section>
        <h2>Data & recovery</h2>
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
      <section>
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

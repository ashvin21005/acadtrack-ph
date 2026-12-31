import { SearchPlanner, DeviceAlerts } from "./WorkspaceTools";
import { shortcuts } from "./model";
import React, { useState, useEffect, useRef, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  Search,
  Sun,
  BookOpen,
  CheckSquare,
  CalendarDays,
  Timer,
  ChartColumn,
  Folder,
  Settings2,
  Bell,
  Plus,
  PanelLeft,
  LayoutGrid,
  Cloud,
  LogOut,
  X,
  SlidersHorizontal,
} from "lucide-react";
import "@fontsource-variable/inter";
import "./style.css";
import "./workspace.css";
import "./refinements.css";
import {
  Context,
  dateIn,
  alerts,
  names,
  type Row,
  type DB,
  type API,
} from "./model";
import { blank, demo } from "./data";
import { cloud, local } from "./cloud";
import { Auth } from "./Auth";
import { ExamEditor } from "./ExamEditor";
import { Editor } from "./Editor";
import { Today, Subjects, Resources, Widgets } from "./Views";
import { Tasks } from "./Tasks";
import { Settings } from "./Settings";
import { Study } from "./Study";
import { Button } from "./components/ui/button";
const Calendar = lazy(() =>
    import("./Calendar").then((m) => ({ default: m.Calendar })),
  ),
  Progress = lazy(() =>
    import("./Progress").then((m) => ({ default: m.Progress })),
  ),
  Scan = lazy(() => import("./Scan").then((m) => ({ default: m.Scan })));
const views: Record<string, any> = {
  Today,
  Subjects,
  Tasks,
  Calendar,
  Study,
  Progress,
  Resources,
  Settings,
};
function currentPage() {
  const value = new URLSearchParams(location.search).get("page");
  return value && Object.hasOwn(views, value) ? value : "Today";
}
const icons = [
  Search,
  Sun,
  BookOpen,
  CheckSquare,
  CalendarDays,
  Timer,
  ChartColumn,
  Folder,
  Settings2,
];
const actions: Record<string, string> = {
  Today: "task",
  Subjects: "class",
  Tasks: "task",
  Calendar: "event",
  Study: "session",
  Progress: "attendance",
  Resources: "resource",
  Settings: "term",
};
function Root() {
  const [user, U] = useState<string | null>(cloud ? null : local ? "demo" : ""),
    [reset, R] = useState(location.search.includes("reset=1"));
  useEffect(() => {
    if (!cloud) return;
    const { data } = cloud.auth.onAuthStateChange((ev, s) => {
      U(s?.user.id || "");
      if (ev === "PASSWORD_RECOVERY") R(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  if (!cloud && !local)
    return (
      <section>
        Cloud connection missing. Configure both VITE_SUPABASE variables and
        rebuild.
      </section>
    );
  return user === null ? (
    <p>Connecting…</p>
  ) : !user || reset ? (
    <Auth reset={reset && !!user} finish={() => R(false)} />
  ) : (
    <Workspace key={user} user={user} />
  );
}
function Workspace({ user }: { user: string }) {
  const [db, D] = useState<DB | null>(null),
    rev = useRef(0),
    busy = useRef(false),
    [saving, W] = useState(false),
    [error, E] = useState(""),
    [msg, M] = useState(""),
    [page, G] = useState(currentPage),
    [undo, U] = useState<{ before: Row; after: Row }>(),
    [selection, setSelection] = useState<{
      page: string;
      term: string;
      code: string;
    }>(),
    [fold, F] = useState(false),
    [modal, A] = useState<{ kind: string; item: Partial<Row> } | null>(null),
    [stamp, Z] = useState(Date.now),
    [online, network] = useState(navigator.onLine),
    [syncError, syncFailed] = useState(false),
    [stale, mark] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    async function load() {
      if (!cloud) {
        const existing = localStorage.getItem("acad-demo");
        const workspace = existing ? JSON.parse(existing) : demo();
        if (!existing)
          localStorage.setItem("acad-demo", JSON.stringify(workspace));
        D(workspace);
        return;
      }
      const { data, error } = await cloud
        .from("workspaces")
        .select("payload,version")
        .eq("owner", user)
        .maybeSingle();
      if (error) throw error;
      rev.current = data?.version || 0;
      D(data?.payload || blank());
    }
    load().catch((e) => E(e.message));
    let active = true;
    let checking = false;
    async function check() {
      network(navigator.onLine);
      Z(Date.now());
      if (
        !cloud ||
        !navigator.onLine ||
        busy.current ||
        checking ||
        document.hidden
      )
        return;
      checking = true;
      try {
        const { data, error } = await cloud
          .from("workspaces")
          .select("version")
          .eq("owner", user)
          .maybeSingle();
        if (!active) return;
        syncFailed(!!error);
        if (data && data.version > rev.current) mark(true);
      } finally {
        checking = false;
      }
    }
    window.addEventListener("online", check);
    window.addEventListener("offline", check);
    document.addEventListener("visibilitychange", check);
    const timer = setInterval(() => Z(Date.now()), 15000);
    const channel = cloud
      ?.channel("workspace")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "workspaces",
          filter: "owner=eq." + user,
        },
        (v) => {
          if (!busy.current && (v.new as any)?.version > rev.current)
            mark(true);
        },
      )
      .subscribe();
    return () => {
      active = false;
      window.removeEventListener("online", check);
      window.removeEventListener("offline", check);
      document.removeEventListener("visibilitychange", check);
      clearInterval(timer);
      if (channel) cloud?.removeChannel(channel);
    };
  }, []);
  useEffect(() => {
    if (msg) {
      const timer = setTimeout(() => M(""), 5500);
      return () => clearTimeout(timer);
    }
  }, [msg]);
  useEffect(() => {
    function back() {
      G(currentPage());
      setSelection(undefined);
      A(null);
      M("");
      window.scrollTo(0, 0);
    }
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  const go = (name: string, code?: string) => {
    if (name !== currentPage()) {
      const url = new URL(location.href);
      if (name === "Today") url.searchParams.delete("page");
      else url.searchParams.set("page", name);
      history.pushState(null, "", url);
    }
    M("");
    G(name);
    if (code !== undefined && db) select(code, name);
    else setSelection(undefined);
    A(null);
    window.scrollTo(0, 0);
  };
  const open = (kind: string, item: Partial<Row> = {}) => {
    if (
      db &&
      !db.terms.length &&
      ![
        "search",
        "menu",
        "profile",
        "term",
        "prefs",
        "reminders",
        "widgets",
        "inbox",
      ].includes(kind)
    ) {
      M("Set up a semester first.");
      return;
    }
    A({ kind, item });
  };
  useEffect(() => {
    if (modal) dialog.current?.showModal();
  }, [modal]);
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (e.key === "Escape") A(null);
      if (
        modal ||
        /INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName)
      )
        return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open("search");
        return;
      }
      if (e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        open("quick");
      }
      if (e.altKey && +e.key >= 1 && +e.key <= 8)
        go(Object.keys(views)[+e.key - 1]);
    }
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, [db, modal]);
  if (!db)
    return (
      <section>
        {error || "Loading workspace…"}{" "}
        {error && <button onClick={() => location.reload()}>Retry</button>}
      </section>
    );
  const p = db.profile,
    now = dateIn(p.tz, new Date(stamp)),
    today = now.slice(0, 10),
    term = db.terms.find((t) => t.id === db.term)!;
  const rows = db.rows.filter(
      (r) => !r.deleted && (r.term === db.term || r.kind === "course"),
    ),
    classes = rows.filter((r) => r.kind === "class"),
    tasks = rows.filter((r) => r.kind === "task");
  function subjectKey(name: string) {
    return "planner:" + user + ":" + db!.term + ":" + name + "-subject";
  }
  function select(code: string, name = page) {
    setSelection({ page: name, term: db!.term, code });
    try {
      sessionStorage.setItem(subjectKey(name), code);
    } catch {}
  }
  function previousSubject() {
    try {
      return sessionStorage.getItem(subjectKey(page)) || "";
    } catch {
      return "";
    }
  }
  const subjectCode =
    selection?.page === page && selection.term === db.term
      ? selection.code
      : previousSubject();
  const selected = classes.some((c) => c.code === subjectCode)
    ? subjectCode
    : "";
  async function commit(next: DB) {
    if (busy.current) throw Error("A save is in progress.");
    busy.current = true;
    W(true);
    try {
      if (cloud) {
        if (!navigator.onLine)
          throw Error("Offline. Reconnect and save again.");
        if (stale)
          throw Error("Newer data exists. Copy your edits and reload.");
        const { data, error } = await cloud.rpc("save_workspace", {
          doc: next,
          expected: rev.current,
        });
        if (error) {
          if (error.message.includes("conflict")) mark(true);
          throw error;
        }
        syncFailed(false);
        rev.current = data;
      } else localStorage.setItem("acad-demo", JSON.stringify(next));
      D(next);
      U(undefined);
      Z(Date.now());
    } catch (e: any) {
      U(undefined);
      M(e.message);
      throw e;
    } finally {
      busy.current = false;
      W(false);
    }
  }
  function put(...list: Row[]) {
    if (term?.archived) {
      M("Restore this semester in Settings to make changes.");
      return Promise.reject(Error("Archived semester"));
    }
    return commit({
      ...db!,
      rows: [
        ...list,
        ...db!.rows.filter((r) => !list.some((t) => t.id === r.id)),
      ],
    });
  }
  const patch = (x: Partial<Row>) =>
    commit({ ...db, profile: { ...p, ...x } }).catch(() => {});
  function remove(r: Row) {
    if (
      r.kind === "class" &&
      rows.some((t) => t.id !== r.id && t.code === r.code)
    )
      return M("Reassign or remove related records first.");
    if (confirm("Move this record to Trash?"))
      put({ ...r, deleted: today })
        .then(() => A(null))
        .catch(() => {});
  }
  const tag = (code: string) =>
    code ? (
      <span
        className="tag"
        style={{
          background: classes.find((c) => c.code === code)?.color || "#e1ebdf",
        }}
      >
        {code}
      </span>
    ) : null;
  const time = (s: string) =>
    p.format === "24h" || !s
      ? s
      : (+s.slice(0, 2) % 12 || 12) +
        s.slice(2) +
        (+s.slice(0, 2) >= 12 ? " PM" : " AM");
  const api: API = {
    saving,
    db,
    p,
    term,
    rows,
    tasks,
    classes,
    now,
    today,
    user,
    selected,
    select,
    open,
    close: () => A(null),
    go,
    commit,
    put,
    remove,
    patch,
    message: (text, change) => {
      U(change);
      M(text);
    },
    tag,
    time,
  };
  const tabs = shortcuts(p);
  const navigate = (n: string) => {
    const Icon = icons[Object.keys(views).indexOf(n)];
    return (
      <button
        key={n}
        aria-current={page === n ? "page" : undefined}
        onClick={() => go(n)}
      >
        <Icon size={20} />
        {n}
      </button>
    );
  };
  const logout = async () => {
    for (const k of Object.keys(localStorage))
      if (k.startsWith("focus:" + user)) localStorage.removeItem(k);
    for (const k of Object.keys(sessionStorage))
      if (k.startsWith("planner:" + user + ":")) sessionStorage.removeItem(k);
    await cloud!.auth.signOut();
  };
  const View = views[page],
    list = alerts(db, now),
    unread = list.filter((r) => !p.read.includes(r.key));
  const kind = modal?.kind || "",
    dark =
      p.theme === "Dark" ||
      (p.theme === "System" &&
        matchMedia("(prefers-color-scheme: dark)").matches);
  return (
    <Context.Provider value={api}>
      <div
        style={{ "--accent": p.accent } as React.CSSProperties}
        className={
          "layout " +
          (fold ? "fold " : "") +
          (dark ? "dark " : "") +
          (p.compact ? "compact" : "")
        }
      >
        <aside>
          <div className="brand">
            <img width={35} src="/book.svg" />
            <span>AcadTrack PH</span>
          </div>
          <small>WORKSPACE</small>
          {Object.keys(views).map((n, i) => {
            const Icon = icons[i];
            return (
              <button
                key={n}
                title={n + " · Alt+" + (i + 1)}
                className={page === n ? "active" : ""}
                onClick={() => go(n)}
              >
                <Icon size={19} />
                <span>{n}</span>
              </button>
            );
          })}
          <div className="account">
            <b>{p.name}</b>
            <p>
              {p.program} · Year {p.year}
            </p>
          </div>
          {cloud ? (
            <button onClick={logout}>
              <LogOut size={18} />
              <span>Sign out</span>
            </button>
          ) : (
            <small>LOCAL DEMO</small>
          )}
        </aside>
        <nav className="mobile-tabs" aria-label="Planner">
          {tabs.map(navigate)}
          <button
            className={!tabs.includes(page) ? "current" : ""}
            onClick={() => open("menu")}
          >
            <LayoutGrid size={20} />
            More
          </button>
        </nav>
        <main data-page={page}>
          <header>
            <img
              className="mobile-mark"
              src="/book.svg"
              width="32"
              alt="AcadTrack PH"
            />
            <button title="Toggle sidebar" onClick={() => F(!fold)}>
              <PanelLeft size={19} />
            </button>
            <select
              aria-label="Current semester"
              value={db.term}
              onChange={(e) => {
                commit({ ...db, term: e.target.value }).catch(() => {});
                setSelection(undefined);
              }}
            >
              {db.terms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                  {t.archived ? " · Archived" : ""}
                </option>
              ))}
            </select>
            <span className="grow" />
            <small className="sync">
              <Cloud size={15} />
              {saving
                ? "Saving…"
                : cloud
                  ? "Cloud workspace"
                  : "Local demo · sample records"}
            </small>
            <button
              title="Search planner · Ctrl+K"
              aria-label="Search planner"
              onClick={() => open("search")}
            >
              <Search size={19} />
            </button>
            <button title="Notifications" onClick={() => open("inbox")}>
              <Bell size={19} />
              {!!unread.length && (
                <span className="unread">{unread.length}</span>
              )}
            </button>
            <button title="Quick add · Alt+N" onClick={() => open("quick")}>
              <Plus size={18} />
            </button>
          </header>
          <div className="content">
            <DeviceAlerts unread={unread} />
            {cloud && (!online || syncError) && (
              <div className="card" role="alert">
                {!online
                  ? "Offline. Changes cannot be saved until you reconnect."
                  : "Could not verify cloud changes. Check your connection before editing."}
              </div>
            )}
            {msg && !modal && (
              <div role="status" className="notice">
                <span className="grow">{msg}</span>
                {undo && tasks.includes(undo.after) && !term?.archived && (
                  <button
                    disabled={saving}
                    onClick={() =>
                      put(undo.before)
                        .then(() => M("Task restored."))
                        .catch(() => {})
                    }
                  >
                    Undo
                  </button>
                )}
                <button aria-label="Dismiss notification" onClick={() => M("")}>
                  ×
                </button>
              </div>
            )}
            {stale && (
              <div className="card">
                Newer data exists. Reload before editing.{" "}
                <button onClick={() => location.reload()}>Reload</button>
              </div>
            )}
            <div className="line heading">
              <div className="grow">
                <p>
                  {new Date(today + "T12:00").toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
                <h1>{page}</h1>
              </div>
              {page === "Today" && (
                <button
                  title="Customize dashboard"
                  onClick={() => open("widgets")}
                >
                  <SlidersHorizontal size={18} />
                </button>
              )}
              {page !== "Calendar" && (
                <Button onClick={() => open(actions[page])}>
                  <Plus size={17} /> Add {names[actions[page]]}
                </Button>
              )}
            </div>
            {term?.archived && (
              <p>
                Archived semester · Restore in Settings to edit your records.
              </p>
            )}
            <Suspense fallback={<p>Opening…</p>}>
              {!term && page !== "Settings" ? (
                <section>
                  <h2>Welcome to AcadTrack PH</h2>
                  <p>
                    Set up your student profile and semester, then open Subjects
                    to import classes.
                  </p>
                  <button onClick={() => open("profile")}>
                    1. Student profile
                  </button>{" "}
                  <button className="primary" onClick={() => open("term")}>
                    2. Create semester
                  </button>
                </section>
              ) : (
                <View key={db.term} />
              )}
            </Suspense>
          </div>
        </main>
        {modal && (
          <dialog ref={dialog} key={kind} onCancel={() => A(null)}>
            <button
              aria-label="Close"
              className="close"
              onClick={() => A(null)}
            >
              <X size={18} />
            </button>
            {msg && <div role="alert">{msg}</div>}
            <Suspense fallback="Loading…">
              {kind === "search" ? (
                <SearchPlanner />
              ) : kind === "menu" ? (
                <>
                  <h2>More</h2>
                  <div className="menu-links">
                    {Object.keys(views)
                      .filter((n) => !tabs.includes(n))
                      .map(navigate)}
                  </div>
                  <div className="between">
                    <strong>{p.name}</strong>
                    {cloud && (
                      <button onClick={logout}>
                        <LogOut size={17} />
                        Sign out
                      </button>
                    )}
                  </div>
                </>
              ) : kind === "quick" ? (
                <>
                  <h2>Quick add</h2>
                  <div className="fields">
                    {[
                      "task",
                      "class",
                      "resource",
                      "attendance",
                      "session",
                      "event",
                      "log",
                      "goal",
                    ].map((s) => (
                      <button key={s} onClick={() => open(s)}>
                        + {names[s]}
                      </button>
                    ))}
                  </div>
                </>
              ) : kind === "exam" ? (
                <ExamEditor item={modal.item} />
              ) : kind === "scan" ? (
                <Scan />
              ) : kind === "widgets" ? (
                <Widgets />
              ) : kind === "inbox" ? (
                <>
                  <h2>Notifications · past 24 hours</h2>
                  <button onClick={() => open("reminders")}>
                    Reminder settings
                  </button>
                  {!list.length && <p>No reminders.</p>}
                  {list.map((r) => (
                    <div key={r.key} className="entry">
                      <span className="grow">{r.text}</span>
                      <time>
                        {new Date(r.at * 60000).toISOString().slice(11, 16)}
                      </time>
                      <button
                        disabled={saving}
                        onClick={() =>
                          patch({
                            read: p.read.includes(r.key)
                              ? p.read.filter((x: string) => x !== r.key)
                              : [...p.read, r.key],
                          })
                        }
                      >
                        {p.read.includes(r.key) ? "Mark unread" : "Mark read"}
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => patch({ read: list.map((x) => x.key) })}
                  >
                    Mark all read
                  </button>
                </>
              ) : (
                <Editor kind={kind} item={modal.item} />
              )}
            </Suspense>
          </dialog>
        )}
      </div>
    </Context.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<Root />);

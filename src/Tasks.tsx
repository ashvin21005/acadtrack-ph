import { usePlannerState } from "./usePlannerState";
import { useState, useMemo } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  type SortingState,
  type ColumnDef,
} from "@tanstack/react-table";
import {
  DndContext,
  useDraggable,
  useDroppable,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  useApp,
  done,
  due,
  fmt,
  overdue,
  priority,
  pct,
  statuses,
  shift,
  type Row,
} from "./model";
import { link } from "./cloud";
export function Bar({ value }: { value: number }) {
  return (
    <div className="bar">
      <div style={{ width: Math.min(100, Math.max(0, value)) + "%" }} />
    </div>
  );
}
function QuickDone({ t }: { t: Row }) {
  const a = useApp();
  return (
    <input
      className="quick-done"
      type="checkbox"
      aria-label={(done(t) ? "Reopen " : "Complete ") + t.title}
      checked={done(t)}
      disabled={a.saving || a.term.archived || t.status === "Cancelled"}
      onChange={() => {
        const status = done(t) ? "In progress" : "Completed";
        const after = {
          ...t,
          status,
          finished: done(t) ? "" : a.now,
          updated: a.now,
          history: [...(t.history || []), { date: a.now, status }],
        };
        a.put(after)
          .then(() => a.message(t.title + " · " + status, { before: t, after }))
          .catch(() => {});
      }}
    />
  );
}
export function TaskLine({
  t,
  onPick,
}: {
  t: Row;
  onPick?: (id: string) => void;
}) {
  const a = useApp();
  return (
    <div className="entry task-line">
      <QuickDone t={t} />
      <button
        className="plain grow"
        onClick={() => {
          onPick?.(t.id);
          a.open("task", t);
        }}
      >
        {t.title}
      </button>
      {a.tag(t.code)}
      <small className={overdue(t, a.now) ? "red" : ""}>
        {done(t) ? t.status : t.due?.startsWith(a.today) ? "Today" : fmt(t.due)}
      </small>
    </div>
  );
}
function Card({ t, onPick }: { t: Row; onPick: (id: string) => void }) {
  const a = useApp(),
    { setNodeRef, listeners, attributes, transform } = useDraggable({
      id: t.id,
    });
  return (
    <button
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className="drag"
      onClick={() => {
        onPick?.(t.id);
        a.open("task", t);
      }}
      style={{
        transform: transform
          ? "translate(" + transform.x + "px," + transform.y + "px)"
          : undefined,
        zIndex: transform ? 5 : 1,
      }}
    >
      {a.tag(t.code)}
      <strong>{t.title}</strong>
      {fmt(t.due)}
    </button>
  );
}
function Lane({
  status,
  list,
  onPick,
}: {
  status: string;
  list: Row[];
  onPick: (id: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <div className={"lane " + (isOver ? "active" : "")} ref={setNodeRef}>
      <b>
        {status} · {list.length}
      </b>
      {list.map((t) => (
        <Card onPick={onPick} key={t.id} t={t} />
      ))}
    </div>
  );
}
export function Tasks() {
  const a = useApp(),
    { tasks, classes, open, selected, select, now, term } = a;
  const [view, V] = usePlannerState<string>(
      "task-view",
      matchMedia("(max-width: 800px)").matches ? "List" : "Table",
    ),
    [q, Q] = usePlannerState("task-query", ""),
    [filter, F] = usePlannerState("task-filter", "Active"),
    [choice, C] = useState<string[]>([]),
    [sort, S] = usePlannerState<SortingState>("task-sort", [
      { id: "due", desc: false },
    ]),
    [focus, H] = usePlannerState("task-focus", "");
  const list = useMemo(
    () =>
      tasks.filter(
        (t) =>
          (!selected || selected === t.code) &&
          [
            t.title,
            t.type,
            t.code,
            t.notes,
            classes.find((c) => c.code === t.code)?.title,
          ]
            .join(" ")
            .toLowerCase()
            .includes(q.toLowerCase()) &&
          (filter === "All" ||
            (filter === "Active" && !done(t) && t.status !== "Cancelled") ||
            (filter === "Overdue" && overdue(t, now)) ||
            (filter === "Exams" && /exam|quiz/i.test(t.type)) ||
            (filter === "Projects" && /project|research/i.test(t.type)) ||
            t.status === filter),
      ),
    [tasks, classes, selected, q, filter, now],
  );
  const update = (items: Row[], status: string) => {
    if (!items.length) return;
    a.put(
      ...items.map((t) => ({
        ...t,
        status,
        finished: done({ ...t, status }) ? t.finished || now : "",
        history: [...(t.history || []), { status, date: now }],
      })),
    )
      .then(() => C([]))
      .catch(() => {});
  };
  const cols: ColumnDef<Row>[] = [
    {
      id: "check",
      size: 46,
      minSize: 44,
      header: () => (
        <input
          type="checkbox"
          aria-label="Select visible"
          checked={!!list.length && list.every((t) => choice.includes(t.id))}
          onChange={(e) => C(e.target.checked ? list.map((t) => t.id) : [])}
        />
      ),
      cell: ({ row: { original: t } }) => (
        <input
          type="checkbox"
          aria-label={"Select " + t.title}
          checked={choice.includes(t.id)}
          onChange={(e) =>
            C(
              e.target.checked
                ? [...choice, t.id]
                : choice.filter((x) => x !== t.id),
            )
          }
        />
      ),
    },
    {
      accessorKey: "title",
      header: "Requirement",
      size: 220,
      cell: ({ row: { original: t } }) => (
        <div className="line">
          <QuickDone t={t} />
          <button className="plain grow" onClick={() => H(t.id)}>
            {t.title}
          </button>
        </div>
      ),
    },
    {
      accessorKey: "code",
      header: "Subject",
      size: 105,
      cell: (c) => a.tag(String(c.getValue())),
    },
    { accessorKey: "type", header: "Category", size: 110 },
    {
      accessorKey: "due",
      header: "Deadline",
      size: 155,
      cell: ({ row: { original: t } }) => (
        <span className={overdue(t, now) ? "red" : ""}>
          {fmt(t.due)} {t.due && a.time(t.due.slice(11))}
        </span>
      ),
    },
    { accessorKey: "priority", header: "Priority", size: 90 },
    {
      accessorKey: "status",
      header: "Status",
      size: 155,
      cell: ({ row: { original: t } }) => (
        <select
          disabled={term.archived}
          value={t.status}
          onChange={(e) => update([t], e.target.value)}
        >
          {statuses.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      ),
    },
  ];
  const table = useReactTable({
    data: list,
    columns: cols,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    state: { sorting: sort },
    onSortingChange: S,
    columnResizeMode: "onChange",
  });
  const ordered = table.getRowModel().rows.map((r) => r.original);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );
  const active = list.find((t) => t.id === focus) || ordered[0];
  const steps: Row[] = active?.steps || [],
    weight = (arr: Row[]) => arr.reduce((n, x) => n + Number(x.weight || 1), 0);
  const start = [...list.map((t) => t.assigned), a.today].sort()[0],
    end = [
      ...list.map((t) => t.due?.slice(0, 10) || t.assigned),
      shift(a.today, 1),
    ]
      .sort()
      .at(-1)!;
  const pos = (d: string) =>
    pct(Date.parse(d) - Date.parse(start), Date.parse(end) - Date.parse(start));
  return (
    <>
      <div className="toolbar">
        {["Table", "Board", "Timeline", "List"].map((s) => (
          <button
            className={view === s ? "active" : ""}
            key={s}
            onClick={() => V(s)}
          >
            {s}
          </button>
        ))}
        <input
          type="search"
          aria-label="Search tasks"
          placeholder="Search tasks"
          value={q}
          onChange={(e) => Q(e.target.value)}
        />
        <select
          aria-label="Task subject"
          value={selected}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">All subjects</option>
          {classes.map((c) => (
            <option key={c.id} value={c.code}>
              {c.code} · {c.title}
            </option>
          ))}
        </select>
        <select
          aria-label="Task status"
          value={filter}
          onChange={(e) => F(e.target.value)}
        >
          {["Active", "All", "Overdue", "Exams", "Projects", ...statuses].map(
            (s) => (
              <option key={s}>{s}</option>
            ),
          )}
        </select>
        {(q || selected || filter !== "Active") && (
          <button
            onClick={() => {
              Q("");
              F("Active");
              select("");
              C([]);
            }}
          >
            Reset filters
          </button>
        )}
        {choice.length > 0 && (
          <select
            value=""
            onChange={(e) =>
              update(
                list.filter((t) => choice.includes(t.id)),
                e.target.value,
              )
            }
          >
            <option value="" disabled>
              Set selected…
            </option>
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
      </div>
      {!list.length ? (
        <div className="card">
          No matching tasks.{" "}
          <button
            onClick={() => {
              Q("");
              F("All");
              select("");
              C([]);
            }}
          >
            Show all tasks
          </button>
        </div>
      ) : view === "Board" ? (
        <DndContext
          sensors={sensors}
          onDragEnd={({ active, over }) => {
            if (over)
              update(
                list.filter((t) => t.id === active.id),
                String(over.id),
              );
          }}
        >
          <div className="board">
            {statuses.map((s) => (
              <Lane
                onPick={H}
                key={s}
                status={s}
                list={list.filter((t) => t.status === s)}
              />
            ))}
          </div>
        </DndContext>
      ) : view === "Table" ? (
        <div className="scroll">
          <table style={{ width: table.getTotalSize(), tableLayout: "fixed" }}>
            <thead>
              {table.getHeaderGroups().map((g) => (
                <tr key={g.id}>
                  {g.headers.map((h) => (
                    <th key={h.id} style={{ width: h.getSize() }}>
                      <span onClick={h.column.getToggleSortingHandler()}>
                        {flexRender(h.column.columnDef.header, h.getContext())}{" "}
                        {h.column.getIsSorted() === "asc"
                          ? "↑"
                          : h.column.getIsSorted()
                            ? "↓"
                            : ""}
                      </span>
                      <i onMouseDown={h.getResizeHandler()} />
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr
                  key={row.original.id}
                  className={active?.id === row.original.id ? "highlight" : ""}
                >
                  {row.getVisibleCells().map((c) => (
                    <td key={c.id}>
                      {flexRender(c.column.columnDef.cell, c.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <section>
          {view === "Timeline" && (
            <div className="between">
              {fmt(start)}
              <span>{fmt(end)}</span>
            </div>
          )}
          {ordered.map((t) => (
            <div key={t.id}>
              <TaskLine t={t} onPick={H} />
              {view === "Timeline" && (
                <div className="bar">
                  <div
                    style={{
                      marginLeft: pos(t.assigned) + "%",
                      width:
                        Math.max(
                          1,
                          pos(t.due?.slice(0, 10) || t.assigned) -
                            pos(t.assigned),
                        ) + "%",
                    }}
                  />
                </div>
              )}
            </div>
          ))}
        </section>
      )}
      {active && (
        <section className="task-detail" aria-label="Selected task">
          <div className="line">
            {a.tag(active.code)}
            <h2 className="grow">{active.title}</h2>
            <button onClick={() => open("task", active)}>Edit task</button>
            <button
              onClick={() =>
                open("session", {
                  title: active.title,
                  task: active.id,
                  code: active.code,
                })
              }
            >
              Plan review
            </button>
            <button
              onClick={() =>
                open("proof", {
                  title: active.title + " receipt",
                  task: active.id,
                  code: active.code,
                })
              }
            >
              Attach proof
            </button>
            <button onClick={() => a.remove(active)}>Delete</button>
          </div>
          <p>
            Priority index {priority(active, now)}/100 · {active.type} ·{" "}
            {active.minutes} min ·{" "}
            {active.scoreStatus === "Released"
              ? "Score " + active.score + "/" + active.max
              : "Score " +
                (active.scoreStatus || "not released").toLowerCase()}{" "}
            {active.platform}{" "}
            {active.link && (
              <a href={link(active.link)} target="_blank" rel="noreferrer">
                Open link
              </a>
            )}
          </p>
          <p>
            {active.notes} {active.team} {active.feedback}
          </p>
          {active.due && /exam|quiz/i.test(active.type) && (
            <b>
              {Math.max(
                0,
                Math.ceil(
                  (Date.parse(due(active) + "Z") - Date.parse(now + "Z")) /
                    3600000,
                ),
              )}{" "}
              hours remaining
            </b>
          )}
          {steps.length > 0 && (
            <>
              <h3>
                Checklist ·{" "}
                {pct(weight(steps.filter((x) => x.done)), weight(steps))}%
              </h3>
              <Bar
                value={pct(weight(steps.filter((x) => x.done)), weight(steps))}
              />
              {steps.map((s, i) => (
                <label className="entry" key={i}>
                  <input
                    type="checkbox"
                    checked={!!s.done}
                    onChange={() =>
                      a
                        .put({
                          ...active,
                          steps: steps.map((x) =>
                            x === s ? { ...x, done: !x.done } : x,
                          ),
                        })
                        .catch(() => {})
                    }
                  />
                  {s.title}
                </label>
              ))}
            </>
          )}
          {a.rows
            .filter((r) => r.kind === "resource" && r.task === active.id)
            .map((r) => (
              <button key={r.id} onClick={() => a.go("Resources", r.code)}>
                ↗ {r.title}
              </button>
            ))}
        </section>
      )}
    </>
  );
}

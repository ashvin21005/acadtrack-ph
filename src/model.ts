import { createContext, useContext } from "react";
import type { Row, DB } from "../supabase/functions/_shared/core.ts";
export * from "../supabase/functions/_shared/core.ts";
export type API = {
  saving: boolean;
  db: DB;
  p: Row;
  term: Row;
  rows: Row[];
  classes: Row[];
  tasks: Row[];
  now: string;
  today: string;
  user: string;
  open: (kind: string, data?: Partial<Row>) => void;
  close: () => void;
  go: (page: string, code?: string) => void;
  commit: (data: DB) => Promise<void>;
  put: (...list: Row[]) => Promise<void>;
  remove: (row: Row) => void;
  patch: (x: Partial<Row>) => void;
  message: (s: string, change?: { before: Row; after: Row }) => void;
  tag: (code: string) => React.ReactNode;
  time: (s: string) => string;
  selected: string;
  select: (s: string) => void;
};
export const Context = createContext<API>(null!);
export const useApp = () => useContext(Context);
export const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const statuses = [
  "Not started",
  "In progress",
  "Ready to submit",
  "Submitted",
  "Completed",
  "Needs revision",
  "Cancelled",
];
export const categories = [
  "Assignment",
  "Activity",
  "Lab",
  "Quiz",
  "Examination",
  "Project",
  "Research",
  "Presentation",
  "Reporting",
  "Performance task",
  "Group activity",
];
export const templates: Record<string, string[]> = {
  Software: [
    "Proposal",
    "Requirements analysis",
    "Database design",
    "UI design",
    "Development",
    "Testing",
    "Deployment",
    "Documentation",
    "Defense",
  ],
  Research: [
    "Introduction",
    "Related literature",
    "Methodology",
    "Results and discussion",
    "Conclusions",
    "References",
    "Appendices",
    "Defense",
  ],
  Review: ["List coverage", "Review notes", "Practice exercises", "Mock exam"],
};
export const group = (c: Row) =>
  c.group || (c.type === "Lab" ? c.code.replace(/L$/, "") : c.code);
export const fmt = (d: string) =>
  d
    ? new Date(d.slice(0, 10) + "T12:00").toLocaleDateString("en", {
        month: "short",
        day: "numeric",
      })
    : "No date";
export const names: Record<string, string> = {
  class: "class",
  task: "task",
  term: "semester",
  event: "event",
  attendance: "attendance",
  resource: "resource",
  session: "study session",
  log: "study log",
  goal: "goal",
  course: "curriculum entry",
  profile: "profile",
  prefs: "preferences",
  reminders: "reminders",
  proof: "submission proof",
};
export const init = (k: string, a: API): Record<string, any> => {
  const common = {
    kind: k,
    term: a.term?.id,
    date: a.today,
    code: a.selected || a.classes[0]?.code || "",
    title: "",
  };
  const defaults: Record<string, any> = {
    class: {
      code: "",
      units: 3,
      color: "#d9c9ff",
      type: "Lecture",
      days: [],
      start: "09:00",
      end: "10:30",
    },
    task: {
      type: "Assignment",
      assigned: a.today,
      priority: "Normal",
      minutes: 30,
      status: statuses[0],
      steps: [],
      scoreStatus: "Not released",
    },
    event: { type: "Personal", start: "09:00", end: "10:00", code: "" },
    session: { start: "10:00", end: "10:25" },
    log: { minutes: 25 },
    attendance: { status: "Present" },
    resource: { type: "Note" },
    proof: { type: "Proof" },
    course: { units: 3, status: "Planned", year: 1 },
    goal: { target: 5, type: "Tasks", start: a.today },
    term: { start: a.today },
    profile: a.p,
    prefs: a.p,
    reminders: a.p,
  };
  return { ...common, ...defaults[k] };
};

export const destinations = [
  "Today",
  "Subjects",
  "Tasks",
  "Calendar",
  "Study",
  "Progress",
  "Resources",
  "Settings",
];
export function shortcuts(p: Row): string[] {
  const list = p.mobileTabs;
  return Array.isArray(list) &&
    list.length === 4 &&
    new Set(list).size === 4 &&
    list.every((x) => destinations.includes(x))
    ? list
    : destinations.slice(0, 4);
}

import {
  id,
  dateIn,
  shift,
  type DB,
  type Row,
} from "../supabase/functions/_shared/core.ts";
export const widgets = [
  "Weekly progress",
  "Next class",
  "Priorities",
  "Schedule",
  "Recent work",
  "Study time",
  "Semester",
  "Reminders",
];
export function blank(): DB {
  return {
    profile: {
      id: id(),
      name: "Student",
      school: "",
      program: "",
      year: 3,
      tz: "Asia/Manila",
      theme: "System",
      accent: "#15583e",
      from: "08:00",
      to: "21:00",
      breakStart: "12:00",
      breakEnd: "13:00",
      limit: 180,
      focus: 25,
      short: 5,
      long: 15,
      rounds: 4,
      threshold: 3,
      classes: true,
      deadlines: true,
      overdue: true,
      attend: true,
      study: true,
      weekly: true,
      classLead: 15,
      taskLead: 1440,
      examLead: 4320,
      urgentLead: 120,
      studyLead: 10,
      week: "Monday",
      format: "12h",
      widgets,
      read: [],
      days: [],
      goal: 120,
    },
    term: "",
    terms: [],
    rows: [],
  };
}
export const subjects = [
  [
    "IT-122",
    "System Analysis and Design",
    "#e6d5ff",
    "16:00",
    "17:00",
    "25",
    "14:30",
    "16:00",
  ],
  [
    "IT-121",
    "Information Management I",
    "#c7e6ff",
    "13:00",
    "15:00",
    "3",
    "10:30",
    "12:00",
  ],
  [
    "IT-125",
    "Information Assurance and Security",
    "#ffdaba",
    "14:30",
    "15:30",
    "14",
    "13:00",
    "14:30",
  ],
  ["IT-119", "Web Systems", "#ffd3e2", "10:00", "12:00", "3", "16:00", "17:30"],
  [
    "IT-117",
    "System Integration and Architecture",
    "#ffedaa",
    "09:00",
    "10:00",
    "25",
    "07:30",
    "09:00",
  ],
  ["GE-119", "Philippine Popular Culture", "#cbf3ce", "09:00", "10:30", "14"],
  ["GE-117", "The Entrepreneurial Mind", "#bceee6", "13:00", "14:30", "25"],
];
export function sample(term: string): Row[] {
  return subjects.flatMap(([code, title, color, start, end, days, a, b]) => {
    const base = {
      term,
      kind: "class",
      title,
      code,
      color,
      start,
      end,
      days: days.split("").map(Number),
      type: "Lecture",
      units: a ? 2 : 3,
      id: id(),
    };
    return a
      ? [
          base,
          {
            ...base,
            id: id(),
            code: code + "L",
            type: "Lab",
            units: 1,
            start: a,
            end: b,
            days:
              code === "IT-119"
                ? [1, 4]
                : code === "IT-121" || code === "IT-122"
                  ? [2, 5]
                  : base.days,
          },
        ]
      : [base];
  });
}
export function demo() {
  const db = blank(),
    now = dateIn(db.profile.tz),
    d = now.slice(0, 10),
    term = id();
  Object.assign(db.profile, {
    name: "Vin",
    school: "Leyte Normal University",
    program: "BSIT",
    college: "College of Arts and Sciences",
  });
  db.terms = [
    {
      id: term,
      title: "First semester · 2026–2027",
      start: shift(d, -50),
      end: shift(d, 73),
    },
  ];
  db.term = term;
  db.rows = sample(term);
  [
    ["ER diagram", "IT-122L", "Lab", 0],
    ["Lab report", "IT-121L", "Lab", 1],
    ["Culture essay", "GE-119", "Assignment", 3],
    ["Security quiz", "IT-125", "Quiz", 5],
    ["Website project", "IT-119L", "Project", 10],
    ["Use case diagram", "IT-122", "Activity", -1],
    ["SQL joins", "IT-121", "Lab", 0],
    ["Access control", "IT-125", "Activity", 1],
  ].forEach(([title, code, type, n], i) =>
    db.rows.push({
      kind: "task",
      term,
      id: id(),
      title,
      code,
      type,
      assigned: shift(d, -4),
      due: shift(d, +n) + "T23:59",
      priority: i < 2 ? "High" : "Normal",
      minutes: 60,
      status:
        i > 4
          ? "Submitted"
          : i === 0 || i === 4
            ? "In progress"
            : "Not started",
      finished: i > 4 ? shift(d, -1) + "T15:00" : "",
      steps:
        i === 0
          ? [
              { title: "Identify entities", done: true },
              { title: "Map relationships" },
            ]
          : i === 4
            ? [
                { title: "Wireframes", done: true },
                { title: "Build pages" },
                { title: "Testing" },
              ]
            : [],
      scoreStatus: "Not released",
    }),
  );
  db.rows.push(
    {
      id: id(),
      kind: "resource",
      term,
      title: "SQL joins",
      code: "IT-121",
      type: "Note",
      notes:
        "INNER JOIN returns matching rows. Review LEFT JOIN and NULL handling.",
      date: d,
    },
    {
      id: id(),
      kind: "log",
      term,
      date: d,
      title: "Security review",
      code: "IT-125",
      minutes: 30,
    },
  );
  return db;
}

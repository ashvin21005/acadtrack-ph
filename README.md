# AcadTrack PH

[Open AcadTrack PH](https://acadtrack-ph.pages.dev/) · [Set up your subjects and weekly schedule](START-HERE.md) · [Mobile preview](preview/Mobile.png)

![Running desktop demo](preview/Today.png)
A responsive academic planner for one private workspace per student. The local demo uses an illustrative third-year BSIT load from Leyte Normal University, with seven groups, twelve class components and 21 units. No enrollment photo, student ID, payment information or personal credentials are included. The assignments, dates and progress are examples. Check the timetable before relying on it.

**Start with the demo.** You need a current desktop browser, Node.js 22.12+ or 24 LTS and npm. The first install requires internet. Extract the ZIP, open the folder containing package.json in VS Code, and use its terminal.

```sh
npm ci
npm run dev
```

Open the local address Vite prints, usually http://localhost:5173. On Windows you can run npm.cmd if PowerShell blocks npm.ps1. Stop with Ctrl+C. No PHP, Docker, XAMPP, card, cloud account or paid API key is needed for this demo. Do not expose the dev server to your network.

Without Supabase settings, development mode uses this browser's local storage. Anyone using the same browser profile can access these sample records. Use fictional information. Settings → Reset local demo clears the sample workspace. Account authentication, cloud files, reminders by email and multi-device saves require a configured backend. A normal production build refuses to start without cloud settings.

**For a live website, follow [DEPLOYMENT.md](DEPLOYMENT.md)**. It covers a fresh Supabase project, private storage, Cloudflare Pages, Google login, SMTP, Brevo, scheduled email and acceptance checks. Setup is manual. Nothing is published by downloading this code.

## How to use the app

1. In cloud mode, register and complete your profile. Create a semester with actual start and end dates. Use Asia/Manila for the Philippine timetable. Settings manages additional semesters and archived records.
2. Open Subjects → Import enrollment. Choose the built-in LNU template, paste course codes, upload a printed English form or add classes individually. Check days, dates, units and every meeting. Enter class rooms and instructors. A lab such as IT-122L groups under IT-122. Use the optional group code for exceptions.
3. Add a task with a subject, title, category, assignment date and estimate. The deadline is optional. Type custom categories directly. Use an exact time for a deadline. Add notes, submission links and a checklist. Use Review for exam topics, Research for thesis chapters and Software for project milestones. Weights are relative. Team assignments are personal notes.
4. In Tasks choose a row title to see details. Sort by clicking headers and drag the edge to resize. Use checkboxes for bulk changes. Use Board to drag between statuses, Timeline for duration and List for checkoffs. The initial Active filter hides finished work. Switch to All, Submitted, Exams or Projects to find it again.
5. Mark Submitted or Completed when appropriate. The edit form records the submission time, optional score, feedback and history. Use Needs revision to reopen. Attach proof as a file or URL. Recording a submission does not send coursework to an instructor. Optional scores never affect progress. There is no GWA, grade prediction, or missing-score penalty.
6. Calendar displays recurring classes, events, exam and task deadlines. Select a time to add a meeting. To move one meeting, add a Cancellation for its class and day, then a Makeup event at the new time. A Holiday suppresses regular classes. Export a snapshot as ICS for a calendar in the same time zone. Import the file once to avoid duplicate events. There is no two-way Google Calendar sync.
7. Record attendance from Today or Subjects. Under Progress → Attendance you can correct entries. One entry per class code per day. Cancelled and unrecorded entries do not count. Settings controls late arrivals, excused meetings and the personal absence threshold.
8. Study → Suggest next 7 days fits unfinished estimated work around classes, personal events and a daily break. Review the proposal before accepting. Add travel or other commitments as calendar events. Edit or remove proposed sessions after accepting. Use the focus timer and confirm the completed block to log it. Timer state is saved in this browser. Return to Study to resume. Chimes depend on browser permissions and an open timer screen.
9. Progress filters by period and class. Task reports use deadline, falling back to assigned date. Completion counts submitted and completed tasks once, excluding cancelled items. On-time counts use dated submissions. A study goal uses actual logged minutes. The semester bar measures elapsed calendar time. Curriculum progress only includes explicitly passed or credited units. No official academic result is inferred.
10. Resources accepts Markdown, tables, code snippets, links and private files. Pin notes, add tags and search. Original screenshots may contain personal information. Images over 500 KB are compressed before upload. Keep original evidence separately. Private storage supports PDF, PNG, JPEG, WebP, TXT, DOCX, PPTX and XLSX up to 5 MB per upload. Use restricted Drive or repository links for larger files.
11. Settings → Download backup exports JSON with file references. Download original attachments separately. Restore only a trusted unchanged backup from your own account. Restore replaces current records, including semester history. Download a fresh backup first. Trash supports recovery until purged. Archive a semester to stop its reminders and preserve it for review.
12. Alt+1 through Alt+8 switch modules. Alt+N opens quick add. Escape closes a dialog. Today → sliders changes widget order, visibility and width. Settings controls appearance, study rules and notification preferences.

## Implementation notes

- React, TypeScript, Vite, Tailwind, a shadcn-style Radix button, Lucide, TanStack Table, dnd-kit, FullCalendar, Recharts and browser-side export libraries. Inter is bundled. Phone and tablet layouts use a bottom navigation bar. Wide tables and boards scroll inside their panels. The app runs in the browser and requires a connection to sync.
- src/main.tsx handles auth, navigation, dialogs and workspace writes. src/Editor.tsx contains form definitions. src/data.ts contains the editable example. supabase/functions/_shared/core.ts is used by both the frontend and reminder service.
- The cloud version deliberately stores one versioned JSONB document per account instead of dozens of relational tables. Postgres enforces owner-only reads. Updates use an authenticated compare-and-swap RPC with a 3 MB document cap. Binary attachments are separate. A stale client must reload and redo its unsaved edit. Realtime signals newer saves. This design favors personal use and small pilots, since writes replace the whole document and reminders read opted-in workspaces.
- Academic timestamps are local wall-clock times in the chosen zone. Use a consistent timezone. The priority index uses urgency (40), importance (25), estimated time pressure (20) and remaining checklist work (15). It is a planning heuristic. If estimates are missing the default is 30 minutes. It cannot predict learning outcomes.
- OCR is assisted entry. Tesseract.js processes images locally and downloads worker, WASM and English language assets on demand. PDF.js reads up to the first four pages. The importer parses common LNU rows such as IT-125 Security 2 2:30-3:30 pm MTh LAB1. Repeated codes stay visible for review. The sample timetable is only used when explicitly selected. Review any proposed group against the original and compare the calculated units against the printed total. It does not reliably infer arbitrary school layouts, instructors, rooms or student identity. Manual entry works if downloads fail.
- In-app notifications cover the last 24 hours and refresh while the site is open. Optional email is disabled by default. The personal deployment supports one verified recipient and at most one planner link per Manila day. It is not an exact-time alarm. No SMS or paid AI.
- No external classroom integration, shared editing by project members, paid calendar extensions or automatic cloud backup. Export regular backups. A large public rollout needs normalized storage, monitoring, abuse controls and capacity testing.

## Verification

```sh
npm test
npm run build
```

Tests use Node's built-in test runner and an embedded PostgreSQL engine with mocked authentication roles. They do not need your database credentials. Large optional library chunks may produce a build advisory. OCR, PDF processing, calendar, reports and charts load on demand.

For browser checks, start an unconfigured demo at http://127.0.0.1:5173 using `npm run dev -- --host 127.0.0.1`. In another terminal run `npx playwright install chromium` and `npm run test:desktop`. The test uses its own disposable browser profile. CHROMIUM_PATH can point to an installed executable. Do not run against a live account. Run `node tests/responsive.mjs` against the same local demo for 320, 390, 768 and 1366 px checks. See [TESTING.md](TESTING.md) for coverage and cloud checks.

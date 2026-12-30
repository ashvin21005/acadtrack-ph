# Verification record

## Local results

- TypeScript and Vite production build passed. Build warnings include ignored use-client hints from Lucide and large chunks, particularly the Excel dependency. The latter is imported when exporting.
- Eleven automated tests passed. The tests exercise undisclosed scores, overdue and revised work, grouping inputs, recurring timetable exceptions, schedule fitting, double scheduling, discarded reminders, date boundaries, sample lab days, enrollment text parsing and SQL ownership/version conflicts.
- The SQL test uses PGlite with a simulated auth.uid and two accounts. It exercises the core schema before the storage/publication block. It does not simulate Supabase Storage, Vault, Realtime or hosted auth.
- The two Edge Functions passed Deno type checking using the installed npm modules. No cloud secrets were used.
- Chromium desktop smoke checks covered all eight destinations, creation and submission without a score, reload, Board, suggested study sessions, CSV, PDF, XLSX and ICS download events, enrollment code input, starting a fresh semester, applying the 12-class template, attendance and dark theme. The screenshot in preview is from the running demo.
- The browser test checks that downloads complete. Manually check formatting with actual data, particularly long descriptions and non-Latin characters. The PDF uses standard jsPDF fonts, so Excel is preferable for names outside those fonts.

## Before inviting another user

Use synthetic information and disposable test accounts. Verify each item in the hosted environment.

- [ ] Confirm email, recovery and Google OAuth callbacks return to your own URL. Sign in again after logout.
- [ ] Create two users. Save distinct records in each. Verify the other account cannot see them. Verify signed-out visitors see only sign-in.
- [ ] On one account open two tabs, edit the first, then try saving stale data in the second. Expect a conflict. Reload the second tab.
- [ ] Upload a small harmless PDF as proof. Check that the student-files bucket remains private. Download under the owner, then confirm no public link is exposed. Test purge only with disposable data.
- [ ] Import a redacted image and an example PDF. Compare every recognized line with the original. Test a lab, a noon crossover, Tuesday/Friday, and a manual correction.
- [ ] Try a cancelled class and makeup event. Verify class changes, overlapping meetings, and planner breaks.
- [ ] Submit an activity without a score. Check it counts once. Return for revision, then submit again. Review history.
- [ ] Run a short timer. Verify pause, refresh, resume, completion, manual logging and daily goal.
- [ ] Test the cron schedule with a verified opt-in account and a due task. Verify a new daily slot, Brevo log, delivery and no second digest on the same day. Check an opted-out account.
- [ ] Export JSON plus separate file copies. Restore in a disposable test workspace. Verify archive and restoration. Test account deletion only on an account deliberately created for deletion.
- [ ] Check quota dashboards and suspend registration if sharing is not intended.

No deployment, real emails, real storage uploads, hosted account deletion or real enrollment image OCR were performed during packaging.

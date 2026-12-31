# Testing AcadTrack PH

## Continuous integration

Pull requests run [AcadTrack CI](.github/workflows/ci.yml). A new push to the same PR cancels its older check. For a manual check without publishing, choose **Actions → AcadTrack CI → Run workflow**.

On pushes to `main`, [Verify and publish AcadTrack](.github/workflows/pages.yml) calls the same checks once. Its manual trigger can also publish. The existing Cloudflare job still requires a successful check, `main` and `PAGES_DEPLOY_ENABLED=true`. CI receives no deployment secrets and publishes neither test build.

## Run the checks locally

Use Node.js 24, npm, Bash and Python 3. Leave ports 5173, 5197 and 5198 free. On Linux, run these commands from the repository root.

```bash
npm ci --no-audit --no-fund
npm test
VITE_SUPABASE_URL=https://qa.invalid VITE_SUPABASE_PUBLISHABLE_KEY=test-only \
  npm run build -- --outDir dist-qa
VITE_SUPABASE_URL='' VITE_SUPABASE_PUBLISHABLE_KEY='' \
  node_modules/.bin/vite build --mode demo --outDir dist-demo
node_modules/.bin/playwright install --with-deps --only-shell chromium
bash tests/browser.sh --built
```

The production-mode build runs TypeScript first. The browser script serves both builds on loopback and stops its servers on exit. Use `--built` only with fresh test builds. For a browser-only rerun after edits, use `bash tests/browser.sh` to rebuild both. To use an installed Chromium, skip the Playwright install and export `CHROMIUM_PATH` with its executable path.

## Coverage and limits

[PR #1](https://github.com/ashvin21005/acadtrack-ph/pull/1) reported 21 unit tests and six browser suites locally. [Run #2](https://github.com/ashvin21005/acadtrack-ph/actions/runs/52907895276) passed 22 tests and seven suites on `441b333`, including recovery and workspace checks. The commands discover tests from `tests/*.test.mjs` and use the suite list in `tests/browser.sh`.

- Node tests cover planning, attendance, enrollment and semesters. PGlite checks ownership, stale writes and recovery using simulated accounts.
- Chromium covers navigation, task and exam editing, downloads, mobile touch, planner regressions, search and backup/restore. Responsive checks use 320, 390, 768 and 1366 px. Check exported file formatting manually, especially long descriptions and non-Latin text.
- The cloud-sync suite intercepts requests to `https://qa.invalid` for sign-in, saves, reloads and conflicts. Live Supabase Auth, Storage, Realtime, scheduled email, Edge Functions and physical devices require separate verification.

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

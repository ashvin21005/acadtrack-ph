# Publish AcadTrack PH on free plans

The simplest route is a local production build and Cloudflare Pages Direct Upload. No GitHub account, domain purchase, Docker or VPS is required for this route. You need the internet, access to your email, Node.js 22.12+ or 24 LTS, and your own cloud accounts. Use a fresh project. Do not share account credentials in chat.

## 0. Keep the budget at zero

- Check [Cloudflare Pages](https://www.cloudflare.com/products/pages/), [Supabase pricing](https://supabase.com/pricing) and [Brevo limits](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan) before signing up. Choose Free only. Skip upgrades, credit-based trials, payment details, domains and paid extensions. If a provider requires billing, stop that step. The local demo will still work.
- At review time Supabase Free listed 500 MB database space and 1 GB of file storage. Free projects can pause after a week of low usage. A pause can stop login, sync and scheduled email. Restore the project in the Supabase dashboard. See [pausing](https://supabase.com/docs/guides/platform/free-project-pausing). Do not depend on the site as your only deadline reminder.
- Brevo Free lists 300 emails per day across authentication and reminders combined. Sender approval and deliverability are provider-dependent. Without email service, use Google OAuth and in-app notifications. No email from this app is guaranteed to arrive.
- This setup is for a personal workspace or small trusted pilot. Keep signups closed after provisioning your account if you are the only user. Do not enable public registration for a large class without storage caps, rate limiting, backups and a security review.

## 1. Prepare your desktop

1. Extract the archive. Open the folder containing package.json in VS Code. Keep the supabase and public folders intact.
2. Open Terminal → New Terminal. Run the following commands individually.

```sh
node -v
npm -v
npm ci
npm test
```

If Node is missing install the LTS release from [nodejs.org](https://nodejs.org/). If a Windows execution policy blocks npm.ps1, substitute npm.cmd and npx.cmd in the commands. No administrator permissions should be necessary to run the project.

## 2. Create the database

1. Sign in at [Supabase](https://supabase.com/dashboard). Create a Free organization and one new project. Select an available nearby region such as Singapore. Save the generated database password privately. Do not paste it into the web app.
2. After initialization, open SQL Editor → New query. Open **supabase/schema.sql** locally and copy the entire file. Run once in this new project. This creates the workspace table, the save function, the mail dispatch table, a private student-files bucket, row policies and Realtime publication membership. Do not rerun on a populated database.
3. Verify that Table Editor shows workspaces and mail_dispatch. In Storage, student-files must be private. Do not create a public read policy. See [storage access](https://supabase.com/docs/guides/storage/buckets/fundamentals).
4. From Connect or Project Settings → API Keys, copy the project URL and the **publishable** key. The URL looks like https://PROJECT_REF.supabase.co. The project reference is the part before .supabase.co. Never copy the secret key, service_role key, JWT secret or database password into Vite.

## 3. Configure and build

1. Copy .env.example to .env.local in the project root. Windows PowerShell can use `Copy-Item .env.example .env.local`. On macOS or Linux use `cp .env.example .env.local`. Check that the file name does not end with .txt.
2. Replace both placeholders. Only use the Google flag if completing step 6.

```dotenv
VITE_SUPABASE_URL=https://PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
VITE_GOOGLE_LOGIN=false
```

3. Stop any running Vite server and run the following.

```sh
npm run build
npm run preview
```

4. Open the preview address printed in the terminal. You should see Sign in. Local demo records stay separate. If you see a configuration warning, check both names and rebuild. Press Ctrl+C to stop the preview. The folder **dist** is the only folder to upload.

## 4. Publish the frontend

1. In [Cloudflare](https://dash.cloudflare.com/) open Workers & Pages → Create application. Choose Pages, then Direct Upload or Drag and drop your files. UI labels may change. [Direct Upload guide](https://developers.cloudflare.com/pages/get-started/direct-upload/)
2. Pick an available project name. Drag **dist** into the upload area. Do not upload the project ZIP, .env.local, node_modules or supabase folder.
3. Deploy and copy the assigned HTTPS address, for example https://your-project.pages.dev. The sign-in page will be public. Academic records require authentication.
4. In Supabase Authentication → URL Configuration set Site URL to the assigned origin. Add exact redirect URLs for the production home page and password recovery, replacing the example host.

```text
https://your-project.pages.dev/
https://your-project.pages.dev/?reset=1
```

For testing add the equivalent localhost URLs only if needed. Avoid broad wildcards. Test a refresh and the sign-in page at the production URL.

**Optional Git alternative**. Instead of Direct Upload, create a private GitHub repository with the project sources, omitting secrets and local artifacts. Create a Git-connected Pages project with the repository root containing package.json, build command `npm run build`, output `dist`, environment variable NODE_VERSION set to 24, and the three VITE variables above. A Direct Upload project cannot simply switch to Git integration. See [Pages build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/).

## 5. Configure authentication email

1. In Supabase → Authentication → Providers enable Email and an appropriate password policy. For immediate dashboard access, turn off **Confirm email** in the signup settings. This allows unverified addresses. Enable confirmation if the deployment requires proof of email ownership. Supabase's default test sender has strict recipient and rate restrictions. See [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp).
2. On [Brevo](https://www.brevo.com/) create a free account, verify a sender you control and complete any required account checks. If sender approval requires a domain you cannot provide, skip email and use step 6. Do not purchase a domain for this guide.
3. In Brevo SMTP & API obtain the SMTP server, port, login and SMTP key. In Supabase Authentication → Emails → SMTP Settings enable custom SMTP, enter the verified From address, display name AcadTrack PH and the supplied SMTP credentials. An SMTP key and a Brevo API key serve different functions.
4. Register on the deployed site. Expect Today to open immediately when email confirmation is disabled. Otherwise confirm the email and log in. Try Reset password, follow the emailed link and set a new password. If you only want one student account, turn off new user signup after creation. Check sender logs and spam if messages do not arrive.

## 6. Optional Google sign-in

1. Open [Supabase Google setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google). In Google Cloud create an OAuth web client, configure the consent screen and add your account as a test user if required.
2. Set the authorized JavaScript origin to the Pages origin. Use the exact authorized callback URI displayed by Supabase's Google provider, usually https://PROJECT_REF.supabase.co/auth/v1/callback.
3. Save the client ID and client secret in the Supabase Google provider, enable it, and set VITE_GOOGLE_LOGIN=true in your build settings. Rebuild and redeploy dist. Sign in with Google. Google sign-in alone does not authorize Drive or Calendar access.

## 7. Deploy backend functions

For the CLI path use a terminal in the extracted project root. Replace PROJECT_REF with your actual reference. This example uses CLI server-side bundling.

```sh
npx supabase@latest login
npx supabase@latest functions deploy delete-account --project-ref PROJECT_REF --no-verify-jwt --use-api
```

The CLI login opens an authorization workflow. Do not place access tokens in the repository. The delete function validates the caller inside the function using Supabase Auth getUser with the bearer token, then operates only on that user's storage folder and account. The flag disables the separate legacy JWT gateway check. Do not remove the validation code. See [CLI reference](https://supabase.com/docs/reference/cli/supabase-functions-deploy).

## 8. Optional private reminder email

Skip this for normal use. In-app reminders work without Brevo. These instructions are for a fresh installation only. Do not rerun setup on the existing AcadTrack PH project.

1. Run supabase/reminder-setup.sql after schema.sql. This creates an empty recipient table and generates the scheduler secret in Vault. In your private SQL editor follow the comment at the end to allow exactly one verified user who wants this feature.
2. Use an active transactional template with a link to your planner. The reminder function expects template ID 1. Adjust the ID for your own account. Store BREVO_API_KEY only in Supabase Edge Function Secrets.
3. Deploy with `npx supabase@latest functions deploy reminders --project-ref PROJECT_REF --no-verify-jwt --use-api`. The function checks a private scheduler token through the service-only database function and never sends academic content.
4. In Supabase Vault set project_url to your Supabase project HTTPS origin without a trailing slash. Run supabase/schedule.sql once. It checks every five minutes, with one attempt per Manila day when alerts exist.
5. Enable the planner link checkbox in Settings → Reminders and save. Check the function logs and provider delivery report. To stop, clear the checkbox or run `select cron.unschedule('acadtrack-digest');`.

## 9. Check before using real data

Complete [TESTING.md](TESTING.md). Confirm separate accounts cannot see one another's records or download one another's files. Do not use the app as a sole backup. Save copies after major changes. Monitor database size, storage, egress, Edge Function usage and email quotas.

## Updating and troubleshooting

- A local update needs a new build and Pages deployment. Reuse the same database. Never rerun schema.sql to update the frontend.
- Missing project variables require rebuilding dist. They are compiled into the client.
- A save conflict means another tab saved first. Copy any unsaved text, reload and reapply only your intended edits.
- A denied upload can indicate a missing policy, wrong file format, a file larger than 5 MB, or insufficient storage. Use a private link for large files. Do not make the bucket public.
- Missing email can indicate an inactive project, an unverified sender, quota, wrong Vault names, disabled opt-in, existing daily dispatch, or provider delay.
- If a function returns 401 or 403, check the login session or the Vault scheduler token. Never expose the service key or bypass the function's checks.
- A small laptop may take longer when processing OCR, installing dependencies or exporting large reports. Use a cropped image containing the class table or paste one class per line.

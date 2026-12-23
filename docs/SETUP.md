# Setting up Nexus Attendance

For whoever looks after the club's accounts. Do this once, at least a week before your first event. Everything used here is free.

There are two copies of the system. **Test** is for trying things out. **Live** is for real events. Never import real students into test, or practise on live.

You'll need the club's Google account, a Vercel account and a Supabase account, and this repository on your computer with [Node.js](https://nodejs.org) 22 or later. Run `npm install` in its folder first.

## 1. Database (Supabase)

Do this for the live project. The test project already has its tables.

1. Open the project in Supabase. Its **project ref** is the 20 letters in the address, after `/project/`.
2. In a terminal, inside this folder, sign in and create the tables:
   ```
   npx supabase login
   npx supabase db push --remote=<project-ref>
   ```
   It lists the changes and asks before making them.
3. Collect three values for step 4:
   - `SUPABASE_URL` is `https://<project-ref>.supabase.co`.
   - `SUPABASE_PUBLISHABLE_KEY` is under **Settings > API Keys**. Use the *publishable* key, never the secret one.
   - `DATABASE_URL` is under **Connect > Transaction pooler**. It uses port `6543`. Replace `[YOUR-PASSWORD]` with the database password.

## 2. Google sign-in

1. In [Google Cloud](https://console.cloud.google.com), create a project called Nexus Attendance.
2. Open **Google Auth Platform** and fill in **Branding**. Under **Audience** choose **External**, then press **Publish app** so the status is **In production**. If you leave it in testing, only people you list by hand can sign in.
3. Under **Clients**, create a client of type **Web application**. Under **Authorised redirect URIs** add one line per Supabase project:
   `https://<project-ref>.supabase.co/auth/v1/callback`
4. In Supabase, open **Authentication > Sign In / Providers > Google**. Turn it on and paste the client ID and client secret.
5. Still in Supabase, open **Authentication > URL Configuration**:
   - **Site URL**: your website's address, such as `https://attendance-qr.vercel.app`
   - **Redirect URLs**: the same address followed by `/auth/callback`. On the test project also add `http://localhost:3000/auth/callback`.
6. On the live project only, turn the **Email** provider off. Nobody signs in with a password, and the site ignores accounts that didn't come from Google. (The automated tests need it on in the test project.)

## 3. The Gmail account that sends passes

Use an account the club has had for a while. Google is more likely to block a new one that suddenly sends hundreds of emails.

1. Turn on **2-Step Verification** in the Google account's security settings.
2. Go to <https://myaccount.google.com/apppasswords>, create one called Nexus Attendance and copy the 16 letters.

## 4. Website settings (Vercel)

In the Vercel project, open **Settings > Environment Variables**. Add these for **Production** with the live values. **Preview** should only ever hold test values.

| Name | Value |
|---|---|
| `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | From step 1 |
| `INITIAL_ADMIN_EMAILS` | Google addresses that are always admins, separated by commas. They can't be removed from the Team page, so you can't lock yourselves out. |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | From step 3 |
| `ENABLE_STUDENT_DASHBOARD` | `true` to let students see their pass and ask questions, `false` to run without it |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | For student alerts. Run `npx web-push generate-vapid-keys`. Leave both out to turn alerts off. |

Don't add `EMAIL_TRANSPORT` to Production. With the value `test` it marks passes as sent without sending anything.

Settings only apply to new versions of the site, so after changing one, open **Deployments** and choose **Redeploy** on the latest production deployment.

## 5. Check it

1. Open the site and sign in with an address from `INITIAL_ADMIN_EMAILS`. You should land on the dashboard.
2. On **Team**, add an OC and ask them to sign in. They should land on the scanner.
3. On **Queue**, there should be no yellow notice about test mode or missing email.
4. In Vercel, open **Schedules**. `keep-database-awake` should be listed. Press **Run Schedule** and check it succeeds. It visits the database every morning, because Supabase pauses free projects after about a week without use.
5. Register yourself as a participant, flush the queue, and scan the pass that arrives.

## Working on the code

Copy `.env.example` to `.env.local` and fill it with **test** values.

| Command | What it does |
|---|---|
| `npm run dev` | Runs the site at `http://localhost:3000` |
| `npm test` | Checks the rules (cleaning, limits, check-in, permissions) on a throwaway database |
| `npx playwright test` | Runs a whole event in Chrome. **It erases the test project first**, and refuses to run against any other. It also needs `SUPABASE_TEST_URL` and `SUPABASE_TEST_SECRET_KEY` in `.env.local`. |

To change the tables, add a new file in `supabase/migrations`. Never edit one that has already been applied.

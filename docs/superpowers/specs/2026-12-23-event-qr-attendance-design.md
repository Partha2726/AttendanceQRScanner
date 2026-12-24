# Nexus Event QR Attendance: Design and Implementation Plan

## Context

Nexus, a college club, needs one free web app to run an event: import registrations from a CSV, email branded QR passes, and check people in by phone across several rounds. It also needs an optional student dashboard. The sources are `Event QR Attendance & Ticketing System - Final PRD.pdf` (authoritative) and `Qr Code.pdf` (fills gaps). The repo has only a licence and a Python `.gitignore`, so everything here is new.

**Decided with you**
- Fully free to run. Slower is acceptable.
- Nexus only, one event at a time: export, reset, then run the next event.
- Vercel + Supabase, with passes sent through a free Gmail account.
- The queue handles any event size, using a daily cap and pause/resume.

**Not building:** multiple clubs, several events at once, public sign-up forms, payments, offline scanning.

**It has failed if** an OC sees green for a check-in that wasn't saved, a reset accidentally re-emails everyone, or a student's pass won't scan at the door.

## Approaches considered

| Approach | Outcome |
|---|---|
| **A. Next.js on Vercel + Supabase; the admin's tab drives sending** | **Chosen.** About 450 emails a day, no server to keep alive. The tab must stay open while sending. |
| B. Same app, Google Apps Script sends | Rejected: 100 emails a day on a free account, plus a second codebase. |
| C. Everything on a club laptop | Rejected: check-in would depend on one laptop and its internet. |
| Separate server on Render's free tier | Ruled out: it blocks Gmail's SMTP ports. |

## Problems in the PDFs, and how the plan handles them

| # | Problem | Resolution |
|---|---|---|
| 1 | The QR sample crashes in Node (`window` is undefined). It never passes `jsdom` or `nodeCanvas`, and `getRawData` ignores its second argument. It also runs its demo whenever it is imported. | Keep every styling value, fix the setup, drop the demo block. |
| 2 | "Clear Progress" resets status to `PENDING`, so the next flush emails everyone again. | The dialog clears attendance only. Resetting email status is a separate checkbox, off by default. |
| 3 | Clear Progress keeps the participants, so the next event would mix with the last one. | **Added:** a "Start new event" option that also deletes participants, rounds and queries. |
| 4 | No way to add admins or OCs. | **Added:** a Team page, plus an `INITIAL_ADMIN_EMAILS` setting so you can't be locked out. |
| 5 | No way to fix a mistyped email, so a retry would fail forever. | **Added:** edit name and email on the Participants page. |
| 6 | Manual search is "Name or Reg" in one PDF and "Reg or Email" in the other. | Search all three. |
| 7 | One email may cover several people, such as a team leader registering everyone. | Only the registration number is unique. The dashboard shows every pass for that email. |
| 8 | A pass in `localStorage` alone isn't offline access, because the page itself won't load. | A small service worker caches an offline pass page. Sign-out deletes cached passes. |
| 9 | iPhones only allow web push after "Add to Home Screen". | Show those steps on iPhones. Email stays the dependable channel. |
| 10 | `.gitignore` hides `lib/` and doesn't ignore `node_modules` or `.env.local`. | Replace it with a Node/Next.js one before any other file is added. |

## Tech stack

```
 Admin laptop     OC phone     Student phone
        \            |            /
         \           |  HTTPS    /
          v          v          v
      Next.js app on Vercel (pages + API)
        |               |              |
        v               v              v
   Supabase          Gmail        Browser push
 login + database   QR passes       alerts
```

Browsers never touch the database. Every request goes through the app, which checks the person's role first.

| Part | Choice | Why | Not chosen |
|---|---|---|---|
| App | Next.js, TypeScript | Screens and API in one project and one deploy. The QR library is JavaScript, so emails and the dashboard share one style file. | React + Express: two projects, and it needs an always-on server. Django/Flask: the QR library won't run in Python, so passes would need a second implementation. |
| Hosting | Vercel | Free, HTTPS included (phone cameras require it), allows Gmail sending | Render free: blocks Gmail's ports. Laptop: single point of failure. |
| Database | Supabase Postgres | The database itself enforces "one check-in per person per round" and "one active round" | Firebase: server functions need a billing account, and these rules would be hand-written. MongoDB: workable, but this data is naturally linked tables. |
| Login | Supabase Auth + Google | Comes with the database, so one less service | Auth.js: good, but another piece to configure |
| Email | Nodemailer + Gmail | About 500 a day, no domain needed | Resend: 100 a day. Brevo: 300 a day with its branding. Such services generally expect a domain you own. |
| Scanner | `html5-qrcode` | Named in the PRD; runs in the phone's browser | Native app: app stores and installs for every OC |
| Styling | Tailwind, designed with Impeccable | Consistent screens, with automatic design checks | A ready-made component kit: quicker, but looks generic |

## Frontend design with Impeccable

[Impeccable](https://github.com/pbakaus/impeccable) is a design toolkit for the coding agent. It isn't part of the app students download.

1. **Install (Phase 0, after the app skeleton exists):** `npx impeccable install` for this project only, with its design hook on. Then you reload Claude Code.
2. **`/impeccable init`:** writes `PRODUCT.md` (users, purpose, constraints). Most answers come from this plan; it asks you only about the gaps.
3. **Set the look (start of Phase 1):** use it to design the admin shell and the scanner first, since they are the two extremes. Navy `#001220`, ocean blue `#0077b6` and the Nexus logo are fixed inputs. You approve the look, which is recorded in `DESIGN.md`, before other screens are built.
4. **Every screen after that:** build from `DESIGN.md`, then run `/impeccable audit`. Run `critique` on the scanner, dashboard and student pass, and `polish` and `harden` in Phase 7.

- Scan results use green/red **plus** an icon and large text, because some OCs may be colour-blind. Impeccable's suggestions never override this or the QR styling values.
- Impeccable replaces the other design skills installed here, so advice doesn't conflict.
- Its hook runs automatically after UI edits without asking, and may download its checker program once. It also asks once about anonymous telemetry; that's your choice.
- Commit `PRODUCT.md`, `DESIGN.md` and its shared config. Ignore its caches and screenshots.

## Architecture

- **App:** Next.js 16 (App Router, TypeScript) and Tailwind, one project on Vercel Hobby.
- **Data:** Supabase Postgres, reached only from the server. Row-level security is on with no policies, and execute rights on our SQL functions are revoked from public roles, so the browser's public key can read nothing.
- **Login:** Supabase Auth with Google, which issues the JWT session. Role is looked up on every request (admin, then OC, then student), so removing someone takes effect immediately. An unknown email gets a page showing which address they used.
- **Live updates:** the dashboard polls every 3 seconds while visible. This avoids opening the database to browsers for realtime.
- **Atomic work in SQL functions:** `check_in`, `register_walk_in`, `activate_round`, `claim_email_batch`, `reset_event`.

### Tables

| Table | Key points |
|---|---|
| `staff` | `email` (lowercase, primary key), `role` ADMIN or OC |
| `participants` | `reg_number` unique, `email`, `qr_token` UUID v4 unique, `email_status`, `email_error`, `claimed_at`, `is_walk_in` |
| `rounds` | `name`, `scheduled_time` (display only), `is_active` with a partial unique index allowing one active round |
| `attendance_logs` | `UNIQUE(participant_id, round_id)`, `checked_in_at`, `scanned_by`, `method` SCAN, MANUAL or WALK_IN |
| `email_sends` | One row per accepted email. Drives the rolling 24-hour cap and **survives every reset**, because Gmail's count does too |
| `support_queries` | category, message, status, response |
| `push_subscriptions` | keyed by login email, endpoint unique |

### Main code layout

```
supabase/migrations/          tables, indexes, SQL functions, permissions
src/lib/qr/                   style.ts (shared), render-server.ts, render-client.ts
src/lib/{auth,db,csv,email,push}/
src/app/admin/                dashboard, participants, queue, rounds, queries, logs, team
src/app/scan/                 scanner, walk-in form, manual search (OCs and admins)
src/app/student/              passes, support, alerts
src/app/api/                  route handlers; each checks the role first
public/sw.js                  push and offline pass
PRODUCT.md, DESIGN.md         Impeccable's product and design records
docs/SETUP.md, docs/EVENT-DAY.md
```

## Key behaviours

**Check-in.** The server records the scan and returns one of these. The phone never shows green before that reply.

| Result | Phone shows |
|---|---|
| Checked in | Green, chime, vibration where supported, name, reg number and round |
| Already checked in | Red, original time and who scanned them |
| Unknown code | Red, "Not a valid pass" |
| No active round | Red, "Ask an admin to start a round" |
| No connection | Red, "Not saved, scan again" |

- The same code is ignored for 3 seconds after a scan, so one pass held up to the camera doesn't trigger a false duplicate.
- A "Start scanning" tap opens the camera and unlocks sound, which iPhones require.
- Walk-ins are created, checked in and queued for email in one step. If the reg number already exists, the form offers "Mark present" instead. With no active round, it saves nothing and says why.
- OC responses never include `qr_token`.

**Rounds.** Admins create a round with a name and an approximate time, and activate it by hand; activating one deactivates the other. The active round can't be deleted. Deleting any other round also deletes its check-ins, so the dialog states how many will be lost.

**Dashboard.** Total registered, checked in this round, pending emails, and a live feed with time and scanner.

**Email queue**
1. "Flush queue" moves `PENDING` to `QUEUED`. The admin's tab then requests batches of 15, with 2.5 seconds between emails (about 40 seconds per batch).
2. Only one batch can run at a time, even with two admin tabs open. If a batch dies, its rows are released after 5 minutes. Someone could then receive the same pass twice, which is harmless.
3. Bulk sending stops at 450 in any 24 hours. Walk-ins go first and may use up to 490. Both numbers are settings.
4. A bad address marks that person `FAILED`, with the reason and a retry button. A Gmail limit or login error pauses the whole queue and leaves everyone `QUEUED`.
5. `SENT` means Gmail accepted it. Bounces arrive in the sending inbox, and the Queue page says so.

**CSV import.** Drag and drop, then a preview before saving. It accepts common header variants, trims spaces, and uppercases reg numbers. The result lists added, already existing, and rejected rows with row numbers and reasons. Shared emails are flagged, not blocked.

**Export.** One row per check-in: name, reg number, email, round, time (Asia/Kolkata), method, scanned by. Cells that a spreadsheet would run as formulas are escaped.

**Reset.** The admin types `RESET`, and the dialog offers the export first. It is refused while a batch is sending.

**Student features.** With `ENABLE_STUDENT_DASHBOARD=false`, student APIs return 403 and students see the "currently disabled" page. Push goes out on check-in, query reply and broadcast, always after the main action has saved, so a push failure can't break a check-in.

## Build order

Phases 0-5 are enough to run a real event with the student dashboard off. Each phase ends with passing tests and one commit on a `build` branch.

| Phase | Delivers | Done when | Model / effort |
|---|---|---|---|
| **0. Prove the QR** | `.gitignore`, app skeleton, fixed QR renderer, first Vercel deploy, Impeccable installed and initialised | A pass generated **on Vercel** scans on a real phone; `PRODUCT.md` exists | Sonnet / medium |
| **1. Foundation** | Visual direction, tables, permissions, Google login, roles, Team page | You approve the look; each role reaches only its own pages and APIs | Opus / high |
| **2. Participants** | CSV import, list, edit | A messy test CSV imports with correct counts | Sonnet / medium |
| **3. Check-in** | Rounds, scanner, walk-ins, manual search | Two phones scanning one pass at once give one green and one red | Opus / high |
| **4. Email** | Queue, caps, pause/resume, retry | 20 real emails arrive with visible, scannable passes | Opus / high |
| **5. Admin controls** | Live dashboard, logs, export, reset | Counts match the export; a reset leaves the email count intact | Sonnet / medium |
| **6. Students** | Passes, offline page, support desk, push | The pass opens in airplane mode; push reaches Android and an installed iPhone app | Sonnet / medium |
| **7. Rehearsal** | Final Impeccable polish, browser tests, setup and event-day guides, dry run | A full mock event passes using only the guides | Sonnet / medium |

**Phase 0 fallback:** `canvas` is a native package and could be too large or fail on Vercel. If so, the admin's browser generates the PNGs with the same library and style file and uploads them with each batch.

The first step after approval is to save this design as `docs/superpowers/specs/2026-12-23-event-qr-attendance-design.md`, then write a detailed test-first task list for each phase as it starts.

## What I need from you

| When | Item |
|---|---|
| Phase 0 | A Vercel account linked to the GitHub repo, and the original Nexus logo (PNG or SVG). Until then I'll use the copy inside the PDF. |
| Phase 1 | A Supabase account with two free projects (test and live), a Google Cloud OAuth client, and the first admin emails. |
| Phase 4 | An established Gmail account with 2-Step Verification and an App Password. A brand-new account is more likely to be blocked for bulk sending. |

`docs/SETUP.md` will give the exact clicks. Passwords go straight into Vercel's settings and your local `.env.local`, never into the repo or this chat.

## Verification

**Automated**
- **Unit (Vitest):** CSV cleaning, export escaping, role checks, Gmail error sorting. The QR test decodes the finished PNG and compares the token.
- **Database (Vitest + PGlite, because Docker isn't installed):** every SQL function, including duplicates, single active round, caps and all reset options.
- **Concurrency (test Supabase project):** 20 simultaneous check-ins of one pass create one record; two simultaneous batch requests never claim the same person.
- **Access:** every API route is called as each role and signed out. The public key is tried directly against every table and function and must be refused.
- **Browser (Playwright):** import, activate, scan with a fake camera feed, duplicate, walk-in, export, reset. Email uses a fake transport.
- **Design:** `npx impeccable detect` on `src/` and on the running pages, with no unexplained findings.

**By hand before the first event**
1. Scan emailed passes on one Android phone and one iPhone, at low brightness and with a cracked or smudged screen if available.
2. Turn off Wi-Fi mid-scan and confirm the phone shows "Not saved".
3. Close the admin tab mid-flush, reopen it and resume. Confirm nobody is skipped.
4. Run a mock event with about 20 people through two rounds, then compare the export with a paper list.

## Known limits

- A free Supabase project pauses after about 7 idle days. A daily scheduled ping should prevent this, and the event-day guide includes a check the day before.
- Google's login consent screen must be set to "In production". Test mode only admits listed users.
- Scanning needs internet at the venue. Manual search needs it too, so keep a printed list as backup.
- Anyone holding a copy of a pass can use it once per round. The name shown on green lets the OC check ID.

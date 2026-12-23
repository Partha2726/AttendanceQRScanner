# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js (App Router, TypeScript) and Tailwind on Vercel, Supabase Postgres and Google login, Gmail through Nodemailer. Confirmed by the owner. Reasons are in `docs/superpowers/specs/2026-12-23-event-qr-attendance-design.md`.

## Users

- **Organising Committee members (OCs), on their own phones.** They stand at an indoor hall entrance with a queue, and most people arrive within the same 15-20 minutes. Their job is to admit each person correctly in seconds, often one-handed. This is the most demanding situation in the product.
- **Admins, on a laptop.** Club organisers who import the participant list, send passes, run rounds, watch check-ins, answer queries, export records and reset for the next event.
- **Students, mostly on phones.** Registered participants who need their pass at the door, and occasionally help. Their dashboard can be switched off for an event; the emailed pass still works.

## Product Purpose

Runs attendance for one Nexus event at a time: import participants from a CSV, email each one a branded QR pass, and check them in across several rounds such as entry and lunch. It must cost nothing to run, and being slower is an accepted trade.

It succeeds when the queue keeps moving, every green result is a saved check-in, and the export matches who actually attended.

## Positioning

A free check-in system that Nexus runs on its own accounts, with multi-round attendance and passes in the club's own branding.

## Operating Context

- Before the event: CSV import, then passes sent in batches of up to about 450 a day while an admin keeps a tab open.
- At the door: OCs scan with the phone browser's camera. When a pass won't scan they search by name, registration number or email. Walk-ins are registered on the spot.
- During the event: an admin switches the active round by hand and watches a live feed.
- Afterwards: export the CSV, then reset for the next event.
- Passes are shown from email or the dashboard on phones of varying brightness and condition.

## Capabilities and Constraints

- Three roles: Admin, OC, Student. OCs see only what they need to check people in.
- One event at a time, one active round at a time, one check-in per person per round.
- Scan results: checked in, already checked in (with the original time), not a valid pass, no active round, not saved because of no connection.
- Never show success before the server confirms the check-in was saved. Scanning needs internet.
- Email status moves through PENDING, QUEUED, SENT or FAILED. SENT means Gmail accepted it, not that it was read.
- Actions that delete data or send email state their consequences first. Reset requires typing `RESET`.
- iPhones receive push alerts only after the site is added to the Home Screen. Email is the dependable channel.
- Terms to keep: pass, round, check-in, walk-in, Spot Registration, Manual Search, Flush Queue, OC.
- Out of scope: multiple clubs, simultaneous events, public sign-up forms, payments, offline scanning.

## Brand Commitments

- Name: Nexus, the student tech collective at VIT Chennai. Tagline on its site: "Innovate, Lead, Build".
- Logo: hexagon with an interlocking N, as vectors from the club's site: `public/nexus-logo.svg` (white on navy tile) and `src/lib/qr/logo.ts` (navy, for passes).
- The club's site, https://nexus.runs-on.dev/, is the binding visual reference. `DESIGN.md` records what carries over.
- The PRD's Dark Navy `#001220` and Bright Ocean Blue `#0077b6` belong to the QR pass. App screens use the site's palette.
- QR pass styling is fixed by the PRD (section 4) and must not be redesigned.
- Voice: friendly and clear. Warm, short, no slang. For example: "You're in! Show this pass at the entrance." The website's terminal phrasing is not used in the app.

## Evidence on Hand

- `Event QR Attendance & Ticketing System - Final PRD.pdf` (authoritative) and `Qr Code.pdf`.
- The club's site publishes its contact address (nexusvitc@gmail.com), its team, and its own figures (120+ members, 15 events). These are the club's claims; check with the owner before reusing them.
- No real participant data, past event figures, photos, testimonials or usage numbers. Do not invent any; label sample data as sample.

## Product Principles

1. The queue comes first: at the door, each screen does one thing and its result reads at a glance.
2. Never claim something happened until it has.
3. Say what went wrong and what to do next, in one line.
4. Make irreversible actions deliberate and everyday actions fast.
5. Always leave another way through: search when scanning fails, email when push fails.

## Accessibility & Inclusion

- English only. No specific needs are known, so the target is WCAG 2.2 AA.
- Scan results never rely on colour alone: green and red always come with an icon and words.
- Sound and vibration support the visual result and never replace it.

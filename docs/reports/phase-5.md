# Phase 5: Admin controls

**Status: done, apart from the daily visit, which starts when the site goes live.** ![Dashboard](images/dashboard.png)

## What's there
- A dashboard that updates every 3 seconds, with a live list of check-ins.
- Logs with search and a round filter, and a CSV export in Indian time. Cells that a spreadsheet would run as a formula are made harmless.
- **Clear Progress / Reset Logs**: attendance only, or start a new event. You type RESET, and it offers the export first.
- A daily visit to the database, because Supabase pauses free projects after about a week without use.

## Checks
| Check | Result |
|---|---|
| Dashboard, logs and export compared after a mixed set of check-ins | Same numbers |
| A check-in made elsewhere | Appears on the dashboard by itself |
| Clear Progress | Check-ins gone, sent passes still "sent", email count kept |
| Start a new event | Participants and rounds gone, email count kept |
| The daily visit's address, opened from outside | Not found, as it should be |

## Still to check
Vercel accepted the daily schedule, but it only runs on the live site, so I haven't seen it run. After going live, press **Run Schedule** once in Vercel. Vercel's schedules are still in beta, so the event-day guide also has you check the day before.

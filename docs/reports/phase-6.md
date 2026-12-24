# Phase 6: Students

**Status: built, and works in desktop Chrome. Waiting for a try on a real Android phone and iPhone.** ![Student pass](images/student-and-email.png)

## What's there
- Every pass registered to the student's email, saved on the phone so it opens without internet.
- Questions to the desk, with replies from the admin's Queries page.
- Announcements, shown on the page and sent as alerts.
- Optional alerts for check-ins, replies and announcements.
- One setting that turns the whole dashboard off. Students then see "Dashboard is currently disabled for this event", and their data is closed too.

## Checks
| Check | Result |
|---|---|
| Internet turned off, page reopened | The saved pass shows and scans |
| Sign out | Saved passes are wiped and alerts stop, in case the phone is shared |
| Question, reply, announcement, check-in | All appear for the student |
| A real alert sent through Google's service to Chrome | Arrived |
| Dashboard off | Message shown, data refused |

## Found and fixed
- **After a new event, returning students would have seen "Alerts are on" but received nothing.** The phone now signs up again on each visit.
- Signing out left alerts on. Fixed.
- Google can take over 30 seconds to turn alerts on the first time, so the page now says so.

## Good to know
iPhones only allow alerts after the site is added to the Home Screen. The page explains how. Treat alerts as an extra: email is the dependable way to reach people.

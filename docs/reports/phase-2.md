# Phase 2: Participants

**Status: done.** ![Participants](images/participants.png)

## What's there
- Drag in a CSV and see a preview before anything is saved: who will be added, who's already there, and each row that can't be used with its line number and reason.
- It copes with different headings ("Reg. No", "E-mail ID"), extra spaces, mixed capitals, and commas inside names.
- Emails shared by several people are pointed out, not blocked.
- Search, filter by email status, edit, resend and remove.

## Checks
| Check | Result |
|---|---|
| A messy file with 8 people | 5 added, 3 skipped with the right reasons, 1 shared email flagged |
| The same file again | Nobody added, nobody changed |
| An email changed after the pass was sent | The old pass stops working, with a warning first |

## Found and fixed
On a phone, the page scrolled sideways. Fixed here and in the other tables.

## Good to know
Up to 5,000 people per file. Excel files have to be saved as CSV first, and the page says how.

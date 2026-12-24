# Phase 1: Foundation

**Status: built. Waiting for a real Google sign-in and your approval of the look.**

## What's there
- Nine tables in the `attendance-test` database, plus the rules the database itself enforces, such as one check-in per person per round.
- Google sign-in, sign-out, and a page for people who aren't on the list that shows which address they used.
- Three roles: admin, OC and student. The role is looked up on every request, so removing someone works immediately.
- A Team page to add and remove people. You can't remove yourself or a permanent admin.
- The navy and blue look from the Nexus site, on every screen. The Phase 0 test page is gone.

## Checks
| Check | Result |
|---|---|
| Every endpoint, called signed out and as each role that shouldn't have it | All refused |
| Each role opens the site and tries the others' pages | Always sent back to its own |
| An OC is removed while signed in | Cut off on the next request |
| An account made with a password instead of Google | Refused |
| The database's public key, tried on all nine tables and on two of the functions | All refused |

These used made-up accounts marked as Google accounts. **The real Google screen hasn't been tried**, and neither has a VIT address.

## Changed from the plan
- The server talks straight to the database rather than through Supabase's web interface. The same code can then be tested on a throwaway database, and lists aren't cut off at 1,000 rows.
- I turned off a Next.js page-caching feature, because every screen here is private to one person.

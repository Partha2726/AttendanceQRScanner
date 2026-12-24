# Phase 7: Rehearsal

**Status: my part is done. The live site and the mock event need you.**

## What's there
- [SETUP.md](../SETUP.md): every account and setting, once.
- [EVENT-DAY.md](../EVENT-DAY.md): what admins and OCs do before, during and after, and what each colour means.
- 31 browser tests that run a whole event. Run them with `npx playwright test`. **They erase the test project first**, and refuse to run on any other.

## Checks
| Check | Result |
|---|---|
| Automatic accessibility check (WCAG 2.2 AA) on the screens the tests open | Nothing left to fix |
| Sideways scrolling on a phone-sized screen | None left |
| Design checker | Only flags the email's plain font and colours, which is deliberate: most mail apps can't load ours |
| The code on Vercel, in Mumbai next to the database | Works, about 0.15 seconds per scan |
| Secrets and real emails in the files you'd commit | None found |

## Found and fixed
- "Start round" and "Mark present" were announced under different names by screen readers, which breaks voice control.
- On a phone, the admin menu didn't show which page you were on.

## Not checked
- Automatic checks catch only some accessibility problems. Nobody has tried it with a screen reader.
- I followed the guides' steps in tests, but nobody has followed them from the page. The parts about Google, Gmail and Vercel's menus are written from their documentation, so a button may be named slightly differently.

## Left to do
Setting up `attendance-live`, the public site, and the mock event. See [DECISIONS.md](DECISIONS.md), items 6 and 7.

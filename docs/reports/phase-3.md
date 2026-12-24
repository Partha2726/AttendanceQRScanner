# Phase 3: Check-in

**Status: built, and works with simulated cameras. Waiting for a try with real phones.** ![Scanner](images/scanner.png)

## What's there
- Rounds you add, start, switch, stop and delete. Only one is ever active.
- A full-screen scanner with big green and red results, each with an icon, words, sound and (on phones that allow it) vibration.
- Manual Search by registration number, name or email, and Spot Registration for walk-ins.

## Checks
| Check | Result |
|---|---|
| Two phones scan one pass at the same moment | One green, one red |
| 20 scans of one pass at once | 1 saved, 19 "already checked in" |
| A pass held up to the camera | Counts once |
| The reply gets lost after saving | "Not saved, scan again", then green, still 1 record |
| No internet | "Not saved", never green |
| A small pass, in portrait and wide, with the slower decoder iPhones use | Scans |
| 200 random passes, tilted, blurred and dimmed, 12 frames each, with that slower decoder | Every pass read within 3 frames |

## Found and fixed: this one mattered
**The scanner couldn't read passes on a phone-shaped screen.** My full-screen layout stretched the picture that the scanning library reads, so in the simulated test a perfectly clear pass was never recognised. Your phone test in Phase 0 couldn't have shown this, because it didn't use our scanner. It's fixed, and there's a test so it can't come back unnoticed.

## Still to check
Real phones, real lighting and cracked screens. Simulated cameras can't show those.

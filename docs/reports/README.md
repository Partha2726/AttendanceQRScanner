# Reports, 23 December 2026

Phases 1 to 6 and my part of Phase 7 are built. The system runs a whole event against the test database. It has **not** been used with a real Google sign-in, a real email or a real phone camera yet, because those need you.

**Start with [DECISIONS.md](DECISIONS.md).** It lists everything I need from you, in order.

| Phase | Built | "Done when" | Met? |
|---|---|---|---|
| [1 Foundation](phase-1.md) | Yes | Each role reaches only its own pages, and you approve the look | Roles: yes. Look: **waiting for you**. Real Google sign-in: **waiting for you** |
| [2 Participants](phase-2.md) | Yes | A messy CSV imports with the right counts | Yes |
| [3 Check-in](phase-3.md) | Yes | Two phones scanning one pass at once give one green and one red | Yes, with simulated cameras. Real phones: **waiting for you** |
| [4 Email](phase-4.md) | Yes | 20 real emails arrive with passes that scan | **No.** Needs a Gmail account |
| [5 Admin controls](phase-5.md) | Yes | Dashboard matches the export, and a reset keeps the email count | Yes. The daily database visit only starts once the site is live |
| [6 Students](phase-6.md) | Yes | The pass opens in airplane mode, and alerts reach Android and iPhone | Offline and alerts work in desktop Chrome. Real phones: **waiting for you** |
| [7 Rehearsal](phase-7.md) | Guides and tests | A mock event works using only the guides | **No.** Needs you and about 20 people |

## How it was checked

- 92 unit and database tests pass.
- 31 browser tests drive real Chrome through an event, using the real test database, made-up people and simulated cameras. All pass. One of them runs separately, because it needs the student dashboard switched off.
- The screens those tests open were also checked automatically against WCAG 2.2 AA, with nothing outstanding.
- The code runs on a protected Vercel preview, where a scan took about 0.15 seconds.
- The packages we use have 0 known vulnerabilities.

Nobody but me has reviewed the code.

## What I left alone

I didn't commit, push, email anyone, touch `attendance-live` or change the public site. I did add settings to Vercel for **previews only**, all pointing at the test database. My made-up test data and accounts have been removed.

## Saving the work

Everything is uncommitted on your `build` branch. To save it, without the PDFs:

```
git add . ':!*.pdf' ':!.claude'
git status
git commit -m "Phases 1-7: attendance system"
git push
```

Pushing `build` only makes a preview. **Don't merge into `main` yet:** that updates the public site, which has no database settings, so nobody could sign in.

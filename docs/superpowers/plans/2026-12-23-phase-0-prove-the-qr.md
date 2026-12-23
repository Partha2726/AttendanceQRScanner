# Phase 0: Prove the QR — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Prove that a branded Nexus QR pass can be generated on Vercel and scanned by a real phone.

**Architecture:** One Next.js app. `src/lib/qr/style.ts` holds the brand style and is shared by the server (email) and, later, the browser (student dashboard). The server renderer supplies the DOM and `nodeCanvas` options missing from the PRD sample. `jsdom` fails to load on Vercel (`ERR_REQUIRE_ESM`), so `@xmldom/xmldom` builds the SVG instead, with byte-identical output.

**Tech Stack:** Next.js 16, TypeScript, Tailwind, Vitest, qr-code-styling 1.9.2, canvas, @xmldom/xmldom, jsqr (tests only).

**Spec:** `docs/superpowers/specs/2026-12-23-event-qr-attendance-design.md`

## Global Constraints

- The QR encodes only the participant's UUID token. 600 x 600 PNG, margin 10, error correction `H`.
- Dots `rounded`, linear gradient, rotation 0.785, `#001220` to `#0077b6`.
- Corner squares `extra-rounded` `#001220`; corner dots `square` `#001220`.
- Logo: `hideBackgroundDots: true`, `imageSize: 0.25`, margin 5.
- Free tiers only. No secrets in the repo.

## Review Focus

- A token that isn't a UUID v4: refuse it rather than print an unusable pass.
- A missing logo file: ruled out by keeping the logo in code.
- Two passes rendered at the same time: each must carry its own token.
- A pass shown small or blurred on a phone: must still decode at 200 px.
- `src/lib/` hidden by the old `.gitignore`: must be tracked by git.

### Task 1: App skeleton

**Files:** replace `.gitignore`; create the Next.js app at the repo root, `vitest.config.ts`.

- [x] Replace `.gitignore`; `git check-ignore src/lib/x.ts` prints nothing, while `node_modules/x` and `.env.local` are ignored
- [x] Scaffold Next.js (TypeScript, Tailwind, ESLint, App Router, `src/`), add Vitest and a `test` script
- [x] `npm run build` and `npm run lint` succeed

### Task 2: QR renderer

**Files:** create `src/lib/qr/style.ts`, `src/lib/qr/render-server.ts`, `src/lib/qr/logo.ts` (logo kept in code); test `src/lib/qr/render-server.test.ts`.

**Produces:** `passStyle(token: string): Partial<Options>`; `renderPassPng(token: string): Promise<Buffer>`.

- [x] Write failing tests: decodes to the token at 600 px and at 200 px; 600 x 600; two concurrent renders decode to their own tokens; `renderPassPng("not-a-uuid")` rejects with "Invalid QR token"; style values equal the Global Constraints
- [x] Run, see them fail; implement; run, see them pass
- [x] Look at the PNG

### Task 3: Prove it on Vercel

**Files:** create `src/app/api/qr-check/route.ts` (temporary; removed in Phase 1); modify `next.config.ts`.

- [x] `GET /api/qr-check` returns a PNG for the PRD's sample token, never a caller-supplied one
- [x] Works under `npm run build && npm start`
- [ ] Deploy to Vercel; the downloaded PNG decodes; a real phone scans it
- [ ] If `canvas` fails on Vercel, use the fallback in the spec

### Task 4: Impeccable

- [x] `npx impeccable install` (project scope, Claude Code, hook on)
- [x] User reloads Claude Code; run `/impeccable init`; `PRODUCT.md` exists

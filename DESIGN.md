---
name: Nexus Event Attendance
description: The Nexus control room, calmed down for a fast-moving door.
colors:
  void: "#05080d"
  panel: "#0a0f18"
  panel-raised: "#101722"
  panel-active: "#141b29"
  frost: "#dce8f5"
  haze: "#7d8fa6"
  signal-blue: "#60a5fa"
  signal-ink: "#040c14"
  amber: "#fbbf24"
  alert: "#f87171"
  hairline: "#93c5fd24"
  control-line: "#93c5fd80"
  logo-navy: "#0a2c52"
  pass-navy: "#001220"
  pass-ocean: "#0077b6"
  pass-paper: "#ffffff"
  go: "#4ade80"
  go-ink: "#03150a"
  stop: "#b91c1c"
  stop-ink: "#ffffff"
typography:
  display:
    fontFamily: "Space Grotesk, Geist, sans-serif"
    fontSize: "3rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Space Grotesk, Geist, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Space Grotesk, Geist, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.5
  body:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  data:
    fontFamily: "Geist Mono, ui-monospace, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Geist Mono, ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.35
    letterSpacing: "0.08em"
rounded:
  xs: "2px"
  sm: "4px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.signal-blue}"
    textColor: "{colors.signal-ink}"
    rounded: "{rounded.xs}"
    padding: "12px 24px"
  button-secondary:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.signal-blue}"
    rounded: "{rounded.xs}"
    padding: "12px 24px"
  panel:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.frost}"
    rounded: "{rounded.sm}"
    padding: "24px"
  scan-success:
    backgroundColor: "{colors.go}"
    textColor: "{colors.go-ink}"
  scan-failure:
    backgroundColor: "{colors.stop}"
    textColor: "{colors.stop-ink}"
---

<!-- SEED: colours, type, radii and buttons were measured from the club's live site, https://nexus.runs-on.dev/, on 2026-12-23. Items marked (app) are decisions for this product and don't exist on the site. Re-run /impeccable document once there is code to capture. -->

# Design System: Nexus Event Attendance

## Overview

**Creative North Star: "The Nexus Control Room"**

The club's website looks like a terminal at night: near-black navy, thin blue hairlines, monospaced labels, one bright blue and a spark of amber. This app belongs to the same family. Someone who knows the site should recognise it at once.

The website performs; this app works. It keeps the site's colour, type, panels and sharp corners, and leaves out the show: no character rain, scanlines, boot sequence, custom cursor or glowing headlines. A person at the door with a queue gets a quiet dark screen and one unmistakable answer.

**Key Characteristics:**
- Dark navy-black surfaces separated by hairlines, not shadows
- One bright blue for what you can act on
- Monospace for facts: registration numbers, times, counts, statuses
- Nearly square corners
- Full-screen green or red only for a scan result

## Colors

A cold, near-black navy field with one electric blue and rare amber.

### Primary
- **Signal Blue** (#60a5fa): primary buttons, links, active navigation, focus rings. Text on it is Signal Ink (#040c14).

### Secondary
- **Amber** (#fbbf24): waiting or needs attention, such as pending emails or a paused queue. Never decoration.

### Neutral
- **Void** (#05080d): page background.
- **Panel** (#0a0f18), **Panel Raised** (#101722), **Panel Active** (#141b29): cards, menus, selected rows, in that order.
- **Frost** (#dce8f5): main text.
- **Haze** (#7d8fa6): secondary text. The dimmest colour allowed for words (5.8:1 on Panel).
- **Hairline** (#93c5fd at 14%): dividers and panel edges.
- **Control Line** (#93c5fd at 50%) (app): input and secondary-button edges, so a control's boundary is visible.

### Status (app)
- **Go** (#4ade80) with Go Ink (#03150a): scan accepted.
- **Stop** (#b91c1c) with white: scan refused.
- **Alert** (#f87171): errors and destructive actions inside normal screens. This one is from the site.

### Pass
- **Pass Navy** (#001220), **Pass Ocean** (#0077b6), **Pass Paper** (#ffffff): only for the QR pass, as fixed by the PRD. Ocean is too dark for text on Void (4.1:1).

### Named Rules
**The Reserved Colour Rule.** Large areas of green and red mean a scan result and nothing else.

**The Legible Blue Rule.** The site fades blue text to 15-60% opacity. Here, words are Frost, Haze or full-strength Signal Blue.

## Typography

**Display Font:** Space Grotesk. **Body Font:** Geist. **Label/Data Font:** Geist Mono.

Geometric headings, plain reading text, and monospace wherever a fact should line up or be compared.

### Hierarchy
- **Display** (700, 3rem, 1): the scan result word, the participant's name on a result, headline dashboard numbers.
- **Headline** (700, 1.875rem, 1.2): page titles.
- **Title** (700, 1.125rem, 1.5): panel titles and dialog headings.
- **Body** (400, 1rem, 1.5): instructions and messages, up to about 65 characters a line.
- **Data** (400, 0.875rem, 1.45): table cells, registration numbers, times.
- **Label** (400, 0.75rem, 0.08em): column headings, field labels, status chips.

### Named Rules
**The Twelve Pixel Rule.** Nothing is smaller than 12px. The site goes down to 9px for decoration; this app has no decorative text.

## Layout

- **Admin (laptop):** fixed left sidebar and one working column, dense but aligned. The site's top navigation is not reused, because the PRD specifies a sidebar.
- **Scanner (phone):** the camera fills the screen. The active round sits at the top; Manual Search and Spot Registration sit within thumb reach at the bottom.
- **Student (phone):** the pass comes first, at the largest size that fits, with everything else below.
- Spacing steps are 4, 8, 16, 24 and 48px. Page gutters are 16px on phones.

## Elevation & Depth

Flat. Depth comes from the four navy tones and hairlines. The site's blue glow is kept for one thing: the small dot that means "live".

- **Live dot** (`box-shadow: 0 0 8px rgba(96,165,250,0.9)`): the active round and the live feed.

## Shapes

Controls have 2px corners and panels have 4px. Only the live dot is round. The logo tile keeps its own rounded corners.

## Components

### Buttons
Compact and square-cornered, with monospace bold labels.
- **Primary:** Signal Blue with Signal Ink. One per view.
- **Secondary:** Panel with Signal Blue text and a Control Line edge.
- **Destructive (app):** Alert text and edge, always followed by a dialog that states what will be lost.
- **Focus (app):** 2px Signal Blue ring with a 2px gap. **Disabled (app):** Haze text, no fill, with the reason nearby.
- **Height (app):** at least 40px on laptop screens and 48px on phones.

### Panels
Panel background, Hairline edge, 4px corners, 24px padding. Never nest one inside another.

### Segmented control
Joined boxes in one Hairline edge; the selected one gets Panel Active and Signal Blue text. Used for Scan / Manual Search and for filters.

### Status chips
Monospace label with a thin edge and a word: PENDING and QUEUED in Amber, SENT in Signal Blue, FAILED in Alert.

### Scan result (app, signature)
Fills the whole screen. A large icon, the result in Display, the person's name, then registration number and round in Data. A tick for accepted, a cross for refused, and a clock with the original time for already checked in.

### QR pass
Always on a Pass Paper panel with a clear white margin, never directly on the dark background. The code itself follows the PRD exactly.

## Do's and Don'ts

### Do:
- **Do** use `public/nexus-logo.svg` (white mark on a navy tile) in the app and `src/lib/qr/logo.ts` in the centre of QR passes.
- **Do** pair every status colour with an icon or a word.
- **Do** write labels in plain English: "No participants yet. Import a CSV to start."
- **Do** keep motion under 200ms and respect reduced-motion settings. A scan result appears instantly.

### Don't:
- **Don't** use the site's terminal phrases in the app (`./EVENTS`, `JOIN_US`, `INTAKE_CLOSED`, `$ whoami`). The product's voice is friendly and clear.
- **Don't** add character rain, scanlines, grid backgrounds, a boot screen or text glow.
- **Don't** number section labels ("03 / EVENTS").
- **Don't** restyle, recolour or place anything over the QR code.

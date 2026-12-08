---
name: คลังอะไหล่ BEML — Hydraulic Hose Operations
description: A workshop dispatch board for hose, fitting, and sleeve stock.
colors:
  petrol-ink: "#08262f"
  petrol-deep: "#103b46"
  workbench: "#e8edf0"
  paper: "#fffdf8"
  raised-paper: "#f8f4ea"
  rule-line: "#d5d7d2"
  rule-strong: "#b6bbb7"
  press-teal: "#0b6d64"
  press-teal-bright: "#0e8f7d"
  press-teal-soft: "#e2f1ec"
  job-amber: "#e9a51b"
  job-amber-soft: "#fdf1d2"
  job-amber-deep: "#6f4d00"
  alert-red: "#b83a45"
  alert-red-soft: "#fbe9e9"
  quiet-ink: "#4f5d59"
  quiet-ink-soft: "#5c6a66"
typography:
  headline:
    fontFamily: "Kanit, sans-serif"
    fontSize: "27px"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Kanit, sans-serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Kanit, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
  label:
    fontFamily: "Kanit, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: "0em"
  code:
    fontFamily: "IBM Plex Mono, monospace"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0em"
rounded:
  sm: "8px"
  md: "10px"
  lg: "14px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  xxl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.petrol-ink}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "0 14px"
    height: "37px"
  button-primary-hover:
    backgroundColor: "{colors.petrol-deep}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "0 14px"
    height: "37px"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.petrol-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "0 14px"
    height: "37px"
  field-input:
    backgroundColor: "#fffefa"
    textColor: "{colors.petrol-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "8px 11px"
    height: "39px"
  filter-chip:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.quiet-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "3px 11px"
    height: "29px"
  filter-chip-active:
    backgroundColor: "{colors.petrol-ink}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "3px 11px"
    height: "29px"
  work-surface:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.petrol-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "18px"
  nav-item-active:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.petrol-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "7px 10px"
    height: "43px"
---

# Design System: คลังอะไหล่ BEML — Hydraulic Hose Operations

## Overview

**Creative North Star: "The Workshop Dispatch Board"**

This is a working surface for a store counter, not a dashboard to admire. It borrows the physical language of the shop: a paper-white masthead with an amber rule, paper job tickets, amber stock tags, ruled forms, and a fine measurement grid that belongs to the racks. The interface stays dense and direct because a storekeeper is usually standing up, holding a part, and trying to finish a movement before the next person arrives.

The identity is inherited from BEML's existing inventory dashboard. The web version extends it into four operating stations rather than replacing it: the same bin map, the same teal/amber/red stock vocabulary, and the same Thai workshop voice, now carrying real receipts, assembly issues, and physical counts.

**Key Characteristics:**
- Paper surfaces on a cool workbench-gray field, never a cream page.
- Deep petrol used structurally for the navigation and primary actions; teal and amber carry state.
- One Thai sans for the whole interface, with IBM Plex Mono reserved for codes, quantities, dates, and figures.
- Job tickets, stamps, and ruled sections instead of nested card stacks.
- A strict 11px floor for functional text so the interface remains usable at arm's length.

## Colors

The palette is a workshop material palette: petrol ink for structure, cool gray for the workbench, warm paper for surfaces, teal for healthy stock, amber for attention, and a single clear red for absence.

### Primary

- **Petrol Ink** (#08262f): active navigation tabs, primary buttons, dispatch headers, dark summary cards, and the strongest text. It is the room's structure, not an accent.
- **Petrol Deep** (#103b46): hover and pressed states for petrol surfaces, plus secondary dark headers.

### Secondary

- **Press Teal** (#0b6d64) / **Press Teal Bright** (#0e8f7d): healthy stock, active navigation icons, focus borders, and normal-state data. Teal-soft (#e2f1ec) carries positive state backgrounds.
- **Job Amber** (#e9a51b) / **Job Amber Soft** (#fdf1d2): job tags, assembly actions, near-minimum warnings, and the active metric underline. Text on amber-soft uses Job Amber Deep (#6f4d00), not raw amber.

### Tertiary

- **Alert Red** (#b83a45) / **Alert Red Soft** (#fbe9e9): out-of-stock, shortages, destructive state, and exceptions only. It never appears as decoration.

### Neutral

- **Workbench** (#e8edf0): the page field. A cool, slightly blue-gray surface that makes the paper cards read as sheets laid on a bench.
- **Paper** (#fffdf8): cards, forms, drawers, and the main working surfaces.
- **Raised Paper** (#f8f4ea): quiet inset areas, table headers, and toolbars.
- **Rule Line** (#d5d7d2) / **Rule Strong** (#b6bbb7): borders and dividers. Rules stay visible but never become the decoration.
- **Quiet Ink** (#4f5d59) / **Quiet Ink Soft** (#5c6a66): secondary labels, metadata, and helper text. These are deliberately dark enough to pass AA on both paper and workbench.

### Named Rules

**The Paper-on-Workbench Rule.** Page backgrounds are cool workbench gray; warm paper belongs to surfaces that hold content. Do not flood the page with cream.

**The Semantic Only Rule.** Teal, amber, and red are stock states. A button may use petrol or amber because it is a job action; the same colors never become decorative fills.

## Typography

**Display Font:** Kanit (fallbacks: -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif)
**Body Font:** Kanit (same stack)
**Label / Code Font:** IBM Plex Mono (fallbacks: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace)

**Character:** Kanit gives Thai copy a compact, friendly workshop voice without becoming a display face. IBM Plex Mono is used only where a value must align or be read character by character: part codes, bin labels, barcodes, quantities, timestamps, and print IDs.

### Hierarchy

- **Headline** (600, 27px, 1.15): page titles; one per view, no eyebrow above it.
- **Title** (600, 20px, 1.2): surface titles such as the dispatch board, form sheets, and drawers.
- **Body** (400, 15px, 1.45): descriptions, supporting copy, and field text. Keep prose under 76ch.
- **Label** (500, 12px, 1.35): navigation, field labels, buttons, badges, and metadata.
- **Code** (500, 11px, 1.4): part codes, quantities, dates, printed values, and bin labels.

### Named Rules

**The 11px Floor Rule.** Functional text never drops below 11px. Prose stays at 12px or larger. The bin map and quantity fields are not exceptions; their values are the data.

**The Code Gets Mono Rule.** If the user compares it character by character, it is mono. If it is a sentence, it is Kanit.

## Layout

A sticky paper-white masthead spans the top with the EGAT mark, the Hydraulic Hose title, a refresh control, the recorder/connection menu, and the five station tabs on a second row. Below 1180px the stations switch to short labels; below 1100px the brand subline and nav padding tighten; below 980px the brand subline and station counts drop. At 820px the masthead becomes a compact brand strip and the navigation moves to a fixed five-item bottom bar. The recorder, connection state, Sheet link, and setup link live in the recorder menu rather than a separate utility strip.

The workspace is a max-width 1600px paper field with 22–28px gutters and a 16px vertical rhythm. The masthead rows share that same max-width and gutter, so the brand, station tabs, and actions align with the content edges. Operational pages use a two-column layout: a wide working surface and a narrower reference column (history, ticket preview, or last count). The dashboard leads with a search/filter bar, then the bin map beside four status cards and the dark stock-health ring; the shift dispatch board and the metrics/movement/attention row follow below for the day's actions. Layout changes are structural; type sizes do not fluidly shrink.

Tables are dense by design. Desktop inventory uses a sticky header and a bounded scroll region; mobile replaces the table with flat list rows separated by rules. Forms stack to one column on a phone and preserve the same section order.

## Elevation & Depth

Depth is quiet and physical. Paper surfaces sit above the workbench with a low offset shadow; dark summary cards use a slightly deeper shadow. Form controls use no shadow at rest, only a 3px teal focus ring. Everything else relies on one-pixel rules, tinted bands, and surface shifts rather than stacked elevation.

### Shadow Vocabulary

- **Paper lift** (`0 1px 2px rgba(8,38,47,.06), 0 10px 24px -20px rgba(8,38,47,.45)`): cards, drawers, form surfaces.
- **Dark lift** (`0 16px 38px -24px rgba(8,38,47,.5)`): the health card and dark summary panel.
- **Drawer lift** (`0 26px 70px -34px rgba(8,38,47,.6)`): the slide-over sheets.

## Shapes

Surfaces use a gentle 14px radius; controls and small panels use 8–10px; pills use 999px. Borders are one pixel and always complete. The print material introduces a different form grammar: dashed perforation rules, a punched ticket hole, stamped status tags, and tabular rules on A4 count sheets.

Stamps are the only intentionally rotated element (a 1.5° tilt) and carry operational state such as "ตัดสต็อกอัตโนมัติ" or "ตรวจคลัง"; they are not ornament.

## Components

### Buttons

- **Shape:** 8px radius, 37px default height, 43px large; full-width inside mobile action groups.
- **Primary:** Petrol Ink background, Paper text, 0 14px padding; used for the one committed action on a surface.
- **Hover / Focus:** hover shifts to Petrol Deep; `:focus-visible` is a 2px teal outline with 2px offset. No shadow at rest.
- **Secondary:** Paper background, rule-strong border, petrol text; used for receive, print, and secondary navigation.
- **Ghost:** transparent with quiet ink; used for destructive-adjacent escapes and minor links.

### Filter Chips

- **Style:** pill, paper background, one-pixel rule, quiet ink text, mono count badge.
- **State:** selected chips invert to Petrol Ink with an amber count; hover shifts the border and text to teal.

### Cards / Containers

- **Corner Style:** 14px radius.
- **Background:** Paper (#fffdf8) on Workbench (#e8edf0). Raised Paper is reserved for table headers, toolbars, and inset bands.
- **Shadow Strategy:** Paper lift only; dark surfaces use Dark lift.
- **Border:** 1px Rule Line; no one-sided accent bars.
- **Internal Padding:** 14–18px; section padding is 16px top and bottom.

### Inputs / Fields

- **Style:** white field, 8px radius, one-pixel Rule Strong, 39px height, 13.5px text.
- **Focus:** teal border plus a soft 3px teal ring; never remove the ring.
- **Error / Disabled:** error is a red border with a 10–12px message; disabled controls drop to 50% opacity and stop accepting input.
- **Part picker:** a custom button + popover combobox. It shows code, name, status, and current stock; the search field doubles as a barcode scanner input, and Escape closes it.

### Navigation

- **Desktop:** sticky paper masthead with the EGAT mark, Hydraulic Hose title, refresh pill, recorder/connection menu, and station tabs below. The active station is a petrol tab with a teal icon tile and a mono count.
- **Compact:** below 1180px short station labels; below 980px the brand subline and counts drop; the recorder menu stays in the masthead.
- **Mobile:** compact masthead with the mark, title, refresh icon, and recorder menu; fixed five-item bottom bar, 60px plus safe area; 11px labels and a 14px icon; active state uses amber.

### Job Ticket

The signature component. A paper preview with a dark "BEML · HOSE ASSEMBLY" top strip, a mono serial code at 24px, dashed perforation lines, 11px part labels, department/WO/purpose metadata, and a readiness stamp. It previews the assembly before commit and becomes the printable A4 ticket.

### Movement Receipt

The acknowledgment after a committed movement, and the replacement for the old toast-and-strip pairing. It lives inside the working surface where the save happened: for receipts and assemblies it sits directly above the save bar; a count result returns to the top of the count view after saving. A tinted paper band (teal for receive, amber for issue, teal for count) carries a rotated "บันทึกแล้ว" stamp, a mono reference (`IN-0001`, the assembly code, `CNT-…`), timestamp, and recorder. A ruled ledger then shows each item's code and name, its signed quantity, and the stock change as `before → after` in tabular figures. The count variant replaces the ledger with three metrics (counted, differences, shortage/surplus) and the adjustment state. It ends with the one action that continues the job — print the ticket or count sheet, or open the item — plus a close control. It is a `role="status"`, enters with a short rise, and the stamp presses in; both respect reduced motion. It never blocks the next save.

### Stock Bin

The bin map is a 58px-minimum circular cell with a 3.1px progress arc around a paper center. The ring carries state by color, a visible corner glyph carries the same state without color (`!` low, `×` out), and the center carries the short code in 11px mono. A small teal dot means an incoming order is pending. The full item name and quantity live in the tooltip and accessible label.

### Count Sheet

A printable A4 document that drops the product chrome: BEML header, ruled metadata strip, 8pt table with 11px screen equivalents only in the app, signature lines, and a mono document ID. It is designed to be legible in black and white.

### First Count

When no count session exists, the last-round card becomes the first-round briefing instead of a generic empty state. It states the promise in one line, then walks three numbered steps — choose the scope, count the rack, review differences before confirming — and closes with the safety line that no balance changes until the adjust switch is turned on and the round is saved. The numbers are mono circles, the rules are dashed, and the card fills the same height as the start form beside it.

## Do's and Don'ts

### Do:

- **Do** keep the page workbench-gray and put warm paper only on content surfaces.
- **Do** keep functional text at 11px minimum and prose at 12px minimum.
- **Do** use mono for codes, quantities, dates, and print IDs.
- **Do** show current → after stock and explicit shortage states before a movement is committed.
- **Do** answer each save with the inline Movement Receipt — reference, recorder, and before → after — so the proof appears where the action happened.
- **Do** use the stamp, dashed rules, and tabular figures to make a movement feel like a shop document.
- **Do** keep focus rings visible and the recorder name with every movement.

### Don't:

- **Don't** put an eyebrow or kicker above a heading; the heading carries itself.
- **Don't** use a cream page background; the workbench is cool gray.
- **Don't** nest cards inside cards; use a tinted band, a rule, or a flat list row.
- **Don't** add one-sided accent bars, gradient text, glass decoration, or hard offset shadows.
- **Don't** use color alone to communicate stock status; every state carries a text label.
- **Don't** use emoji or glyphs as icons; use the Font Awesome solid set in the established sizes.
- **Don't** show fake product photography. Product photos come only from the sheet's Picture column, synced into `public/inventory-images` and `public/output-images`; when a photo is missing, fall back to the code-based bin language rather than a stock substitute.

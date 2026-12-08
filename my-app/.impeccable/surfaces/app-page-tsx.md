---
version: 1
slug: "app-page-tsx"
primary_target: "app/page.tsx"
related_targets: []
---

# Surface: BEML Hydraulic Hose operations

## Scope and mode

The whole authenticated-free web app at `/`: overview dashboard plus รับเข้า (receipt), เบิก/ประกอบ (assembly issue), คลังอะไหล่ (inventory), and ตรวจพิมพ์/นับสต็อก (physical count and print). Mode: **Operate**. The visitor is a storekeeper in a task, so familiarity, density, and speed outrank expression; brand lives in precise details.

## Audience and job

BEML maintenance-store team at the warehouse counter and in the workshop. They need to record a receipt, build a hose assembly from hose + two fittings + sleeve, see the stock impact before committing, check what is low, and print a count sheet. Desktop first; phone usable at the rack.

## Success and constraints

Success is one pass per movement, correct stock arithmetic, a clear audit trail with recorder and date, and a printable count sheet. The Google Sheet remains the shared truth; the web app writes through Apps Script. No login. In local demo mode every screen must still be fully workable and clearly labelled. Existing Bin Map behavior and the BEML identity stay.

## Direction contract

THESIS: A workshop dispatch board for stock, not a neutral CRUD admin; every receipt or assembly is a job ticket that shows its stock impact before it is saved, and the Bin Map remains the room's working map.

OWN-WORLD: Warm paper content on a fine teal workshop grid; a paper-white masthead with an amber rule and petrol active tabs; amber job tags and stamp-like status labels; Kanit for Thai voice and IBM Plex Mono for codes, quantities, and barcode strips. Controls read as labelled instruments and paper forms with ruled fields, not floating cards. The status vocabulary is fixed: teal = normal, amber = low, red = out, ink = neutral.

STORY: The storekeeper reads the room in one glance, picks up a job (receive or build), sees exactly which parts will move and what will remain, saves once, and can print the job ticket or count sheet without leaving the flow.

FIRST VIEWPORT: A sticky paper-white masthead carries the EGAT mark, the Hydraulic Hose title, a refresh pill, the recorder/connection menu, and five operating stations on a second row. The workspace opens with the daily overview: title and primary actions, search and status filters, then the Bin Map beside four status cards and the dark stock-health ring. Below the overview, the shift dispatch board and the metrics/movement/attention row carry the day's operations.

FORM: Extension of the established BEML inventory surface, position 1 of 1; seed: none (pinned) — the existing "BEML Inventory — PrintCheck Dashboard" identity, its cream/teal/amber palette, Kanit/Plex Mono pairing, and bin-map vocabulary are already chosen by the product and are inherited.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

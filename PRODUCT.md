# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Existing Next.js 16 (App Router) + React 19 + Tailwind CSS 4 project in `my-app/`, with Google Apps Script as the write bridge to Google Sheets. No new framework or database.

## Users

The BEML maintenance-store team: a storekeeper or technician working at the warehouse counter and in the workshop. They record incoming hose, fittings, and sleeves; build and issue hydraulic hose assemblies; check stock; and print the stock-count sheet. They use a desktop in the store and a phone or tablet at the rack or machine.

## Product Purpose

Replace the team's AppSheet workflow with a fast, legible web system for the Hydraulic Hose / Fitting / Sleeve store. The system records receipts and assembly issues, keeps the Google Sheet inventory truthful, shows what is low or out, and produces a printable physical-count sheet. Success means a storekeeper can finish a receipt or an assembly issue in one pass without re-keying data into the sheet.

## Positioning

The same Google Sheet the team already reads stays the source of truth, while the web surface turns it into an operational tool: one assembly form consumes hose, two fittings, and a sleeve together, shows the live stock impact before saving, and writes the movement back atomically. It is not a separate stock database that must be reconciled later.

## Operating Context

- Thai-language workshop vocabulary: รับเข้า, เบิก/ประกอบ, คงเหลือ, MIN/MAX, แผนก, W/O, PO, ร้าน, ผู้บันทึก.
- Part codes use short rack codes (e.g. `4M`, `A8`, `S2`) plus a combined code (e.g. `4M/H4m`); fittings include angle variants (straight, 22°, 45°, 90°).
- Output records describe a finished hose assembly: hose size and metres, fitting 1 and 2 with quantities, sleeve and quantity, angle, department, work order, purpose, optional photo.
- The existing Google Sheet `Hydraulic hose Fitting sleeve` has tabs `Inventory`, `Input`, `Output`, and `PrintCheck`; the `Inventory` tab currently holds 98 hose/fitting/sleeve rows.
- Stock is counted physically at the rack; the count sheet compares book balance, counted quantity, and difference, and can be printed.
- The store is shared by several people; a recorder name is required on every movement, but there is no login.

## Capabilities and Constraints

- Four working modules: รับเข้า (Input), เบิก/ประกอบ (Output assembly), คลังอะไหล่ (Inventory), ตรวจพิมพ์/นับสต็อก (PrintCheck), plus the incumbent Bin Map dashboard.
- Receipts increase inventory and append an Input record. Assembly issues decrease hose (metres), fitting 1, fitting 2, and sleeve (pieces), and append an Output record.
- The web app reads and writes through Google Apps Script using a shared secret token configured on the server. The Google Sheet remains readable by the team in its current form.
- When the Apps Script URL is not configured, the app runs in a clearly labelled local demo mode with the current inventory snapshot and persisted demo movements, so the workflow can be evaluated without touching the live sheet.
- No authentication or role system. The recorder name is remembered in the browser and stamped on records.
- Desktop-first operational density with a usable phone layout for the counter and workshop. Printing is required for the count sheet and assembly ticket.
- Existing read-only dashboard behavior, item detail, search, filters, and bin map must keep working.

## Brand Commitments

- Name and identity: `คลังอะไหล่ BEML` / BEML Inventory, with the existing workshop palette (warm paper/cream, deep teal, amber accent), Kanit for Thai UI, and IBM Plex Mono for codes and figures.
- The existing Bin Map dashboard is a recognized part of the product and stays as the overview.
- Thai is the interface language; English technical labels (Hose, Fitting, Sleeve, MIN/MAX, W/O, PO) remain where the team uses them.

## Evidence on Hand

- Existing web app: `my-app/app/page.tsx`, `my-app/app/api/hose-inventory/route.ts`, `my-app/app/globals.css`.
- Existing dashboard screenshots: `beml-dashboard.png`, `beml-modal.png`, `.cloud-attachments/`.
- Google Sheet source: spreadsheet ID `19GQvLhbseGOaCEvVRhnRP6dX2xTnYcumeDJiquIFdnM`; real headers observed for `Inventory`, `Input`, `Output`, and `PrintCheck`.
- AppSheet schema screenshot supplied by the user (Input table columns and Output form fields).
- No production Apps Script deployment URL or token exists yet; setup instructions and the script must ship with the app.

## Product Principles

1. One pass, one movement: a receipt or assembly issue is completed on one surface, with stock impact visible before saving.
2. The Sheet stays the shared truth: write through the existing tabs, never fork a shadow inventory that needs reconciling.
3. Every movement is attributable: date, recorder, part, quantity, and context are always captured.
4. Physical stock beats assumption: counts are first-class, and differences are visible before anything is adjusted.
5. Fast in a busy store: scan or type a code, minimal fields, keyboard-friendly, printable, and readable on a phone.

## Accessibility & Inclusion

- Thai-first labels at readable sizes; strong focus-visible states and keyboard operation for the counter desktop.
- Status is never communicated by colour alone; every stock state carries a text label and an icon.
- Printing produces legible A4 count sheets and assembly tickets in black and white.

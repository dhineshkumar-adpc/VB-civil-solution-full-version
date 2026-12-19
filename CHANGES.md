# Second bug round (Dec 2026)
- Names / addresses / notes with quotes, apostrophes, HTML or script text (O'Brien, <img onerror>, etc.) tested in every tab, bill, receipt and print: no breakage and no HTML injection found.
- Old / partial data formats (missing fields, dd-mm-yyyy dates, text numbers) load and render in all 23 tabs without errors.
- Rent amounts (daily / monthly / hourly) are now rounded to 2 decimals (fractional hours or 3-decimal rates left tiny drift like 4379.7537).
- Backup > Import: a wrong or damaged file is now refused with 'nothing was changed' (before, any JSON with invMain and invSub, even as text, replaced all data). A safety copy of the current data is saved to the Backups folder before a valid backup replaces it.
- New test: tests/backup_import.js (8 checks).

# Full function check (Dec 2026)
- Clicked every button / dropdown on all 23 tabs with sample data: 1 crash found and fixed (Network Sync > Disconnect, and NetBird helpers, crashed when the app runs without Electron).
- Fed every api* function with bad input (negative / zero / text quantities, duplicate bill number, unknown bill, null). Fixed: a return with a negative quantity or for an unknown bill was accepted and corrupted stock; duplicate bill numbers were accepted; negative price / advance were saved; apiAddOrder/apiAddReturn/apiCreateSite/apiSettlePayment crashed on null; Excel stock upload accepted negative numbers.
- New test: tests/api_hardening.js (12 checks).

# License activation + Copyright tab (Dec 2026)
- One fixed license key per customer software (no generator). The program starts only after the key is entered ONCE; it is then saved permanently (AppData\VB Civil Solution\license.vbcs, the data folder and app storage), so it is never asked again - also after updates, restarts and re-installs. On every other PC (multi-device) the same key is entered once.
- index.html stores only a salted PBKDF2 hash of the key (never the key itself). To change the key: put the new hash between /*VBCS_KEYHASH*/ and /*END_KEYHASH*/ (hash = PBKDF2-SHA256 of the 16 letters/digits without dashes, salt 'VBCS-LICENSE-v3', 200000 iterations, hex).
- Copyright tab is now always the LAST tab (Lock and Network Sync tabs used to appear after it), with animations and a Software License box (LICENSED badge, licensed to, activation date).
- New test: tests/license.js (21 checks). All other tests run on a private copy of index.html with the license screen switched off (tests/_html.js).

# Deep bug check (Dec 2026)
- Settle Now on an open bill: a payment bigger than the current estimate now asks 'Continue?' first, so a typo (extra zero) is not saved silently. Extra is still kept as advance and deducted on the Return bill.
- Return bill without a date no longer stores a UTC timestamp (could show the previous day before 5:30 AM IST); it uses today's local date.
- Employee record: removed duplicate created_at key.
- main.js: a second copy of the app no longer shows the data-folder dialog before quitting; Ctrl+Shift+D opens the folder of the office that is open.
- Tests: all tests/*.js now find index.html relative to the repo (they pointed to an old kavi folder); e2e overpayment check updated to the Return bill rule. 21 test files, 0 failures.

# Sales scan / lock / backup fixes (Dec 2026)
- Sales scan: one scan = qty 1 (the auto-add timer and the scanner's Enter both added the product). Scan box stays focused, so no click is needed before every scan.
- Sales scan: unknown barcode no longer stays in the box (the next scan was glued to it and never matched); shows 'Product not found'.
- Sales edit: payments collected later via Collect Due are now counted in the 'payment more than total' check.
- Sales amounts now show paise (Total 286.5, Due 0.5) instead of rounding to whole rupees.
- Lock button (sidebar): one click locks at once; unlocking needs the password. All lock settings (password, change/remove, locked tabs) moved to the new Lock tab.
- Sales History can be locked (Lock tab -> tick Sales History); New Sale stays the first Sales tab; the product list shows only while you search (scan adds directly).
- Excel backup now includes Sales Products, Sales Invoices and Sales Returns (the JSON backup already had all data).

# Bug-fix round: sync / stock / bills (Dec 2026)
- Sales stock is now derived from invoices and returns (opening + adjustments - sold + returned) and ids are globally unique, so two PCs selling at the same time never mismatch. Duplicate invoice / return numbers made on two PCs are renumbered after a sync.
- New Data check in the bell: over-returned bills / sites, sales stock below 0, duplicate bill numbers (shown after every sync merge).
- Main Office tab lock: Settings -> Tab lock: choose which tabs are locked for an office; password to open. Syncs to the branch PC.
- New tests: tests/fuzz_power.js (Power Tools hourly, Collect Items, deletes, Sales).

# Offices + Home mirror (Dec 2026)
- Office profiles (Settings -> Offices): own data folder, backup, company details, logo, bill prefix. Several offices in one app; switch or open in a NEW window (home PC can run every office at once).
- Home = HOST, office PCs = CLIENT via Network Sync (NetBird): live two-way mirror with merge. Each office has its own default sync port (Main 8787, next 8788 ...).
- All Offices tab: combined totals plus per-office cards (pending, sales, expenses, items out, open sites).
- Sales: scan auto-add (no Enter), Show/Hide switches on the sales bill, full sales dashboard with pending customers.

# Sales / Print layouts / Collect upgrades (Dec 2026)
- New Sales tab (billing function from the Universal Billing app): products with GST/stock, POS with barcode/SKU search, GST (CGST+SGST or IGST), discounts, split payments, partial/due, invoice print (A4/thermal), returns, due collection, edit, delete with stock restore. Sales cards on the main dashboard.
- Print: portrait/landscape, half sheet, 2 bills on one sheet (same bill twice, or Add to sheet + second bill).
- Collect Items: bill preview before placing, auto/manual date-time, View/PDF, Edit, Delete (stock managed); also reachable from Small Construction tabs.

# Collect / Docs / Print / Reminders (Dec 2026)
- New tab Collect Items: pick customer, enter received qty, auto-match to bills and sites (exact whole set, site/bill name, qty combination, oldest first), edit, confirm = separate return bill per bill/site + tally.
- Bill side panel: new switch for amounts and payments (OFF = material + qty only).
- Print/PDF paper size: A3 A4 A5 A6 Letter Legal Thermal 80mm Thermal 58mm.
- Customers tab: Documents tab (upload, view, download, delete).
- Per-bill reminders: dispatch form field, Remind button in bill window, bell panel manager, desktop notification.

# Power Tools (Dec 2026)
- New inventory group "Power Tools" next to Main and Sub: Stock tab, Small Construction (dispatch/return/edit), Site Ledger (OUT/IN/edit), Customer Stock, Dashboard, Price tab, Excel, backup and network sync.
- Bill type per item: Daily / Hourly / 1 Month. Hourly = OUT date+time to return date+time, every started hour charged.
- Price tab: Power Tools rows have Rs/hour and Rs/day; saved rate fills automatically for the chosen type, otherwise enter manually. Rule box: minimum hours and grace minutes.
- New time fields: Expected IN time (dispatch), OUT/Expected return time (site OUT), Return time (site IN, edit dialogs).

# VB Civil Solution - Update (Dec 2026)
- Company changed from Garuda Construction Service to VB Civil Solution everywhere: bills, header, logo, address, GSTIN, phones, email, PDFs, reports, salary slip, window title, installer, exe name, data/backup file names. Bill numbers now VBC-xxxxxx (old GCS-/VBCS- numbers still read).
- Bill sheet follows the VB Civil bill: yellow paper, logo top-left, company name + TOWARDS MODERN CONSTRUCTION, Tamil address, GSTIN, 3 cell numbers, 4 terms.
- New Settings tab: Box timing ON/OFF, editable OUT start time and free-return time (default 10 AM -> 4 PM next day), reset button, Bill paper Yellow/White. Quick Box ON/OFF tick under Return Time.

# VB Civil Solution — Update (Nov 2026)

1. Return auto-fill shows only bills that still have items to return (fully-returned bills hidden).
2. Pending tab: "Settle Now" on every pending bill (dispatch, return, site) -> Payment Receipt bill (RCPT-xxxxxx) with PDF/WhatsApp. All receipts listed under Pending tab.
3. Qty boxes start empty (placeholder 0); typing 10 gives 10, never 100/010. Applies to every number box.
4. இறக்குக்கூலி (Unloading) added to Return bills and Site Ledger returns (bill, totals, Excel).
5. New "Customers" tab: auto from bills + manual add/edit; per-customer bills, payment history, 30-day rent. Bill forms auto-fill known customers.
6. Monthly Bills (30-day collection) tab + site panel button; new "(c) Copyright" tab with company details and logo (embedded).
7. Lifelong-safety: atomic saves, previous-copy, daily (60 days) + monthly (forever) compressed backups in "Backups" folder, auto-recovery from damaged file, never overwrites a damaged file, flush-on-close, indexed lookups, list caps (tested with 30,000 bills / 24,000 returns / 4,000 sites).
Also fixed: same-day return, advance deducted twice on partial returns, stale qty when switching bills, bill number skipped by preview, 2nd partial-return over-qty.
Tests: node tests/e2e.js (needs Playwright), node tests/storage_test.js

## Update 2
- Site Ledger partial return bill: every line shows OUT (rending) date -> return date, days, rate and amount per lot. Full site bill lists every lot the same way.
- Loading / Unloading shown in ONE row. A4 sheet now holds 16 rows (was 12) so fewer pages.
- Neater screens: Site Ledger tabs (Find / New / All bills) and per-site tabs (Summary, OUT, IN, Missing, Bills, Payments); dispatch/return forms have the summary in a sticky right column, stock panel collapsible.
- Employees: salary settings (per day / per hour, OT rate, allowance), documents view/download, advances, attendance edit + OT, payment history and attendance download (Excel/PDF), auto payroll with manual edit, salary slip with OT and advance.

## Update 3 — Network Sync + bug sweep
Network Sync
- FIXED false "conflict" on slow links (a device's own change echoed back as another device's change; the sync then stopped).
- FIXED data-loss risk: choosing "keep my unsynced changes" at start-up could upload an EMPTY database (exe mode).
- Conflict dialog now ALWAYS saves the version that gets replaced to Backups (Conflict_*.json.gz) — restore it from the Backup tab.
- Version guard: PCs running an older build can no longer overwrite the host's newer data (HTTP 426 + clear message).
- gzip transfer + cached host snapshot + size-based timeouts (large databases no longer time out forever).
- New: "Test connection" button with plain-language reasons (wrong PIN / host app not running / NetBird not connected / version mismatch), host shows its IP addresses, optional LAN access (PIN required), warning when no PIN is set, port-in-use message.
- Window can be closed while changes are unsynced (asks first; changes stay saved locally).
- Screens refresh after data arrives from another PC.
Other bugs fixed
- Restoring an old backup (or receiving old data) now gets every collection + a safe bill counter (previously new screens could crash).
- A bill can no longer be saved with more pieces than are in stock (qty was silently cut while the total stayed).
- A failed save no longer burns a bill number; Excel/Full backup export is compact (3x smaller).
- Number boxes: select-on-focus no longer races with fast typing.
Tests: tests/sync_test.js, sync_test2.js (real host + client over HTTP), fuzz.js (random operations + stock/balance invariants), bugs.js.

## Update 4
- Number boxes: up/down arrows kept (always visible). Fixed the real bug: a mouseup handler stopped the arrow's auto-repeat from ending, so numbers kept changing on hover. Mouse-wheel can no longer change a focused number.
- Site Ledger bills: lost (fixed-amount) items now appear as lines "⚠ காணவில்லை" with qty, OUT date → date and amount (no longer hidden inside சேதார தொகை). Found items show "திரும்ப வந்தது" with OUT → IN date, days, rate and amount. Running missing items show OUT → today.
- Missing tab: each entry shows full details; ✏ Edit (date / note / fixed amount / found date) and 🗑 Delete-Undo (stock reversed, qty returns to pending). Missing Items Bill PDF has OUT, IN, days, rate, status, amount.
- Mark / settle / edit / delete missing now refreshes Site Ledger, bill lists, stock, pending and any open full-bill view.
- Small Construction missing tab: every settlement can be undone from "Recent missing entries" (restores bill + stock; newest first).
- Salary slip redesigned: logo, company address, GSTIN, earnings/deductions tables, net pay, signatures (screen + PDF).
- Dashboard 'Rented vs Available Snapshot' now lists ALL products (was limited to first 8) and shows rented / total under each.
- Missing Items Bill PDF now uses the same sheet layout as all other bills (logo, GSTIN, Tamil, OUT -> IN dates, days, rate, amount).
- Build workflow: every push to main now also publishes a direct-download pre-release ('Latest build') with the installer .exe + SHA256.txt, so the installer no longer has to be downloaded inside the Actions zip.
- Small cleanups: duplicate object keys in site IN-bill preview, safe guard on restoreAutoBackup.
- ROOT-CAUSE FIX (old bill layout): a return bill with 'fully paid' balance (and any sheet HTML that is not valid XML) made the new bill renderer fail, and the app silently fell back to the OLD layout. Fixed the invalid <br> tag, added an XML safety net, and removed the silent old-layout fallbacks (Return bill, Site full bill, Missing bill) so every bill always uses the new sheet format.
- New workflow store-msix.yml: builds a Microsoft Store (MSIX/APPX) package. Microsoft signs Store packages for free (individual developer registration is free), so users install from the Store with no Chrome/SmartScreen/Defender warning.

## Update 5
- Small Construction missing / lost: each settlement is now stored with full details (item, qty, OUT date, date, days, rate, amount). The return bill lists lost items as "⚠ காணவில்லை" lines with the fixed amount and found items as "திரும்ப வந்தது" with days x rate; the raw "[Marked LOST ... ]" note no longer appears in the Site box. The lost / missing charge is its own row and is included in the bill total (bill math verified on 6 random data sets, ~440 settlements).
- New Missing / Lost Items Bill for Small Construction (view + PDF) - in the Missing tab (pending cards + a history list of ALL missing bills), in Completed Bills / Returns cards, and in the Customers tab bill history. Site Ledger: View + PDF buttons in the Missing tab, a card in Bills & History, and an entry in the Customers tab bill history.
- Site Ledger: "Close Site" is now disabled while any balance (incl. lost amount) is still due; the check is also enforced in the close function.
- Contacts: new View screen per contact - trips (date, site / location, amount, note, paid / due) with add / edit / delete, current location with history (a new trip automatically updates the vehicle location), edit contact details, totals.
- Bills: long addresses are wrapped evenly over the lines and the font shrinks to fit instead of being cut off; Return bill Site box now shows the original bill + site address.
- Bill view: new 🖨 Print button (also Ctrl+P while a bill is open) for every bill type — dispatch, return, site, missing/lost, receipts, salary slip. Multi-page bills print one sheet per A4 page.
- Print buttons added next to every bill download: Site Ledger (Full Site Bill, Missing/Lost bill in Missing tab and Bills & History) and Payroll salary-slip lists; every bill view window (dispatch, return, site, receipts, monthly, missing/lost, salary) already has 🖨 Print + Ctrl+P.
- Missing tab (Small Construction): old missing/lost entries (made before structured logging) now also get a Missing / Lost Items Bill - history list with View/Download, a Bill button on each 'Recent missing entries' row, bill button on return cards, and Customers tab history.
- Print now opens an in-app Print Preview first (all pages, zoom - / +, 🖨 Print, ⬇ PDF, Esc to close; Ctrl+P inside the preview prints). Windows' own print window cannot show a preview inside Electron, so the preview is built into the app.
- Site Ledger: Find Site search now works like Small Construction — suggestions appear after 2 letters (site no / name / mobile / place), showing status, balance due and pending pcs; click or ↑ ↓ + Enter opens the site directly; one match + Enter opens it.

## Update 5 (bills)
- Bills are WHITE (was yellow). Header: left eagle emblem removed; company name text replaced by the supplied PNG logo.
- Dispatch download: loading, total, advance (+ partial payments collected). Return download: no "total rent" row, additional charge merged into total.
- Site Ledger dispatch: return date picker -> bill, summary and site summary show days x amount till that date.
- "Additional Payment Now" / "Payment Collected Now" -> "Payment Collecting Amount" (forms + return bills).
- Small Construction: "Collect Payment" button on every open dispatch bill (Bills tab) and Pending > Settle Now. Amounts are remembered, printed on the dispatch bill, and deducted automatically on the Return bill (own row "இடைக்கால பணம் செலுத்தியது").
- WhatsApp (installed Windows app): opens the customer's chat, pastes the bill PDF and presses Enter automatically.

## Update 6
- Preview, auto-download after placing a bill, print and WhatsApp now all use the SAME hide-rules (one code path).
- WhatsApp: PDF saved under a new plain-ASCII name in C:\Users\Public\Documents\Garuda Bills (no more "file not found"), clipboard retry, smarter wait, double-click guard.
- Customers tab: every bill has View / Return (redirect) / Settle / PDF / WhatsApp; sites also Return, Full Bill and OUT-n / IN-n bill buttons.
- "இறுதி இருப்பு" -> "Pending Amount", "மூல பில்" -> "Main Bill" (all bills).

## Update 7
- Bill VIEW (screen) shows every detail again (dates from → to, rate × days, item amounts, balance). Only the downloaded / auto-downloaded / printed / WhatsApp PDF hides details.

## Update 8 — Calc Type per product + full-detail bills
- Small Construction (dispatch + return) and Site Ledger (OUT batch): every product row has Rate/day, Calc Type (Daily | 1 Month + Extra Days) and Rate/month (auto = day rate × 30, editable).
- One formula everywhere (`calcItemAmount`): Daily = Qty×Rate×Days; Monthly = Qty×MonthRate + Qty×Rate×max(0,Days−30). Used by bills, returns (FIFO lots), running rent, missing/lost items, site summary, 30-day bills.
- Calc type / month rate are saved with every bill item, return item, site lot and missing record, and restored automatically in the Return screens.
- Validation: monthly row needs Rate/month, daily row needs Rate/day ("Enter rate for <product>").
- Bills: NOTHING is hidden any more (view, download, auto-download, print, WhatsApp). Every row shows dates from → to, days and how the rent is made up; header badge "(1 Month + Extra Days)".

- Product tables made compact so Qty and Subtotal are always visible (no sideways scrolling) on Dispatch, Return and Site OUT.

- Additional Charge and Discount (amount less) rows: shown in bill VIEW only; hidden in download / auto-download / print / WhatsApp (both are already inside the Total). Everything else stays fully detailed.

- "Discount" renamed to "Less Amount" (forms + bills). Site Ledger OUT batch now has Less Amount + Additional Charge (+ note); both counted in the site total, shown in bill VIEW, hidden in download/print/WhatsApp.

## Update 6 — Discount / Less Amount / Additional Charge x2
- தள்ளுபடி — Discount (restored name) and Additional Charge are **view only**: shown when you open/preview the bill, hidden in Download / Print / WhatsApp-share (still counted in the Total).
- NEW குறைவு தொகை — Less Amount and NEW கூடுதல் கட்டணம் 2 — Additional Charge (with its own "for" note): shown in the bill view AND in the download / print / share copy.
- Applies to Dispatch, Return, Site Ledger OUT / IN batches and the Site Ledger "Discount / Less Amount / Additional Charge" buttons, full site bill, reports and customer totals.

## Update 7 — Vehicle Rent (separate) + note boxes removed
- Removed the "Additional charge for" and "Additional charge 2 for" note boxes (Dispatch, Return, Site OUT / IN).
- NEW 🚚 வண்டி வாடகை — Vehicle Rent (Rs) + Vehicle / Contact on Dispatch, Return, Site OUT and Site IN. The amount is NOT in the bill Total / Balance, NOT in Income / Reports / Dashboard. It is shown as its own row (வண்டி வாடகை (தனி)) under the Total, and is saved as a trip in that Contact's history (Contacts tab -> trips, Given / Due).

## Update 8 — names swapped + Vehicle Rent switch
- Names swapped: குறைவு தொகை — Less Amount = view only (hidden in download); தள்ளுபடி — Discount = shown on bill (view + download). Forms, bills, Site Ledger buttons / history all follow this.
- Vehicle Rent: new switch "bill-la kaattu" (ON = separate row on bill, OFF = not on bill). Either way it is saved in the Contact's trip history and never counted in company Income / Expenses / Reports.

## Update 9 — Vehicle Rent inside the Total (when shown)
- Switch ON: bill shows "வண்டி வாடகை : ₹X" and it is ADDED to மொத்த தொகை (and to Balance / Site balance). Switch OFF: no row, not in Total.
- In both cases it is saved in the Contact's trip history and is excluded from company rental income / Income "collected" / Reports (money collected is treated as paying the vehicle rent first).

## Update 10
- Label text: "· view only" renamed to "· No on bill" for Less Amount and Additional Charge (forms, Site Ledger buttons and dialogs). Behaviour unchanged.

## Update 11 — Excel + WhatsApp fix
- FIXED Export Excel / Import Excel (Stock): inside the installed (Electron) app the Excel library registered itself in Node's `module.exports`, so the global `XLSX` stayed empty and both buttons failed. `XLSX` is now restored right after the library loads. Verified in a real Electron 22 run: export downloads a valid .xlsx; import of "Inventory main" / "inventory sub" sheets updates stock.
- Excel: errors now show a clear message; the SAME file can be imported again (file box reset); "No inventory sheet" message resets the status text.
- WhatsApp share: before pasting, the PDF is copied to the clipboard AGAIN (it could be overwritten while WhatsApp was starting); WhatsApp is forced to the front and keys are sent only while it really is the front window; if auto-send cannot finish, a clear message tells you to press Ctrl+V then Enter (PDF stays on the clipboard). Browser fallback also copies the PDF and says so. Share button is released as soon as the send finishes.

## Update 12 — Site Ledger uses the Small Construction Bill Summary
- Site Ledger OUT batch now has the same "💰 Bill Summary" box as Small Construction dispatch: Duration, Total Rental Amount, Loading, Less Amount (No on bill), Discount (on bill), Additional Charge (No on bill), Additional Charge 2 (on bill), Vehicle Rent + Contact + "bill-la kaattu" switch, Advance Paid, Balance Due, GRAND TOTAL. Same rule: Grand = rent + loading + additional + additional 2 + vehicle rent (if shown) - less amount - discount; Balance = Grand - Advance. Updates live while typing.
- NEW Advance Paid on Site OUT: saved as a site payment (receipt, "Advance with SITE-xxxx-OUT-n"), printed on the OUT bill (முன்பணம் / மீதி தொகை), kept when the bill is opened again from history, and counted in the site balance.
- Site Return (IN) batch: charges now sit in a "💳 Payment Settlement" box like the Small Construction return (Unloading, Damage, Less, Discount, Additional 1 + 2, Vehicle Rent, Payment Collecting Amount). Vehicle rent is now counted in the live site-balance preview.
- Removed the old partial "Bill Total" line from the OUT preview (replaced by the Bill Summary).

## Update 13 — Edit / Delete bills (Small Construction + Site Ledger)
Every bill card now has **✏ Edit** and **🗑 Delete** buttons (Small Construction → Bills / Returns search; Site Ledger → site "Bills" tab and the All-sites Bills / Returns feed).
- **Dispatch bill – Edit**: customer / phone / address, OUT & IN date, advance, items (qty, rate, daily/monthly, add a product), loading, less, discount, additional charges. Rental, total and balance are recalculated; payments already collected and monthly collections are kept; stock (OUT) is adjusted and refuses more than what is in stock. If the bill already has a return only customer details can be edited.
- **Dispatch bill – Delete**: stock OUT reversed, its receipts and vehicle-rent trip removed. Blocked while a Return bill exists (delete the return first).
- **Return bill – Edit**: return date, returned qty (limited to what is still out), rates, unloading / damage / less / discount / additional, payment collected, notes. Rent and final balance recalculated (later "Settle Now" receipts are kept). Stock IN adjusted.
- **Return bill – Delete**: stock IN reversed, receipts / trip removed, the original dispatch bill goes back to PENDING with its correct balance. Returns that have a Missing/Lost settlement must be undone from the Missing tab first.
- **Site OUT batch – Edit / Delete** and **Site IN (return) batch – Edit / Delete**: stock adjusted, advance receipt / vehicle trip handled, rent stored on every IN batch re-worked, later batch numbers shift up (trips and notes renamed). Anything that would make the site books wrong (e.g. deleting an OUT batch that returns depend on, return qty above pending, return dated before OUT) is refused with a clear message. A CLOSED site is re-opened automatically when its bills are changed.
- Vehicle-rent amount is not editable from these screens (shown in the editor).
Test: `node tests/edit_delete.js` (44 checks: stock, balances, blocking rules, buttons).

## Update 6 — Stock not updating after bill delete / edit (bug fix)
- ROOT CAUSE: renaming a product in the Stock tab changed only the stock row; every old bill kept the OLD name. Deleting / editing such a bill (or returning it) could no longer find the stock row, so stock did not change (e.g. stayed at 1290 instead of 1300) and an empty "ghost" stock row (total 0) was created.
- FIXED: renaming a stock item now renames it inside every dispatch bill, return bill, Site Ledger OUT/IN batch, missing/lost entry and undo record.
- FIXED: deleting / editing a bill can never create an empty ghost stock row any more (a reduce on a missing product is ignored).
- FIXED: a stock item cannot be renamed to a name that already exists in Main OR Sub stock (earlier only the same list was checked).
- Stock tab table now refreshes right after any bill edit / delete.
- Tests: tests/fuzz_edit_delete.js (400 random create/edit/delete steps x 7 seeds, stock must equal the bills every step), tests/stock_rename.js. Test files no longer use a hard-coded path.
- NOTE: if you already renamed a product BEFORE this update, the old bills still carry the old name. Open Stock tab, rename the item to the old name and Save, then rename it again to the new name — the new version now updates all old bills. Also delete any empty ghost row (total 0) in the Stock tab.


## Update (27 Nov 2026) - bill switches and stock report
- One Discount box and one Additional Charge box (old two-box pairs merged; older saved bills still total the same).
- Switches at the side of the bill view: Discount, Additional Charge, per-item amount. View, PDF, Print and WhatsApp follow them; totals do not change.
- Dashboard: stock-wise report (period or date-to-date, item/source/sort filters, day/month/year detail, Excel).
Test: node tests/switch_report.js (needs Playwright)


## Bug fixes (28 Nov 2026)
- Names containing quotes or < > no longer break Collect Payment or run as HTML (bill cards, pending, alerts, stock lists, Customer Stock register).
- UTC time-stamps now show the local (India) day.
- DD/MM/YYYY text dates were read with day and month swapped.
- A bill due today is no longer marked overdue.
- Dashboard late-return count now counts only bills whose goods are still out past the due date.
- Site Ledger due alerts: returns now clear the oldest OUT batch first.
Test: node tests/bugfix_1128.js


## WhatsApp share (28 Nov 2026)
- Default: no waiting and no automatic typing. PDF is copied, the chat opens; press Ctrl+V then Enter.
- A panel offers Copy PDF again / open folder. The old auto-send is an opt-in tick box (per PC).
- Fixed: the next share was blocked for up to 45 s after a share that was not auto-sending.
Test (Windows and WhatsApp simulated): node tests/wa_share.js


## Bills vs Stock (28 Nov 2026)
- Lost pieces went back into stock after renaming a product, or when its name had ", " , " — " or [ ]. Stock now reads the structured missing record.
- API guards: the same product on two lines can no longer exceed stock / pending quantity.
- The same product name can no longer be added to both Main and Sub stock.
Test: node tests/stock_match.js


## Update (Dec 2026) - Feet column, Box rule, Admin lock
- Stock tab: new "அடி / Feet per pc" tick (+ feet value) and "Box" tick for every item (also in Add New Stock Item). The tick decides which items are counted in feet.
- Bills (dispatch, return, site, view/PDF/print/WhatsApp): when a bill has feet items it gets a "அடி (Feet)" column: Qty x feet-per-piece = Feet (e.g. 10 x 2 = 20), plus a "மொத்தம் (Total Feet)" row with total pieces, total feet and total amount. Bills without feet items are unchanged.
- Box rule (Small Construction return): new "Return Time" box. For Box items a day = OUT-day 10 AM -> next day 4 PM; back by 4 PM next day = 1 day, after 4 PM = 2 days, same day = 1 day. Other items keep the normal day count. Saved on the return bill (box_days, return_time), shown on the bill, kept when the return is edited. Site Ledger returns are NOT changed.
- Admin Lock (sidebar button): password locks the Dashboard and Customers tabs. While locked, billing and all other tabs work; opening those tabs asks for the password. Locking is one click; unlock / change / remove need the password. 12-letter recovery code shown when a password is set. Lock state is saved in the data (synced to other PCs).
- Bill side panel now has switches for: item detail line (dates · days · rate), the "2 × 10" feet note (Feet column and total feet always stay), vehicle rent row (display only, total unchanged). Total-feet row no longer shows a quantity; Qty column widened.
- Stock is untouched by all of this (only rent days / display changed). Tests: node tests/feet_box_lock.js plus all earlier tests.
- Box rule now also uses an OUT Time (new field on the Dispatch form, saved on the bill, filled into the Return form). Box day = first day 10 AM (or later OUT time) -> next day 4 PM (30 h), then 24 h per extra day. OUT before 10 AM counts as 10 AM. Older bills without OUT time use 10 AM.
- Lock button is now a small round 🔒/🔓 icon in the bottom-left corner (fixed, sidebar keeps free space so it never covers a tab).
- SYNC: offline / simultaneous work is now MERGED automatically (no more "keep mine / keep theirs" question). 3-way record-level merge against the last synced snapshot (saved next to the data file as *.base.json): everything made on either PC is kept; host numbers never change; bills / receipts / sites made on the PC whose number is already used on the host get the next free numbers in the order they were made (returns, payments follow their bill); stock totals added on both PCs add up; stock OUT/IN is recalculated from the bills after every merge; counters can never fall behind. A PC that is closed while offline merges on the next start. If the same bill/record was edited on both PCs the host copy is kept and a warning is shown (mine is saved in Backups). Audit log gets a SYNC_MERGE line. Tests: tests/sync_merge.js (incl. fuzz), tests/sync_network.js (real host/client code over HTTP).
- Customer Stock tab: new "Inventory" filter (All / Main inventory only / Sub inventory only). Works in Daily Stock Register, Customer Stock (register format) and Detail views, product list, product-wise totals, Excel and PDF.

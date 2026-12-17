// Bill show/hide switches + dashboard stock report.   Run: node tests/switch_report.js   (needs Playwright)
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '../index.html');
let fails = 0, passes = 0;
function ok(c, m, x) { if (c) { passes++; console.log('  ✓', m); } else { fails++; console.log('  ✗ FAIL:', m, x === undefined ? '' : JSON.stringify(x)); } }
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('dialog', d => d.accept());
  await p.goto(URL); await p.waitForTimeout(1200);
  const ev = (f, a) => p.evaluate(f, a);
  // record exactly what is handed to the PDF / print renderer
  await ev(() => { window.__rendered = []; const real = vbSheetToCanvas; window.vbSheetToCanvas = function (o) { window.__rendered.push(vbOutputOpts(o)); return real(o); }; });
  const pdfRows = async () => { await ev(() => { __rendered.length = 0; }); const dl = p.waitForEvent('download', { timeout: 60000 }); await ev(() => dlPDF()); await dl;
    return ev(() => ({ tail: __rendered.flatMap(o => o.tail.map(t => [t.label, t.value])), amts: __rendered.flatMap(o => o.items.map(i => i.amt)), pages: __rendered.length })); };
  const screen = () => ev(() => ({ tail: [...document.querySelectorAll('#bill-content .vbs td.vb-l')].map(td => [td.textContent, td.nextElementSibling.textContent]),
    amts: [...document.querySelectorAll('#bill-content .vbs tbody tr')].filter(r => r.querySelector('td.vb-d')).map(r => r.lastElementChild.textContent) }));
  const has = (r, word) => r.tail.filter(t => t[0].includes(word));

  console.log('1. One box each on every form');
  ok(await ev(() => !['d-less', 'd-extra2', 'r-less', 'r-extra2'].some(i => document.getElementById(i)) && ['d-disc', 'd-extra', 'r-disc', 'r-extra'].every(i => document.getElementById(i))), 'Small Construction forms');

  console.log('2. New dispatch bill');
  await ev(() => { swMain('smallc'); swSC('dr'); swDR('dispatch'); });
  await p.fill('#d-name', 'Ravi'); await p.fill('#d-phone', '9876543210');
  await p.fill('#d-out', await ev(() => addDays(td(), -9))); await p.fill('#d-in', await ev(() => td()));
  const ids = await ev(() => ALL_PRODUCTS.slice(0, 2).map(x => x.id));
  await p.fill('#dq-' + ids[0], '10'); await p.fill('#dp-' + ids[0], '10'); await p.fill('#dq-' + ids[1], '5'); await p.fill('#dp-' + ids[1], '20');
  await p.fill('#d-disc', '100'); await p.fill('#d-extra', '200');
  await ev(() => placeD()); await p.waitForEvent('download', { timeout: 60000 }); await p.waitForTimeout(500);
  const sale = () => ev(() => DB.sales[0]);
  const s0 = await sale();
  ok(s0.total === 2000 && s0.balance === 2100 && s0.discount + s0.less === 100 && s0.extra + s0.extra2 === 200, 'totals: 2000 - 100 + 200 = 2100', [s0.total, s0.balance]);
  let v = await screen(), f = await pdfRows();
  ok(has(v, 'Discount').length === 1 && has(v, 'கூடுதல்').length === 0 && v.amts.every(a => a !== ''), 'default view: discount shown, additional hidden, item amounts shown', v);
  ok(has(f, 'Discount').length === 1 && has(f, 'கூடுதல்').length === 0 && f.amts.every(a => a !== ''), 'default PDF matches view');
  ok((await p.$$eval('#bill-content .vb-side input', x => x.length)) === 7, 'seven switches beside the bill (payments, discount, additional, detail, feet, vehicle rent, amount)');
  await p.click('#vbsw-add'); await p.click('#vbsw-disc'); await p.click('#vbsw-amt');
  v = await screen(); f = await pdfRows();
  ok(has(v, 'Discount').length === 0 && has(v, 'கூடுதல்').length === 1 && v.amts.length === 2 && v.amts.every(a => a === ''), 'view follows switches', v);
  ok(has(f, 'Discount').length === 0 && has(f, 'கூடுதல்')[0][1] === 200 && f.amts.length === 2 && f.amts.every(a => a === ''), 'PDF / WhatsApp follow switches', f);
  const s1 = await sale();
  ok(s1.balance === 2100 && s1.total === 2000 && s1.items[0].amount === 1000, 'switches never change money');
  ok(has(v, 'மொத்த தொகை').length === 1 && has(v, 'மொத்த தொகை')[0][1].replace(/\D/g, '').startsWith('2100'), 'grand total still printed', has(v, 'மொத்த'));
  await ev(() => { __rendered.length = 0; printBill(); }); await p.waitForSelector('#pp-body img', { timeout: 60000 });
  ok(await ev(() => __rendered.every(o => o.items.every(i => i.amt === ''))), 'print follows switches'); await ev(() => vbPPClose());
  // choice survives reload of the bill from the list
  await ev(() => { el('bill-modal').style.display = 'none'; swSC('bills'); searchBills(); openBByNo(DB.sales[0].bill_no); });
  ok(await ev(() => !el('vbsw-amt').checked && !el('vbsw-disc').checked && el('vbsw-add').checked), 'choice is remembered on the bill');

  console.log('3. Older bill (both old fields, never switched)');
  await ev(() => { const s = DB.sales[0]; delete s.show; s.discount = 40; s.less = 60; s.extra = 150; s.extra2 = 50; saveDB(); searchBills(); openBByNo(s.bill_no); });
  f = await pdfRows();
  ok(has(f, 'Discount').length === 1 && has(f, 'Discount')[0][1] === 60 && has(f, 'கூடுதல்')[0][1] === 50 && f.amts.every(a => a !== ''), 'downloads as before (only the old on-bill amounts)', f);
  await p.click('#vbsw-disc'); f = await pdfRows(); const first = has(f, 'Discount');
  ok(first.length === 1 && first[0][1] === 100 && has(f, 'கூடுதல்')[0][1] === 50, 'switch ON merges to one ₹100 row; other kind unchanged', f.tail);

  console.log('4. Editing');
  await ev(() => { el('bill-modal').style.display = 'none'; edEditDispatch(DB.sales[0].bill_no); });
  ok((await p.inputValue('#ed-disc')) === '100' && (await p.inputValue('#ed-extra')) === '200' && !(await p.$('#ed-less')), 'editor shows one combined box each');
  await ev(() => document.querySelector('#ed-modal .ed-save, #ed-modal [data-ed="save"], #ed-save')?.click());
  const saveBtn = async () => { await p.locator('#ed-modal button', { hasText: /Save|சேமி/ }).first().click(); };
  if (await p.isVisible('#ed-modal')) await saveBtn();
  let s2 = await sale();
  ok(s2.discount === 40 && s2.less === 60 && s2.extra === 150 && s2.extra2 === 50 && s2.balance === 2100, 'saving without changes keeps stored fields and balance', s2);
  await ev(() => edEditDispatch(DB.sales[0].bill_no)); await p.fill('#ed-disc', '300'); await saveBtn();
  s2 = await sale();
  ok(s2.discount === 300 && s2.less === 0 && s2.show.disc === true && s2.balance === 1900, 'changed amount saved once, show choice kept', s2);
  await ev(() => edEditDispatch(DB.sales[0].bill_no)); await p.fill('#ed-disc', '0'); await saveBtn();
  s2 = await sale(); ok(s2.discount + s2.less === 0 && s2.balance === 2200, 'discount can be cleared', s2.balance);

  console.log('5. Many items → several pages, all amounts hidden');
  const many = await ev(() => { const o = vbBillOpts(apiGetBills('')[0], false); o.items = Array.from({ length: 45 }, (_, i) => ({ qty: 1, name: 'Item ' + i, detail: '', amt: 10 + i }));
    DB.sales[0].show = { amt: false }; const off = vbSplitSheets(vbOutputOpts(o)); DB.sales[0].show = { amt: true }; const on = vbSplitSheets(vbOutputOpts(o));
    return { pages: off.length, off: off.every(s => s.items.every(i => i.amt === '')), on: on.flatMap(s => s.items).filter(i => i.amt !== '').length, raw: o.items[0].amt }; });
  ok(many.pages > 1 && many.off && many.on === 45 && many.raw === 10, '45 items: every page obeys the switch', many);

  console.log('6. Site Ledger');
  const sticky = await ev(() => { DB.prefs = {}; const a = vbNewShow(); DB.prefs.billShow = { disc: false, add: true, amt: false }; const c = vbNewShow(); DB.prefs = {}; return { a, c }; });
  ok(sticky.a.disc && !sticky.a.add && sticky.a.amt && !sticky.c.disc && sticky.c.add && !sticky.c.amt, 'a new bill starts with the last switch choice', sticky);
  const site = await ev(() => { const r = apiCreateSite({ customer: 'Kumar', phone: '9000000001', address: 'Cuddalore' }); return r.site.id; });
  await ev(id => { swMain('sites'); curSiteId = id; renderSiteWorkspace(); }, site);
  ok(await ev(() => ['so-disc', 'so-extra', 'si-disc', 'si-extra'].filter(i => i !== 'so-disc').every(i => el(i)) && el('so-less') && !['so-lessb', 'so-extra2', 'si-lessb', 'si-extra2'].some(i => el(i))), 'one box each on OUT and Return forms');
  await ev(id => { const n = ALL_PRODUCTS[0].name; apiAddSiteOut(id, addDays(td(), -4), [{ name: n, qty: 20, price: 5, monthPrice: 150, calcType: 'daily', group: 'MAIN' }], '', 0, 70, 30, '', 0, 0, '');
    apiAddSiteIn(id, td(), [{ name: n, qty: 8, group: 'MAIN' }], 0, '', 0, 0, 25, 15, '', 0, 0, ''); renderSiteWorkspace(); viewSiteOutBatch(id, 0); }, site);
  v = await screen(); ok(has(v, 'Discount').length === 1 && has(v, 'கூடுதல்').length === 0, 'OUT bill defaults', v);
  const dueBefore = await ev(id => computeSiteTotals(findSiteById(id)).balanceDue, site);
  await p.click('#vbsw-add'); await p.click('#vbsw-amt'); v = await screen();
  ok(has(v, 'கூடுதல்').length === 1 && v.amts.every(a => a === ''), 'OUT bill follows switches', v);
  await ev(id => viewSiteInBatch(id, 0), site); v = await screen(); ok((await p.$('#vbsw-amt')) !== null, 'return bill has switches');
  await ev(() => viewSiteFullBill()); v = await screen();
  ok(has(v, 'Discount').length === 1 && has(v, 'Discount')[0][1].replace(/\D/g, '').startsWith('55'), 'full bill: discounts 30+25 in one row', v);
  ok(has(v, 'கூடுதல்').length === 1 && has(v, 'கூடுதல்')[0][1].replace(/\D/g, '').startsWith('70'), 'full bill inherits each batch choice (70 on, 15 off)', v);
  await p.click('#vbsw-add'); v = await screen(); ok(has(v, 'கூடுதல்')[0][1].replace(/\D/g, '').startsWith('85'), 'full bill switch shows all 85', v);
  await p.click('#vbsw-amt'); v = await screen(); f = await pdfRows();
  ok(f.amts.every(a => a === '') || f.amts.every(a => a !== ''), 'full bill PDF amounts all follow one switch');
  ok(JSON.stringify(f.amts.map(a => a === '')) === JSON.stringify(v.amts.map(a => a === '')), 'full bill PDF equals view');
  ok(dueBefore === await ev(id => computeSiteTotals(findSiteById(id)).balanceDue, site), 'site balance unchanged by switches');
  const hadRent = (await screen()).tail.some(t => t[0].includes('மொத்த வாடகை')); await p.click('#bm-rent-on');
  ok(hadRent !== (await screen()).tail.some(t => t[0].includes('மொத்த வாடகை')), 'total-rent switch updates the view');

  console.log('7. Dashboard stock report — exact numbers');
  const R = await ev(() => {
    DB = freshDB(); window.DB = DB; __IX = null; saveDB();
    const A = ALL_PRODUCTS[0].name, B = ALL_PRODUCTS[1].name, d = n => addDays(td(), n);
    DB.sales.push({ id: 1, bill_no: 'VBC-000001', customer: 'X', phone: '1', out_date: d(-40), created_at: new Date().toISOString(), balance: 0, status: 'RETURNED', items: [{ product: A, qty: 10, price: 2, calc_type: 'daily' }, { product: B, qty: 4, price: 5, calc_type: 'daily' }] });
    // returned 6 A (billed 120) on day -10
    DB.returns.push({ id: 1, return_bill_no: 'VBC-000002', original_bill_no: 'VBC-000001', customer: 'X', return_date: d(-10), actual_days: 31, total_rental: 120, final_balance: 0, items: [{ product: A, qty: 6, price: 2, amount: 120 }] });
    DB._sid = 2; DB._rid = 2; __dbVer++; saveDB();
    const found = apiSettleMissingItems({ returnBillNo: 'VBC-000002', items: [{ name: A, qty: 1, group: 'MAIN' }], chargeType: 'rent', resolveDate: d(-5) });
    const lost = apiSettleMissingItems({ returnBillNo: 'VBC-000002', items: [{ name: A, qty: 1, group: 'MAIN' }, { name: B, qty: 2, group: 'MAIN' }], chargeType: 'fixed', fixedAmount: 1000, resolveDate: d(-3) });
    const run = (o) => { Object.assign(srF, { period: 'all', from: '', to: '', item: '', src: 'ALL', sort: 'stock', moved: false }, o); const x = srCompute(); const g = n => x.rows.find(r => r.name === n) || {}; return { a: g(A), b: g(B), tot: x.tot }; };
    return { found: found.status, lost: lost.status, charged: found.amountCharged, all: run({}), only10: run({ period: 'custom', from: d(-10), to: d(-10) }), before: run({ period: 'custom', from: d(-100), to: d(-41) }),
      day40: run({ period: 'custom', from: d(-40), to: d(-40) }), today: run({ period: 'today' }), site: run({ src: 'SITE' }), one: run({ item: srKey(B) }) };
  });
  ok(R.found === 'ok' && R.lost === 'ok', 'settlements created');
  ok(R.all.a.out === 10 && R.all.a.ret === 7 && R.all.a.lost === 1 && R.all.a.rent === 120 + R.charged, 'item A: out 10, back 6+1, lost 1, rent not double counted', R.all.a);
  ok(R.all.a.lostAmt + R.all.b.lostAmt === 1000 && R.all.a.lostAmt === 333.33, 'one fixed lost amount split by qty, adds to exactly 1000', [R.all.a.lostAmt, R.all.b.lostAmt]);
  ok(R.all.a.nowQty === 2 && R.all.b.nowQty === 2, 'outside now: A 10-8, B 4-2', [R.all.a.nowQty, R.all.b.nowQty]);
  ok(R.only10.a.ret === 6 && R.only10.a.rent === 120 && R.only10.a.out === 0 && R.only10.a.lost === 0, 'single day filter is inclusive', R.only10.a);
  ok(R.day40.a.out === 10 && R.day40.a.amt === 0, 'OUT counted on OUT date', R.day40.a);
  ok(R.before.tot.out === 0 && R.before.tot.amt === 0 && R.today.tot.out === 0, 'nothing outside the date range');
  ok(R.site.tot.out === 0, 'source filter');
  ok(R.one.tot.out === 4, 'single item filter totals only that item', R.one.tot);
  const periods = await ev(() => { const o = {}; ['today', 'yesterday', 'week', 'month', 'lastmonth', 'year', 'all'].forEach(k => o[k] = srRange(k)); return { o, t: td() }; });
  ok(periods.o.today.from === periods.t && periods.o.today.to === periods.t && periods.o.year.from.endsWith('-01-01') && periods.o.month.from.endsWith('-01') && periods.o.lastmonth.to < periods.o.month.from && periods.o.yesterday.to < periods.t, 'period ranges', periods);

  console.log('8. Report agrees with the books on random data');
  const inv = await ev(() => {
    DB = freshDB(); window.DB = DB; __IX = null; saveDB();
    let seed = 7; const rnd = n => { seed = (seed * 48271) % 2147483647; return seed % n; };
    const names = ALL_PRODUCTS.slice(0, 4).map(x => x.name);
    for (let i = 1; i <= 40; i++) {
      const out = addDays(td(), -60 + rnd(30)), items = names.slice(0, 1 + rnd(3)).map(n => ({ name: n, qty: 1 + rnd(5), price: 1 + rnd(9), group: 'MAIN', calcType: 'daily' }));
      const no = 'VBC-' + String(i * 2).padStart(6, '0');
      if (apiAddOrder({ billNo: no, customer: 'C' + i, phone: '9', outDate: out, days: 5, total: 0, balance: 0, items }).status !== 'ok') continue;
      if (rnd(3)) { const back = addDays(out, rnd(20)), days = daysBetween(out, back), ri = items.map(t => ({ name: t.name, qty: rnd(t.qty + 1), price: t.price, group: 'MAIN' })).filter(t => t.qty);
        if (!ri.length) continue; ri.forEach(t => t.amount = t.qty * t.price * days);
        apiAddReturn({ returnBillNo: 'VBC-' + String(i * 2 + 1).padStart(6, '0'), originalBillNo: no, customer: 'C' + i, phone: '9', returnDate: back, actualDays: days, totalRental: ri.reduce((a, t) => a + t.amount, 0), finalBalance: 0, items: ri }); }
    }
    for (let i = 0; i < 8; i++) { const id = apiCreateSite({ customer: 'S' + i, phone: '8' }).site.id, n = names[rnd(4)], d0 = addDays(td(), -30);
      apiAddSiteOut(id, d0, [{ name: n, qty: 10, price: 3, calcType: 'daily', group: 'MAIN' }], '', 0); apiAddSiteIn(id, addDays(d0, 1 + rnd(20)), [{ name: n, qty: 1 + rnd(9), group: 'MAIN' }], 0); }
    Object.assign(srF, { period: 'all', item: '', src: 'ALL', moved: false });
    const all = srCompute(), sc = (srF.src = 'SC', srCompute()), st = (srF.src = 'SITE', srCompute()); srF.src = 'ALL';
    const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
    // month-by-month must add up to the all-time figure
    const g = srGrouped(all.events, 'month'), gd = srGrouped(all.events, 'day');
    const stockOut = sum(getStockData('MAIN').concat(getStockData('SUB')), x => x.out);
    return { scRent: sc.tot.rent, bookSc: sum(DB.returns, r => r.total_rental), siteRent: st.tot.rent, bookSite: sum(DB.sites, s => sum(s.inBatches, x => x.rentCharged)), nowQty: all.tot.nowQty, stockOut,
      bal: all.tot.out - all.tot.ret - all.tot.lost, month: sum(g, x => x.amt), day: sum(gd, x => x.amt), amt: all.tot.amt, n: DB.sales.length + '/' + DB.returns.length };
  });
  ok(inv.scRent === inv.bookSc && inv.scRent > 0, 'Small Construction rent = sum of return bills', inv);
  ok(Math.abs(inv.siteRent - inv.bookSite) < 1 && inv.siteRent > 0, 'Site rent = sum of return batches', inv);
  ok(inv.bal === inv.nowQty && inv.nowQty === inv.stockOut, 'out - back - lost = outside now = Stock tab', inv);
  ok(Math.abs(inv.month - inv.amt) < 0.01 && Math.abs(inv.day - inv.amt) < 0.01, 'day-wise and month-wise add up', inv);

  console.log('9. Dashboard screen');
  await ev(() => { el('bill-modal').style.display = 'none'; swMain('dashboard'); });
  await p.click('#sr-periods [data-p="all"]');
  ok((await p.$$eval('#sr-table tbody tr', x => x.length)) >= 4, 'table drawn');
  await p.locator('#sr-table tbody tr button').first().click();
  ok((await p.$$eval('#sr-moves tbody tr', x => x.length)) > 0, 'detail view opens');
  await p.click('#sr-detail [data-g="month"]'); ok((await p.$$eval('#sr-groups tbody tr', x => x.length)) >= 1, 'month-wise view');
  await p.fill('#sr-from', '2030-01-02'); await p.fill('#sr-to', '2030-01-01');
  ok((await p.textContent('#sr-out')).includes('From date'), 'reversed dates are explained');
  await p.click('#sr-periods [data-p="month"]');
  const dl = p.waitForEvent('download', { timeout: 30000 }); await ev(() => srExcel()); ok((await dl).suggestedFilename().endsWith('.xlsx'), 'Excel download');

  ok(errs.length === 0, 'no page errors', errs);
  console.log('\nRESULT:', passes, 'passed,', fails, 'failed');
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });

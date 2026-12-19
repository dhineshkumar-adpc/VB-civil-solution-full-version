// API functions must reject bad input (negative / NaN qty, duplicate bill no., unknown bill, null) without corrupting data.
// Run: node tests/api_hardening.js
const { chromium } = require('playwright');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
(async () => {
  const br = await chromium.launch(); const p = await br.newPage(); const pe = []; p.on('pageerror', e => pe.push(e.message));
  await p.goto('file://' + require('./_html.js').file); await p.waitForTimeout(1000);
  const r = await p.evaluate(() => {
    DB = freshDB(); saveDB(); DB.invMain.forEach(r => r.total_stock = 20); loadStock();
    const n = DB.invMain[0].product, od = addDays(td(), -5), R = {};
    const ord = o => Object.assign({ billNo: newBN(), customer: 'C', phone: '9000000001', address: 'a', outDate: od, outTime: '09:00', inDate: addDays(od, 3), inTime: '18:00', days: 3, months: 1, items: [{ name: n, qty: 2, price: 10, monthPrice: 0, calcType: 'daily', hours: 0, amount: 60, group: 'MAIN' }], total: 60, balance: 60, advance: 0 }, o);
    R.o1 = apiAddOrder(ord({ billNo: 'VBC-DUP' })).status; R.o2 = apiAddOrder(ord({ billNo: 'VBC-DUP' })).status;
    R.negPrice = (apiAddOrder(ord({ items: [{ name: n, qty: 1, price: -10, monthPrice: -5, calcType: 'daily', hours: 0, amount: 0, group: 'MAIN' }] })), DB.sales[DB.sales.length - 1].items[0].price);
    R.negAdv = (apiAddOrder(ord({ advance: -500 })), DB.sales[DB.sales.length - 1].advance);
    R.nullOrder = apiAddOrder(null).status;
    const b = DB.sales[0], it = b.items[0].product, before = allStock().find(a => a.name === it).available;
    const ret = x => Object.assign({ returnBillNo: newBN(), originalBillNo: b.bill_no, customer: 'C', phone: '9000000001', returnDate: td(), returnTime: '15:00', actualDays: 3, actualMonths: 1, items: [{ name: it, qty: 1, amount: 30, price: 10, group: 'MAIN' }], totalRent: 30, loading: 0, unloading: 0, damage: 0, discount: 0, extra: 0, finalBalance: 0, payAmount: 0 }, x);
    R.retNeg = apiAddReturn(ret({ items: [{ name: it, qty: -3, amount: -9, price: 10, group: 'MAIN' }] })).status;
    R.retNaN = apiAddReturn(ret({ items: [{ name: it, qty: 'x', amount: 0, price: 10, group: 'MAIN' }] })).status;
    R.retEmpty = apiAddReturn(ret({ items: [] })).status;
    R.retNoBill = apiAddReturn(ret({ originalBillNo: 'NOPE-1' })).status;
    R.retNull = apiAddReturn(null).status;
    R.stockSame = allStock().find(a => a.name === it).available === before;
    R.siteNull = apiCreateSite(null).status; R.settleNull = apiSettlePayment(null).status;
    R.xl = (apiUploadXL([{ product: 'ZZ-test', total_stock: -5, in_qty: -1, out_qty: 'x' }]), DB.invMain.find(x => x.product === 'ZZ-test'));
    const bad = []; allStock().forEach(a => { if (!isFinite(a.available) || a.available < 0) bad.push(a.name); });
    R.badStock = bad.length; R.retCount = DB.returns.length;
    return R;
  });
  ok(r.o1 === 'ok' && r.o2 === 'error', 'duplicate bill number rejected');
  ok(r.negPrice === 0, 'negative price becomes 0'); ok(r.negAdv === 0, 'negative advance becomes 0');
  ok(r.nullOrder === 'error', 'apiAddOrder(null) returns error (no crash)');
  ok(r.retNeg === 'error' && r.retNaN === 'error' && r.retEmpty === 'error', 'negative / NaN / empty return rejected');
  ok(r.retNoBill === 'error', 'return for unknown bill rejected'); ok(r.retNull === 'error', 'apiAddReturn(null) returns error');
  ok(r.retCount === 0 && r.stockSame, 'rejected returns changed nothing (stock + returns unchanged)');
  ok(r.siteNull === 'error' && r.settleNull === 'error', 'apiCreateSite(null) / apiSettlePayment(null) return error');
  ok(r.xl && r.xl.total_stock === 0 && r.xl.in_qty === 0 && r.xl.out_qty === 0, 'Excel upload clamps negative / bad numbers to 0');
  ok(r.badStock === 0, 'no negative / NaN stock'); ok(pe.length === 0, 'no page errors ' + (pe[0] || ''));
  await br.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();

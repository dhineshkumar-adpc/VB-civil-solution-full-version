// License gate test (fixed key, only a PBKDF2 hash is stored in index.html).
// Uses a private copy of index.html with a TEST key hash. Run: node tests/license.js
const { chromium } = require('playwright');
const crypto = require('crypto'), path = require('path'), fs = require('fs');
const H = require('./_html.js');
const KEY = 'TEST-ABCD-2345-WXYZ';
const clean = s => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
const hash = crypto.pbkdf2Sync(clean(KEY), 'VBCS-LICENSE-v3', 200000, 32, 'sha256').toString('hex');
const file = H.build({ bypass: false, keyhash: hash, out: path.join(__dirname, '.index.license.html') });
const real = fs.readFileSync(H.real, 'utf8');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
(async () => {
  ok(!/TEST-ABCD|TESTABCD|ADPC.?T7CR/i.test(real), 'real index.html does not contain the key in plain text');
  ok(/VBCS_TEST_BYPASS\*\/false/.test(real), 'real index.html has test bypass OFF');
  const br = await chromium.launch(); const ctx = await br.newContext();
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file://' + file); await p.waitForTimeout(1200);
  ok(await p.locator('#lic-gate').count() === 1, 'activation screen shown when no license');
  ok(await p.evaluate(() => typeof window.swMain) === 'undefined', 'program does NOT start before activation');
  const tryKey = async k => { await p.fill('#lic-key', k); await p.click('#lic-go'); await p.waitForTimeout(700); return p.textContent('#lic-err'); };
  ok(/Invalid/.test(await tryKey('hello')), 'garbage rejected');
  ok(/Invalid/.test(await tryKey('TEST-ABCD-2345-WXYA')), 'one wrong character rejected');
  ok(/Invalid/.test(await tryKey('AAAA-BBBB-CCCC-DDDD')), 'other key rejected');
  ok(/enter/i.test(await tryKey('')), 'empty asks for key');
  ok(await p.evaluate(() => typeof window.swMain) === 'undefined', 'still locked after bad keys');
  await p.evaluate(() => { const g = document.getElementById('lic-gate'); g.parentNode.removeChild(g); });
  await p.waitForTimeout(1200);
  ok(await p.locator('#lic-gate').count() === 1, 'screen comes back if someone deletes it');
  await p.fill('#lic-key', ''); await p.click('#lic-key');
  await p.keyboard.type('test-abcd2345wxyz', { delay: 5 });
  ok(await p.inputValue('#lic-key') === KEY, 'typing lowercase / without dashes is auto-formatted');
  await p.click('#lic-go'); await p.waitForTimeout(2500);
  ok(await p.locator('#lic-gate').count() === 0 && await p.evaluate(() => typeof window.swMain) === 'function', 'correct key activates and program starts');
  await p.evaluate(() => swMain('copyright')); await p.waitForTimeout(500);
  const txt = await p.textContent('#cpr-root');
  ok(/LICENSED/.test(txt) && /VB Civil Solution/.test(txt) && /Activated on/.test(txt), 'Copyright tab shows LICENSED + licensed to + activation date');
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('.cpr-logo')).animationName !== 'none'), 'logo animation is active');
  const idxOk = await p.evaluate(() => { const t = [].slice.call(document.querySelectorAll('.tabs .tab')); return TAB_ORDER.length === t.length && TAB_ORDER[TAB_ORDER.length - 1] === 'copyright' && /Copyright/.test(t[t.length - 1].textContent); });
  ok(idxOk, 'Copyright is the LAST tab and TAB_ORDER matches');
  await p.reload(); await p.waitForTimeout(2500);
  ok(await p.locator('#lic-gate').count() === 0 && await p.evaluate(() => typeof window.swMain) === 'function', 'after reload the key is NOT asked again');
  const p2 = await ctx.newPage(); await p2.goto('file://' + file); await p2.waitForTimeout(2500);
  ok(await p2.locator('#lic-gate').count() === 0, 'new window / restart: still licensed');
  // tampering with the saved record must not unlock
  const ctx2 = await br.newContext(); const q = await ctx2.newPage(); await q.goto('file://' + file); await q.waitForTimeout(800);
  await q.evaluate(() => localStorage.setItem('vbcs_license_v3', JSON.stringify({ v: 3, k: 'AAAA-BBBB-CCCC-DDDD', a: '2026-01-01' })));
  await q.reload(); await q.waitForTimeout(1500);
  ok(await q.locator('#lic-gate').count() === 1, 'fake saved license record is rejected');
  await q.evaluate(() => localStorage.setItem('vbcs_license_v3', 'true'));
  await q.reload(); await q.waitForTimeout(1500);
  ok(await q.locator('#lic-gate').count() === 1, 'localStorage "true" does not unlock');
  const ctx3 = await br.newContext(); const r = await ctx3.newPage(); await r.goto('file://' + file); await r.waitForTimeout(1200);
  ok(await r.locator('#lic-gate').count() === 1, 'fresh computer without key is locked');
  ok(errs.length === 0, 'no page errors ' + (errs[0] || ''));
  await br.close(); try { fs.unlinkSync(file); } catch (e) {}
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();

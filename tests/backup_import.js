// Backup import must refuse wrong files (and change nothing) and still restore a real backup.
// Run: node tests/backup_import.js
const { chromium } = require('playwright');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
(async () => {
  const br = await chromium.launch(); const p = await br.newPage(); const pe = []; p.on('pageerror', e => pe.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + require('./_html.js').file); await p.waitForTimeout(1000);
  await p.evaluate(() => { DB = freshDB(); DB.customers.push({ id: 1, name: 'KEEP-ME', phone: '9000000001' }); saveDB(); });
  const tryImport = async (txt) => {
    await p.evaluate((t) => { window.__reloaded = false; var fake = { files: [new File([t], 'b.json')], value: 'x' }; importBackup(fake); }, txt);
    await p.waitForTimeout(500);
    return p.evaluate(() => ({ keep: DB.customers.some(c => c.name === 'KEEP-ME'), n: DB.customers.length }));
  };
  for (const [label, txt] of [['garbage text', 'hello world'], ['empty object', '{}'], ['array', '[1,2,3]'], ['invMain as text', '{"invMain":"x","invSub":"y"}'], ['sales not array', '{"invMain":[],"invSub":[],"sales":"oops"}'], ['null', 'null']]) {
    const r = await tryImport(txt); ok(r.keep, 'bad file rejected, data untouched: ' + label);
  }
  const good = await p.evaluate(() => { var d = freshDB(); d.customers.push({ id: 5, name: 'FROM-BACKUP', phone: '9000000002' }); return JSON.stringify(d); });
  await p.evaluate((t) => { var fake = { files: [new File([t], 'b.json')], value: 'x' }; importBackup(fake); }, good);
  await p.waitForTimeout(2500);
  await p.waitForLoadState('load'); await p.waitForTimeout(1200);
  const after = await p.evaluate(() => DB.customers.map(c => c.name));
  ok(after.includes('FROM-BACKUP') && !after.includes('KEEP-ME'), 'valid backup file restores (data replaced): ' + after.join(','));
  ok(pe.length === 0, 'no page errors ' + (pe[0] || ''));
  await br.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();

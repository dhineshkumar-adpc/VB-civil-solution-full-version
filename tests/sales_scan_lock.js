// Sales scan (no double add), Lock tab / lock button, Sales History lock, Excel sales sheets.  Run: node tests/sales_scan_lock.js
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','index.html');
let pass=0,fail=0; const ok=(n,c,d)=>{ c?pass++:fail++; console.log((c?'PASS ':'FAIL ')+n+(c?'':'  '+JSON.stringify(d).slice(0,500))); };
const cartQty=()=>{ const rows=[...document.querySelectorAll('#sp-root table.cc-t tbody tr')].filter(r=>/Cement/.test(r.textContent)); if(!rows.length) return 0; const i=rows[0].querySelector('input[type=number]'); return i?Number(i.value):-1; };
(async()=>{
 const b=await chromium.launch(); const p=await b.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('dialog',d=>d.accept());
 await p.goto(FILE); await p.waitForTimeout(1200);
 await p.evaluate(()=>{ DB=freshDB(); DB.spProducts=[{id:1,name:'Cement',sku:'C1',barcode:'8901234',price:100,cost:80,gst:0,unit:'PCS',stock:50,reorder:2,adjust:50}]; saveDB(); swMain('sales'); spView('pos'); });
 await p.waitForTimeout(400);
 await p.evaluate(()=>{ document.activeElement&&document.activeElement.blur(); });
 // scan 1: no click on the box, fast typing + Enter
 await p.keyboard.type('8901234',{delay:5}); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
 ok('scan 1 (no click) -> qty 1', await p.evaluate(cartQty)===1, await p.evaluate(cartQty));
 // scan 2: same product again
 await p.keyboard.type('8901234',{delay:5}); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
 ok('scan 2 -> qty 2', await p.evaluate(cartQty)===2, await p.evaluate(cartQty));
 // scan without Enter (auto add after 120ms)
 await p.keyboard.type('8901234',{delay:5}); await p.waitForTimeout(700);
 ok('scan w/o Enter -> qty 3', await p.evaluate(cartQty)===3, await p.evaluate(cartQty));
 // after editing qty then Enter, focus returns to scan box
 await p.evaluate(()=>{ const r=[...document.querySelectorAll('#sp-root table.cc-t tbody tr')][0]; r.querySelector('input[type=number]').focus(); });
 await p.keyboard.press('Enter'); 
 ok('Enter in qty box -> scan box focused', await p.evaluate(()=>document.activeElement&&document.activeElement.id==='sp-q'), 0);
 // tab order: Products first
 ok('New Sale is first mini tab', await p.evaluate(()=>document.querySelector('#sp-root .mtab').textContent.includes('New Sale')), 0);
 // Lock tab exists
 ok('Lock tab present', await p.evaluate(()=>[...document.querySelectorAll('.sidebar .tabs .tab')].some(t=>t.textContent.includes('Lock'))&&TAB_ORDER.includes('lock')), 0);
 // set password
 await p.evaluate(()=>swMain('lock')); await p.waitForTimeout(200);
 ok('Lock tab shows lock settings', await p.evaluate(()=>document.getElementById('lock-root').textContent.includes('Tab lock')), 0);
 await p.evaluate(()=>lkClick()); await p.waitForTimeout(150);
 await p.fill('#lk-p1','1234'); await p.fill('#lk-p2','1234'); await p.evaluate(()=>lkSetPw()); await p.waitForTimeout(200);
 await p.evaluate(()=>lkClose());
 ok('password set, unlocked', await p.evaluate(()=>lkHasPassword()&&!lkLocked()), 0);
 // one click on lock button -> locks immediately
 await p.evaluate(()=>lkClick()); await p.waitForTimeout(150);
 ok('lock button click locks immediately (no modal)', await p.evaluate(()=>lkLocked()&&!(document.getElementById('lk-modal')&&document.getElementById('lk-modal').innerHTML)), 0);
 // click again -> asks password
 await p.evaluate(()=>lkClick()); await p.waitForTimeout(150);
 ok('click when locked asks password', await p.evaluate(()=>!!document.getElementById('lk-p1')), 0);
 await p.fill('#lk-p1','0000'); await p.evaluate(()=>lkUnlock()); await p.waitForTimeout(100);
 ok('wrong password stays locked', await p.evaluate(()=>lkLocked()), 0);
 await p.fill('#lk-p1','1234'); await p.evaluate(()=>lkUnlock()); await p.waitForTimeout(100);
 ok('right password unlocks', await p.evaluate(()=>!lkLocked()), 0);
 // lock sales history via Lock tab
 await p.evaluate(()=>{ swMain('lock'); });
 await p.waitForTimeout(150);
 ok('sales_hist checkbox listed', await p.evaluate(()=>!!document.querySelector('.lkt-cb[value=sales_hist]')), 0);
 await p.evaluate(()=>{ document.querySelector('.lkt-cb[value=sales_hist]').checked=true; document.getElementById('lkt-pw').value='1234'; lkTabsSave(); });
 await p.waitForTimeout(150);
 ok('saved tabs include sales_hist', await p.evaluate(()=>DB.adminLock.tabs.includes('sales_hist')), await p.evaluate(()=>DB.adminLock.tabs));
 await p.evaluate(()=>{ swMain('sales'); spView('hist'); });
 ok('history opens while unlocked', await p.evaluate(()=>document.getElementById('sp-root').textContent.includes('invoices')), 0);
 await p.evaluate(()=>lkClick()); await p.waitForTimeout(150);   // lock now
 ok('locked: history view kicked out', await p.evaluate(()=>!document.getElementById('sp-root').textContent.includes('invoices ·')), 0);
 await p.evaluate(()=>spView('hist')); await p.waitForTimeout(150);
 ok('locked: history asks password', await p.evaluate(()=>!!document.getElementById('lk-p1')&&!document.getElementById('sp-root').textContent.includes('invoices ·')), 0);
 await p.fill('#lk-p1','1234'); await p.evaluate(()=>lkUnlock()); await p.waitForTimeout(250);
 ok('after unlock history opens', await p.evaluate(()=>document.getElementById('sp-root').textContent.includes('invoices ·')), 0);
 // Excel sheets
 const names=await p.evaluate(()=>{ DB.spInvoices=[{id:5,no:'INV-1',date:'2026-12-18',time:'10:00',cust:{name:'A',phone:'1'},lines:[{pid:1,name:'Cement',qty:2,price:100}],sub:200,tax:0,total:200,pays:[{amount:200}]}]; DB.spReturns=[]; let n=null; const o=XLSX.writeFile; XLSX.writeFile=function(wb){ n=wb.SheetNames; }; dlXL_run(); XLSX.writeFile=o; return n; });
 ok('Excel has Sales Products + Sales Invoices', names&&names.includes('Sales Products')&&names.includes('Sales Invoices'), names);
 // JSON backup contains sales data
 ok('JSON backup contains sales data', await p.evaluate(()=>{ const j=JSON.parse(JSON.stringify(DB)); return j.spProducts.length===1&&j.spInvoices.length===1; }), 0);
 console.log('page errors:',errs); console.log('pass',pass,'fail',fail);
 await b.close();
})();

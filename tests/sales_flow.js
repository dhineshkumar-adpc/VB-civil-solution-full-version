// Sales: products, scan sale, return, edit, delete, oversell block, JSON backup round-trip.  Run: node tests/sales_flow.js
const path=require('path'); const { chromium } = require('playwright'); const FILE='file://'+path.join(__dirname,'..','index.html');
let pass=0,fail=0; const ok=(n,c,d)=>{ c?pass++:fail++; console.log((c?'PASS ':'FAIL ')+n+(c?'':'  '+JSON.stringify(d).slice(0,400))); };
(async()=>{ const b=await chromium.launch(); const p=await b.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('dialog',d=>d.accept());
 await p.goto(FILE); await p.waitForTimeout(1200);
 const ev=(f,a)=>p.evaluate(f,a);
 await ev(()=>{ DB=freshDB(); saveDB(); swMain('sales'); spView('prod'); });
 // add 2 products through UI
 async function addProd(name,bar,price,gst,stock){ await ev(()=>{ spView('prod'); }); await p.fill('#spp-name',name); await p.fill('#spp-bar',bar); await p.fill('#spp-price',String(price)); await p.fill('#spp-gst',String(gst)); await p.fill('#spp-stock',String(stock)); await ev(()=>spProdSave()); await p.waitForTimeout(100); }
 await addProd('Cement','111',100,18,10); await addProd('Sand','222',50.5,0,5);
 ok('2 products saved', await ev(()=>DB.spProducts.length)===2);
 ok('dup barcode rejected', await (async()=>{ await p.fill('#spp-name','X'); await p.fill('#spp-bar','111'); await ev(()=>spProdSave()); return (await ev(()=>DB.spProducts.length))===2; })());
 // sale via scan
 await ev(()=>{ spView('pos'); }); await p.waitForTimeout(100);
 for(const c of ['111','111','222']){ await p.keyboard.type(c,{delay:3}); await p.keyboard.press('Enter'); await p.waitForTimeout(300); }
 const tot=await ev(()=>document.getElementById('sp-tot').textContent);
 console.log('totals:',tot.replace(/\s+/g,' ')); ok('paise shown (286.5)', tot.includes('286.5'), tot);
 await ev(()=>spPayFull()); await p.waitForTimeout(100);
 await ev(()=>spPlace(false)); await p.waitForTimeout(300);
 let d=await ev(()=>({inv:DB.spInvoices.length,total:DB.spInvoices[0].total,pays:DB.spInvoices[0].pays,st:DB.spProducts.map(p=>p.stock)}));
 ok('invoice saved, total=2*118+50.5=286.5', d.inv===1&&d.total===286.5, d);
 ok('stock 8 and 4', d.st[0]===8&&d.st[1]===4, d.st);
 // return 1 cement
 const id=await ev(()=>DB.spInvoices[0].id);
 await ev((id)=>spReturn(id),id); await p.waitForTimeout(150); await p.fill('#spr-0','1'); await p.click('#mt-save, .mt-save, button:has-text("Save return")').catch(()=>{});
 await p.waitForTimeout(300);
 d=await ev(()=>({r:DB.spReturns.length,st:DB.spProducts.map(p=>p.stock),amt:(DB.spReturns[0]||{}).amount}));
 ok('return saved, amount 118, stock 9', d.r===1&&d.amt===118&&d.st[0]===9, d);
 // delete blocked with returns
 await ev((id)=>spDelete(id),id); ok('delete blocked while return exists', await ev(()=>DB.spInvoices.length)===1);
 await ev(()=>spDelReturn(DB.spReturns[0].id)); await p.waitForTimeout(150);
 ok('return deleted, stock back to 8', await ev(()=>DB.spProducts[0].stock)===8, await ev(()=>DB.spProducts.map(p=>p.stock)));
 // edit invoice: change qty to 3 cement
 await ev((id)=>spEdit(id),id); await p.waitForTimeout(150);
 await ev(()=>{ const r=[...document.querySelectorAll('#sp-root table.cc-t tbody tr')][0]; const i=r.querySelector('input[type=number]'); i.value='3'; i.dispatchEvent(new Event('input',{bubbles:true})); });
 await ev(()=>spPayFull()); await ev(()=>spPlace(false)); await p.waitForTimeout(300);
 d=await ev(()=>({n:DB.spInvoices.length,tot:DB.spInvoices[0].total,st:DB.spProducts.map(p=>p.stock),no:DB.spInvoices[0].no}));
 ok('edit keeps 1 invoice, total 3*118+50.5=404.5, stock 7/4', d.n===1&&d.tot===404.5&&d.st[0]===7, d);
 // insufficient stock
 await ev(()=>{ spView('pos'); });
 await p.keyboard.type('222',{delay:3}); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
 await ev(()=>{ const r=[...document.querySelectorAll('#sp-root table.cc-t tbody tr')][0]; const i=r.querySelector('input[type=number]'); i.value='99'; i.dispatchEvent(new Event('input',{bubbles:true})); });
 await ev(()=>spPlace(false)); await p.waitForTimeout(200);
 ok('oversell blocked', await ev(()=>DB.spInvoices.length)===1);
 // JSON backup round trip
 const rt=await ev(()=>{ const j=JSON.stringify(DB); DB=freshDB(); DB=JSON.parse(j); ensureDBShape(DB); spRecalc&&0; return {inv:DB.spInvoices.length,prod:DB.spProducts.length}; });
 ok('backup round-trip keeps sales', rt.inv===1&&rt.prod===2, rt);
 // delete invoice -> stock restored
 await ev(()=>{ swMain('sales'); }); await ev((id)=>spDelete(id),await ev(()=>DB.spInvoices[0].id));
 ok('delete restores stock 10/5', JSON.stringify(await ev(()=>DB.spProducts.map(p=>p.stock)))==='[10,5]', await ev(()=>DB.spProducts.map(p=>p.stock)));
 console.log('page errors',errs); console.log('pass',pass,'fail',fail); await b.close(); })();

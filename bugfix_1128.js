// Regression tests for the bugs fixed on 28 Nov 2026.  Run: node tests/bugfix_1128.js [path/to/index.html]
const path=require('path'); const { chromium } = require('playwright');
const FILE='file://'+(process.argv[2]?path.resolve(process.argv[2]):path.join(__dirname,'..','index.html'));
let pass=0,fail=0; const ok=(n,c,d)=>{ c?pass++:fail++; console.log((c?'PASS ':'FAIL ')+n+(c?'':'  '+JSON.stringify(d))); };
(async()=>{const b=await chromium.launch();const c=await b.newContext({timezoneId:'Asia/Kolkata'});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.clock.setFixedTime(new Date('2026-11-28T10:00:00+05:30'));await p.goto(FILE);await p.waitForTimeout(900);
const d=await p.evaluate(()=>{DB=freshDB();const n=ALL_PRODUCTS[0].name,it=q=>[{name:n,qty:q,price:5,group:'MAIN'}];
 const mk=(cu,ph,inD,bal)=>{const bn=newBN();apiAddOrder({billNo:bn,customer:cu,phone:ph,address:'a',outDate:'2026-11-20',inDate:inD,days:9,months:1,items:it(2),total:90,loading:0,advance:90-bal,balance:bal,sheetType:'MAIN'});return bn};
 mk('DueToday','9000000001','2026-11-28',90); mk('Late','9000000002','2026-11-22',0); const r=mk('Returned','9000000003','2026-11-30',0);
 apiAddReturn({returnBillNo:newBN(),originalBillNo:r,customer:'Returned',phone:'9000000003',returnDate:'2026-11-27',actualDays:8,actualMonths:1,items:it(2),totalRental:80,loading:0,unloading:0,damage:0,prevAdvance:0,additionalPay:0,finalBalance:80,notes:''});
 const pend=apiGetPending().pending.filter(x=>x.type==='DISPATCH'&&x.overdue).length;
 swMain('dashboard'); const card=[...document.querySelectorAll('#dash-main .dcard')].find(x=>x.innerText.includes('திருப்பித் தரத் தாமதம்'));
 const s=apiCreateSite({customer:'Z',phone:'9000000009',address:'s'}).site;
 apiAddSiteOut(s.id,'2026-11-01',it(10),'2026-11-10',0); apiAddSiteOut(s.id,'2026-11-20',it(10),'2026-11-29',0); apiAddSiteIn(s.id,'2026-11-09',it(10),0,'',0,0);
 const sa=computeSiteDueAlerts(3,new Date(td())).map(x=>x.inDate+'/'+x.pendingQty);
 apiAddSiteIn(s.id,'2026-11-27',it(10),0,'',0,0); const sa2=computeSiteDueAlerts(3,new Date(td())).length;
 return {utc:toISODate('2026-11-27T20:00:00.000Z'),local:toISODate('2026-11-27T20:00'),day:toISODate('2026-11-27'),dmy:toISODate('27/11/2026'),pend,card:card&&card.querySelector('.dv').innerText,sa,sa2}});
ok('UTC time-stamp gives the India day',d.utc==='2026-11-28',d.utc);
ok('local time and plain dates unchanged',d.local==='2026-11-27'&&d.day==='2026-11-27'&&d.dmy==='2026-11-27',d);
ok('bill due today is not overdue',d.pend===0,d.pend);
ok('dashboard late card counts only goods really late',d.card==='1',d.card);
ok('site: returned old batch raises no alert, newer batch does',JSON.stringify(d.sa)==='["2026-11-29/10"]',d.sa);
ok('site: nothing pending, no alert',d.sa2===0,d.sa2);
const x=await p.evaluate(async()=>{const H=`D'Souza "A" <img src=x onerror="window.__x=1">`,w=()=>new Promise(r=>setTimeout(r,300));window.__x=0;
 DB=freshDB();DB.invMain[0].product=H;if(typeof rebuildProducts==='function')rebuildProducts();const it=[{name:H,qty:2,price:5,group:'MAIN'}];
 const bn=newBN();apiAddOrder({billNo:bn,customer:H,phone:'9000000001',address:H,outDate:addDays(td(),-9),inDate:addDays(td(),-2),days:10,months:1,items:it,total:100,loading:0,advance:0,balance:100,sheetType:'MAIN'});saveDB();
 for(const t of ['dashboard','smallc','stock','custstock','prices','customers','reports']){swMain(t);await w()}
 swMain("smallc");searchBills();await w();toggleAlertPanel();loadPending();await w();
 const btn=[...document.querySelectorAll('[onclick*="settleBill("]')][0];let err='';let clicked=false;
 if(btn){try{new Function(btn.getAttribute('onclick'));btn.click();clicked=true}catch(e){err=e.message}}
 await w();return {xss:window.__x,found:!!btn,clicked,err,opened:document.body.innerHTML.includes('sm-method')&&!!document.getElementById('sm-method')?.getClientRects().length}});
ok("names with ' \" < are shown as text, never run",x.xss===0,x);
ok('Collect Payment opens for a name with quotes',x.found&&x.clicked&&x.opened,x);
ok('no page errors',!errs.length,errs);
console.log(pass+' passed, '+fail+' failed');await b.close();process.exit(fail?1:0)})();

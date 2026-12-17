// Feet column, Box 10AM-4PM rule, Admin lock.  Run: node tests/feet_box_lock.js
const path=require('path'); const { chromium } = require('playwright');
const FILE='file://'+path.join(__dirname,'..','index.html');
let pass=0,fail=0; const ok=(n,c,d)=>{ c?pass++:fail++; console.log((c?'PASS ':'FAIL ')+n+(c?'':'  '+JSON.stringify(d).slice(0,600))); };
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.goto(FILE);await p.waitForTimeout(900);
// sha256 vs node
const crypto=require('crypto');
for(const s of ['abc','','hello world','a'.repeat(100)]){ const h=await p.evaluate(s=>__lkSha256(s),s); ok('sha256 "'+s.slice(0,8)+'"',h===crypto.createHash('sha256').update(s).digest('hex'),h); }
// ---- FEET
let d=await p.evaluate(()=>{ DB=freshDB(); const r=DB.invMain[0]; r.product='2 அடி வீட்'; r.total_stock=100; r.feet=2; const r2=DB.invMain[1]; r2.product='Prop'; r2.total_stock=100;
  const o={items:[{qty:10,name:'2 அடி வீட்',detail:'x',amt:200},{qty:5,name:'Prop',detail:'',amt:50}],tail:[{label:'T',value:250}]};
  const g=vbBeamGroup(o); const h=vbSheetHTML(g); return {items:g.items.map(i=>[i.name,i.qty,i.feet,i.amt,!!i.sub]), th:(h.match(/<th>/g)||[]).length, hasFeet:h.includes('vb-f'), g}; });
ok('feet row 10 x 2 = 20 and total row',d.items[0][2]===20&&d.items[1][4]===true&&d.items[1][2]===20&&d.items[1][3]===200,d.items);
ok('bill has 5 header cells',d.th===5,d.th);
d=await p.evaluate(()=>{ const h=vbSheetHTML({items:[{qty:1,name:'Prop',amt:5}],tail:[]}); return (h.match(/<th>/g)||[]).length; }); ok('no feet items -> old 4 columns',d===4,d);
d=await p.evaluate(()=>{ const row=DB.invMain[0]; swMain('stock'); const rid='MAIN-'+row.id; const c=document.getElementById('se-fc-'+rid), f=document.getElementById('se-ft-'+rid);
  const before=[c.checked,f.value]; c.checked=false; stFeetToggle(rid); saveStockItem('MAIN',row.id); const a1=row.feet;
  swMain('stock'); const c2=document.getElementById('se-fc-'+rid); c2.checked=true; stFeetToggle(rid); document.getElementById('se-ft-'+rid).value='3'; saveStockItem('MAIN',row.id); return {before,a1,a2:row.feet,bf:beamFeet(row.product)}; });
ok('stock tab feet tick / untick saves',d.before[0]===true&&d.a1===0&&d.a2===3&&d.bf===3,d);
// ---- BOX
d=await p.evaluate(()=>{ DB=freshDB(); DB.invMain[0].product='Box'; DB.invMain[0].total_stock=50; DB.invMain[1].product='Rod'; DB.invMain[1].total_stock=50;
  const f=(n,o,b,t)=>boxDaysFor(n,o,b,t,Math.round(isoDayNum(b)-isoDayNum(o))+1);
  return [f('Box','2026-12-01','2026-12-02','16:00'),f('Box','2026-12-01','2026-12-02','16:01'),f('Box','2026-12-01','2026-12-01','18:00'),f('Box','2026-12-01','2026-12-03','15:00'),f('Rod','2026-12-01','2026-12-02','10:00')]; });
ok('box days 1,2,1,2 ; normal item unchanged (2)',JSON.stringify(d)==='[1,2,1,2,2]',d);
d=await p.evaluate(()=>{ const row=DB.invMain[0]; const bn=newBN(); const o=apiAddOrder({billNo:bn,customer:'A',phone:'9000000001',address:'',outDate:'2026-12-01',inDate:'2026-12-02',days:2,months:1,items:[{name:'Box',qty:10,price:5,monthPrice:0,calcType:'daily',group:'MAIN'},{name:'Rod',qty:4,price:5,monthPrice:0,calcType:'daily',group:'MAIN'}],total:0,balance:0});
  swMain('smallc'); swDR('return'); loadStock(); fillRet(apiGetBills(bn,1)[0]);
  document.getElementById('r-back').value='2026-12-02'; document.getElementById('r-btime').value='15:30'; const c1=calcR(); const obj1=buildRObj(true);
  document.getElementById('r-btime').value='17:00'; const c2=calcR(); const obj2=buildRObj(true);
  document.getElementById('r-btime').value='15:30'; calcR(); const obj=buildRObj(); const r=apiAddReturn(obj);
  const rr=apiGetReturns(obj.returnBillNo,1)[0]; const opts=vbBillOpts(rr,true);
  return {t1:c1.total,t2:c2.total,boxAmt1:obj1.items.find(i=>i.name==='Box').amount,boxAmt2:obj2.items.find(i=>i.name==='Box').amount,rodAmt:obj1.items.find(i=>i.name==='Rod').amount,st:r.status,bd:rr.items.find(i=>i.name==='Box').boxDays,det:opts.items.find(i=>i.name==='Box').detail,out:row.out_qty-row.in_qty,rec:DB.returns[0].return_time}; });
ok('box 15:30 next day = 1 day (Rs50), rod = 2 days (Rs40)',d.boxAmt1===50&&d.rodAmt===40&&d.t1===90,d);
ok('box 17:00 next day = 2 days (Rs100)',d.boxAmt2===100&&d.t2===140,d);
ok('return saved with box days, time, bill detail',d.st==='ok'&&d.bd===1&&d.rec==='15:30'&&/Box 1 day/.test(d.det),d);
ok('stock fully back after return',d.out===0,d);
d=await p.evaluate(()=>{ const n=reconcileStock().changes.length; return n; }); ok('reconcileStock finds nothing to fix',d===0,d);
d=await p.evaluate(()=>{ const f=(o,b,rt,ot)=>boxDaysFor('Box',o,b,rt,9,ot); return [f('2026-12-01','2026-12-02','16:00','10:00'),f('2026-12-01','2026-12-02','16:00','15:00'),f('2026-12-01','2026-12-03','16:30','15:00'),f('2026-12-01','2026-12-03','15:00','15:00'),f('2026-12-01','2026-12-02','16:30','10:00')]; });
ok('box with OUT time: 1,1,2,2,2',JSON.stringify(d)==='[1,1,2,2,2]',d);
d=await p.evaluate(()=>{ swMain('smallc'); swDR('dispatch'); const e=document.getElementById('d-otime'); const v=e.value; const bn=newBN(); const o=apiAddOrder({billNo:bn,customer:'Z',phone:'9000000009',address:'',outDate:'2026-12-01',outTime:'15:00',inDate:'2026-12-03',days:3,months:1,items:[{name:'Box',qty:2,price:5,monthPrice:0,calcType:'daily',group:'MAIN'}],total:0,balance:0});
  swDR('return'); loadStock(); fillRet(apiGetBills(bn,1)[0]); document.getElementById('r-back').value='2026-12-03'; document.getElementById('r-btime').value='15:00'; calcR(); const x=buildRObj(true); return {v,ot:document.getElementById('r-otime').value,days:x.items.find(i=>i.name==='Box').boxDays}; });
ok('dispatch has OUT time, return picks it up (15:00 -> D+2 15:00 = 2 days)',/^\d\d:\d\d$/.test(d.v)&&d.ot==='15:00'&&d.days===2,d);
// edit return keeps box rule
d=await p.evaluate(()=>{ const rno=DB.returns[0].return_bill_no; edEditReturn(rno); const b=[...document.querySelectorAll('button')].find(x=>/Save|Update/i.test(x.textContent)&&x.offsetParent); return !!document.getElementById('ed-sum'); }); ok('edit return screen opens',d===true,d);
await p.evaluate(()=>{ try{ edClose(); }catch(e){} });
// ---- LOCK
d=await p.evaluate(()=>{ lkClick(); document.getElementById('lk-p1').value='1234'; document.getElementById('lk-p2').value='1234'; lkSetPw(); const code=document.querySelector('#lk-modal div div:nth-child(3)').textContent; lkLockNow(); return {code, locked:lkLocked(), cls:[...document.querySelectorAll('.tabs .tab.lk-locked')].map(e=>e.textContent.trim())}; });
ok('password set, recovery code shown, locked',d.locked&&/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(d.code)&&d.cls.length===2,d);
const code=d.code;
d=await p.evaluate(()=>{ swMain('dashboard'); const dash=document.getElementById('pane-dashboard').classList.contains('on'); const modal=document.getElementById('lk-modal').style.display; lkClose(); swMain('clients'); const cl=document.getElementById('pane-clients').classList.contains('on'); lkClose();
  swMain('smallc'); swDR('dispatch'); const sc=document.getElementById('pane-smallc').classList.contains('on'); swMain('stock'); const st=document.getElementById('pane-stock').classList.contains('on'); return {dash,modal,cl,sc,st}; });
ok('locked: dashboard & customers blocked, other tabs fine',!d.dash&&!d.cl&&d.modal==='flex'&&d.sc&&d.st,d);
d=await p.evaluate(()=>{ const bn=newBN(); DB.invMain[1].total_stock=500; const r=apiAddOrder({billNo:bn,customer:'B',phone:'9000000002',address:'',outDate:'2026-12-01',inDate:'2026-12-02',days:2,months:1,items:[{name:'Rod',qty:3,price:1,monthPrice:0,calcType:'daily',group:'MAIN'}],total:0,balance:0}); return r.status; }); ok('billing works while locked',d==='ok',d);
d=await p.evaluate(()=>{ swMain('dashboard'); document.getElementById('lk-p1').value='wrong'; lkUnlock(); const a=lkLocked(); const m=document.getElementById('lk-msg').textContent; document.getElementById('lk-p1').value='1234'; lkUnlock(); return {a,m,b:lkLocked(),dash:document.getElementById('pane-dashboard').classList.contains('on')}; });
ok('wrong password refused, right one unlocks and opens dashboard',d.a===true&&d.m&&d.b===false&&d.dash===true,d);
d=await p.evaluate(()=>{ lkLockNow(); const on=document.getElementById('pane-dashboard').classList.contains('on'); return {locked:lkLocked(),on}; }); ok('locking while on dashboard moves away',d.locked&&!d.on,d);
d=await p.evaluate((code)=>{ swMain('clients'); lkOpen('recover'); document.getElementById('lk-rc').value=code.toLowerCase(); document.getElementById('lk-p1').value='9999'; document.getElementById('lk-p2').value='9999'; lkRecover(); const a=lkLocked(); lkClose(); lkLockNow(); swMain('clients'); document.getElementById('lk-p1').value='9999'; lkUnlock(); return {a,after:lkLocked()}; },code);
ok('recovery code resets password',d.a===false&&d.after===false,d);
d=await p.evaluate(()=>{ lkOpen('remove'); document.getElementById('lk-p0').value='9999'; lkRemove(); return {has:lkHasPassword(),l:lkLocked()}; }); ok('remove lock',d.has===false&&d.l===false,d);
ok('no page errors',errs.length===0,errs);
console.log(pass+' passed, '+fail+' failed'); await b.close(); process.exit(fail?1:0);})();

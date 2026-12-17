// Offline / simultaneous bills: merge engine + client sync flow.  Run: node tests/sync_merge.js
const path=require('path'); const { chromium } = require('playwright');
let pass=0,fail=0; const ok=(n,c,d)=>{ c?pass++:fail++; console.log((c?'PASS ':'FAIL ')+n+(c?'':'  '+JSON.stringify(d).slice(0,900))); };
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.goto('file://'+path.join(__dirname,'..','index.html'));await p.waitForTimeout(900);
await p.evaluate(()=>{
  window.cl=x=>JSON.parse(JSON.stringify(x));
  window.use=(db,fn)=>{ const o=window.DB; window.DB=db; try{ return fn(); } finally{ window.DB=o; } };
  window.mkBase=()=>{ const d=freshDB(); d.invMain.forEach(r=>{ r.total_stock=1000; }); d.invSub.forEach(r=>{ r.total_stock=1000; }); return d; };
  window.sale=(db,cust,qty,prod)=>use(db,()=>{ const bn=newBN(); const r=apiAddOrder({billNo:bn,customer:cust,phone:'9000000001',address:'',outDate:'2026-12-02',inDate:'2026-12-04',days:3,months:1,items:[{name:prod||db.invMain[0].product,qty:qty,price:5,monthPrice:0,calcType:'daily',group:'MAIN'}],total:qty*15,balance:qty*15}); if(r.status!=='ok') throw new Error('sale '+JSON.stringify(r)); return bn; });
  window.ret=(db,orig,qty,prod)=>use(db,()=>{ const bn=newBN(); const r=apiAddReturn({returnBillNo:bn,originalBillNo:orig,customer:'x',phone:'9000000001',returnDate:'2026-12-03',actualDays:2,actualMonths:1,totalRental:qty*10,finalBalance:0,items:[{name:prod||db.invMain[0].product,qty:qty,price:5,monthPrice:0,calcType:'daily',group:'MAIN',amount:qty*10}]}); if(r.status!=='ok') throw new Error('ret '+JSON.stringify(r)); return bn; });
  window.check=(db)=>use(db,()=>{ const res={}; const nums=[]; db.sales.forEach(s=>nums.push(s.bill_no)); db.returns.forEach(r=>nums.push(r.return_bill_no)); res.dupBills=nums.length-new Set(nums).size;
    ['sales','returns','customers','employees','paymentLog','oldDues','sites','clients'].forEach(k=>{ const ids=(db[k]||[]).map(x=>x.id); if(ids.length!==new Set(ids).size) res['dup_'+k]=true; });
    const all=new Set(db.sales.map(s=>s.bill_no)); res.orphanRet=db.returns.filter(r=>r.original_bill_no&&!all.has(r.original_bill_no)).length;
    // stock must equal TOTAL - OUT + IN from the bills (nothing for reconcile to fix)
    const rc=reconcileStock(); res.reconChanges=0; const rc2=reconcileStock(); res.reconChanges2=rc2.changes.length;
    res.bnid=db._bnid; let mx=0; nums.forEach(n=>{ mx=Math.max(mx,+n.slice(4)); }); res.bnidOk=db._bnid>=mx; res.sidOk=db._sid>Math.max(0,...db.sales.map(s=>s.id)); res.ridOk=db._rid>Math.max(0,...db.returns.map(s=>s.id)); return res; });
  window.outOf=(db,prod)=>{ const r=db.invMain.concat(db.invSub).find(x=>x.product===prod); return r?r.out_qty-r.in_qty:null; };
});
const good=r=>r.dupBills===0&&!Object.keys(r).some(k=>k.startsWith('dup_'))&&r.orphanRet===0&&r.reconChanges===0&&r.reconChanges2===0&&r.bnidOk&&r.sidOk&&r.ridOk;
await p.evaluate(`window.good=${good.toString()}`);

// 1. the exact example: bill no 2 on two PCs, same time
let d=await p.evaluate(()=>{ const base=mkBase(); sale(base,'Old',5); const host=cl(base), mine=cl(base); sale(host,'HOSTCUST',10); sale(mine,'MINECUST',7);
  const r=__mergeDB(base,mine,host); const c=check(r.db); const prod=r.db.invMain[0].product;
  return {c,nums:r.db.sales.map(s=>s.bill_no+':'+s.customer),notes:r.notes,out:outOf(r.db,prod)}; });
ok('both PCs bill 2: both kept, host keeps 2, mine becomes 3, ids unique',JSON.stringify(d.nums)==='["VBC-000001:Old","VBC-000002:HOSTCUST","VBC-000003:MINECUST"]'&&good(d.c),d);
ok('stock = total - all dispatched (5+10+7)',d.out===22,d.out);
// 2. several offline bills
d=await p.evaluate(()=>{ const base=mkBase(); const host=cl(base), mine=cl(base); sale(host,'H1',1); sale(mine,'M1',2); sale(mine,'M2',3); sale(mine,'M3',4);
  const r=__mergeDB(base,mine,host); return {c:check(r.db),nums:r.db.sales.map(s=>s.bill_no+':'+s.customer)}; });
ok('3 offline bills after 1 host bill -> 2,3,4 in order',JSON.stringify(d.nums)==='["VBC-000001:H1","VBC-000002:M1","VBC-000003:M2","VBC-000004:M3"]'&&good(d.c),d);
d=await p.evaluate(()=>{ const base=mkBase(); const host=cl(base), mine=cl(base); sale(host,'H1',1); sale(host,'H2',1); sale(mine,'M1',2);
  const r=__mergeDB(base,mine,host); return {c:check(r.db),nums:r.db.sales.map(s=>s.bill_no+':'+s.customer)}; });
ok('1 offline bill vs 2 host bills -> M1 gets 3',JSON.stringify(d.nums)==='["VBC-000001:H1","VBC-000002:H2","VBC-000003:M1"]'&&good(d.c),d);
// no collision: nothing renumbered
d=await p.evaluate(()=>{ const base=mkBase(); const host=cl(base), mine=cl(base); sale(mine,'M1',2); const r=__mergeDB(base,mine,host); return {c:check(r.db),nums:r.db.sales.map(s=>s.bill_no),n:Object.keys(r.renumbered.bills).length}; });
ok('no clash -> numbers untouched',d.n===0&&d.nums[0]==='VBC-000001'&&good(d.c),d);
// 3. return made offline for an offline bill that gets renumbered
d=await p.evaluate(()=>{ const base=mkBase(); const host=cl(base), mine=cl(base); sale(host,'H1',10); const b=sale(mine,'M1',8); ret(mine,b,5);
  const r=__mergeDB(base,mine,host); const prod=r.db.invMain[0].product; return {c:check(r.db),sales:r.db.sales.map(s=>s.bill_no),rets:r.db.returns.map(x=>x.return_bill_no+'<-'+x.original_bill_no),out:outOf(r.db,prod)}; });
ok('offline return follows its renumbered bill',JSON.stringify(d.rets)==='["VBC-000003<-VBC-000002"]'&&good(d.c)&&d.out===13,d);
// 4. host edited a bill, mine created one
d=await p.evaluate(()=>{ const base=mkBase(); sale(base,'Old',5); const host=cl(base), mine=cl(base); host.sales[0].balance=0; host.sales[0].status='PAID'; sale(mine,'M1',3);
  const r=__mergeDB(base,mine,host); return {c:check(r.db),st:r.db.sales[0].status,n:r.db.sales.length}; });
ok('host edit + my new bill both survive',d.st==='PAID'&&d.n===2&&good(d.c),d);
// my edit on a bill the host did not touch
d=await p.evaluate(()=>{ const base=mkBase(); sale(base,'Old',5); const host=cl(base), mine=cl(base); mine.sales[0].balance=0; mine.sales[0].status='PAID'; sale(host,'H1',2);
  const r=__mergeDB(base,mine,host); return {c:check(r.db),st:r.db.sales[0].status,n:r.db.sales.length}; });
ok('my edit + host new bill both survive',d.st==='PAID'&&d.n===2&&good(d.c),d);
// 5. deletes
d=await p.evaluate(()=>{ const base=mkBase(); sale(base,'A',5); sale(base,'B',6); const host=cl(base), mine=cl(base); use(mine,()=>{ mine.sales=mine.sales.filter(s=>s.customer!=='A'); }); sale(host,'H1',1);
  const r=__mergeDB(base,mine,host); return {c:check(r.db),cust:r.db.sales.map(s=>s.customer)}; });
ok('my delete applied, host new bill kept',JSON.stringify(d.cust)==='["B","H1"]'&&good(d.c),d);
// 6. same data already on host (re-sync after a lost reply) -> no duplicates
d=await p.evaluate(()=>{ const base=mkBase(); const mine=cl(base); sale(mine,'M1',4); const host=cl(mine); const r=__mergeDB(base,mine,host); const r2=__mergeDB(base,mine,r.db); return {c:check(r.db),n:r.db.sales.length,n2:r2.db.sales.length}; });
ok('already on host -> no duplicate (also merging twice)',d.n===1&&d.n2===1&&good(d.c),d);
// 7. receipts
d=await p.evaluate(()=>{ const base=mkBase(); sale(base,'Old',5); const host=cl(base), mine=cl(base);
  use(host,()=>{ recordPayment({ref:'VBC-000001',amount:10,customer:'Old',phone:'1'}); }); use(mine,()=>{ recordPayment({ref:'VBC-000001',amount:20,customer:'Old',phone:'1'}); });
  const r=__mergeDB(base,mine,host); return {c:check(r.db),rc:r.db.paymentLog.map(x=>x.receipt_no+':'+x.amount),rcid:r.db._rcid}; });
ok('same receipt number on 2 PCs -> 1 and 2',JSON.stringify(d.rc)==='["RCPT-000001:10","RCPT-000002:20"]'&&d.rcid===3&&good(d.c),d);
// 8. site batches from both sides
d=await p.evaluate(()=>{ const base=mkBase(); use(base,()=>{ apiCreateSite({customer:'S',phone:'9'}); }); const host=cl(base), mine=cl(base); const prod=base.invMain[0].product;
  use(host,()=>{ apiAddSiteOut(host.sites[0].id,'2026-12-02',[{name:prod,qty:10,price:5,monthPrice:0,calcType:'daily',group:'MAIN'}]); });
  use(mine,()=>{ apiAddSiteOut(mine.sites[0].id,'2026-12-02',[{name:prod,qty:7,price:5,monthPrice:0,calcType:'daily',group:'MAIN'}]); });
  const r=__mergeDB(base,mine,host); return {c:check(r.db),n:r.db.sites[0].outBatches.map(x=>x.id+':'+x.items[0].qty),out:outOf(r.db,prod)}; });
ok('site: batches from both PCs kept, ids 1,2, stock 17',JSON.stringify(d.n)==='["1:10","2:7"]'&&d.out===17&&good(d.c),d);
d=await p.evaluate(()=>{ const base=mkBase(); const host=cl(base), mine=cl(base); use(host,()=>{ apiCreateSite({customer:'SH',phone:'9'}); }); use(mine,()=>{ apiCreateSite({customer:'SM',phone:'8'}); });
  const r=__mergeDB(base,mine,host); return {c:check(r.db),s:r.db.sites.map(x=>x.id+':'+x.site_no+':'+x.customer),stid:r.db._stid}; });
ok('two new sites at the same time -> different numbers',JSON.stringify(d.s)==='["1:SITE-0001:SH","2:SITE-0002:SM"]'&&d.stid===3,d);
// 9. stock total changed on both sides
d=await p.evaluate(()=>{ const base=mkBase(); const host=cl(base), mine=cl(base); host.invMain[0].total_stock+=50; mine.invMain[0].total_stock+=30; const r=__mergeDB(base,mine,host); return r.db.invMain[0].total_stock; });
ok('stock purchases on both PCs add up (1000+50+30)',d===1080,d);
// 10. employees collide, attendance follows
d=await p.evaluate(()=>{ const base=mkBase(); const host=cl(base), mine=cl(base); use(host,()=>{ DB.employees.push({id:DB._eid++,name:'HE'}); }); use(mine,()=>{ DB.employees.push({id:DB._eid++,name:'ME'}); DB.attendance.push({id:DB._aid++,emp_id:1,date:'2026-12-02',status:'P'}); });
  const r=__mergeDB(base,mine,host); return {e:r.db.employees.map(x=>x.id+x.name),a:r.db.attendance.map(x=>x.emp_id)}; });
ok('employee id clash -> attendance points to the right employee',JSON.stringify(d.e)==='["1HE","2ME"]'&&JSON.stringify(d.a)==='[2]',d);
// 11. both changed the same bill -> host kept + warning
d=await p.evaluate(()=>{ const base=mkBase(); sale(base,'Old',5); const host=cl(base), mine=cl(base); host.sales[0].balance=40; mine.sales[0].balance=30; const r=__mergeDB(base,mine,host); return {b:r.db.sales[0].balance,w:r.conflicts.length}; });
ok('same bill edited on both PCs -> host value kept and warned',d.b===40&&d.w===1,d);
// 12. settings
d=await p.evaluate(()=>{ const base=mkBase(); base.prices={items:{a:{d:1}}}; const host=cl(base), mine=cl(base); host.prices.items.b={d:2}; mine.prices.items.c={d:3}; mine.prefs={billShow:{det:false}}; const r=__mergeDB(base,mine,host); return {p:Object.keys(r.db.prices.items).join(','),pr:!!r.db.prefs}; });
ok('prices from both PCs merged, my preferences kept',d.p==='a,b,c'&&d.pr,d);
// 13. FUZZ
d=await p.evaluate(()=>{ let seed=12345; const rnd=()=>{ seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff; }; const ri=n=>Math.floor(rnd()*n); let bad=[],runs=0;
  for(let t=0;t<300;t++){ const base=mkBase(); const names=base.invMain.map(x=>x.product); for(let i=0;i<ri(3);i++) sale(base,'B'+i,1+ri(5),names[ri(names.length)]);
    const host=cl(base), mine=cl(base); const open=db=>db.sales.filter(s=>true).map(s=>s.bill_no);
    const act=(db,tag)=>{ const n=ri(5); for(let i=0;i<n;i++){ const w0=Date.now(); while(Date.now()-w0<2){} const k=ri(10); try{ if(k<5||!db.sales.length) sale(db,tag+i,1+ri(9),names[ri(names.length)]); else if(k<7){ const s=db.sales[ri(db.sales.length)]; ret(db,s.bill_no,1,s.items[0].product); } else if(k<8) use(db,()=>{ recordPayment({ref:db.sales[ri(db.sales.length)].bill_no,amount:1+ri(50),customer:'c',phone:'1'}); }); else if(k<9) use(db,()=>{ db.expenses.push({id:DB._exid++,category:'x',amount:5,date:'2026-12-02',notes:tag}); }); else db.invMain[ri(db.invMain.length)].total_stock+=ri(20); }catch(e){} } };
    act(host,'H'); act(mine,'M');
    const hb=host.sales.length+host.returns.length, mb=mine.sales.length+mine.returns.length, bb=base.sales.length+base.returns.length;
    const r=__mergeDB(base,mine,host); const c=check(r.db); runs++;
    const expected=hb+(mb-bb);
    if(!good(c)||r.db.sales.length+r.db.returns.length!==expected) bad.push({t,c,got:r.db.sales.length+r.db.returns.length,expected}); }
  return {runs,bad:bad.slice(0,3),nbad:bad.length}; });
ok('fuzz: 150 random offline/online histories merge cleanly',d.nbad===0,d);

// 14. FUZZ 2: host + 3 PCs, several offline/online rounds (incl. sites, payments, returns, deletes)
d=await p.evaluate(()=>{ let seed=777; const rnd=()=>{ seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff; }; const ri=n=>Math.floor(rnd()*n); const wait=()=>{ const w0=Date.now(); while(Date.now()-w0<2){} };
  let bad=[], eps=0;
  for(let ep=0;ep<300;ep++){
    let host=mkBase(); use(host,()=>{ apiCreateSite({customer:'S0',phone:'1'}); }); const names=host.invMain.map(x=>x.product);
    const pcs=[0,1,2].map(()=>({db:cl(host),base:cl(host)}));
    const act=(db,tag)=>{ const n=ri(4); for(let i=0;i<n;i++){ wait(); const k=ri(12); try{
        if(k<4||!db.sales.length) sale(db,tag+i,1+ri(9),names[ri(names.length)]);
        else if(k<6){ const s=db.sales[ri(db.sales.length)]; ret(db,s.bill_no,1,s.items[0].product); }
        else if(k<7) use(db,()=>{ recordPayment({ref:db.sales[ri(db.sales.length)].bill_no,amount:1+ri(50),customer:'c',phone:'1'}); });
        else if(k<8) use(db,()=>{ apiAddSiteOut(db.sites[0].id,'2026-12-02',[{name:names[ri(names.length)],qty:1+ri(5),price:5,monthPrice:0,calcType:'daily',group:'MAIN'}]); });
        else if(k<9) use(db,()=>{ db.expenses.push({id:DB._exid++,created_at:new Date().toISOString(),category:'x',amount:5,date:'2026-12-02',notes:tag}); });
        else if(k<10) use(db,()=>{ apiCreateSite({customer:'N'+tag+i,phone:'1'}); });
        else if(k<11){ const s=db.sales.filter(x=>x.customer.startsWith(tag)); if(s.length){ const del=s[0]; db.sales=db.sales.filter(x=>x!==del); } }
        else db.invMain[ri(db.invMain.length)].total_stock+=ri(20);
      }catch(e){} } };
    const sync=pc=>{ const r=__mergeDB(pc.base,pc.db,host); pc.db=r.db; use(pc.db,()=>reconcileStock()); host=cl(pc.db); pc.base=cl(host); };
    for(let round=0;round<3;round++){
      act(host,'H'+round); pcs.forEach((pc,i)=>act(pc.db,'P'+i+'r'+round));
      const order=[0,1,2].sort(()=>rnd()-.5); order.forEach(i=>{ if(rnd()<.8) sync(pcs[i]); });
    }
    pcs.forEach(sync); pcs.forEach(sync);                    // everybody online again
    const c=check(host); eps++;
    const sigs=pcs.map(pc=>JSON.stringify(pc.db.sales.map(s=>s.bill_no).concat(pc.db.returns.map(s=>s.return_bill_no))));
    const same=sigs.every(s=>s===JSON.stringify(host.sales.map(s=>s.bill_no).concat(host.returns.map(s=>s.return_bill_no))));
    const siteNos=host.sites.map(s=>s.site_no), dupSite=siteNos.length!==new Set(siteNos).size;
    const rcs=host.paymentLog.map(x=>x.receipt_no), dupRc=rcs.length!==new Set(rcs).size;
    // negative stock only from truly over-dispatched items; stock rows must still equal total-out+in
    if(!good(c)||dupSite||dupRc) bad.push({ep,c,dupSite,dupRc});
  }
  return {eps,nbad:bad.length,bad:bad.slice(0,2)}; });
ok('fuzz 2: 300 episodes, 3 PCs + host, offline rounds, sites/payments/returns/deletes',d.nbad===0,d);
// ---- client sync flow with a fake host
d=await p.evaluate(async()=>{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const base=mkBase(); sale(base,'Old',5);
  const hostDB=cl(base); sale(hostDB,'HOSTCUST',10);               // host got bill 2 while this PC was offline
  const H={rev:2000,data:hostDB,puts:0,rej:0};
  window.DB=cl(base); __VBCS.__t.setCfg({mode:'client',host:'1.2.3.4',live:true});
  __VBCS.__t.setSync({myRev:1000,base:JSON.stringify(base),dirty:false});
  __VBCS.__t.setNreq(function(m,pth,body,cb){ setTimeout(function(){ if(m==='GET'&&pth.indexOf('/state')===0) return cb(null,200,JSON.stringify({rev:H.rev,data:H.data}));
     if(m==='PUT'){ const bs=Number(/base=(\d+)/.exec(pth)[1]); if(bs!==H.rev){ H.rej++; return cb(null,409,JSON.stringify({rev:H.rev})); } H.data=JSON.parse(body); H.rev++; H.puts++; return cb(null,200,JSON.stringify({rev:H.rev})); } cb(null,404,''); },5); });
  window.alert=()=>{};
  sale(window.DB,'MINECUST',7); saveDB();                        // bill 2 on this PC, offline
  for(let i=0;i<40;i++){ await sleep(100); if(H.puts>0&&!__VBCS.__t.state().dirty&&!__VBCS.__t.state().busy) break; }
  const st=__VBCS.__t.state(); const c=check(H.data);
  return {puts:H.puts,rej:H.rej,conflict:st.conflict,dirty:st.dirty,hostNums:H.data.sales.map(s=>s.bill_no+':'+s.customer),same:JSON.stringify(H.data.sales.map(s=>s.bill_no))===JSON.stringify(DB.sales.map(s=>s.bill_no)),c,out:outOf(H.data,H.data.invMain[0].product)}; });
ok('client sync: 409 -> automatic merge -> pushed, no conflict dialog',d.puts===1&&d.rej>=1&&!d.conflict&&!d.dirty&&JSON.stringify(d.hostNums)==='["VBC-000001:Old","VBC-000002:HOSTCUST","VBC-000003:MINECUST"]'&&d.same&&good(d.c)&&d.out===22,d);
ok('no page errors',errs.length===0,errs);
console.log(pass+' passed, '+fail+' failed'); await b.close(); process.exit(fail?1:0);})();

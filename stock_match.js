// Bills must always agree with the Stock tab.  Run: node tests/stock_match.js [path/to/index.html]
const path=require('path'); const { chromium } = require('playwright');
const FILE='file://'+(process.argv[2]?path.resolve(process.argv[2]):path.join(__dirname,'..','index.html'));
let pass=0,fail=0; const ok=(n,c,d)=>{ c?pass++:fail++; console.log((c?'PASS ':'FAIL ')+n+(c?'':'  '+JSON.stringify(d).slice(0,500))); };
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.goto(FILE);await p.waitForTimeout(900);
await p.evaluate(()=>{ window.T={
 setup(name,total){ DB=freshDB(); const row=DB.invMain[0]; if(name) row.product=name; row.total_stock=total||100; return row; },
 order(n,qs){ const bn=newBN(); const r=apiAddOrder({billNo:bn,customer:'A',phone:'9000000001',address:'',outDate:addDays(td(),-9),inDate:td(),days:10,months:1,items:[].concat(qs).map(q=>({name:n,qty:q,price:5,group:'MAIN'})),total:1,loading:0,advance:0,balance:1,sheetType:'MAIN'}); return {bn,r}; },
 ret(bn,n,qs){ const rn=newBN(); const r=apiAddReturn({returnBillNo:rn,originalBillNo:bn,customer:'A',phone:'9000000001',returnDate:td(),actualDays:10,actualMonths:1,items:[].concat(qs).map(q=>({name:n,qty:q,group:'MAIN'})),totalRental:1,loading:0,unloading:0,damage:0,prevAdvance:0,additionalPay:0,finalBalance:1,notes:''}); return {rn,r}; },
 lost(rn,n,q,now){ return apiSettleMissingItems({returnBillNo:rn,items:[{name:n,qty:q,group:'MAIN'}],chargeType:'fixed',fixedAmount:50,settleNow:!!now,notes:'x [y], z — w'}); },
 out(r){ return r.out_qty-r.in_qty; } }; });
for(const nm of ['Plain','Rod, 10mm','Plate — small','Box [big]','Pipe ×2']){
 for(const old of [false,true]){
  const d=await p.evaluate(([nm,old])=>{const row=T.setup(nm),o=T.order(nm,10),t=T.ret(o.bn,nm,6);T.lost(t.rn,nm,4,old);
   if(old) delete DB.returns[0].missingLog;   // record made by an older version: note text only
   const n=reconcileStock().changes.length; return {out:T.out(row),n}},[nm,old]);
  ok('lost pieces stay out of stock: "'+nm+'"'+(old?' (old record)':''),d.out===4&&d.n===0,d); } }
let d=await p.evaluate(()=>{const row=T.setup('Old'),o=T.order('Old',10),t=T.ret(o.bn,'Old',6);T.lost(t.rn,'Old',4,true);renameProductEverywhere('Old','New');row.product='New';reconcileStock();saveDB();
 return {out:T.out(row),held:csTopHolders(99).reduce((a,c)=>a+c.t.pending,0)}});
ok('rename after Lost: lost pieces stay out of stock',d.out===4&&d.held===0,d);
d=await p.evaluate(()=>{const row=T.setup('M',100),o=T.order('M',20),t=T.ret(o.bn,'M',5);T.lost(t.rn,'M',3);delete DB.returns[0].missingLog;T.lost(t.rn,'M',2);reconcileStock();return T.out(row)});
ok('old note-only Lost entry plus a new one are both counted once',d===15,d);
d=await p.evaluate(()=>{const row=T.setup('D',10),o=T.order('D',[8,8]);return [o.r.status,row.out_qty]}); ok('same item on two lines cannot exceed stock (dispatch)',d[0]==='error'&&d[1]===0,d);
d=await p.evaluate(()=>{const row=T.setup('D',10),o=T.order('D',[4,5]);return [o.r.status,row.out_qty]}); ok('two lines within stock are accepted',d[0]==='ok'&&d[1]===9,d);
d=await p.evaluate(()=>{const row=T.setup('D'),o=T.order('D',5),t=T.ret(o.bn,'D',[4,4]);return [t.r.status,row.in_qty]}); ok('same item on two lines cannot be over-returned',d[0]==='error'&&d[1]===0,d);
d=await p.evaluate(()=>{const row=T.setup('D',10),s=apiCreateSite({customer:'s',phone:'9000000002',address:''}).site,l={name:'D',qty:8,price:1,group:'MAIN'};apiAddSiteOut(s.id,td(),[l,l],'',0);const a=row.out_qty,sp=computeSiteTotals(s).totalPending;apiAddSiteIn(s.id,td(),[{name:'D',qty:10},{name:'D',qty:10}],0,'',0,0);return [a,sp,row.in_qty]});
ok('site: two lines cannot exceed stock or pending',d[0]===10&&d[1]===10&&d[2]===10,d);
d=await p.evaluate(()=>{T.setup('Span-x');const before=DB.invSub.length;swMain('stock');document.getElementById('st-name').value='span-x';document.getElementById('st-group').value='SUB';document.getElementById('st-total').value=5;addStockItem();return DB.invSub.length-before});
ok('same name cannot be added to Main and Sub',d===0,d);
// random work compared with an independent count kept by this test
const res=await p.evaluate(()=>{const bad=[];let steps=0;const did={};
 for(let seed=1;seed<=40;seed++){ let x=seed*7919; const rnd=n=>{x=(x*1103515245+12345)%2147483648;return (x>>8)%n};
  DB=freshDB(); const names=['Plain','Rod, 10mm','Plate — small','Box [big]']; names.forEach((n,i)=>{DB.invMain[i].product=n;DB.invMain[i].total_stock=60}); const rows=DB.invMain.slice(0,4), model=[0,0,0,0], stack=[]; let ren=0;
  const idx=name=>rows.findIndex(r=>r.product===name), hit=k=>did[k]=(did[k]||0)+1;
  for(let s=0;s<90;s++){ steps++; const op=rnd(9), i=rnd(4), n=rows[i].product, q=1+rnd(8);
   if(op<2){ if(T.order(n,q).r.status==='ok'){model[i]+=q;hit('dispatch')} }
   else if(op<4){ const open=DB.sales.filter(z=>billOutstanding(z.bill_no)?.total>0); if(!open.length)continue; const sa=open[rnd(open.length)], m=Object.values(billOutstanding(sa.bill_no).map).find(v=>v.outstanding>0), k=1+rnd(m.outstanding); if(T.ret(sa.bill_no,m.name,k).r.status==='ok'){model[idx(m.name)]-=k;hit('return')} }
   else if(op<6){ // lost / restored on a return bill whose dispatch bill still has pieces out
     const c=DB.returns.map(r=>({r,m:Object.values(billOutstanding(r.original_bill_no)?.map||{}).find(v=>v.outstanding>0&&r.items.some(it=>it.product===v.name))})).filter(z=>z.m); if(!c.length)continue; const z=c[rnd(c.length)], k=1+rnd(z.m.outstanding), j=idx(z.m.name), fx=rnd(2)===0;
     const r=apiSettleMissingItems({returnBillNo:z.r.return_bill_no,items:[{name:z.m.name,qty:k,group:'MAIN'}],chargeType:fx?'fixed':'rent',fixedAmount:20,settleNow:rnd(2)===0,notes:rnd(2)?'a, b — [c]':''}); if(r.status==='ok'){ if(!fx)model[j]-=k; hit(fx?'lost':'restored'); stack.push({j,k,fx}) } }
   else if(op===6){ const before=(DB.missUndo||[]).length; if(!before)continue; const u=DB.missUndo[0], snapOut=rows.map(T.out); undoMissingEntry(0); if(DB.missUndo.length<before){ const now=rows.map(T.out); const fx=u.label.startsWith('LOST'); now.forEach((v,j)=>{ const back=(u.inv||[]).filter(a=>a.name.toLowerCase()===rows[j].product.toLowerCase()).reduce((a,b)=>a+b.qty,0); model[j]+= fx?0:back }); hit('undo') } }
   else if(op===7){ const nn=['Renamed','Re, named','Re — named','Re [named]'][rnd(4)]+' '+(++ren); renameProductEverywhere(n,nn); rows[i].product=nn; reconcileStock(); saveDB(); hit('rename') }
   else { const cand=DB.sales.filter(z=>!DB.returns.some(r=>r.original_bill_no===z.bill_no)); if(!cand.length)continue; const sa=cand[rnd(cand.length)]; edDelDispatch(sa.bill_no); if(!DB.sales.includes(sa)){ sa.items.forEach(it=>model[idx(it.product)]-=it.qty); hit('delete') } }
   const got=rows.map(T.out), ch=reconcileStock().changes.length, held=csTopHolders(999).reduce((a,c)=>a+c.t.pending,0), bills=DB.sales.reduce((a,z)=>a+(billOutstanding(z.bill_no)?.total||0),0);
   if(String(got)!==String(model)||ch||held!==bills){ bad.push({seed,s,op,got,model:model.slice(),ch,held,bills}); break; } } }
 return {bad:bad.slice(0,3),n:bad.length,steps,did}});
console.log('     random work:',res.steps,'steps',JSON.stringify(res.did));
ok('random bills / lost / restore / undo / rename / delete always match stock',res.n===0,res.bad);
ok('no page errors',!errs.length,errs);
console.log(pass+' passed, '+fail+' failed');await b.close();process.exit(fail?1:0)})();

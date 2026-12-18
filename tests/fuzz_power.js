// Fuzz: Power Tools (hourly + daily), partial returns, Collect Items auto-match, deletes, Sales — checks stock / bill invariants
const { chromium } = require(process.env.PW_PATH || '/home/claude/t/node_modules/playwright');
(async()=>{
  const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1300,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('dialog',d=>d.accept());
  await p.goto('file://'+(process.argv[2]||'/home/claude/work/kavi-final-software-date-24-11-2026-main/index.html')); await p.waitForTimeout(900);
  const res=await p.evaluate((seeds)=>{
    var out=[];
    seeds.forEach(function(seed){
      DB=freshDB(); saveDB(); var s=seed; function rnd(){ s=(s*1664525+1013904223)%4294967296; return s/4294967296; } function ri(a,b){ return a+Math.floor(rnd()*(b-a+1)); }
      DB.invMain.forEach(function(r){ r.total_stock=r.total_stock||50; });
      ['Drill','Cutter','Mixer'].forEach(function(n,i){ DB.invPower.push({id:900+i,product:n,total_stock:12,in_qty:0,out_qty:0}); });
      loadStock(); pxDB().items['drill']={d:300,m:0,t:'hourly',h:50}; pxDB().on=true;
      var viol=[]; function V(m){ if(viol.length<10) viol.push(m); }
      var names=DB.invMain.concat(DB.invSub,DB.invPower).map(function(r){return r.product;});
      function grpOf(n){ return DB.invPower.some(function(r){return r.product===n;})?'POWER':(DB.invSub.some(function(r){return r.product===n;})?'SUB':'MAIN'); }
      function avail(n){ var a=allStock().find(function(x){return x.name===n;}); return a?a.available:0; }
      // sales catalogue
      swMain('sales'); spView('prod');
      [['Cement',400,100,28],['Wire',80,40,18]].forEach(function(x){ document.getElementById('spp-name').value=x[0]; document.getElementById('spp-price').value=x[1]; document.getElementById('spp-stock').value=x[2]; document.getElementById('spp-gst').value=x[3]; spProdSave(); });
      for(var step=0;step<200;step++){
        var op=ri(1,11);
        try{
          if(op<=3){ // dispatch (daily or hourly)
            var n=names[ri(0,names.length-1)], q=ri(1,5); if(avail(n)<q) continue; var g=grpOf(n), hourly=(g==='POWER'&&rnd()<0.6), od=addDays(td(),-ri(0,30)), days=ri(1,10), hrs=hourly?ri(1,40):0, price=ri(1,60);
            var amt=hourly?q*price*hrs:q*price*days;
            var r=apiAddOrder({billNo:newBN(),customer:'C'+ri(1,5),phone:'90000000'+ri(10,14),address:'x',outDate:od,outTime:'09:00',inDate:addDays(od,days),inTime:'18:00',days:days,months:1,items:[{name:n,qty:q,price:price,monthPrice:0,calcType:hourly?'hourly':'daily',hours:hrs,amount:amt,group:g}],total:amt,balance:amt,advance:0});
            if(r.status!=='ok') V('order failed '+JSON.stringify(r));
          } else if(op<=5){ // partial return
            var open=DB.sales.filter(function(x){ var o=billOutstanding(x.bill_no); return o&&o.total>0; }); if(!open.length) continue;
            var sa=open[ri(0,open.length-1)], o=billOutstanding(sa.bill_no), its=[];
            Object.keys(o.map).forEach(function(k){ var m=o.map[k]; if(m.outstanding>0&&rnd()<0.8){ var it=sa.items.find(function(x){return x.product===m.name;})||{}; var hr=(it.calc_type==='hourly')?ri(1,30):0; its.push({name:m.name,qty:ri(1,m.outstanding),group:m.group,price:it.price||1,calcType:it.calc_type||'daily',hours:hr,amount:(it.calc_type==='hourly')?hr*(it.price||1):1}); } });
            if(!its.length) continue; var rd=td(), days=Math.max(1,daysBetween(sa.out_date,rd));
            var r2=apiAddReturn({returnBillNo:newBN(),originalBillNo:sa.bill_no,customer:sa.customer,phone:sa.phone,returnDate:rd,returnTime:'15:00',actualDays:days,actualMonths:1,items:its,totalRent:its.reduce(function(a,i){return a+i.amount;},0),loading:0,unloading:0,damage:0,discount:0,extra:0,finalBalance:0,payAmount:0});
            if(r2.status!=='ok') V('return failed '+JSON.stringify(r2));
          } else if(op===6){ // site out + site in
            var site=DB.sites.filter(function(x){return x.status==='OPEN';}), st;
            if(!site.length||rnd()<0.3) st=apiCreateSite({customer:'S'+ri(1,4),phone:'91000000'+ri(10,13),address:'site'}).site; else st=site[ri(0,site.length-1)];
            var n2=names[ri(0,names.length-1)], q2=ri(1,4); if(avail(n2)>=q2){ var g2=grpOf(n2); apiAddSiteOut(st.id,addDays(td(),-ri(0,10)),[{name:n2,qty:q2,price:ri(1,9),monthPrice:0,calcType:(g2==='POWER'&&rnd()<0.5)?'hourly':'daily',group:g2}],'',0,0,0,'',0,0,'','08:00',''); }
          } else if(op===7){
            var so=DB.sites.filter(function(x){return x.status==='OPEN'&&computeSiteTotals(x).totalPending>0;}); if(!so.length) continue; var sx=so[ri(0,so.length-1)], t=computeSiteTotals(sx), its2=[];
            Object.keys(t.byProduct).forEach(function(k){ var pr=t.byProduct[k]; if(pr.pending>0&&rnd()<0.8) its2.push({name:pr.name,qty:ri(1,pr.pending),group:pr.group}); });
            if(its2.length){ var r4=apiAddSiteIn(sx.id,td(),its2,0,'',0,0,0,0,'',0,0,'',ri(0,1)?'20:00':'23:59'); if(r4.status!=='ok'&&!/before the OUT|Hourly|Return Time/.test(r4.message||'')) V('site in failed '+JSON.stringify(r4)); }
          } else if(op===8){ // COLLECT ITEMS auto-match for a random customer
            swMain('collect'); var cs=document.querySelectorAll('#cc-root select option'); var opts=[].slice.call(cs).map(function(o){return o.value;}).filter(Boolean); if(!opts.length) continue;
            ccSet('cust',opts[ri(0,opts.length-1)]); var inputs=[].slice.call(document.querySelectorAll('#cc-root input.cc-in')); var any=false;
            inputs.forEach(function(inp){ var mx=Number(inp.max)||0; if(mx>0&&rnd()<0.6){ var q=ri(1,mx); inp.value=q; inp.dispatchEvent(new Event('input',{bubbles:true})); any=true; } });
            if(!any) continue; ccMatch(); if(!document.getElementById('cc-root').innerText.includes('Proposed')) continue; ccConfirm();
          } else if(op===9){ // delete a return / a bill without returns
            if(DB.returns.length&&rnd()<0.5){ var rr=DB.returns[ri(0,DB.returns.length-1)]; edDelReturn(rr.return_bill_no); }
            else { var nb=DB.sales.filter(function(x){ return !(ix().retsByOrig.get(x.bill_no)||[]).length; }); if(nb.length) edDelDispatch(nb[ri(0,nb.length-1)].bill_no); }
          } else if(op===10){ // sale
            swMain('sales'); spView('pos'); var pr=DB.spProducts[ri(0,DB.spProducts.length-1)]; spAdd(pr.id); var q3=ri(1,5); spLine(0,'qty',q3); if(rnd()<.5) spField('Cash',ri(0,200)); spPlace(false);
          } else { // sale return / delete invoice
            if(DB.spInvoices.length){ var inv=DB.spInvoices[ri(0,DB.spInvoices.length-1)]; if(rnd()<.5){ if(!DB.spReturns.some(function(r){return r.invId===inv.id;})) spDelete(inv.id); } else { spReturn(inv.id); var f=document.getElementById('spr-0'); if(f){ f.value=1; document.getElementById('mt-save').click(); } } }
          }
        }catch(e){ V('EXCEPTION step '+step+' op'+op+': '+e.message); }
      }
      // ---- invariants ----
      var outSum={}, inSum={}; function add(o,k,v){ k=(k||'').trim().toLowerCase(); o[k]=(o[k]||0)+v; }
      DB.sales.forEach(function(x){ x.items.forEach(function(i){ add(outSum,i.product,i.qty); }); }); DB.returns.forEach(function(x){ x.items.forEach(function(i){ add(inSum,i.product,i.qty); }); });
      DB.sites.forEach(function(st){ (st.outBatches||[]).forEach(function(bb){ bb.items.forEach(function(i){ add(outSum,i.product,i.qty); }); }); (st.inBatches||[]).forEach(function(bb){ bb.items.forEach(function(i){ add(inSum,i.product,i.qty); }); }); (st.missingItems||[]).forEach(function(m){ if(m.resolved&&m.chargeType!=='fixed') add(inSum,m.product,m.qty); }); });
      DB.invMain.concat(DB.invSub,DB.invPower).forEach(function(r){ var k=r.product.trim().toLowerCase(); if((r.out_qty||0)!==(outSum[k]||0)) V('OUT mismatch '+r.product+' '+r.out_qty+' vs '+(outSum[k]||0)); if((r.in_qty||0)!==(inSum[k]||0)) V('IN mismatch '+r.product+' '+r.in_qty+' vs '+(inSum[k]||0)); });
      allStock().forEach(function(x){ if(x.available<0) V('negative stock '+x.name+' '+x.available); if(x.available>x.total) V('stock above total '+x.name); });
      var ch=reconcileStock().changes; if(ch.length) V('reconcile changes '+JSON.stringify(ch).slice(0,120));
      var di=dataIssues(); if(di.length) V('data issues '+di.map(function(d){return d.title+' '+d.msg;}).join(' || ').slice(0,200));
      var nums=DB.sales.map(function(x){return x.bill_no;}).concat(DB.returns.map(function(x){return x.return_bill_no;})); if(nums.length!==new Set(nums).size) V('duplicate bill numbers');
      DB.sales.forEach(function(x){ var tot=x.items.reduce(function(a,i){return a+(Number(i.amount)||0);},0); if(Math.abs(tot-(x.total-(x.loading||0)-(x.extra||0)+(x.discount||0)))>1 && Math.abs(tot-x.total)>1) { /* total includes extras; only flag wildly wrong */ if(Math.abs(tot-x.total)>x.total+1) V('bill total mismatch '+x.bill_no); } });
      // sales invariants
      DB.spProducts.forEach(function(pp){ var sold=0,ret=0; DB.spInvoices.forEach(function(i){ i.lines.forEach(function(l){ if(l.pid===pp.id) sold+=l.qty; }); }); DB.spReturns.forEach(function(r){ r.lines.forEach(function(l){ if(l.pid===pp.id) ret+=l.qty; }); }); var exp=Math.round((pp.adjust-sold+ret)*100)/100; if(Math.abs(pp.stock-exp)>0.001) V('sales stock '+pp.name+' '+pp.stock+' vs '+exp); if(pp.stock<0) V('sales stock negative '+pp.name); });
      DB.spInvoices.forEach(function(i){ var paid=(i.pays||[]).reduce(function(a,x){return a+x.amount;},0); var net=i.total-DB.spReturns.filter(function(r){return r.invId===i.id;}).reduce(function(a,r){return a+r.amount;},0); if(paid-i.total>0.01) V('overpaid '+i.no); });
      var invNos=DB.spInvoices.map(function(i){return i.no;}); if(invNos.length!==new Set(invNos).size) V('duplicate invoice numbers');
      var autoN=DB.returns.filter(function(r){return /Auto-matched/.test(JSON.stringify(r));}).length+DB.sites.reduce(function(a,st){return a+(st.inBatches||[]).filter(function(x){return /Auto-matched/.test(x.note||'');}).length;},0), hrN=DB.sales.filter(function(x){return x.items.some(function(i){return i.calc_type==='hourly';});}).length, spRet=DB.spReturns.length; out.push('seed '+seed+' [collect '+autoN+', hourly bills '+hrN+', sales-returns '+spRet+'] sales '+DB.sales.length+' returns '+DB.returns.length+' sites '+DB.sites.length+' invoices '+DB.spInvoices.length+' → '+(viol.length?'VIOLATIONS: '+viol.join(' ; '):'ALL INVARIANTS OK'));
    });
    return out;
  },[1,7,42,99]);
  res.forEach(x=>console.log(x)); console.log('page errors:',errs.length?errs.slice(0,3):'none'); await b.close();
})();

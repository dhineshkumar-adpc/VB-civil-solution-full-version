// End-to-end: real host + client sync code (Electron APIs faked), offline bills -> online merge, restart while offline.
const path=require('path'),http=require('http'); const { chromium } = require('playwright');
const FILE='file://'+path.join(__dirname,'..','index.html');
let pass=0,fail=0; const ok=(n,c,d)=>{ c?pass++:fail++; console.log((c?'PASS ':'FAIL ')+n+(c?'':'  '+JSON.stringify(d).slice(0,900))); };
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const SHIM=(role,port,files,pending)=>`(function(){
  const files=${JSON.stringify(files||{})}; window.__files=files;
  class Buf extends Uint8Array{ toString(){ return new TextDecoder().decode(this); } static from(x){ if(typeof x==='string') return new Buf(new TextEncoder().encode(x)); return new Buf(x); } static concat(a){ let n=0; a.forEach(x=>n+=x.length); const o=new Buf(n); let p=0; a.forEach(x=>{ o.set(x,p); p+=x.length; }); return o; } }
  window.Buffer=Buf;
  window.process={env:{VBCS_DATA_DIR:'/data'},getSystemVersion:()=>'10.0',resourcesPath:'/res',execPath:'/app/app.exe',platform:'win32'};
  const path={join:(...a)=>a.join('/').replace(/\\/+/g,'/'),dirname:p=>p.split('/').slice(0,-1).join('/')||'/',basename:p=>p.split('/').pop()};
  const fs={existsSync:f=>f in files||Object.keys(files).some(k=>k.startsWith(f+'/')),readFileSync:(f,enc)=>{ if(!(f in files)) throw Object.assign(new Error('ENOENT'),{code:'ENOENT'}); return enc?files[f]:Buf.from(files[f]); },
    writeFile:(f,s,cb)=>{ files[f]=String(s); cb&&cb(null); },writeFileSync:(f,s)=>{ files[f]=String(s); },renameSync:(a,b)=>{ files[b]=files[a]; delete files[a]; },copyFileSync:(a,b)=>{ files[b]=files[a]; },unlinkSync:f=>{ delete files[f]; },
    mkdirSync:()=>{},readdirSync:()=>[],statSync:()=>({size:0,mtimeMs:0}),openSync:(f)=>{ files[f]=''; return f; },writeSync:(fd,s)=>{ files[fd]=(files[fd]||'')+s; },fsyncSync:()=>{},closeSync:()=>{}};
  class Agent{}
  const http={Agent,createServer:(h)=>{ window.__hostHandler=h; return {listen:(p)=>{ window.__listening=p; },close:()=>{},on:()=>{},closeAllConnections:()=>{},set keepAliveTimeout(v){}}; },
    get:(o,cb)=>{ const rq={setTimeout(){},on(){},destroy(){}}; setTimeout(()=>cb({statusCode:200,setEncoding(){},on(){},resume(){}}),5); return rq; },
    request:(o,cb)=>{ const chunks=[]; const rq={_h:{},setTimeout(){},on(ev,f){ rq._h[ev]=f; },destroy(e){},write(b){ chunks.push(b); },end(){
      const body=Buf.concat(chunks); let s=''; for(let i=0;i<body.length;i++) s+=String.fromCharCode(body[i]);
      window.__netReq({path:o.path,method:o.method,headers:o.headers},btoa(s)).then(r=>{ if(r.err){ const e=new Error(r.err); e.code=r.err; return rq._h.error&&rq._h.error(e); }
        const bin=atob(r.body), u=new Buf(bin.length); for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i);
        const res={statusCode:r.status,headers:r.headers,_h:{},on(ev,f){ res._h[ev]=f; }}; cb(res); res._h.data&&res._h.data(u); res._h.end&&res._h.end(); }); } }; return rq; }};
  window.require=(n)=>{ if(n==='http') return http; if(n==='fs') return fs; if(n==='path') return path; if(n==='os') return {networkInterfaces:()=>({})}; if(n==='child_process') return {execFile:(a,b,c,d)=>{ const cb=(typeof c==='function'?c:d); setTimeout(()=>cb(null,b[0]==='status'?JSON.stringify({management:{connected:true},netbirdIp:'100.64.0.1/16',peers:{connected:1,details:[]}}):'',''),1); }}; if(n==='electron') return {shell:{}}; throw new Error('no module '+n); };
  localStorage.setItem('vbcs_nb_cfg',JSON.stringify({mode:'${role}',host:'127.0.0.1',port:${port},pin:'',autoConnect:false,live:true}));
  ${pending?"localStorage.setItem('vbcs_offline_db_v1_pending','1');":"localStorage.removeItem('vbcs_offline_db_v1_pending');"}
  window.__hostCall=async(req)=>new Promise(res=>{ const h={}; Object.keys(req.headers).forEach(k=>h[k.toLowerCase()]=req.headers[k]); const q={url:req.url,method:req.method,headers:h,socket:{remoteAddress:'127.0.0.1'},_h:{},on(ev,f){ q._h[ev]=f; }};
    const out=[]; const r={writeHead(s,hd){ r.s=s; r.hd=hd||{}; },write(x){ out.push(x); },end(x){ if(x) out.push(x); res({status:r.s||200,headers:r.hd,body:out.join('')}); }};
    window.__hostHandler(q,r); const bin=atob(req.body||''); setTimeout(()=>{ if(bin&&q._h.data){ const u=new Buf(bin.length); for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i); q._h.data(u); } q._h.end&&q._h.end(); },0); });
})();`;
(async()=>{const b=await chromium.launch();
 // ---- host page + real node http server in front of it
 const hp=await b.newPage(); const errs=[]; hp.on('pageerror',e=>errs.push('H '+e.message)); hp.on('dialog',d=>d.accept());
 hp.on('console',m=>{ if(m.type()==='error') console.log('HCONSOLE',m.text().slice(0,200)); }); await hp.addInitScript(SHIM('host',18787)); await hp.goto(FILE); await hp.waitForTimeout(4500);
 let offline=false;
 const srv=http.createServer((q,r)=>{ const c=[]; q.on('data',d=>c.push(d)); q.on('end',async()=>{ const body=Buffer.concat(c).toString('latin1'); try{ const o=await hp.evaluate(rq=>__hostCall(rq),{url:q.url,method:q.method,headers:q.headers,body:Buffer.from(body,'latin1').toString('base64')}); r.writeHead(o.status,{'Content-Type':'application/json'}); r.end(o.body); }catch(e){ r.writeHead(500); r.end(String(e)); } }); }).listen(18787);
 const mkClient=async(files,pending)=>{ const cp=await b.newPage(); cp.on('pageerror',e=>errs.push('C '+e.message)); cp.on('dialog',d=>d.accept());
   await cp.exposeFunction('__netReq',async(o,b64)=>{ if(offline) return {err:'ECONNREFUSED'}; return new Promise(res=>{ const rq=http.request({host:'127.0.0.1',port:18787,path:o.path,method:o.method,headers:Object.assign({},o.headers,{'Content-Length':Buffer.from(b64,'base64').length})},rs=>{ const c=[]; rs.on('data',d=>c.push(d)); rs.on('end',()=>res({status:rs.statusCode,headers:rs.headers,body:Buffer.concat(c).toString('base64')})); }); rq.on('error',e=>res({err:e.code||'ERR'})); rq.end(Buffer.from(b64,'base64')); }); });
   await cp.addInitScript(SHIM('client',18787,files,pending)); await cp.goto(FILE); await cp.waitForTimeout(5000); return cp; };
 const helpers=`window.cl=x=>JSON.parse(JSON.stringify(x)); window.sale=(cust,qty)=>{ const bn=newBN(); const r=apiAddOrder({billNo:bn,customer:cust,phone:'9000000001',address:'',outDate:'2026-12-02',inDate:'2026-12-04',days:3,months:1,items:[{name:DB.invMain[0].product,qty:qty,price:5,monthPrice:0,calcType:'daily',group:'MAIN'}],total:qty*15,balance:qty*15}); if(r.status!=='ok') throw new Error(JSON.stringify(r)); saveDB(); return bn; }; window.summ=()=>({bills:DB.sales.map(s=>s.bill_no+':'+s.customer),bnid:DB._bnid,out:DB.invMain[0].out_qty-DB.invMain[0].in_qty,recon:reconcileStock().changes.length});`;
 await hp.evaluate(helpers); 
 await hp.evaluate(()=>{ DB.invMain.forEach(r=>r.total_stock=1000); sale('Old',5); });
 await sleep(500);
 // ---- client A boots and loads host data
 const A=await mkClient(); await A.evaluate(helpers);
 let r=await A.evaluate(()=>summ()); ok('client loaded host data over the network',r.bills.length===1&&r.bills[0]==='VBC-000001:Old',r);
 // ---- A goes offline and bills; host bills at the same moment with the same number
 offline=true;
 await A.evaluate(()=>{ sale('MINECUST',7); }); await sleep(500);
 await hp.evaluate(()=>{ sale('HOSTCUST',10); }); await sleep(300);
 let st=await A.evaluate(()=>__VBCS.__t.state()); ok('offline: bill kept locally, marked unsynced',st.dirty===true,st);
 offline=false;
 await A.evaluate(()=>{ window.alert=()=>{}; __NB.syncNow(); }); await sleep(2500);
 const hr=await hp.evaluate(()=>summ()), ar=await A.evaluate(()=>summ()); st=await A.evaluate(()=>__VBCS.__t.state());
 ok('online again: both bills, host keeps 2, offline one becomes 3',JSON.stringify(hr.bills)==='["VBC-000001:Old","VBC-000002:HOSTCUST","VBC-000003:MINECUST"]',hr);
 ok('client and host identical, nothing dirty, no conflict',JSON.stringify(ar.bills)===JSON.stringify(hr.bills)&&!st.dirty&&!st.conflict,{ar,st});
 ok('stock matches on both (5+10+7=22), nothing to correct',hr.out===22&&ar.out===22&&hr.recon===0&&ar.recon===0,{hr,ar});
 // ---- restart while offline: pending bill saved in files, base file present
 const files=await A.evaluate(()=>window.__files); const dataKey=Object.keys(files).find(k=>/VB_Civil_Solution_Data\.json$/.test(k)), baseKey=Object.keys(files).find(k=>/\.base\.json$/.test(k));
 ok('base snapshot file is kept for offline restarts',!!dataKey&&!!baseKey,Object.keys(files));
 const baseNow=files[baseKey]; const localDB=JSON.parse(files[dataKey]);
 // offline session on a new PC copy: take the synced state, add bill 4 offline (host meanwhile also makes bill 4)
 const pend=JSON.parse(baseNow); pend.sales.push(Object.assign(JSON.parse(JSON.stringify(pend.sales[0])),{id:pend._sid,bill_no:'VBC-000004',customer:'RESTARTED',created_at:new Date().toISOString()})); pend._sid++; pend._bnid=4;
 await hp.evaluate(()=>{ sale('HOST4',3); }); await sleep(300);
 A.close();
 const A2=await mkClient({['/data/VB_Civil_Solution_Data.json']:JSON.stringify(pend),['/data/VB_Civil_Solution_Data.base.json']:baseNow},true); await A2.evaluate(helpers); await sleep(2500);
 const hr2=await hp.evaluate(()=>summ()), a2=await A2.evaluate(()=>summ());
 ok('restart with unsynced bill + host bill with same number: both kept (boot merge)',hr2.bills.length===5&&hr2.bills.includes('VBC-000004:HOST4')&&hr2.bills.includes('VBC-000005:RESTARTED'),hr2);
 ok('after restart client = host, stock consistent',JSON.stringify(a2.bills)===JSON.stringify(hr2.bills)&&a2.recon===0&&hr2.recon===0,{a2,hr2});
 ok('no page errors',errs.length===0,errs);
 console.log(pass+' passed, '+fail+' failed'); srv.close(); await b.close(); process.exit(fail?1:0);})();

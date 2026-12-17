// WhatsApp share: main.js handler and the on-screen flow, with Electron / PowerShell / WhatsApp SIMULATED.
// Run: node tests/wa_share.js   (does not prove that the real Windows WhatsApp app accepts the paste)
const path=require('path'), fs=require('fs'), os=require('os'), Module=require('module'); const { chromium } = require('playwright');
let pass=0,fail=0; const ok=(n,c,d)=>{ c?pass++:fail++; console.log((c?'PASS ':'FAIL ')+n+(c?'':'  '+JSON.stringify(d))); };
(async()=>{
 // ── main process ──
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'wa-')); process.env.PUBLIC=tmp; const h={}, log=[]; let copyOk=true;
 const electron={app:{getPath:()=>tmp,setPath(){},requestSingleInstanceLock:()=>true,on(){},quit(){},whenReady:()=>({then(f){f()}}),getApplicationNameForProtocol:()=>'WhatsApp'},
  BrowserWindow:function(){return {webContents:{on(){},send(){}},maximize(){},loadFile(){},on(){},once(){},isDestroyed:()=>true}},Menu:{setApplicationMenu(){}},dialog:{},shell:{openExternal:async u=>log.push('open '+u),showItemInFolder:f=>log.push('folder')},ipcMain:{handle:(n,f)=>h[n]=f,on(){}}};
 const cp={execFile:(exe,args,o,cb)=>{ const keys=args.includes('-EncodedCommand'); log.push(keys?'KEYS-SCRIPT':'copy'); setImmediate(()=>cb(keys||copyOk?null:new Error('x'))); }};
 const load=Module._load; Module._load=function(r,...a){ return r==='electron'?electron:r==='child_process'?cp:load.call(this,r,...a); };
 const realPlat=process.platform; Object.defineProperty(process,'platform',{value:'win32'});
 require(path.join(__dirname,'..','main.js')); Module._load=load;
 const req=x=>Object.assign({name:'GCS-1.pdf',data:new Uint8Array(2000),phone:'919000000001'},x);
 let t=Date.now(), r=await h['vbcs-wa-share']({},req()); const ms=Date.now()-t;
 ok('default: copies PDF first, then opens the chat, types nothing',JSON.stringify(log)==='["copy","open whatsapp://send?phone=919000000001"]'&&r.auto===false&&r.copied===true,log);
 ok('default: no built-in waiting',ms<150,ms);
 ok('saved file is the PDF',fs.statSync(r.file).size===2000&&/\.pdf$/.test(r.file),r);
 log.length=0; ok('Copy PDF again works for the saved file',(await h['vbcs-wa-recopy']({},r.file))===true&&log[0]==='copy',log);
 const other=path.join(tmp,'x.pdf'); fs.writeFileSync(other,'x'); log.length=0;
 ok('Copy PDF refuses other files',(await h['vbcs-wa-recopy']({},other))===false&&!log.length,log);
 log.length=0; r=await h['vbcs-wa-share']({},req({auto:true})); ok('auto switched on: old auto-send still runs',r.auto===true&&log.includes('KEYS-SCRIPT'),log);
 log.length=0; copyOk=false; r=await h['vbcs-wa-share']({},req({auto:true})); ok('copy failed: folder shown, nothing typed',r.copied===false&&log.includes('folder')&&!log.includes('KEYS-SCRIPT'),log);
 Object.defineProperty(process,'platform',{value:realPlat});
 // ── screen ──
 const b=await chromium.launch(); const p=await b.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('dialog',d=>d.accept());
 await p.goto('file://'+path.join(__dirname,'..','index.html')); await p.waitForTimeout(900);
 await p.evaluate(()=>{ localStorage.removeItem('vbcs_wa_auto'); DB=freshDB(); window.calls=[]; window.copied=true;
  window.require=m=>({ipcRenderer:{on(){},invoke:(ch,a)=>{ calls.push({ch,auto:a&&a.auto,size:a&&a.data&&a.data.length,at:Date.now()}); return Promise.resolve(ch==='vbcs-wa-share'?{file:'C:\\x\\a.pdf',copied:window.copied,opened:'desktop',auto:!!a.auto}:true); }}});
  window.mk=n=>{ const items=ALL_PRODUCTS.slice(0,n).map(x=>({name:x.name,qty:1,price:5,group:x.group})); const bn=newBN(); apiAddOrder({billNo:bn,customer:'Ravi',phone:'9000000001',address:'a',outDate:td(),inDate:td(),days:1,months:1,items,total:5*n,loading:0,advance:0,balance:5*n,sheetType:'MAIN'}); return bn; }; });
 async function share(n){ return p.evaluate(async n=>{ const bn=mk(n); viewPendingBill(bn); calls.length=0; const t=Date.now(); shareWA(); while(!calls.length&&Date.now()-t<20000) await new Promise(r=>setTimeout(r,25)); await new Promise(r=>setTimeout(r,100));
   return {ms:calls[0]&&calls[0].at-t,calls:calls.slice(),panel:(document.getElementById('wa-panel')||{}).innerText||'',busy:!!window.__waBusy}; },n); }
 let a=await share(3);
 ok('PDF is handed over, auto off',a.calls.length===1&&a.calls[0].auto===false&&a.calls[0].size>500,a);
 ok('panel shows Ctrl + V then Enter',/Ctrl \+ V/.test(a.panel)&&/Enter/.test(a.panel),a.panel);
 ok('next share is not locked out',a.busy===false,a);
 let c=await share(20); ok('second share right away works',c.calls.length===1,c);
 console.log('     PDF preparation on this test machine: 3 items '+a.ms+' ms, 20 items '+c.ms+' ms');
 await p.screenshot({path:path.join(os.tmpdir(),'wa_panel.png')});
 await p.click('#wa-p-copy'); await p.waitForTimeout(100); ok('Copy PDF button asks the app to copy again',await p.evaluate(()=>calls.some(c=>c.ch==='vbcs-wa-recopy')));
 await p.click('#wa-p-auto'); const d=await share(3); ok('tick box turns auto-send on',d.calls[0]&&d.calls[0].auto===true&&d.busy===true,d);
 await p.evaluate(()=>{window.__waBusy=false;waAutoSet(false);window.copied=false}); const e=await share(3); ok('copy failure is told clearly',/copy ஆகவில்லை/.test(e.panel)&&!/Ctrl \+ V/.test(e.panel),e.panel);
 await p.click('#wa-p-close'); ok('panel closes',await p.evaluate(()=>!document.getElementById('wa-panel')));
 ok('no page errors',!errs.length,errs);
 console.log(pass+' passed, '+fail+' failed'); await b.close(); fs.rmSync(tmp,{recursive:true,force:true}); process.exit(fail?1:0);
})();

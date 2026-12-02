/* Cycle de mise à jour de la PWA : nouvelle version publiée → bandeau → activation. Usage : node tests/e2e-update.js */
const {chromium}=require('playwright');const fs=require('fs'),os=require('os'),path=require('path');
const {createApp}=require('../server/app');
let fail=0;const ok=(c,m)=>{console.log((c?'  OK   ':'  ECHEC ')+m);if(!c)fail++;};
(async()=>{
  const pub=fs.mkdtempSync(path.join(os.tmpdir(),'vem-pub-'));fs.cpSync(path.join(__dirname,'..','public'),pub,{recursive:true});
  const app=createApp({DATA_DIR:fs.mkdtempSync(path.join(os.tmpdir(),'vem-up-')),PUBLIC_DIR:pub});
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+app.server.address().port+'/';
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:360,height:740}});const page=await ctx.newPage();
  await page.goto(base);await page.click('#skip');
  await page.waitForFunction(()=>navigator.serviceWorker.controller||navigator.serviceWorker.ready.then(()=>true));
  await page.reload();await page.waitForFunction(()=>navigator.serviceWorker.controller);
  ok(await page.locator('#upd-bar').isHidden(),'aucun bandeau de mise à jour sur la version courante');
  const v1=await page.evaluate(()=>new Promise(r=>{navigator.serviceWorker.addEventListener('message',e=>r(e.data.build),{once:true});navigator.serviceWorker.controller.postMessage('GET_BUILD');}));
  fs.appendFileSync(path.join(pub,'css','app.css'),'\n/* v2 */\n');
  await page.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>r.update()));
  await page.waitForSelector('#upd-bar:not([hidden])',{timeout:15000});ok(true,'bandeau « Nouvelle version disponible » affiché');
  await Promise.all([page.waitForEvent('framenavigated'),page.click('#b-upd-now')]);
  await page.waitForFunction(()=>navigator.serviceWorker.controller);await page.waitForTimeout(500);
  const v2=await page.evaluate(()=>new Promise(r=>{navigator.serviceWorker.addEventListener('message',e=>r(e.data.build),{once:true});navigator.serviceWorker.controller.postMessage('GET_BUILD');}));
  ok(v1&&v2&&v1!==v2,'nouvelle version activée ('+v1+' → '+v2+')');
  const old=await page.evaluate(()=>caches.keys());ok(old.filter(k=>k.startsWith('vem-')&&k!=='vem-fonts').length===1,'ancien cache supprimé : '+old.join(', '));
  await b.close();await app.close();console.log(fail?'ÉCHEC MISE À JOUR':'MISE À JOUR OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(2);});

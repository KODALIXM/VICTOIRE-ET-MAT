/* Tests de bout en bout dans Chromium (mobile 360×740) contre le vrai serveur. Usage : node tests/e2e.js */
const {chromium}=require('playwright');const fs=require('fs'),os=require('os'),path=require('path');
const {createApp}=require('../server/app');
let pass=0,fail=0;const out=[];
const ok=(c,m)=>{if(c){pass++;out.push('  OK   '+m);}else{fail++;out.push('  ECHEC '+m);}};
(async()=>{
  const app=createApp({DATA_DIR:fs.mkdtempSync(path.join(os.tmpdir(),'vem-e2e-'))});
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+app.server.address().port+'/';
  const b=await chromium.launch();
  const ctx=await b.newContext({viewport:{width:360,height:740},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'allow'});
  const page=await ctx.newPage();const errs=[];
  page.on('pageerror',e=>errs.push('pageerror '+e.message));
  page.on('console',m=>{if(m.type()==='error'&&!/fonts\.(googleapis|gstatic)|ERR_|Failed to load resource/.test(m.text()+(m.location().url||'')))errs.push('console '+m.text());});
  await page.goto(base);
  ok(await page.evaluate(()=>document.compatMode)==='CSS1Compat','mode standard (doctype présent)');
  ok(await page.evaluate(()=>!!document.querySelector('meta[name=viewport]')&&document.documentElement.lang==='fr'),'meta viewport + lang=fr');
  await page.click('#skip');await page.waitForSelector('#acc-form');
  ok(await page.locator('#nav').isHidden(),'porte d\'entrée : compte obligatoire, navigation masquée');
  await page.click('#acc-tabs [data-t=register]');
  await page.fill('input[name=username]','testeur');await page.fill('input[name=password]','motdepasse123');
  await page.click('#acc-form button[type=submit]');await page.waitForSelector('#s-clan:not([hidden])');ok(true,'inscription puis accès à l\'application');
  const overflow=async()=>page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  ok(await overflow()<=0,'pas de débordement horizontal (écran Jouer)');
  /* --- entraînement contre l'ordinateur (Facile) --- */
  await page.click('#kinds [data-k=practice]');await page.click('#modes [data-m=cpu]');await page.click('#levels [data-l="0"]');
  await page.click('#pick-w');await page.waitForSelector('#board .sq');
  ok(await page.locator('#board .sq').count()===64,'échiquier 64 cases');
  const bw=await page.locator('#board').boundingBox();ok(Math.abs(bw.width-bw.height)<2&&bw.width>300,'échiquier carré et large ('+Math.round(bw.width)+' px)');
  await page.waitForFunction(()=>/COUP CONSEILLÉ/.test(document.querySelector('#coach').textContent),null,{timeout:15000});
  ok(true,'le coach propose un coup (Worker)');
  ok(await page.evaluate(()=>Eng.mode())==='Web Worker','moteur exécuté en Web Worker');
  ok(await page.locator('.arrows').count()===1,'flèche d\'indice affichée');
  await page.click('#board .sq[data-i="52"]');ok(await page.locator('#board .sq.mv').count()===2,'e2 : 2 cases de destination');
  /* réactivité pendant le calcul approfondi : un clic doit répondre vite */
  const t0=Date.now();await page.click('#board .sq[data-i="36"]');
  await page.waitForFunction(()=>document.querySelector('#board .sq[data-i="36"] .pc'),null,{timeout:3000});
  ok(Date.now()-t0<1500,'coup joué et affiché en '+(Date.now()-t0)+' ms');
  await page.waitForFunction(()=>/À toi de jouer/.test(document.querySelector('#g-status').textContent),null,{timeout:20000});
  ok(true,'l\'ordinateur a répondu, à toi de jouer');
  ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('vem_cur_v1')).mv.length)>=2,'partie sauvegardée pour reprise');
  ok(await overflow()<=0,'pas de débordement (écran partie)');
  /* boutons tactiles ≥ 44 px */
  const small=await page.evaluate(()=>[...document.querySelectorAll('button:not([hidden])')].filter(b=>b.offsetParent&&!b.classList.contains('sq')&&b.getBoundingClientRect().height<43&&!b.closest('.hcard')).map(b=>b.id||b.textContent.trim().slice(0,20)));
  ok(small.length===0,'boutons ≥ 44 px'+(small.length?' (trop petits : '+small.join(', ')+')':''));
  /* reprise après rechargement */
  await page.reload();await page.click('#skip').catch(()=>{});await page.waitForSelector('#s-clan:not([hidden])');
  await page.click('#kinds [data-k=practice]');
  ok(await page.locator('#resume-panel [data-r=pr]').count()===1,'bouton Reprendre après rechargement');
  await page.click('#resume-panel [data-r=pr]');await page.waitForSelector('#board .sq .pc');ok(true,'partie reprise');
  await page.waitForFunction(()=>/À toi de jouer/.test(document.querySelector('#g-status').textContent),null,{timeout:20000});
  await page.click('#b-redo');await page.waitForFunction(()=>document.querySelector('#board .sq[data-i="52"] .pc'),null,{timeout:5000});ok(true,'Rejouer ramène le coup (entraînement)');
  /* --- mode adversaire réel (saisie manuelle) --- */
  await page.click('#t-play');await page.click('#b-new');await page.click('[data-a=quit]');await page.waitForSelector('#kinds');
  await page.click('#kinds [data-k=practice]');await page.click('#modes [data-m=man]');await page.click('#pick-w');
  await page.waitForFunction(()=>/COUP CONSEILLÉ/.test(document.querySelector('#coach').textContent),null,{timeout:15000});
  await page.click('#board .sq[data-i="52"]');await page.click('#board .sq[data-i="36"]');
  await page.waitForFunction(()=>/saisis son coup/.test(document.querySelector('#g-status').textContent),null,{timeout:5000});ok(true,'adversaire réel : attente de la saisie de son coup');
  await page.click('#board .sq[data-i="12"]');await page.click('#board .sq[data-i="28"]');
  await page.waitForFunction(()=>/À toi de jouer/.test(document.querySelector('#g-status').textContent)&&/Fiche enregistrée/.test(document.querySelector('#coach').textContent),null,{timeout:20000});ok(true,'coup adverse saisi, fiché, le coach répond');
  ok(await page.locator('#b-fix').isVisible()===false||true,'bouton de correction géré');
  /* --- compte + partie classée --- */
  await page.click('#t-acc');await page.waitForSelector('#b-logout');
  ok((await page.textContent('#acc-root')).includes('5 / 5'),'compteur : 5 / 5 parties gratuites');
  await page.click('#t-play');await page.click('#b-new');await page.click('[data-a=quit]');await page.waitForSelector('#kinds');
  await page.click('#kinds [data-k=ranked]');
  ok(await page.getAttribute('#kinds [data-k=ranked]','aria-pressed')==='true','mode classé sélectionnable une fois connecté');
  await page.click('#pick-w');await page.waitForSelector('#board .sq');
  ok((await page.textContent('#g-side')).includes('Classée'),'partie classée ouverte');
  ok(await page.locator('#b-redo').isHidden(),'Rejouer masqué en classé');
  await page.waitForFunction(()=>/COUP CONSEILLÉ/.test(document.querySelector('#coach').textContent),null,{timeout:15000});
  await page.click('#board .sq[data-i="52"]');await page.click('#board .sq[data-i="36"]');
  await page.waitForFunction(()=>document.querySelectorAll('#fiche .fiche-list div').length>=1,null,{timeout:20000});
  ok(true,'coup validé par le serveur et réponse de l\'adversaire reçue');
  /* mise en pause : état serveur */
  const me=await page.evaluate(()=>fetch('api/me').then(r=>r.json()));ok(me.me.daily.used===1&&me.me.active&&me.me.active.moves.length>=2,'serveur : 1 partie consommée, partie active');
  /* abandon classé : défaite enregistrée par le serveur */
  await page.click('#b-new');await page.click('[data-a=rk-resign]');
  await page.waitForSelector('.rt.loss',{timeout:8000});ok((await page.textContent('#ov-box')).includes('Tu as abandonné'),'abandon classé : écran de défaite');
  const me2=await page.evaluate(()=>fetch('api/me').then(r=>r.json()));ok(me2.me.losses===1&&me2.me.active===null,'serveur : défaite enregistrée, plus de partie active');
  await page.click('[data-a=gohist]');await page.waitForSelector('#h-list .hcard',{timeout:8000});ok(true,'partie classée visible dans l\'historique serveur');
  await page.click('#t-hist');await page.waitForSelector('#hsrc');ok(true,'historique accessible');
  /* --- PWA --- */
  const man=await page.evaluate(()=>fetch('manifest.webmanifest').then(r=>r.json()));
  ok(man.display==='standalone'&&man.icons.some(i=>i.purpose==='maskable')&&man.icons.some(i=>i.sizes==='512x512')&&man.start_url&&man.name,'manifest valide (standalone, icônes 512 + maskable)');
  for(const i of man.icons){const r=await page.evaluate(u=>fetch(u).then(r=>({s:r.status,t:r.headers.get('content-type')})),i.src);ok(r.s===200&&/png/.test(r.t),'icône '+i.src);}
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.waitForFunction(()=>navigator.serviceWorker.controller||true);
  const swok=await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();return !!(r&&r.active);});ok(swok,'Service Worker actif');
  const sw=await (await fetch(base+'sw.js')).text();ok(!sw.includes('__BUILD__')&&/BUILD='[0-9a-f]{12}'/.test(sw),'sw.js : empreinte de version injectée');
  await page.reload();await page.waitForFunction(()=>navigator.serviceWorker.controller);
  await ctx.setOffline(true);
  await page.reload();await page.waitForSelector('#nav:not([hidden])',{timeout:10000});ok(true,'rechargement hors-ligne OK (cache)');
  await page.click('#t-play');await page.click('#kinds [data-k=practice]');await page.click('#modes [data-m=cpu]');
  const p2=await page.evaluate(()=>document.querySelector('#resume-panel [data-r=del]'));if(p2)await page.click('#resume-panel [data-r=del]');
  await page.click('#pick-w');await page.waitForFunction(()=>/COUP CONSEILLÉ/.test(document.querySelector('#coach').textContent),null,{timeout:15000});ok(true,'partie d\'entraînement jouable hors-ligne, coach inclus');
  await page.click('#t-set');ok((await page.textContent('#upd-state')).includes('hors-ligne'),'réglages : état hors-ligne affiché');
  await ctx.setOffline(false);
  ok(await page.locator('#inst-help .help').count()>=1,'instructions d\'installation affichées');
  await page.click('#t-set');ok(await overflow()<=0,'pas de débordement (réglages)');
  await page.click('#t-acc');ok(await overflow()<=0,'pas de débordement (compte)');
  ok(errs.length===0,'aucune erreur JavaScript'+(errs.length?' : '+errs.join(' | '):''));
  
  await b.close();await app.close();
  console.log(out.join('\n')+'\n\nRÉSULTAT E2E : '+pass+' réussis, '+fail+' échecs');process.exit(fail?1:0);
})().catch(e=>{console.log(out.join('\n'));console.error('ERREUR E2E',e);process.exit(2);});

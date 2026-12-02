const test=require('node:test'),assert=require('node:assert/strict');
const http=require('http'),fs=require('fs'),os=require('os'),path=require('path');
const {createApp}=require('../server/app');
const E=require('../server/elo');
const cfg=require('../server/config');
let seq=0;
function tmp(){return fs.mkdtempSync(path.join(os.tmpdir(),'vem-'));}
const fakePool={pick:async(moves)=>({0:'f2f3',2:'g2g4'})[moves.length]||null,close:async()=>{}};
async function boot(over){
  const a=createApp(Object.assign({DATA_DIR:tmp(),pool:fakePool,ADMIN_TOKEN:'admin-token-0123456789'},over||{}));
  await new Promise(r=>a.server.listen(0,'127.0.0.1',r));
  a.port=a.server.address().port;return a;
}
function call(a,method,p,o){
  o=o||{};
  return new Promise((ok,ko)=>{
    const body=o.raw!==undefined?o.raw:(o.body!==undefined?JSON.stringify(o.body):undefined);
    const h=Object.assign({},o.headers||{});
    if(body!==undefined&&!h['Content-Type'])h['Content-Type']='application/json';
    if(o.jar&&o.jar.c)h.Cookie=o.jar.c;
    const r=http.request({host:'127.0.0.1',port:a.port,method,path:p,headers:h},res=>{
      const ch=[];res.on('data',d=>ch.push(d));res.on('end',()=>{
        const txt=Buffer.concat(ch).toString();let json=null;try{json=JSON.parse(txt);}catch(e){}
        const sc=res.headers['set-cookie'];if(sc&&o.jar){const m=/vem_sid=([^;]*)/.exec(sc[0]);if(m)o.jar.c=m[1]?'vem_sid='+m[1]:'';o.jar.raw=sc[0];}
        ok({status:res.statusCode,headers:res.headers,json,txt});
      });});
    r.on('error',ko);if(body!==undefined)r.write(body);r.end();
  });
}
async function user(a,name,pw){const jar={};const r=await call(a,'POST','/api/register',{body:{username:name,password:pw||'motdepasse1'},jar});assert.equal(r.status,200,JSON.stringify(r.json));return jar;}
const post=(a,p,jar,body)=>call(a,'POST',p,{jar,body:body||{}});

test('santé, en-têtes de sécurité, statique et traversée de chemin',async()=>{
  const a=await boot();try{
    const h=await call(a,'GET','/api/health');assert.equal(h.status,200);
    for(const k of['content-security-policy','x-content-type-options','x-frame-options','referrer-policy'])assert.ok(h.headers[k],k);
    assert.equal(/script-src ([^;]*)/.exec(h.headers['content-security-policy'])[1],"'self'",'scripts : self uniquement');
    assert.equal((await call(a,'GET','/')).status,200);
    assert.equal((await call(a,'GET','/../server/config.js')).status,404);
    {const r=await call(a,'GET','/%2e%2e/server/config.js');assert.ok([403,404].includes(r.status)&&!r.txt.includes('ADMIN_TOKEN'));}
    assert.equal((await call(a,'GET','/..%2fserver%2fconfig.js')).status,403);
    assert.equal((await call(a,'GET','/%00')).status,400);
    assert.equal((await call(a,'GET','/nexiste.pas')).status,404);
    assert.equal((await call(a,'DELETE','/')).status,405);
    assert.equal((await call(a,'GET','/api/inconnu')).status,404);
  }finally{await a.close();}
});
test('inscription, connexion, cookies et validations',async()=>{
  const a=await boot();try{
    const jar={};
    let r=await call(a,'POST','/api/register',{body:{username:'Do',password:'motdepasse1'},jar});assert.equal(r.json.error,'pseudo_invalide');
    r=await call(a,'POST','/api/register',{body:{username:'Dominique',password:'court'},jar});assert.equal(r.json.error,'mot_de_passe_invalide');
    r=await call(a,'POST','/api/register',{body:{username:'Dominique',password:'motdepasse1'},jar});assert.equal(r.status,200);
    assert.match(jar.raw,/HttpOnly/);assert.match(jar.raw,/SameSite=Strict/);
    assert.equal(r.json.me.elo,400);assert.equal(r.json.me.tier,'none');assert.equal(r.json.me.daily.remaining,5);
    assert.ok(!JSON.stringify(r.json).includes('hash'),'aucun secret dans la réponse');
    r=await call(a,'POST','/api/register',{body:{username:'dominique',password:'autremotdepasse'}});assert.equal(r.json.error,'pseudo_pris','insensible à la casse');
    assert.equal((await call(a,'GET','/api/me',{jar})).status,200);
    assert.equal((await call(a,'GET','/api/me')).status,401);
    assert.equal((await call(a,'GET','/api/me',{jar:{c:'vem_sid='+'a'.repeat(64)}})).status,401);
    await post(a,'/api/logout',jar);assert.equal((await call(a,'GET','/api/me',{jar:{c:'vem_sid=x'}})).status,401);
    const j2={};
    assert.equal((await call(a,'POST','/api/login',{body:{username:'dominique',password:'faux'},jar:j2})).status,401);
    assert.equal((await call(a,'POST','/api/login',{body:{username:'inconnu',password:'faux'},jar:j2})).status,401);
    r=await call(a,'POST','/api/login',{body:{username:'DOMINIQUE',password:'motdepasse1'},jar:j2});assert.equal(r.status,200);
    assert.equal(db(a).sessions&&Object.keys(db(a).sessions).every(k=>k.length===64),true);
    assert.ok(!JSON.stringify(db(a).sessions).includes(j2.c.slice(8)),'jeton stocké haché');
  }finally{await a.close();}
});
const db=a=>a.store.db;
test('verrouillage après échecs de connexion',async()=>{
  const a=await boot();try{
    await user(a,'victime');
    for(let i=0;i<8;i++)assert.equal((await call(a,'POST','/api/login',{body:{username:'victime',password:'x'+i}})).status,401);
    const r=await call(a,'POST','/api/login',{body:{username:'victime',password:'motdepasse1'}});
    assert.equal(r.status,429,'même le bon mot de passe est refusé pendant le verrouillage');
  }finally{await a.close();}
});
test('requêtes malformées : JSON, type, taille, origine',async()=>{
  const a=await boot();try{
    const jar=await user(a,'mal');
    assert.equal((await call(a,'POST','/api/game/start',{jar,raw:'{pas json',headers:{}})).json.error,'json_invalide');
    assert.equal((await call(a,'POST','/api/game/start',{jar,raw:'side=w',headers:{'Content-Type':'text/plain'}})).status,415);
    assert.equal((await call(a,'POST','/api/game/start',{jar,raw:JSON.stringify({side:'w',x:'a'.repeat(6000)})})).status,413);
    assert.equal((await call(a,'POST','/api/game/start',{jar,body:{side:'w'},headers:{Origin:'https://evil.example'}})).status,403);
    assert.equal((await call(a,'POST','/api/game/start',{jar,body:{side:'x'}})).json.error,'camp_invalide');
    assert.equal((await call(a,'POST','/api/game/start',{jar,raw:'[1,2]'})).json.error,'camp_invalide');
  }finally{await a.close();}
});
test('5 parties gratuites par jour : 6e refusée, remise à zéro le lendemain',async()=>{
  let now=new Date('2026-12-01T10:00:00Z');
  const a=await boot({now:()=>now});try{
    const jar=await user(a,'gratuit');
    for(let i=0;i<5;i++){const r=await post(a,'/api/game/start',jar,{side:'w',abandon:true});assert.equal(r.status,200,'partie '+(i+1));assert.equal(r.json.me.daily.used,i+1);}
    let r=await post(a,'/api/game/start',jar,{side:'w',abandon:true});assert.equal(r.status,403);assert.equal(r.json.error,'limite_quotidienne');
    assert.equal(r.json.me.daily.remaining,0);
    // l'abandon n'a pas "remboursé" le compteur ; contourner via déconnexion/reconnexion ne marche pas
    const j2={};await call(a,'POST','/api/login',{body:{username:'gratuit',password:'motdepasse1'},jar:j2});
    assert.equal((await post(a,'/api/game/start',j2,{side:'b',abandon:true})).status,403);
    now=new Date('2026-12-02T00:00:01Z');
    r=await post(a,'/api/game/start',jar,{side:'w',abandon:true});assert.equal(r.status,200);assert.equal(r.json.me.daily.used,1);
  }finally{await a.close();}
});
test('le compteur survit au redémarrage du serveur',async()=>{
  const dir=tmp();let a=await boot({DATA_DIR:dir});
  const jar=await user(a,'persist');await post(a,'/api/game/start',jar,{side:'w'});await post(a,'/api/game/start',jar,{side:'w',abandon:true});
  const tok=jar.c;await a.close();
  a=await boot({DATA_DIR:dir});try{
    const r=await call(a,'GET','/api/me',{jar:{c:tok}});assert.equal(r.status,200,'session conservée');assert.equal(r.json.me.daily.used,2);assert.equal(r.json.me.losses,1,'abandon enregistré');
  }finally{await a.close();}
});
test('partie en cours : refus sans abandon explicite, reprise possible',async()=>{
  const a=await boot();try{
    const jar=await user(a,'reprise');
    const g=(await post(a,'/api/game/start',jar,{side:'b'})).json.game;assert.deepEqual(g.moves,['f2f3']);
    const r=await post(a,'/api/game/start',jar,{side:'w'});assert.equal(r.status,409);assert.equal(r.json.error,'partie_en_cours');
    assert.equal(r.json.me.active.id,g.id);assert.equal(r.json.me.daily.used,1,'pas de décompte supplémentaire');
    assert.equal((await call(a,'GET','/api/me',{jar})).json.me.active.moves[0],'f2f3');
  }finally{await a.close();}
});
test('partie complète vérifiée côté serveur : victoire (mat du fou) + Elo + plafonds',async()=>{
  const a=await boot();try{
    const jar=await user(a,'gagnant');
    const u=Object.values(db(a).users)[0];
    // Sans Pass : parties non classées, Elo fixe
    let g=(await post(a,'/api/game/start',jar,{side:'b'})).json.game;
    let r=await post(a,'/api/game/move',jar,{gameId:g.id,move:'e7e5'});assert.equal(r.status,200);assert.deepEqual(r.json.moves,['e7e5','g2g4']);assert.equal(r.json.over,null);
    r=await post(a,'/api/game/move',jar,{gameId:g.id,move:'d8h4'});assert.equal(r.status,200);
    assert.equal(r.json.over.res,'win');assert.equal(r.json.over.kind,'mate');assert.equal(r.json.over.ranked,false);assert.equal(r.json.over.delta,0);assert.equal(r.json.me.elo,400);assert.equal(r.json.me.wins,1);
    assert.equal((await post(a,'/api/game/move',jar,{gameId:g.id,move:'a7a6'})).json.error,'partie_terminee');
    // Pass Simple → plafond 1000
    u.passes.simple=Date.now();u.elo=990;u.games=20;
    g=(await post(a,'/api/game/start',jar,{side:'b'})).json.game;
    await post(a,'/api/game/move',jar,{gameId:g.id,move:'e7e5'});
    r=await post(a,'/api/game/move',jar,{gameId:g.id,move:'d8h4'});
    assert.equal(r.json.over.ranked,true);assert.equal(r.json.me.elo,1000,'plafond du Pass Simple');assert.ok(r.json.over.delta>0&&r.json.over.delta<=10);assert.equal(r.json.me.ceiling,1000);
    const h=(await call(a,'GET','/api/history',{jar})).json.games;assert.equal(h.length,2);assert.equal(h[0].after,1000);assert.equal(h[0].moves.join(' '),'f2f3 e7e5 g2g4 d8h4');
  }finally{await a.close();}
});
test('coups frauduleux refusés : illégal, hors tour, partie d\'autrui, id inconnu',async()=>{
  const a=await boot();try{
    const j1=await user(a,'alice'),j2=await user(a,'bob');
    const g=(await post(a,'/api/game/start',j1,{side:'w'})).json.game;
    assert.equal((await post(a,'/api/game/move',j1,{gameId:g.id,move:'e2e5'})).json.error,'coup_illegal');
    assert.equal((await post(a,'/api/game/move',j1,{gameId:g.id,move:'e7e5'})).json.error,'coup_illegal','pièce adverse');
    assert.equal((await post(a,'/api/game/move',j1,{gameId:g.id,move:'__proto__'})).json.error,'coup_illegal');
    assert.equal((await post(a,'/api/game/move',j1,{gameId:g.id,move:12})).json.error,'coup_illegal');
    assert.equal((await post(a,'/api/game/move',j2,{gameId:g.id,move:'e2e4'})).status,404,'partie d\'un autre');
    assert.equal((await post(a,'/api/game/move',j1,{gameId:'zzz',move:'e2e4'})).status,404);
    assert.equal((await post(a,'/api/game/resign',j2,{gameId:g.id})).status,404);
    assert.equal((await post(a,'/api/game/move',{},{gameId:g.id,move:'e2e4'})).status,401);
  }finally{await a.close();}
});
test('abandon et déclaration de défaite appliquent l\'Elo',async()=>{
  const a=await boot();try{
    const jar=await user(a,'perdant');const u=Object.values(db(a).users)[0];u.passes.max=1;u.elo=1500;u.games=40;
    const g=(await post(a,'/api/game/start',jar,{side:'w'})).json.game;
    const r=await post(a,'/api/game/resign',jar,{gameId:g.id});assert.equal(r.json.over.res,'loss');assert.ok(r.json.over.delta<0);assert.equal(r.json.me.elo,1500+r.json.over.delta);
    assert.equal(r.json.me.losses,1);
  }finally{await a.close();}
});
test('abandon automatique après 24 h d\'inactivité',async()=>{
  let now=new Date('2026-12-01T10:00:00Z');
  const a=await boot({now:()=>now});try{
    const jar=await user(a,'dormeur');Object.values(db(a).users)[0].passes.simple=1;Object.values(db(a).users)[0].elo=600;
    await post(a,'/api/game/start',jar,{side:'w'});
    now=new Date('2026-12-02T11:00:00Z');
    const r=await call(a,'GET','/api/me',{jar});assert.equal(r.json.me.active,null);assert.equal(r.json.me.losses,1);
  }finally{await a.close();}
});
test('codes Pass : usage unique, admin protégé, déblocage progressif',async()=>{
  const a=await boot();try{
    const jar=await user(a,'acheteur');
    assert.equal((await call(a,'POST','/api/admin/mint',{body:{tier:'simple'}})).status,403);
    assert.equal((await call(a,'POST','/api/admin/mint',{body:{tier:'simple'},headers:{Authorization:'Bearer faux'}})).status,403);
    const ok={Authorization:'Bearer admin-token-0123456789'};
    assert.equal((await call(a,'POST','/api/admin/mint',{body:{tier:'gold'},headers:ok})).status,400);
    const codes=(await call(a,'POST','/api/admin/mint',{body:{tier:'simple',count:2},headers:ok})).json.codes;
    assert.match(codes[0],/^[0-9A-F]{4}(-[0-9A-F]{4}){3}$/);
    a.store.flush();assert.ok(!fs.readFileSync(path.join(a.cfg.DATA_DIR,'db.json')).includes(codes[0].replace(/-/g,'')),'code jamais stocké en clair') ;
    assert.equal((await post(a,'/api/redeem',jar,{code:'AAAA-BBBB-CCCC-DDDD'})).status,404);
    let r=await post(a,'/api/redeem',jar,{code:codes[0].toLowerCase()});assert.equal(r.status,200);assert.equal(r.json.me.tier,'simple');assert.equal(r.json.me.ceiling,1000);assert.equal(r.json.me.elo,400,'le Pass ne donne pas l\'Elo maximum');
    assert.equal((await post(a,'/api/redeem',jar,{code:codes[0]})).status,409);
    const j2=await user(a,'voleur');assert.equal((await post(a,'/api/redeem',j2,{code:codes[0]})).json.error,'code_deja_utilise');
    assert.equal((await post(a,'/api/redeem',jar,{code:codes[1]})).json.error,'pass_deja_actif');
    const mx=(await call(a,'POST','/api/admin/mint',{body:{tier:'max'},headers:ok})).json.codes[0];
    r=await post(a,'/api/redeem',jar,{code:mx});assert.equal(r.json.me.ceiling,2000);assert.equal(r.json.me.daily.limit,null,'parties illimitées avec Pass');
    const st=(await call(a,'GET','/api/admin/stats',{headers:ok})).json;assert.equal(st.users,2);
  }finally{await a.close();}
});
test('admin désactivé sans ADMIN_TOKEN',async()=>{
  const a=await boot({ADMIN_TOKEN:''});try{assert.equal((await call(a,'POST','/api/admin/mint',{body:{tier:'simple'},headers:{Authorization:'Bearer '}})).status,404);}finally{await a.close();}
});
test('adversaire intégré réel (threads) : coup légal et partie jouable',async()=>{
  const a=createApp({DATA_DIR:tmp()});await new Promise(r=>a.server.listen(0,'127.0.0.1',r));a.port=a.server.address().port;
  try{
    const jar=await user(a,'moteur');
    const g=(await post(a,'/api/game/start',jar,{side:'b'})).json.game;assert.equal(g.moves.length,1);
    const C=require('../public/js/chess-core.js');
    let moves=g.moves.slice();
    for(let i=0;i<4;i++){
      const s=C.replayMoves(moves).s;const legal=C.legal(s);const m=legal[i%legal.length];
      const r=await post(a,'/api/game/move',jar,{gameId:g.id,move:C.moveToStr(m)});assert.equal(r.status,200,JSON.stringify(r.json));
      moves=moves.concat(r.json.moves);assert.ok(!C.replayMoves(moves).err);if(r.json.over)break;
    }
  }finally{await a.close();}
});
test('Elo : formules, K dynamique, plafonds et transitions',()=>{
  const U=o=>Object.assign({elo:1000,games:50,wins:0,losses:0,draws:0,winStreak:0,lossStreak:0,passes:{simple:1}},o);
  assert.equal(E.kFactor(U({games:5})),40);assert.equal(E.kFactor(U()),32);assert.equal(E.kFactor(U({elo:2100})),24);assert.equal(E.kFactor(U({elo:2600})),16);
  let u=U({elo:800});let r=E.applyResult(u,'win',800);assert.equal(r.delta,16);assert.equal(u.elo,816);
  u=U({elo:800});r=E.applyResult(u,'loss',800);assert.equal(r.delta,-16);u=U({elo:800});assert.equal(E.applyResult(u,'draw',800).delta,0);
  u=U({elo:800});assert.ok(E.applyResult(u,'win',1200).delta>E.applyResult(U({elo:800}),'win',800).delta,'battre plus fort rapporte plus');
  u=U({elo:995});r=E.applyResult(u,'win',995);assert.equal(u.elo,1000);assert.equal(r.capped,true);
  u=U({elo:400,passes:{}});r=E.applyResult(u,'win',400);assert.equal(u.elo,400,'sans Pass : plafond 400');
  u=U({elo:400});r=E.applyResult(u,'loss',400);assert.equal(u.elo,400,'plancher 400');
  u=U({elo:1000,passes:{simple:1,max:1}});E.applyResult(u,'win',1000);assert.equal(u.elo,1016,'transition 1000 → au-delà avec Pass Max');
  u=U({elo:3590,passes:{simple:1,max:1,premium:1}});E.applyResult(u,'win',2300);assert.ok(u.elo<=3600);
  assert.equal(E.ceilingOf(U({passes:{premium:1}})),3600);assert.equal(E.ceilingOf(U({passes:{}})),400);
  assert.equal(E.tierOf(U({passes:{simple:1,premium:1}})),'premium');
  // adversaire dynamique, borné par la force du moteur
  assert.equal(E.opponentElo(U({elo:1000,winStreak:3})).nominal,1150);assert.equal(E.opponentElo(U({elo:1000,lossStreak:3})).nominal,850);
  assert.equal(E.opponentElo(U({elo:3000})).engine,cfg.ENGINE_MAX_ELO);
  // un Elo très au-dessus du moteur ne peut presque plus monter : gain faible, perte lourde
  const hi=U({elo:3000,passes:{premium:1}});assert.ok(E.applyResult(hi,'win',2300).delta<=2);
  assert.ok(E.applyResult(U({elo:3000,passes:{premium:1}}),'loss',2300).delta<=-14);
});

test('démarrages simultanés : le compteur ne peut pas être contourné',async()=>{
  const slow={pick:async(m)=>{await new Promise(r=>setTimeout(r,80));return m.length===0?'f2f3':null;},close:async()=>{}};
  const a=await boot({pool:slow});try{
    const jar=await user(a,'course');Object.values(db(a).users)[0].daily={day:new Date().toISOString().slice(0,10),used:4};
    const rs=await Promise.all([1,2,3,4].map(()=>post(a,'/api/game/start',jar,{side:'b',abandon:true})));
    const okc=rs.filter(r=>r.status===200).length;
    assert.equal(okc,1,'une seule partie acceptée sur 4 requêtes simultanées ; statuts : '+rs.map(r=>r.status));
    assert.equal((await call(a,'GET','/api/me',{jar})).json.me.daily.used,5);
  }finally{await a.close();}
});
test('échec du moteur : le compteur est remboursé, aucune partie fantôme',async()=>{
  const bad={pick:async()=>{throw new Error('boom');},close:async()=>{}};
  const a=await boot({pool:bad});try{
    const jar=await user(a,'panne');
    const r=await post(a,'/api/game/start',jar,{side:'b'});assert.equal(r.status,503);
    const me=(await call(a,'GET','/api/me',{jar})).json.me;assert.equal(me.daily.used,0);assert.equal(me.active,null);
  }finally{await a.close();}
});

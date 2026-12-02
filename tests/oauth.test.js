const test=require('node:test'),assert=require('node:assert/strict');
const http=require('http'),fs=require('fs'),os=require('os'),path=require('path');
const {createApp}=require('../server/app');
function req(port,method,p,o){o=o||{};return new Promise((ok,ko)=>{
  const body=o.body?JSON.stringify(o.body):undefined,h=Object.assign({},o.headers||{});if(body)h['Content-Type']='application/json';
  const r=http.request({host:'127.0.0.1',port,method,path:p,headers:h},res=>{const ch=[];res.on('data',d=>ch.push(d));res.on('end',()=>{const t=Buffer.concat(ch).toString();let j=null;try{j=JSON.parse(t)}catch(e){}ok({status:res.statusCode,headers:res.headers,json:j})})});
  r.on('error',ko);if(body)r.write(body);r.end();});}
const listen=s=>new Promise(r=>s.listen(0,'127.0.0.1',()=>r(s.address().port)));
async function setup(sub,verified){
  let seen={};
  const idp=http.createServer((q,res)=>{const ch=[];q.on('data',d=>ch.push(d));q.on('end',()=>{
    res.setHeader('Content-Type','application/json');
    if(q.url==='/token'){seen.token=new URLSearchParams(Buffer.concat(ch).toString());res.end(JSON.stringify({access_token:'AT'}));}
    else if(q.headers.authorization==='Bearer AT')res.end(JSON.stringify({sub:sub.v,email:'Jean.Dupont@gmail.com',email_verified:verified!==false}));
    else{res.statusCode=401;res.end('{}');}});});
  const ip=await listen(idp);
  const cfg={DATA_DIR:fs.mkdtempSync(path.join(os.tmpdir(),'vem-o-')),pool:{pick:async()=>null,close:async()=>{}},
    OAUTH:{google:{id:'cid',secret:'sec',auth:'http://idp.test/auth',token:'http://127.0.0.1:'+ip+'/token',info:'http://127.0.0.1:'+ip+'/info'},microsoft:{id:'',secret:''}}};
  const a=createApp(cfg);const port=await listen(a.server);
  return {a,port,idp,seen,close:async()=>{await a.close();idp.close();}};
}
async function login(port){
  const s=await req(port,'GET','/api/oauth/google/start');
  const loc=new URL(s.headers.location),state=loc.searchParams.get('state');
  return {s,loc,state,ck:'vem_os='+state};
}
test('OAuth : flux complet, création puis reconnexion sur le même compte',async()=>{
  const sub={v:'g-123'},E=await setup(sub);
  try{
    const cfg=await req(E.port,'GET','/api/config');assert.deepEqual(cfg.json.providers,['google']);
    const {s,loc,state,ck}=await login(E.port);
    assert.equal(s.status,302);assert.equal(loc.origin+loc.pathname,'http://idp.test/auth');
    assert.equal(loc.searchParams.get('code_challenge_method'),'S256');assert.equal(loc.searchParams.get('client_id'),'cid');
    assert.match(s.headers['set-cookie'][0]||s.headers['set-cookie'],/HttpOnly/);
    const cb=await req(E.port,'GET','/api/oauth/google/callback?code=abc&state='+state,{headers:{Cookie:ck}});
    assert.equal(cb.status,302);assert.equal(cb.headers.location,'/#oauth=ok');
    assert.ok(E.seen.token.get('code_verifier').length>=43);
    const sid=cb.headers['set-cookie'].find(c=>c.startsWith('vem_sid=')).split(';')[0];
    const me=await req(E.port,'GET','/api/me',{headers:{Cookie:sid}});
    assert.equal(me.status,200);assert.equal(me.json.me.username,'Jean.Dupont');assert.equal(me.json.me.provider,'google');assert.equal(me.json.me.elo,400);
    const pw=await req(E.port,'POST','/api/login',{body:{username:'Jean.Dupont',password:'nimportequoi'}});assert.equal(pw.status,401);
    const l2=await login(E.port);
    const cb2=await req(E.port,'GET','/api/oauth/google/callback?code=abc&state='+l2.state,{headers:{Cookie:l2.ck}});
    const sid2=cb2.headers['set-cookie'].find(c=>c.startsWith('vem_sid=')).split(';')[0];
    const me2=await req(E.port,'GET','/api/me',{headers:{Cookie:sid2}});assert.equal(me2.json.me.username,'Jean.Dupont');
    assert.equal(Object.keys(E.a.store.db.users).length,1);
    sub.v='g-999';const l3=await login(E.port);
    const cb3=await req(E.port,'GET','/api/oauth/google/callback?code=abc&state='+l3.state,{headers:{Cookie:l3.ck}});
    const sid3=cb3.headers['set-cookie'].find(c=>c.startsWith('vem_sid=')).split(';')[0];
    const me3=await req(E.port,'GET','/api/me',{headers:{Cookie:sid3}});assert.notEqual(me3.json.me.username,'Jean.Dupont');
  }finally{await E.close();}
});
test('OAuth : état falsifié, rejoué, sans cookie ou fournisseur inactif refusés',async()=>{
  const E=await setup({v:'x'});
  try{
    const {state,ck}=await login(E.port);
    const bad=await req(E.port,'GET','/api/oauth/google/callback?code=abc&state='+state,{});
    assert.equal(bad.headers.location,'/#oauth_err=etat_invalide');
    const l=await login(E.port);
    const wrong=await req(E.port,'GET','/api/oauth/google/callback?code=abc&state='+l.state,{headers:{Cookie:'vem_os=autre'}});
    assert.equal(wrong.headers.location,'/#oauth_err=etat_invalide');
    const l2=await login(E.port);
    const ok=await req(E.port,'GET','/api/oauth/google/callback?code=abc&state='+l2.state,{headers:{Cookie:l2.ck}});assert.equal(ok.headers.location,'/#oauth=ok');
    const replay=await req(E.port,'GET','/api/oauth/google/callback?code=abc&state='+l2.state,{headers:{Cookie:l2.ck}});assert.equal(replay.headers.location,'/#oauth_err=etat_invalide');
    const den=await req(E.port,'GET','/api/oauth/google/callback?error=access_denied',{});assert.equal(den.headers.location,'/#oauth_err=refuse');
    assert.equal((await req(E.port,'GET','/api/oauth/microsoft/start')).status,404);
  }finally{await E.close();}
});
test('OAuth : e-mail non vérifié refusé',async()=>{
  const E=await setup({v:'y'},false);
  try{const l=await login(E.port);const r=await req(E.port,'GET','/api/oauth/google/callback?code=a&state='+l.state,{headers:{Cookie:l.ck}});
    assert.equal(r.headers.location,'/#oauth_err=email_non_verifie');assert.equal(Object.keys(E.a.store.db.users).length,0);
  }finally{await E.close();}
});

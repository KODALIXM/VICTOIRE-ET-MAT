'use strict';
const http=require('http'),fs=require('fs'),path=require('path'),zlib=require('zlib'),crypto=require('crypto');
const cfg0=require('./config');
const C=require('../public/js/chess-core.js');
const {createStore}=require('./store');
const A=require('./auth');
const E=require('./elo');
const {createPool}=require('./engine-pool');

const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon','.txt':'text/plain; charset=utf-8'};
const CSP="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
class HttpError extends Error{constructor(code,error,extra){super(error);this.code=code;this.error=error;this.extra=extra||{};}}

function createApp(over){
  const cfg=Object.assign({},cfg0,over||{});
  const store=createStore(cfg.DATA_DIR),db=store.db;
  const pool=over&&over.pool?over.pool:createPool(cfg.ENGINE_THREADS,cfg.ENGINE_TIMEOUT_MS);
  const rlAuth=A.limiter(20,10*60*1000),rlFail=A.limiter(8,15*60*1000),rlApi=A.limiter(240,60*1000),rlCode=A.limiter(6,15*60*1000),rlReg=A.limiter(10,3600*1000);
  const busy=new Set();
  const gz=new Map();
  const nowDay=()=>(cfg.now?cfg.now():new Date()).toISOString().slice(0,10);
  const nowMs=()=>cfg.now?cfg.now().getTime():Date.now();

  /* ---------- utilitaires métier ---------- */
  function limitOf(u){return E.tierOf(u)==='none'?cfg.FREE_DAILY_GAMES:cfg.PASS_DAILY_GAMES;}
  function daily(u){
    if(!u.daily||u.daily.day!==nowDay())u.daily={day:nowDay(),used:0};
    const lim=limitOf(u);
    return {used:u.daily.used,limit:Number.isFinite(lim)?lim:null,remaining:Number.isFinite(lim)?Math.max(0,lim-u.daily.used):null};
  }
  function activeOf(u){const g=u.activeGame&&db.games[u.activeGame];return g&&g.status==='active'?g:null;}
  function me(u){
    const g=activeOf(u),tier=E.tierOf(u);
    return {username:u.username,email:u.email||null,provider:u.provider||null,elo:u.elo,ceiling:E.ceilingOf(u),tier,tierLabel:cfg.TIERS[tier].label,ranked:E.ceilingOf(u)>cfg.START_ELO,
      games:u.games,wins:u.wins,losses:u.losses,draws:u.draws,passes:Object.keys(u.passes||{}),daily:daily(u),
      active:g?{id:g.id,side:g.side,oppElo:g.oppNominal,moves:g.moves}:null};
  }
  function publicConfig(){return {tiers:cfg.TIERS,order:cfg.TIER_ORDER,currency:cfg.CURRENCY,freeDaily:cfg.FREE_DAILY_GAMES,startElo:cfg.START_ELO,engineMaxElo:cfg.ENGINE_MAX_ELO,purchaseInfo:cfg.PURCHASE_INFO,providers:Object.keys(cfg.OAUTH).filter(k=>cfg.OAUTH[k].id&&cfg.OAUTH[k].secret)};}
  function finalize(g,u,res,kind){
    const r=E.applyResult(u,res,g.oppEngine);
    g.status='done';g.res=res;g.kind=kind;g.end=nowMs();g.elo={before:r.before,after:r.after,delta:r.delta};
    u.activeGame=null;(u.hist=u.hist||[]).unshift(g.id);
    while(u.hist.length>100){const old=u.hist.pop();delete db.games[old];}
    store.save();
    return {kind,res,before:r.before,after:r.after,delta:r.delta,ceiling:r.ceiling,capped:r.capped,ranked:r.ceiling>cfg.START_ELO};
  }
  function expireIdle(u){
    const g=activeOf(u);
    if(g&&nowMs()-(g.last||g.start)>cfg.GAME_IDLE_MS)finalize(g,u,'loss','abandon');
  }
  function outcome(end,side){
    if(end.kind==='mate')return {res:end.winner===side?'win':'loss',kind:'mate'};
    return {res:'draw',kind:end.kind};
  }

  /* ---------- HTTP ---------- */
  function ip(req){return cfg.TRUST_PROXY?String(req.headers['x-forwarded-for']||'').split(',')[0].trim()||req.socket.remoteAddress:req.socket.remoteAddress;}
  function cookies(req){const o={};for(const p of String(req.headers.cookie||'').split(';')){const i=p.indexOf('=');if(i>0)o[p.slice(0,i).trim()]=p.slice(i+1).trim();}return o;}
  function secureReq(req){return cfg.SECURE_COOKIE||(cfg.TRUST_PROXY&&req.headers['x-forwarded-proto']==='https');}
  function baseHeaders(res){
    res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',CSP);
    res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy','same-origin');
  }
  function send(res,code,obj,headers){
    const body=JSON.stringify(obj);
    res.writeHead(code,Object.assign({'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Content-Length':Buffer.byteLength(body)},headers||{}));
    res.end(body);
  }
  function readBody(req){
    return new Promise((ok,ko)=>{
      const ct=String(req.headers['content-type']||'');
      if(!/^application\/json/i.test(ct))return ko(new HttpError(415,'json_requis'));
      let n=0;const ch=[];
      req.on('data',c=>{n+=c.length;if(n>4096){if(n-c.length<=4096)ko(new HttpError(413,'trop_gros'));ch.length=0;}else ch.push(c);});
      req.on('end',()=>{try{const o=JSON.parse(Buffer.concat(ch).toString('utf8')||'{}');ok(o&&typeof o==='object'&&!Array.isArray(o)?o:{});}catch(e){ko(new HttpError(400,'json_invalide'));}});
      req.on('error',()=>ko(new HttpError(400,'requete')));
    });
  }
  function checkOrigin(req){
    const o=req.headers.origin;if(!o)return;
    let h;try{h=new URL(o).host;}catch(e){throw new HttpError(403,'origine');}
    if(h!==req.headers.host)throw new HttpError(403,'origine');
  }
  function authUser(req){
    const u=A.sessionUser(db,cookies(req).vem_sid);
    if(!u)throw new HttpError(401,'non_connecte');
    if(!rlApi.hit('u'+u.id))throw new HttpError(429,'trop_de_requetes');
    return u;
  }
  const setCookie=(req,tok,maxAge)=>'vem_sid='+tok+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+maxAge+(secureReq(req)?'; Secure':'');

  const routes={};
  routes['GET /api/health']=async()=>({body:{ok:true,time:nowMs()}});
  routes['GET /api/config']=async()=>({body:publicConfig()});
  routes['POST /api/register']=async(req)=>{
    if(!rlReg.hit(ip(req)))throw new HttpError(429,'trop_de_requetes');
    const b=await readBody(req);
    const name=String(b.username||'').trim(),pw=String(b.password||'');
    if(!A.USER_RE.test(name))throw new HttpError(400,'pseudo_invalide');
    if(pw.length<8||pw.length>128)throw new HttpError(400,'mot_de_passe_invalide');
    const key=name.toLowerCase();
    if(db.names[key])throw new HttpError(409,'pseudo_pris');
    const id=crypto.randomBytes(8).toString('hex'),h=await A.hashPassword(pw);
    if(db.names[key])throw new HttpError(409,'pseudo_pris');
    const u={id,username:name,pw:h,created:nowMs(),elo:cfg.START_ELO,games:0,wins:0,losses:0,draws:0,winStreak:0,lossStreak:0,passes:{},daily:{day:nowDay(),used:0},activeGame:null,hist:[]};
    db.users[id]=u;db.names[key]=id;
    const tok=A.newSession(db,id);store.save();
    return {body:{me:me(u)},cookie:setCookie(req,tok,Math.floor(cfg.SESSION_MS/1000))};
  };
  routes['POST /api/login']=async(req)=>{
    const addr=ip(req);if(!rlAuth.hit(addr))throw new HttpError(429,'trop_de_requetes');
    const b=await readBody(req);
    const name=String(b.username||'').trim().toLowerCase(),pw=String(b.password||'').slice(0,128);
    if(rlFail.count('n'+name)>=8)throw new HttpError(429,'compte_verrouille_temporairement');
    const u=db.users[db.names[name]];
    const ok=u&&u.pw?await A.verifyPassword(pw,u.pw):(await A.verifyPassword(pw,{salt:'00'.repeat(16),hash:'00'.repeat(64)}),false);
    if(!ok){rlFail.hit('n'+name);throw new HttpError(401,'identifiants_invalides');}
    rlFail.reset('n'+name);
    const tok=A.newSession(db,u.id);expireIdle(u);store.save();
    return {body:{me:me(u)},cookie:setCookie(req,tok,Math.floor(cfg.SESSION_MS/1000))};
  };
  routes['POST /api/logout']=async(req)=>{A.dropSession(db,cookies(req).vem_sid);store.save();return {body:{ok:true},cookie:setCookie(req,'',0)};};
  routes['GET /api/me']=async(req)=>{const u=authUser(req);expireIdle(u);return {body:{me:me(u)}};};
  routes['POST /api/redeem']=async(req)=>{
    const u=authUser(req);const b=await readBody(req);
    if(!rlCode.hit('c'+u.id))throw new HttpError(429,'trop_d_essais');
    const code=String(b.code||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
    if(code.length<12||code.length>32)throw new HttpError(400,'code_invalide');
    const k=A.sha(code),c=db.codes[k];
    if(!c)throw new HttpError(404,'code_inconnu');
    if(c.usedBy)throw new HttpError(409,'code_deja_utilise');
    if(u.passes[c.tier])throw new HttpError(409,'pass_deja_actif');
    c.usedBy=u.id;c.usedAt=nowMs();u.passes[c.tier]=nowMs();
    store.save();
    return {body:{me:me(u),unlocked:c.tier}};
  };
  routes['POST /api/game/start']=async(req)=>{
    const u=authUser(req);const b=await readBody(req);
    const side=b.side==='b'?'b':b.side==='w'?'w':null;if(!side)throw new HttpError(400,'camp_invalide');
    expireIdle(u);
    let ab=null;
    const cur=activeOf(u);
    if(cur){
      if(!b.abandon)throw new HttpError(409,'partie_en_cours',{me:me(u)});
      if(busy.has(cur.id))throw new HttpError(409,'occupe');
      ab=finalize(cur,u,'loss','abandon');
    }
    const d=daily(u);
    if(d.remaining!==null&&d.remaining<=0)throw new HttpError(403,'limite_quotidienne',{me:me(u)});
    const opp=E.opponentElo(u);
    const g={id:crypto.randomBytes(8).toString('hex'),uid:u.id,side,oppNominal:opp.nominal,oppEngine:opp.engine,eloStart:u.elo,moves:[],status:'active',start:nowMs(),last:nowMs()};
    /* Réservation AVANT tout await : deux démarrages simultanés ne peuvent pas contourner le compteur */
    u.daily.used++;db.games[g.id]=g;u.activeGame=g.id;
    busy.add(g.id);
    try{
      if(side==='b'){const mv=await pool.pick([],g.oppEngine);if(!mv||!C.moveFromStr(C.newState(),mv))throw new HttpError(503,'moteur_indisponible');g.moves.push(mv);}
    }catch(e){
      u.daily.used--;delete db.games[g.id];u.activeGame=null;
      throw e instanceof HttpError?e:new HttpError(503,'moteur_indisponible');
    }finally{busy.delete(g.id);}
    store.save();
    return {body:{game:{id:g.id,side,oppElo:g.oppNominal,moves:g.moves},me:me(u),abandoned:ab}};
  };
  routes['POST /api/game/move']=async(req)=>{
    const u=authUser(req);const b=await readBody(req);
    const g=db.games[String(b.gameId||'')];
    if(!g||g.uid!==u.id)throw new HttpError(404,'partie_introuvable');
    if(g.status!=='active')throw new HttpError(409,'partie_terminee');
    if(busy.has(g.id))throw new HttpError(409,'occupe');
    busy.add(g.id);
    try{
      const r=C.replayMoves(g.moves);if(r.err)throw new HttpError(500,'partie_corrompue');
      if(r.s.turn!==g.side)throw new HttpError(409,'pas_ton_tour');
      const m=C.moveFromStr(r.s,b.move);if(!m)throw new HttpError(400,'coup_illegal');
      const out=[],mv1=C.moveToStr(m);g.moves.push(mv1);out.push(mv1);
      let s=C.apply(r.s,m);const keys=r.keys.concat([C.posKey(s)]);
      let end=C.endCheck(s,keys);
      if(!end&&g.moves.length>=600)end={kind:'max'};
      if(!end){
        let mv2;
        try{mv2=await pool.pick(g.moves,g.oppEngine);}catch(e){g.moves.pop();throw new HttpError(503,'moteur_indisponible');}
        const m2=C.moveFromStr(s,mv2);if(!m2){g.moves.pop();throw new HttpError(503,'moteur_indisponible');}
        g.moves.push(mv2);out.push(mv2);s=C.apply(s,m2);keys.push(C.posKey(s));
        end=C.endCheck(s,keys);
      }
      g.last=nowMs();
      let over=null;
      if(end){const o=outcome(end,g.side);over=finalize(g,u,o.res,o.kind);}
      else store.save();
      return {body:{moves:out,over,me:me(u)}};
    }finally{busy.delete(g.id);}
  };
  routes['POST /api/game/resign']=async(req)=>{
    const u=authUser(req);const b=await readBody(req);
    const g=db.games[String(b.gameId||'')];
    if(!g||g.uid!==u.id)throw new HttpError(404,'partie_introuvable');
    if(g.status!=='active')throw new HttpError(409,'partie_terminee');
    if(busy.has(g.id))throw new HttpError(409,'occupe');
    const over=finalize(g,u,'loss','resign');
    return {body:{over,me:me(u)}};
  };
  routes['GET /api/history']=async(req)=>{
    const u=authUser(req);
    const list=(u.hist||[]).map(id=>db.games[id]).filter(Boolean).map(g=>({id:g.id,ts:g.end||g.start,side:g.side,res:g.res,kind:g.kind,oppElo:g.oppNominal,before:g.elo.before,after:g.elo.after,delta:g.elo.delta,moves:g.moves}));
    return {body:{games:list}};
  };
  /* ----- administration (désactivée sans ADMIN_TOKEN) ----- */
  function admin(req){
    if(!cfg.ADMIN_TOKEN||cfg.ADMIN_TOKEN.length<16)throw new HttpError(404,'introuvable');
    const h=String(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
    const a=Buffer.from(A.sha(h)),b=Buffer.from(A.sha(cfg.ADMIN_TOKEN));
    if(!rlAuth.hit('adm'+ip(req))||!crypto.timingSafeEqual(a,b))throw new HttpError(403,'interdit');
  }
  routes['POST /api/admin/mint']=async(req)=>{
    admin(req);const b=await readBody(req);
    if(!cfg.TIER_ORDER.includes(b.tier))throw new HttpError(400,'palier_invalide');
    const n=Math.max(1,Math.min(200,+b.count||1)),codes=[];
    for(let i=0;i<n;i++){
      const raw=crypto.randomBytes(10).toString('hex').toUpperCase().slice(0,16);
      db.codes[A.sha(raw)]={tier:b.tier,created:nowMs(),usedBy:null};
      codes.push(raw.match(/.{4}/g).join('-'));
    }
    store.save();return {body:{tier:b.tier,codes}};
  };
  routes['POST /api/admin/grant']=async(req)=>{
    admin(req);const b=await readBody(req);
    const u=db.users[db.names[String(b.username||'').toLowerCase()]];
    if(!u)throw new HttpError(404,'utilisateur_inconnu');
    if(!cfg.TIER_ORDER.includes(b.tier))throw new HttpError(400,'palier_invalide');
    u.passes[b.tier]=nowMs();store.save();return {body:{me:me(u)}};
  };
  routes['GET /api/admin/stats']=async(req)=>{
    admin(req);
    const users=Object.values(db.users);
    return {body:{users:users.length,passes:cfg.TIER_ORDER.reduce((o,t)=>(o[t]=users.filter(u=>u.passes[t]).length,o),{}),
      codesUnused:Object.values(db.codes).filter(c=>!c.usedBy).length,gamesActive:Object.values(db.games).filter(g=>g.status==='active').length}};
  };


  /* ---------- connexion Google / Microsoft (OAuth 2.0 code + PKCE + state) ---------- */
  const oStates=new Map();           // state -> {verifier,provider,exp}
  const rlOauth=A.limiter(30,10*60*1000);
  const b64u=b=>Buffer.from(b).toString('base64url');
  function baseUrl(req){return cfg.PUBLIC_URL||((secureReq(req)?'https':'http')+'://'+req.headers.host);}
  function provOf(req){
    const m=/^\/api\/oauth\/(google|microsoft)\/(start|callback)$/.exec(new URL(req.url,'http://x').pathname);
    const p=m&&cfg.OAUTH[m[1]];
    if(!p||!p.id||!p.secret)throw new HttpError(404,'fournisseur_inactif');
    return {name:m[1],p};
  }
  const oauthRoute=h=>async req=>{if(!rlOauth.hit(ip(req)))throw new HttpError(429,'trop_de_requetes');return h(req);};
  function uniqueName(base){
    let n=String(base||'joueur').replace(/[^A-Za-z0-9_.-]/g,'').slice(0,14);if(n.length<3)n='joueur';
    for(let i=0;i<50;i++){const c=i?n+Math.floor(Math.random()*9000+1000):n;if(!db.names[c.toLowerCase()])return c;}
    return 'joueur'+crypto.randomBytes(4).toString('hex');
  }
  for(const name of ['google','microsoft']){
    routes['GET /api/oauth/'+name+'/start']=oauthRoute(async req=>{
      const {p}=provOf(req);
      for(const [k,v] of oStates)if(v.exp<nowMs())oStates.delete(k);
      if(oStates.size>500)throw new HttpError(429,'trop_de_requetes');
      const state=crypto.randomBytes(24).toString('hex'),verifier=crypto.randomBytes(32).toString('base64url');
      oStates.set(state,{verifier,provider:name,exp:nowMs()+10*60*1000});
      const q=new URLSearchParams({client_id:p.id,redirect_uri:baseUrl(req)+'/api/oauth/'+name+'/callback',response_type:'code',scope:'openid email profile',state,
        code_challenge:b64u(crypto.createHash('sha256').update(verifier).digest()),code_challenge_method:'S256'});
      if(name==='google')q.set('prompt','select_account');
      return {redirect:p.auth+'?'+q,cookie:'vem_os='+state+'; HttpOnly; SameSite=Lax; Path=/api/oauth; Max-Age=600'+(secureReq(req)?'; Secure':'')};
    });
    routes['GET /api/oauth/'+name+'/callback']=oauthRoute(async req=>{
      const {p}=provOf(req),q=new URL(req.url,'http://x').searchParams;
      const state=String(q.get('state')||''),st=oStates.get(state);
      oStates.delete(state);
      const clr='vem_os=; HttpOnly; SameSite=Lax; Path=/api/oauth; Max-Age=0';
      if(q.get('error'))return {redirect:'/#oauth_err=refuse',cookie:clr};
      if(!st||st.provider!==name||st.exp<nowMs()||cookies(req).vem_os!==state||!q.get('code'))return {redirect:'/#oauth_err=etat_invalide',cookie:clr};
      try{
        const tr=await fetch(p.token,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},signal:AbortSignal.timeout(8000),
          body:new URLSearchParams({grant_type:'authorization_code',code:q.get('code'),redirect_uri:baseUrl(req)+'/api/oauth/'+name+'/callback',client_id:p.id,client_secret:p.secret,code_verifier:st.verifier})});
        const t=await tr.json();if(!tr.ok||!t.access_token)throw new Error('token');
        const ir=await fetch(p.info,{headers:{Authorization:'Bearer '+t.access_token},signal:AbortSignal.timeout(8000)});
        const info=await ir.json();if(!ir.ok||!info.sub)throw new Error('info');
        if(info.email_verified===false)return {redirect:'/#oauth_err=email_non_verifie',cookie:clr};
        db.oauth=db.oauth||{};
        const key=name+':'+info.sub;let uid=db.oauth[key],u=uid&&db.users[uid];
        if(!u){
          const email=typeof info.email==='string'?info.email.slice(0,120):null;
          const uname=uniqueName(email?email.split('@')[0]:info.given_name||info.name);
          uid=crypto.randomBytes(8).toString('hex');
          u={id:uid,username:uname,pw:null,email,provider:name,created:nowMs(),elo:cfg.START_ELO,games:0,wins:0,losses:0,draws:0,winStreak:0,lossStreak:0,passes:{},daily:{day:nowDay(),used:0},activeGame:null,hist:[]};
          db.users[uid]=u;db.names[uname.toLowerCase()]=uid;db.oauth[key]=uid;
        }
        const tok=A.newSession(db,uid);expireIdle(u);store.save();
        return {redirect:'/#oauth=ok',cookie:[setCookie(req,tok,Math.floor(cfg.SESSION_MS/1000)),clr]};
      }catch(e){return {redirect:'/#oauth_err=echec',cookie:clr};}
    });
  }

  /* ---------- statique ---------- */
  function buildHash(){
    const h=crypto.createHash('sha256');
    (function walk(d){for(const n of fs.readdirSync(d).sort()){const f=path.join(d,n),st=fs.statSync(f);if(st.isDirectory())walk(f);else if(n!=='sw.js'){h.update(path.relative(cfg.PUBLIC_DIR,f));h.update(fs.readFileSync(f));}}})(cfg.PUBLIC_DIR);
    return h.digest('hex').slice(0,12);
  }
  function serveSW(req,res){
    fs.readFile(path.join(cfg.PUBLIC_DIR,'sw.js'),'utf8',(e,t)=>{
      if(e){res.writeHead(404);return res.end();}
      const body=t.replace("'__BUILD__'","'"+buildHash()+"'");
      res.writeHead(200,{'Content-Type':MIME['.js'],'Cache-Control':'no-cache','Service-Worker-Allowed':'/'});res.end(body);
    });
  }
  function serveStatic(req,res){
    if(new URL(req.url,'http://x').pathname==='/sw.js')return serveSW(req,res);
    let p;try{p=decodeURIComponent(new URL(req.url,'http://x').pathname);}catch(e){res.writeHead(400);return res.end();}
    if(p.includes('\0')){res.writeHead(400);return res.end();}
    if(p==='/')p='/index.html';
    const full=path.normalize(path.join(cfg.PUBLIC_DIR,p));
    if(full!==cfg.PUBLIC_DIR&&!full.startsWith(cfg.PUBLIC_DIR+path.sep)){res.writeHead(403);return res.end();}
    fs.stat(full,(err,st)=>{
      if(err||!st.isFile()){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});return res.end('Introuvable');}
      const ext=path.extname(full).toLowerCase(),type=MIME[ext]||'application/octet-stream';
      const etag='"'+st.size.toString(16)+'-'+Math.floor(st.mtimeMs).toString(16)+'"';
      const h={'Content-Type':type,'ETag':etag,'Cache-Control':(ext==='.png'||ext==='.ico')?'public, max-age=86400':'no-cache'};
      if(req.headers['if-none-match']===etag){res.writeHead(304,h);return res.end();}
      if(req.method==='HEAD'){res.writeHead(200,h);return res.end();}
      fs.readFile(full,(e,buf)=>{
        if(e){res.writeHead(500);return res.end();}
        const text=/^(text|application\/(json|manifest|javascript))|svg/.test(type)||ext==='.webmanifest';
        if(text&&buf.length>1024&&/\bgzip\b/.test(String(req.headers['accept-encoding']||''))){
          let c=gz.get(full);if(!c||c.etag!==etag){c={etag,buf:zlib.gzipSync(buf,{level:9})};gz.set(full,c);}
          h['Content-Encoding']='gzip';h['Vary']='Accept-Encoding';h['Content-Length']=c.buf.length;res.writeHead(200,h);return res.end(c.buf);
        }
        h['Content-Length']=buf.length;res.writeHead(200,h);res.end(buf);
      });
    });
  }

  const server=http.createServer(async(req,res)=>{
    baseHeaders(res);
    try{
      const url=new URL(req.url,'http://x'),key=req.method+' '+url.pathname;
      if(url.pathname.startsWith('/api/')){
        const h=routes[key];
        if(!h)throw new HttpError((Object.keys(routes).some(k=>k.endsWith(' '+url.pathname))?405:404),'introuvable');
        if(req.method==='POST')checkOrigin(req);
        const r=await h(req);
        if(r.redirect){const hd={Location:r.redirect,'Cache-Control':'no-store'};if(r.cookie)hd['Set-Cookie']=r.cookie;res.writeHead(302,hd);return res.end();}
        return send(res,200,r.body,r.cookie?{'Set-Cookie':r.cookie}:null);
      }
      if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{Allow:'GET, HEAD'});return res.end();}
      serveStatic(req,res);
    }catch(e){
      if(e instanceof HttpError){if(e.code===413)res.setHeader('Connection','close');return send(res,e.code,Object.assign({error:e.error},e.extra));}
      console.error('[erreur]',e&&e.stack||e);
      send(res,500,{error:'erreur_serveur'});
    }
  });
  server.requestTimeout=15000;server.headersTimeout=10000;
  const purge=setInterval(()=>{A.purgeSessions(db);store.save();},3600*1000);purge.unref();
  return {server,store,pool,cfg,close:async()=>{clearInterval(purge);await new Promise(r=>server.close(r));await pool.close();store.close();}};
}
module.exports={createApp};

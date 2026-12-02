/* ===== Interface ===== */
const $=s=>document.querySelector(s);
const reduce=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
const SCREENS=['logo','clan','game','hist','acc','set'];
const LEVELS=['Facile','Moyen','Fort'];
const LEVEL_ELO=[700,1300,2300];
const KEY='vem_hist_v1',CUR_KEY='vem_cur_v1',APP_VERSION='1.0.0';
const OPEN={plan:true,tact:true,thr:true,strat:true};
let SRV='unknown',G=null,level=1,manual=true,kind='practice',mem=[],logoTimer=null,histTimer=null,HC=[],ME=null,CFG=null,HSRC='practice',HDATA=[],CUR_SCREEN='logo',PEND_SIDE='w';

function okRec(r){
  if(!r||typeof r!=='object'||!Array.isArray(r.moves)||r.moves.length>700||!Array.isArray(r.txt))return false;
  if(r.res!=='win'&&r.res!=='draw'&&r.res!=='loss')return false;
  if(typeof r.ts!=='number'||typeof r.id!=='number')return false;
  return r.moves.every(m=>m&&Number.isInteger(m.f)&&Number.isInteger(m.t)&&m.f>=0&&m.f<64&&m.t>=0&&m.t<64);
}
function loadH(){try{const v=JSON.parse(localStorage.getItem(KEY)||'[]');if(Array.isArray(v))return v.filter(okRec).slice(0,100);}catch(e){}return mem.slice();}
function saveH(a){mem=a;try{localStorage.setItem(KEY,JSON.stringify(a));return true;}catch(e){return false;}}
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let toastT=null;
function toast(msg,ms){const t=$('#toast');t.textContent=msg;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>{t.hidden=true;},ms||3800);}
const ERR={refuse:'Connexion annulée.',etat_invalide:'Connexion expirée : réessaie.',email_non_verifie:'Adresse e-mail non vérifiée chez le fournisseur.',echec:'Connexion impossible pour le moment. Réessaie ou utilise un pseudo.',non_connecte:'Session expirée : reconnecte-toi.',identifiants_invalides:'Pseudo ou mot de passe incorrect.',compte_verrouille_temporairement:'Trop d\'essais. Réessaie dans 15 minutes.',
  trop_de_requetes:'Trop de requêtes. Patiente un instant.',pseudo_invalide:'Pseudo : 3 à 20 caractères (lettres, chiffres, _ . -).',mot_de_passe_invalide:'Mot de passe : 8 caractères minimum.',
  pseudo_pris:'Ce pseudo est déjà pris.',code_invalide:'Code invalide.',code_inconnu:'Code inconnu.',code_deja_utilise:'Ce code a déjà été utilisé.',pass_deja_actif:'Ce Pass est déjà actif sur ton compte.',
  trop_d_essais:'Trop d\'essais. Réessaie plus tard.',limite_quotidienne:'Limite de parties gratuites atteinte pour aujourd\'hui.',coup_illegal:'Coup refusé par le serveur.',
  moteur_indisponible:'Le moteur adverse est indisponible. Réessaie.',reseau:'Connexion impossible. Vérifie ton réseau.',serveur_absent:'Serveur non connecté : comptes, Pass et parties classées indisponibles ici (l\'entraînement fonctionne).',partie_terminee:'Cette partie est terminée.',occupe:'Une action est déjà en cours.'};
const errMsg=e=>ERR[e&&e.error]||'Erreur inattendue. Réessaie.';
const Net={
  async req(method,url,body){
    let r;
    try{r=await fetch(url,{method,headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,credentials:'same-origin'});}
    catch(e){throw {error:'reseau'};}
    let j=null;try{j=await r.json();}catch(e){}
    if(!r.ok)throw Object.assign({status:r.status},j||{error:r.status===404?'serveur_absent':'erreur_serveur'});
    return j;
  },
  get(u){return this.req('GET',u);},
  post(u,b){return this.req('POST',u,b||{});}
};
const fcfa=n=>n.toLocaleString('fr-FR')+' FCFA';
const chip=(t,k)=>'<span class="chip'+(k?' gold':'')+'">'+t+'</span>';
const tagHTML=tags=>tags.slice(0,4).map(t=>chip(t,KEYT.includes(t))).join('');

function gated(){return SRV!=='absent'&&!ME;}
function show(name,mode){
  if(name!=='logo'&&name!=='acc'&&gated()){name='acc';mode='replace';}
  for(const id of SCREENS)$('#s-'+id).hidden=id!==name;
  $('#nav').hidden=name==='logo'||gated();
  const cur=n=>(n?'page':'false');
  $('#t-play').setAttribute('aria-current',cur(name==='clan'||name==='game'));
  $('#t-hist').setAttribute('aria-current',cur(name==='hist'));
  $('#t-acc').setAttribute('aria-current',cur(name==='acc'));
  $('#t-set').setAttribute('aria-current',cur(name==='set'));
  if(name==='hist')renderHist();else stopHist();
  if(name==='game')render();
  if(name==='clan')renderClan();
  if(name==='acc')renderAcc();
  if(name==='set')renderSet();
  window.scrollTo(0,0);
  if(name!=='logo'&&mode!=='none'&&CUR_SCREEN!==name){
    try{if(CUR_SCREEN==='logo'||mode==='replace')history.replaceState({s:name},'');else history.pushState({s:name},'');}catch(e){}
  }
  CUR_SCREEN=name;
}
function endLogo(){clearTimeout(logoTimer);show(G?'game':'clan');}

/* ----- Partie ----- */
function mkGame(user,lv,man){
  const s=newState();
  return {s,user,level:lv,manual:man,moves:[],fiche:[],keys:[posKey(s)],hh:[hashOf(s)],st:{mv:0,wk:0},snaps:[],over:null,sel:-1,leg:legal(s),coach:null,
    lastOpp:null,lastMv:null,oppInfo:null,busy:false,weak:null,showHint:true,saved:false,eval:0,thr:[],pending:null,ranked:null,srvReply:null,srvOver:null,finalAt:0,sending:false};
}
function startGame(user){
  clearCur();
  G=mkGame(user,level,manual);
  G.thr=computeThr();
  show('game');
  if(G.s.turn===G.user)coachThink();
  else if(G.manual)render();
  else oppTurn();
}
/* Rejoue une liste de coups (chaînes e2e4) dans la partie g : reprise de partie classée ou d'entraînement */
function loadMoves(g,list){
  let s=newState();g.snaps=[];g.keys=[posKey(s)];g.hh=[hashOf(s)];g.moves=[];g.fiche=[];g.st={mv:0,wk:0};g.lastMv=null;g.lastOpp=null;g.oppInfo=null;
  for(const str of list){
    const m=moveFromStr(s,str);if(!m)break;
    const txt=moveText(s,m),me=s.turn,mine=me===g.user;
    if(mine||g.manual)g.snaps.push({s,turn:me,moves:g.moves.length,fiche:g.fiche.length,keys:g.keys.length,hh:g.hh.length,st:{mv:g.st.mv,wk:g.st.wk},coach:null,lastOpp:g.lastOpp,lastMv:g.lastMv,oppInfo:g.oppInfo,eval:0,weak:null});
    g.moves.push(plain(m,txt,me));g.lastMv={f:m.f,t:m.t};
    if(mine){g.st.mv++;g.lastOpp=null;}
    else{g.fiche.push({txt,why:describe(s,m),tags:tactics(s,m,false),c:me,n:g.moves.length});g.lastOpp={f:m.f,t:m.t};g.oppInfo={txt,why:describe(s,m),tags:tactics(s,m,false)};}
    s=apply(s,m);g.keys.push(posKey(s));g.hh.push(hashOf(s));
  }
  g.s=s;g.leg=legal(s);
}
function saveCur(){
  if(!G||G.ranked||G.over||!G.moves.length){clearCur();return;}
  try{localStorage.setItem(CUR_KEY,JSON.stringify({u:G.user,l:G.level,m:G.manual,mv:G.moves.map(moveToStr)}));}catch(e){}
}
function clearCur(){try{localStorage.removeItem(CUR_KEY);}catch(e){}}
function readCur(){
  try{
    const o=JSON.parse(localStorage.getItem(CUR_KEY)||'null');
    if(o&&(o.u==='w'||o.u==='b')&&Array.isArray(o.mv)&&o.mv.length&&o.mv.length<700&&o.mv.every(x=>typeof x==='string')){
      const r=replayMoves(o.mv);if(!r.err&&!endCheck(r.s,r.keys))return o;
    }
  }catch(e){}
  return null;
}
function resumePractice(o){
  G=mkGame(o.u,o.l===0||o.l===1||o.l===2?o.l:1,!!o.m);
  loadMoves(G,o.mv);G.thr=computeThr();
  show('game');
  if(G.s.turn===G.user)coachThink();
  else if(G.manual)render();
  else oppTurn();
}
function beginRanked(game){
  G=mkGame(game.side,1,false);G.ranked={id:game.id,oppElo:game.oppElo};
  loadMoves(G,game.moves);G.thr=computeThr();
  show('game');
  if(G.s.turn===G.user)coachThink();else render();
}
async function startRanked(side,abandon){
  if(!ME){toast('Connecte-toi pour jouer une partie classée.');show('acc');return;}
  PEND_SIDE=side;
  try{
    const r=await Net.post('api/game/start',{side,abandon:!!abandon});
    ME=r.me;beginRanked(r.game);
  }catch(e){
    if(e.me)ME=e.me;
    if(e.error==='partie_en_cours'){
      box('<h3>Partie classée en cours</h3><p class="muted">Tu as déjà une partie classée ouverte. Tu peux la reprendre, ou l\'abandonner (elle compte comme une défaite).</p><div class="btns"><button type="button" class="btn pri" data-a="rk-resume">Reprendre la partie</button><button type="button" class="btn" data-a="rk-abandon">Abandonner et recommencer</button><button type="button" class="btn" data-a="close">Annuler</button></div>');
      return;
    }
    if(e.error==='limite_quotidienne'){
      box('<h3>Parties gratuites épuisées</h3><p class="muted">Tu as joué tes '+(CFG?CFG.freeDaily:5)+' parties gratuites du jour. Le compteur repart à zéro à minuit (heure d\'Abidjan). Avec un Pass, les parties sont illimitées.</p><div class="btns"><button type="button" class="btn pri" data-a="gopass">Voir les Pass</button><button type="button" class="btn" data-a="close">Fermer</button></div>');
      return;
    }
    if(e.error==='non_connecte'){ME=null;show('acc');}
    toast(errMsg(e));
  }
}
function pickSide(side){
  if(kind==='ranked')startRanked(side,false);else startGame(side);
}
function plain(m,txt,c){return {f:m.f,t:m.t,pc:m.pc,ep:m.ep,cs:m.cs,dbl:m.dbl,txt,c};}
function computeThr(){
  const g=G,s=g.s;if(g.over)return[];
  const opp=other(g.user);
  if(s.turn===opp)return opportunities(s);
  if(inCheck(s))return[];
  return opportunities({b:s.b,turn:opp,cast:s.cast,ep:-1,half:0,full:s.full});
}
function quickEval(){
  const g=G,s=g.s;
  if(!g.leg.length)return Promise.resolve(inCheck(s)?(s.turn===g.user?-99999:99999):0);
  return Eng.call('think',{s,ms:70,d:8,hist:g.hh.slice(0,-1)}).then(r=>r?(s.turn===g.user?r.score:-r.score):null);
}

/* ----- Coach (moteur v2) ----- */
function coachBuild(r,s){
  const best=r.best;
  return {best,sc:r.score,text:moveText(s,best),why:describe(s,best),a:analyze(s,G.user),tags:tactics(s,best,true),opps:opportunities(s),
    mate:r.mate,mated:r.mated,line:r.line,lineTxt:lineText(s,r.line),deep:false,depth:r.depth,note:''};
}
function coachThink(){
  const g=G;g.busy=true;g.coach=null;render();
  const s=g.s,key=posKey(s);
  Eng.call('think',{s,ms:650,d:16,hist:g.hh.slice(0,-1)}).then(r=>{
    if(g!==G||g.over||posKey(g.s)!==key)return;
    if(!r){g.busy=false;render();return;}
    g.coach=coachBuild(r,s);g.eval=r.score;g.busy=false;render();
    refine(g.coach,key);
  });
}
function refine(co,key){
  const g=G,s=g.s;
  Eng.call('think',{s,ms:2500,d:28,hist:g.hh.slice(0,-1)}).then(r=>{
    if(g!==G||g.over||g.coach!==co||posKey(g.s)!==key)return;
    if(r&&r.depth>=co.depth){
      const changed=r.best.f!==co.best.f||r.best.t!==co.best.t||r.best.pc!==co.best.pc;
      co.best=r.best;co.sc=r.score;co.mate=r.mate;co.mated=r.mated;co.line=r.line;co.lineTxt=lineText(s,r.line);co.depth=r.depth;
      co.text=moveText(s,r.best);co.why=describe(s,r.best);co.tags=tactics(s,r.best,true);
      if(changed)co.note='Le coach a affiné son conseil après un calcul plus profond.';
      g.eval=r.score;
    }
    co.deep=true;render();
  });
}

/* ----- Adversaire ordinateur ----- */
function pickOpp(){return Eng.call('cpu',{s:G.s,elo:LEVEL_ELO[G.level],hist:G.hh.slice(0,-1)});}
function oppTurn(){
  const g=G;g.busy=true;render();
  if(g.ranked){
    const mv=g.srvReply;g.srvReply=null;
    setTimeout(()=>{
      if(g!==G)return;
      const m=mv?moveFromStr(g.s,mv):null;g.busy=false;
      if(m)playMove(m);
      else{toast('Désynchronisation avec le serveur : partie rechargée.');Net.get('api/me').then(r=>{ME=r.me;if(ME.active)beginRanked({id:ME.active.id,side:ME.active.side,oppElo:ME.active.oppElo,moves:ME.active.moves});});}
    },450);
    return;
  }
  const s=g.s,key=posKey(s),t0=Date.now();
  pickOpp().then(m=>{
    setTimeout(()=>{
      if(g!==G||g.over||posKey(g.s)!==key)return;
      g.busy=false;
      if(m)playMove(m);else render();
    },Math.max(0,450-(Date.now()-t0)));
  });
}

/* ----- Jouer un coup (moi ou l'adversaire saisi) ----- */
function resultOf(e){return {kind:e.kind,res:e.kind==='mate'?(e.winner===G.user?'win':'loss'):'draw'};}
function afterMove(){
  const g=G;g.leg=legal(g.s);g.sel=-1;
  const end=endCheck(g.s,g.keys),sfin=!!(g.ranked&&g.srvOver&&g.moves.length>=g.finalAt);
  if(end||sfin){
    g.over=sfin?{kind:g.srvOver.kind,res:g.srvOver.res}:resultOf(end);
    g.eval=g.over.res==='win'?99999:g.over.res==='loss'?-99999:0;
    g.thr=[];g.busy=false;g.sending=false;clearCur();render();showOver();return;
  }
  const key=posKey(g.s);
  quickEval().then(v=>{if(v===null||g!==G||g.over||posKey(g.s)!==key)return;g.eval=v;renderTop();});
  g.thr=computeThr();
  if(g.s.turn===g.user)coachThink();
  else if(g.manual){g.busy=false;render();}
  else oppTurn();
}
function playMove(m){
  Eng.cancel();
  const g=G,s=g.s,me=s.turn,mine=me===g.user,cb=g.coach,hb=g.hh.slice();
  if(mine||g.manual)g.snaps.push({s:g.s,turn:me,moves:g.moves.length,fiche:g.fiche.length,keys:g.keys.length,hh:g.hh.length,st:{mv:g.st.mv,wk:g.st.wk},coach:g.coach,
    lastOpp:g.lastOpp,lastMv:g.lastMv,oppInfo:g.oppInfo,eval:g.eval,weak:g.weak});
  const txt=moveText(s,m);
  if(mine){
    g.st.mv++;g.moves.push(plain(m,txt,me));g.weak=null;g.lastOpp=null;g.oppInfo=null;g.coach=null;
  }else{
    const why=describe(s,m),tags=tactics(s,m,false);
    g.moves.push(plain(m,txt,me));
    g.fiche.push({txt,why,tags,c:me,n:g.moves.length});
    g.oppInfo={txt,why,tags};g.lastOpp={f:m.f,t:m.t};
  }
  g.lastMv={f:m.f,t:m.t};
  g.s=apply(s,m);g.keys.push(posKey(g.s));g.hh.push(hashOf(g.s));
  const n=g.moves.length;
  saveCur();
  afterMove();
  if(mine&&cb&&!g.over&&!(m.f===cb.best.f&&m.t===cb.best.t))setTimeout(()=>assess(g,cb,s,m,hb,n),60);
}
function assess(g,cb,sb,m,hb,n){
  if(g!==G||g.over)return;
  const nu=apply(sb,m),nb=apply(sb,cb.best);
  Promise.all([Eng.call('think',{s:nu,ms:260,d:9,hist:hb}),Eng.call('think',{s:nb,ms:260,d:9,hist:hb})]).then(res=>{
    const ru=res[0],rb=res[1];
    if(g!==G||g.over||!ru||!rb)return;
    const mv=g.moves[n-1];
    if(!mv||mv.f!==m.f||mv.t!==m.t)return;
    const su=-ru.score,sbst=-rb.score;
    let weak=null;
    if(cb.mate&&su<90000)weak={text:'Tu laisses passer un mat forcé en '+cb.mate+' coup'+(cb.mate>1?'s':'')+'.'};
    else if(sbst-su>=150)weak={text:'Ce coup te coûte environ '+((sbst-su)/100).toFixed(1).replace('.',',')+' pion d\'avantage.'};
    if(weak){g.weak=weak;g.st.wk++;render();}
  });
}
function restore(sn){
  Eng.cancel();
  const g=G;
  g.s=sn.s;g.moves.length=sn.moves;g.fiche.length=sn.fiche;g.keys.length=sn.keys;g.hh.length=sn.hh;g.st={mv:sn.st.mv,wk:sn.st.wk};g.coach=sn.coach;
  g.lastOpp=sn.lastOpp;g.lastMv=sn.lastMv;g.oppInfo=sn.oppInfo;g.eval=sn.eval;
  g.over=null;g.weak=sn.weak||null;g.sel=-1;g.saved=false;g.busy=false;g.pending=null;
  g.leg=legal(g.s);g.thr=computeThr();closeBox();saveCur();
  if(g.s.turn===g.user&&!g.coach)coachThink();else render();
}
function redo(){
  const g=G;if(!g||g.busy||g.ranked)return;
  let idx=-1;
  for(let i=g.snaps.length-1;i>=0;i--)if(g.snaps[i].turn===g.user){idx=i;break;}
  if(idx<0)return;
  const sn=g.snaps[idx];g.snaps.length=idx;restore(sn);
}
function fixOpp(){
  const g=G;if(!g||g.busy||g.ranked||!g.manual||!g.snaps.length)return;
  const sn=g.snaps[g.snaps.length-1];if(sn.turn===g.user)return;
  g.snaps.pop();restore(sn);
}
function choose(m){
  if(m.pc){
    G.pending=m;
    box('<h3>Promotion</h3><p class="muted">En quelle pièce le pion est-il promu ?</p><div class="btns">'
      +['q','r','b','n'].map(p=>'<button type="button" class="btn'+(p==='q'?' pri':'')+'" data-a="promo" data-p="'+p+'">'+NAME_FR[p].charAt(0).toUpperCase()+NAME_FR[p].slice(1)+'</button>').join('')+'</div>');
    return;
  }
  commit(m);
}
function commit(m){if(G.ranked)submitMove(m);else playMove(m);}
/* Partie classée : le serveur valide le coup, joue la réponse et tranche le résultat */
function submitMove(m){
  const g=G;g.busy=true;g.sending=true;render();
  Net.post('api/game/move',{gameId:g.ranked.id,move:moveToStr(m)}).then(r=>{
    if(g!==G)return;
    g.sending=false;g.busy=false;ME=r.me;
    g.srvReply=r.moves[1]||null;g.srvOver=r.over||null;
    g.finalAt=g.moves.length+r.moves.length;
    playMove(m);
  }).catch(e=>{
    if(g!==G)return;
    g.sending=false;g.busy=false;g.sel=-1;
    if(e.error==='non_connecte'){ME=null;toast(errMsg(e));show('acc');return;}
    toast(errMsg(e));render();
  });
}
function onSquare(i){
  const g=G;if(!g||g.over||g.busy)return;
  const cur=g.s.turn;if(cur!==g.user&&!g.manual)return;
  if(g.sel>=0){const m=g.leg.find(x=>x.f===g.sel&&x.t===i);if(m){choose(m);return;}}
  const p=g.s.b[i];
  g.sel=(p&&col(p)===cur&&g.sel!==i)?i:-1;
  renderBoard();
}

/* ----- Rendu ----- */
function render(){if(!G)return;renderTop();renderBoard();renderCoach();renderFiche();}
function renderTop(){
  const g=G,cur=g.s.turn;
  $('#g-side').textContent=(g.user==='w'?'Blancs':'Noirs')+' · '+(g.ranked?'Classée · adversaire '+g.ranked.oppElo:g.manual?'Adversaire réel':LEVELS[g.level]);
  let st;
  if(g.over)st='Partie terminée';
  else if(g.sending)st='Le serveur vérifie ton coup…';
  else if(g.busy&&!g.manual&&cur!==g.user)st='L\'adversaire joue…';
  else if(g.busy)st='Le coach analyse…';
  else if(cur!==g.user)st='À l\'adversaire : saisis son coup'+(inCheck(g.s)?' (échec)':'');
  else st='À toi de jouer'+(inCheck(g.s)?' · échec !':'');
  $('#g-status').textContent=st;
  const pct=Math.round(100/(1+Math.exp(-g.eval/250)));
  const lab=pct>=92?'Victoire en vue':pct>=75?'Domination':pct>=58?'Avantage':pct>=42?'Équilibre':pct>=25?'Sous pression':'Danger · vise la nulle';
  $('#p-fill').style.width=Math.max(3,Math.min(97,pct))+'%';
  $('#p-txt').textContent=lab+' · '+pct+' %';
  $('#press').setAttribute('aria-valuenow',String(pct));
  const c=control(g.s.b),me=g.user==='w'?c.w:c.b,ad=g.user==='w'?c.b:c.w;
  $('#p-ctl').textContent=me+' – '+ad+' cases contrôlées';
  const hasUser=g.snaps.some(x=>x.turn===g.user),last=g.snaps[g.snaps.length-1];
  $('#b-redo').hidden=!!g.ranked;
  $('#b-redo').disabled=!hasUser||g.busy;
  $('#b-fix').hidden=!(g.manual&&last&&last.turn!==g.user);
  $('#b-fix').disabled=g.busy;
  $('#b-hint').textContent=g.showHint?'Masquer l\'indice':'Afficher l\'indice';
}
function renderBoard(){
  const g=G,s=g.s,flip=g.user==='b';
  const hm=(g.showHint&&g.coach&&!g.busy&&!g.over&&s.turn===g.user)?g.coach.best:null;
  const tg=new Set(g.sel>=0?g.leg.filter(m=>m.f===g.sel).map(m=>m.t):[]);
  const ck=inCheck(s)?kingSq(s.b,s.turn):-1;
  let h='';
  for(let k=0;k<64;k++){
    const i=flip?63-k:k,p=s.b[i],dark=((i>>3)+(i&7))%2===1;
    let cls='sq '+(dark?'d':'l');
    if(i===g.sel)cls+=' sel';
    if(hm&&i===hm.f)cls+=' hf';
    if(hm&&i===hm.t)cls+=' ht';
    if(g.lastOpp&&(i===g.lastOpp.f||i===g.lastOpp.t))cls+=' lo';
    if(g.lastMv&&i===g.lastMv.t)cls+=' lm';
    if(i===ck)cls+=' chk';
    if(tg.has(i))cls+=p?' cap':' mv';
    const lab=sqName(i)+(p?', '+NAME_FR[p.toLowerCase()]+(isW(p)?' blanc':' noir'):'');
    h+='<button type="button" class="'+cls+'" data-i="'+i+'" aria-label="'+lab+'">'
      +(p?'<span class="pc '+(isW(p)?'w':'b')+'">'+GL[p.toLowerCase()]+'</span>':'')
      +((k>>3)===7?'<span class="coord f">'+FILES[i&7]+'</span>':'')
      +((k&7)===0?'<span class="coord n">'+(8-(i>>3))+'</span>':'')
      +'</button>';
  }
  if(hm)h+=arrowSVG(hm,flip);
  $('#board').innerHTML=h;
}
function arrowSVG(m,flip){
  const pos=i=>[(flip?7-(i&7):(i&7))+0.5,(flip?7-(i>>3):(i>>3))+0.5];
  const a=pos(m.f),z=pos(m.t),dx=z[0]-a[0],dy=z[1]-a[1];
  const kn=(Math.abs(dx)===1&&Math.abs(dy)===2)||(Math.abs(dx)===2&&Math.abs(dy)===1);
  const pts=[a];
  if(kn)pts.push(Math.abs(dy)===2?[a[0],z[1]]:[z[0],a[1]]);
  pts.push(z);
  const last=pts[pts.length-1],prev=pts[pts.length-2];
  let ux=last[0]-prev[0],uy=last[1]-prev[1];const L=Math.hypot(ux,uy);ux/=L;uy/=L;
  const tip=[last[0]-ux*0.34,last[1]-uy*0.34],base=[tip[0]-ux*0.38,tip[1]-uy*0.38],nx=-uy,ny=ux;
  const head=[tip,[base[0]+nx*0.24,base[1]+ny*0.24],[base[0]-nx*0.24,base[1]-ny*0.24]];
  const sh=pts.slice(0,-1).concat([[base[0]+ux*0.06,base[1]+uy*0.06]]);
  const fx=sh[1][0]-sh[0][0],fy=sh[1][1]-sh[0][1],fl=Math.hypot(fx,fy)||1,off=fl<1.2?0.08:0.22;
  sh[0]=[sh[0][0]+fx/fl*off,sh[0][1]+fy/fl*off];
  const P=arr=>arr.map(q=>q[0].toFixed(3)+','+q[1].toFixed(3)).join(' ');
  return '<svg class="arrows" viewBox="0 0 8 8" aria-hidden="true"><polyline class="ar-o" points="'+P(sh)+'"/><polyline class="ar-s" points="'+P(sh)+'"/>'
    +'<polygon class="ar-h" points="'+P(head)+'"/><circle class="ar-r" cx="'+z[0]+'" cy="'+z[1]+'" r=".44"/><circle class="ar-d" cx="'+z[0]+'" cy="'+z[1]+'" r=".1"/>'
    +'<circle class="ar-d" cx="'+a[0]+'" cy="'+a[1]+'" r=".12"/></svg>';
}
function overText(){
  const o=G.over;
  if(o.kind==='resign'&&o.res==='loss')return 'Tu as abandonné la partie.';
  if(o.kind==='abandon')return 'Partie abandonnée.';
  if(o.kind==='max')return 'Partie trop longue : nulle.';
  if(o.kind==='mate')return o.res==='win'?'Échec et mat ! Victoire.':'Échec et mat subi. Le coach n\'admet pas la défaite : reprends ton dernier coup.';
  return {pat:'Pat : partie nulle.','50':'Règle des 50 coups : partie nulle.',rep:'Triple répétition : partie nulle.',mat:'Matériel insuffisant : partie nulle.',
    agree:'Nulle convenue avec l\'adversaire.',resign:'L\'adversaire abandonne : victoire.'}[o.kind];
}
function phaseOf(g){
  const mat=matOf(g.s.b);
  return (g.s.full<=8&&mat>=5000)?'Ouverture':mat<2600?'Finale':'Milieu de partie';
}
function weakHTML(g){return g.weak?'<div class="warn"><b>Coup faible.</b> '+g.weak.text+' Appuie sur Rejouer pour reprendre ton coup.</div>':'';}
function det(k,title,inner){return '<details data-k="'+k+'"'+(OPEN[k]?' open':'')+'><summary>'+title+'</summary>'+inner+'</details>';}
function thrHTML(g){
  const t=g.thr||[];
  return det('thr','Menaces de l\'adversaire',t.length
    ?'<ul class="opp">'+t.map(x=>'<li><b>'+x.txt+'</b><div class="chips">'+tagHTML(x.tags)+'</div></li>').join('')+'</ul>'
    :'<p class="muted">Aucune menace tactique directe.</p>');
}
function planHTML(co,g){
  const full=g.s.full,left=19-full;
  const pl=planInfo(g.s,g.user,co.mate>0||g.eval>900);
  let h='<p class="muted" style="margin:6px 0">'+(full<=19
    ?'Coup <b>'+full+'</b> sur 19 · mat visé avant le coup 19 · il reste '+left+' coup'+(left>1?'s':'')+' pour gagner.'
    :'Délai de 19 coups dépassé : le coach vise toujours la victoire, sinon la nulle.')+'</p>';
  {const wk=oppWeak(g);if(wk.length)h+='<p style="margin:6px 0"><b>Cible :</b> '+wk[0]+'</p>';}
  if(co.mate)h+='<div class="mate">Mat forcé en '+co.mate+' coup'+(co.mate>1?'s':'')+'</div><div class="line">'+co.lineTxt+'</div>';
  else if(co.deep&&co.lineTxt)h+='<p class="muted" style="margin:6px 0 4px">Ligne conseillée</p><div class="line">'+co.lineTxt+'</div><p class="muted" style="font-size:12px;margin-top:4px">Calculée sur '+co.depth+' demi-coups. Le coach la recalcule après chaque coup de l\'adversaire.</p>';
  else h+='<p class="muted">Calcul approfondi en cours…</p>';
  if(co.note)h+='<p class="muted" style="font-size:12px;margin-top:4px">'+co.note+'</p>';
  if(co.mated)h+='<div class="warn">Toutes les lignes sont difficiles : cherche l\'échec perpétuel, le pat ou la répétition.</div>';
  h+='<div class="plan">'+pl.phases.map((ph,i)=>'<div class="ph'+(i===pl.active?' on':'')+'"><b>'+ph.name+(i===pl.active?' · en cours':'')+'</b><small>'+ph.range+'</small><ul>'
    +ph.items.map(it=>'<li class="'+(it.ok?'ok':'')+'">'+it.t+'</li>').join('')+'</ul></div>').join('')+'</div>';
  return det('plan','Plan de victoire · moins de 19 coups',h);
}
function renderCoach(){
  const g=G,co=g.coach,cur=g.s.turn;
  let h='<div class="coach-head"><b>COACH</b><span class="chip gold">'+(co?co.a.phase:phaseOf(g))+'</span></div>';
  if(g.over){
    h+='<p class="say">'+overText()+'</p>';
  }else if(g.busy){
    h+='<p class="say muted">'+(g.sending?'Le serveur vérifie ton coup…':cur!==g.user?'L\'adversaire réfléchit…':'Le coach analyse chaque pièce et chaque pion…')+'</p>';
  }else if(cur!==g.user&&g.manual){
    h+='<p class="say">'+(g.moves.length?'Au tour de l\'adversaire.':'Les blancs commencent.')+' Sur l\'échiquier, <b>touche la pièce qu\'il a déplacée</b>, puis <b>la case où elle arrive</b>.</p>'
      +'<p class="muted" style="margin-top:6px;font-size:13px">Roque : touche le roi puis sa case d\'arrivée. Une faute de saisie ? Utilise « Corriger l\'adversaire ».</p>'
      +weakHTML(g)+thrHTML(g);
  }else if(co){
    const a=co.a,sc=co.sc;
    const intro=!g.moves.length?'Tu commences. Voici où jouer ton premier coup.'
      :g.oppInfo?'Fiche enregistrée : l\'adversaire a joué <b>'+g.oppInfo.txt+'</b>. '+g.oppInfo.why:'Voici ma recommandation.';
    const verdict=co.mate?'Mat forcé trouvé : joue la ligne ci-dessous.':sc>150?'Tu es mieux placé : le plan est de gagner.':sc>=-150?'Position équilibrée : joue précis, la victoire reste possible.':'Position difficile : le coach vise la nulle (échecs répétés, pat, répétition).';
    h+='<p class="say">'+intro+'</p>';
    if(g.oppInfo&&g.oppInfo.tags&&g.oppInfo.tags.some(t=>KEYT.includes(t)))h+='<div class="chips" style="margin-top:6px">'+tagHTML(g.oppInfo.tags)+'</div>';
    h+=weakHTML(g);
    h+='<div class="call"><div><div class="muted" style="font-size:12px;letter-spacing:.1em">'+(g.showHint?'COUP CONSEILLÉ':'INDICE MASQUÉ')+'</div>'+(g.showHint?'<b>'+co.text+'</b>':'')+'</div></div>';
    if(g.showHint){
      h+='<div class="chips" style="margin-top:8px">'+tagHTML(co.tags)+'</div><p class="muted" style="margin-top:6px">'+co.why+'</p>';
    }
    h+='<p style="margin-top:8px">'+verdict+'</p>';
    h+=planHTML(co,g);
    h+=det('tact','Opportunités tactiques',co.opps.length
      ?'<ul class="opp">'+co.opps.map(x=>'<li><b>'+x.txt+'</b><div class="chips">'+tagHTML(x.tags)+'</div></li>').join('')+'</ul>'
      :'<p class="muted">Aucune tactique directe : le coach construit la pression pas à pas.</p>');
    h+=thrHTML(g);
    const al=a.threats.concat(a.chances);
    h+=det('strat','Stratégie et pions','<p style="margin-top:6px">'+a.strat+'</p>'
      +'<h4>Analyse de tes pions</h4><div class="chips">'+(a.pawns.map(p=>'<span class="chip'+(p.danger?' bad':'')+'">'+p.sq+' · '+p.tags.join(', ')+'</span>').join('')||'<span class="muted">Plus aucun pion.</span>')+'</div>'
      +(al.length?'<h4>Alertes</h4><ul class="al">'+al.map(x=>'<li>'+x+'</li>').join('')+'</ul>':''));
  }
  $('#coach').innerHTML=h;
}
function oppProfile(g){
  const f=g.fiche;if(!f.length)return null;
  let chk=0,cap=0,pawn=0,castle=0;
  for(const x of f){
    if(x.tags.some(t=>t==='Échec'||t==='Échec double'||t==='Échec à la découverte'||t==='Échec et mat'))chk++;
    if(x.txt.indexOf('x')>=0)cap++;
    if(/^[a-h]/.test(x.txt))pawn++;
    if(x.txt.indexOf('O-O')===0)castle++;
  }
  const n=f.length;let style='À observer';
  if(n>=3){style='Équilibré';if((chk+cap)/n>=0.4)style='Agressif';else if(pawn/n>=0.6)style='Prudent';else if(cap/n<0.1&&pawn/n<0.35)style='Positionnel';}
  return {n,chk,cap,pawn,castle,style};
}
function oppWeak(g){
  const s=g.s,u=g.user,o=other(u),out=[];
  if(g.over)return out;
  const ek=kingSq(s.b,o);
  if(ek>=0&&matOf(s.b)>=2600&&s.full>6){
    const c=ek&7,hr=o==='w'?7:0;
    if((ek>>3)!==hr||(c>=3&&c<=4))out.push('Roi adverse encore au centre ('+sqName(ek)+') : ouvre les colonnes centrales.');
  }
  const seen=new Set();
  for(const p of analyze(s,o).pawns){
    let t=null;
    if(p.tags.includes('isolé'))t='Pion isolé en '+p.sq+'.';
    else if(p.tags.includes('doublé'))t='Pions doublés sur la colonne '+p.sq[0]+'.';
    if(t&&!seen.has(t)){seen.add(t);out.push(t);}
  }
  for(const x of analyze(s,u).chances)out.push(x);
  let und=0;const hr2=o==='w'?7:0;
  for(let i=0;i<64;i++){const p=s.b[i];if(p&&col(p)===o&&(p.toLowerCase()==='n'||p.toLowerCase()==='b')&&(i>>3)===hr2)und++;}
  if(s.full>6&&und>=2)out.push(und+' pièces adverses pas encore développées.');
  return out.slice(0,5);
}
function renderFiche(){
  const g=G,items=g.fiche.slice().reverse(),pr=oppProfile(g),wk=oppWeak(g);
  let h='<h4 style="margin-top:0">Fiche de l\'adversaire</h4>';
  if(pr)h+='<div class="chips" style="margin-bottom:8px">'+chip('Style : '+pr.style,true)+chip(pr.chk+' échec'+(pr.chk>1?'s':''))+chip(pr.cap+' capture'+(pr.cap>1?'s':''))+chip(pr.n+' coup'+(pr.n>1?'s':'')+' fiché'+(pr.n>1?'s':''))+'</div>';
  if(wk.length)h+='<h4>Points faibles à exploiter</h4><ul class="al" style="margin-bottom:8px">'+wk.map(x=>'<li>'+x+'</li>').join('')+'</ul>';
  h+=items.length
    ?'<h4>Coups fichés</h4><div class="fiche-list">'+items.map(f=>'<div><b>'+Math.ceil(f.n/2)+'. '+(f.c==='w'?'Blancs':'Noirs')+' '+f.txt+'</b>'
      +(f.tags&&f.tags.length?'<div class="chips" style="margin:4px 0">'+tagHTML(f.tags)+'</div>':'<br>')
      +'<span class="muted">'+f.why+'</span></div>').join('')+'</div>'
    :'<p class="muted">Les coups de l\'adversaire seront fichés ici avec leur intention et leur technique.</p>';
  $('#fiche').innerHTML=h;
}

/* ----- Fenêtres ----- */
function box(html){stopFX();$('#ov').classList.remove('fx');$('#ov-box').innerHTML=html;$('#ov').hidden=false;}
function closeBox(){stopFX();$('#ov').classList.remove('fx');$('#ov').hidden=true;}
function showOver(){
  const g=G,o=g.over,loss=o.res==='loss',last=g.snaps[g.snaps.length-1];
  if(g.ranked){
    const sv=g.srvOver;
    const chips='<div class="chips">'+chip('Partie en '+Math.ceil(g.moves.length/2)+' coups')
      +(sv?(sv.ranked?chip('Elo '+sv.after+' ('+sgn(sv.delta)+')',true)+(sv.capped?chip('Plafond du Pass atteint'):''):chip('Non classée : Pass requis pour l\'Elo')):'')+'</div>';
    const btns='<button type="button" class="btn pri" data-a="newgame">Nouvelle partie classée</button><button type="button" class="btn" data-a="gohist">Voir l\'historique</button><button type="button" class="btn" data-a="close">Voir le plateau</button>';
    showResult(o.res,{text:overText(),chips,btns});return;
  }
  const pj=projDelta(g);
  const chips='<div class="chips">'+chip('Partie en '+Math.ceil(g.moves.length/2)+' coups')+chip('Score d\'entraînement '+(pj.r+pj.d)+' ('+sgn(pj.d)+')',true)+'</div>';
  const btns=(g.snaps.some(x=>x.turn===g.user)?'<button type="button" class="btn'+(loss?' pri':'')+'" data-a="redo">&#8634; Rejouer mon dernier coup</button>':'')
    +(g.manual&&last&&last.turn!==g.user?'<button type="button" class="btn" data-a="fixopp">Corriger le coup de l\'adversaire</button>':'')
    +'<button type="button" class="btn'+(loss?'':' pri')+'" data-a="save">Enregistrer dans l\'historique</button>'
    +'<button type="button" class="btn" data-a="close">Voir le plateau</button>';
  showResult(o.res,{text:overText(),chips,btns});
}
function askNew(){
  const g=G;if(!g)return;
  if(g.ranked){
    if(g.over){G=null;show('clan');return;}
    box('<h3>Quitter la partie classée ?</h3><p class="muted">Tu peux quitter et reprendre plus tard (le serveur garde la partie 24 h), ou abandonner : cela compte comme une défaite.</p><div class="btns"><button type="button" class="btn pri" data-a="close">Continuer à jouer</button><button type="button" class="btn" data-a="rk-leave">Quitter, reprendre plus tard</button><button type="button" class="btn" data-a="rk-resign">Abandonner (défaite)</button></div>');
    return;
  }
  const unsaved=g.over&&!g.saved,live=!g.over&&g.moves.length>0&&g.manual;
  box('<h3>Quitter la partie ?</h3><p class="muted">'+(unsaved?'Cette partie est terminée mais pas enregistrée.':'La partie en cours ne sera pas enregistrée, sauf si tu choisis un résultat ci-dessous.')+'</p><div class="btns">'
    +'<button type="button" class="btn pri" data-a="close">Continuer à jouer</button>'
    +(unsaved?'<button type="button" class="btn" data-a="save">Enregistrer puis quitter</button>':'')
    +(live?'<button type="button" class="btn" data-a="agree">Enregistrer : nulle convenue</button><button type="button" class="btn" data-a="resign">Enregistrer : victoire (abandon adverse)</button>':'')
    +'<button type="button" class="btn" data-a="quit">Quitter sans enregistrer</button></div>');
}
function saveGame(){
  const g=G;if(!g||!g.over)return;
  if(!g.saved){
    const rec={id:Date.now(),ts:Date.now(),side:g.user,level:g.level,man:g.manual,res:g.over.res,kind:g.over.kind,
      mv:g.st.mv,wk:g.st.wk,
      moves:g.moves.map(m=>({f:m.f,t:m.t,pc:m.pc,ep:m.ep,cs:m.cs,dbl:m.dbl})),txt:g.moves.map(m=>m.txt)};
    const a=loadH();a.unshift(rec);if(!saveH(a.slice(0,100)))toast('Stockage plein : partie non enregistrée.');
  }
  clearCur();G=null;closeBox();HSRC='practice';show('hist');
}

/* ----- Historique animé ----- */
function statesOf(r){try{let s=newState();const out=[s];for(const m of r.moves){s=apply(s,m);out.push(s);}return out;}catch(e){return null;}}
function miniHTML(s,last,flip){
  let h='';
  for(let k=0;k<64;k++){
    const i=flip?63-k:k,p=s.b[i],d=((i>>3)+(i&7))%2===1;
    h+='<i class="'+(d?'d':'l')+(last&&(i===last.f||i===last.t)?' h':'')+'">'+(p?'<b class="'+(isW(p)?'w':'b')+'">'+GL[p.toLowerCase()]+'</b>':'')+'</i>';
  }
  return h;
}
function paintMini(k,idx){
  const c=HC[k],el=document.getElementById('mb-'+k);if(!el)return;
  el.innerHTML=miniHTML(c.st[idx],idx>0?c.r.moves[idx-1]:null,c.r.side==='b');
}
function cardHTML(c,k){
  const r=c.r,n=r.moves.length;
  const badge=r.res==='win'?'<span class="chip good">Victoire</span>':r.res==='draw'?'<span class="chip">Nulle</span>':'<span class="chip bad">Défaite</span>';
  const why={mate:'Échec et mat',pat:'Pat','50':'50 coups',rep:'Répétition',mat:'Matériel insuffisant',agree:'Nulle convenue',resign:r.srv?'Abandon':'Abandon adverse',abandon:'Abandon',max:'Partie trop longue'}[r.kind]||'';
  const d=new Date(r.ts).toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric'});
  return '<div class="hcard" style="--i:'+k+'"><div class="mb" id="mb-'+k+'" role="img" aria-label="Rejeu animé de la partie"></div><div class="hinfo">'
    +'<div class="row">'+badge+'<span class="chip">'+(r.side==='w'?'Blancs':'Noirs')+'</span>'+dchip(r)+'</div>'
    +'<div><b>'+why+'</b></div><small>'+(r.srv?'Classée · Elo adverse '+r.oppElo:r.man?'Adversaire réel':LEVELS[r.level])+' · '+Math.ceil(n/2)+' coups · '+d+'</small>'
    +'<small>Dernier coup : '+esc(r.txt[r.txt.length-1]||'—')+'</small>'
    +(r.srv?'':'<div><button type="button" class="btn" data-del="'+esc(r.id)+'" style="min-height:36px;padding:6px 10px;font-size:12px">Retirer</button></div>')+'</div></div>';
}
function tick(){
  HC.forEach((c,k)=>{c.i++;if(c.i>=c.st.length+3)c.i=0;paintMini(k,Math.min(c.i,c.st.length-1));});
}
function stopHist(){if(histTimer){clearInterval(histTimer);histTimer=null;}}
function recFromServer(g){
  const r=replayMoves(g.moves),ms=r.err?[]:r.moves;
  let s=newState();const txt=[];
  for(const m of ms){txt.push(moveText(s,m));s=apply(s,m);}
  return {id:g.id,ts:g.ts,side:g.side,level:0,man:false,res:g.res,kind:g.kind,mv:0,wk:0,srv:true,before:g.before,after:g.after,d:g.delta,oppElo:g.oppElo,txt,
    moves:ms.map(m=>({f:m.f,t:m.t,pc:m.pc,ep:m.ep,cs:m.cs,dbl:m.dbl}))};
}
function renderHist(){
  stopHist();
  for(const b of $('#hsrc').children)b.setAttribute('aria-pressed',String(b.dataset.h===HSRC));
  const ranked=HSRC==='ranked';
  $('#pr-seg').hidden=ranked;if(ranked&&PR.mode!=='score'){PR.mode='score';for(const x of $('#pr-seg').children)x.setAttribute('aria-pressed',String(x.dataset.p==='score'));}
  $('#pr-label').textContent=ranked?'ELO OFFICIEL':'SCORE D\'ENTRAÎNEMENT (NON OFFICIEL)';
  $('#prog').hidden=false;
  if(!ranked){paintHist(loadH());return;}
  if(!ME){
    HDATA=[];HC=[];$('#h-stats').innerHTML='';$('#prog').hidden=true;
    $('#h-list').innerHTML='<div class="panel empty"><h3 style="font-family:var(--f-display);letter-spacing:.06em">Compte requis</h3><p class="muted">Tes parties classées et ton Elo sont enregistrés sur le serveur.</p><button type="button" class="btn pri" id="h-acc">Se connecter</button></div>';
    return;
  }
  $('#h-list').innerHTML='<div class="panel muted">Chargement…</div>';
  Net.get('api/history').then(r=>{if(HSRC==='ranked'&&CUR_SCREEN==='hist')paintHist(r.games.map(recFromServer));})
    .catch(e=>{if(HSRC==='ranked'&&CUR_SCREEN==='hist')$('#h-list').innerHTML='<div class="panel">'+esc(errMsg(e))+'</div>';});
}
function paintHist(a){
  HDATA=a;
  const w=a.filter(r=>r.res==='win').length,d=a.filter(r=>r.res==='draw').length,l=a.length-w-d;
  $('#h-stats').innerHTML=a.length?'<span class="chip">'+a.length+' partie'+(a.length>1?'s':'')+'</span><span class="chip good">'+w+' victoire'+(w>1?'s':'')+'</span><span class="chip">'+d+' nulle'+(d>1?'s':'')+'</span><span class="chip bad">'+l+' défaite'+(l>1?'s':'')+'</span>':'';
  renderProg(a);
  if(!a.length){
    HC=[];
    $('#h-list').innerHTML='<div class="panel empty"><h3 style="font-family:var(--f-display);letter-spacing:.06em">Aucun match joué</h3><p class="muted">Termine une partie'+(HSRC==='practice'?' et enregistre-la':'')+' : elle apparaîtra ici avec un aperçu animé de tous tes coups.</p><button type="button" class="btn pri" id="h-go">Jouer une partie</button></div>';
    return;
  }
  HC=a.map(r=>({r,st:statesOf(r),i:0})).filter(c=>c.st);
  $('#h-list').innerHTML=HC.map(cardHTML).join('');
  if(reduce){HC.forEach((c,k)=>paintMini(k,c.st.length-1));}
  else{HC.forEach((c,k)=>paintMini(k,0));histTimer=setInterval(tick,650);}
}

/* ----- Branchements ----- */
$('#board').addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(b)onSquare(+b.dataset.i);});
$('#b-redo').addEventListener('click',redo);
$('#b-fix').addEventListener('click',fixOpp);
$('#b-hint').addEventListener('click',()=>{if(G){G.showHint=!G.showHint;render();}});
$('#b-new').addEventListener('click',askNew);
$('#coach').addEventListener('toggle',e=>{const d=e.target;if(d&&d.dataset&&d.dataset.k)OPEN[d.dataset.k]=d.open;},true);
$('#ov-box').addEventListener('click',e=>{
  const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
  if(a==='redo')redo();
  else if(a==='fixopp')fixOpp();
  else if(a==='save')saveGame();
  else if(a==='close')closeBox();
  else if(a==='promo'){const m=G.pending;closeBox();if(m)commit({f:m.f,t:m.t,cap:m.cap,pc:b.dataset.p});}
  else if(a==='agree'){G.over={kind:'agree',res:'draw'};saveGame();}
  else if(a==='resign'){G.over={kind:'resign',res:'win'};saveGame();}
  else if(a==='quit'){clearCur();G=null;closeBox();show('clan');}
  else if(a==='newgame'){G=null;closeBox();show('clan');}
  else if(a==='gohist'){G=null;closeBox();HSRC='ranked';show('hist');}
  else if(a==='gopass'){closeBox();show('acc');}
  else if(a==='rk-resume'){closeBox();if(ME&&ME.active)beginRanked({id:ME.active.id,side:ME.active.side,oppElo:ME.active.oppElo,moves:ME.active.moves});}
  else if(a==='rk-abandon'){closeBox();startRanked(PEND_SIDE,true);}
  else if(a==='rk-leave'){G=null;closeBox();show('clan');}
  else if(a==='rk-resign')rankedResign();
  else if(a==='wipe-yes'){saveH([]);clearCur();closeBox();toast('Historique d\'entraînement effacé.');}
});
$('#pick-w').addEventListener('click',()=>pickSide('w'));
$('#pick-b').addEventListener('click',()=>pickSide('b'));
$('#modes').addEventListener('click',e=>{
  const b=e.target.closest('[data-m]');if(!b)return;manual=b.dataset.m==='man';
  for(const x of $('#modes').children)x.setAttribute('aria-pressed',String(x===b));
  $('#lvl-panel').hidden=manual||kind==='ranked';
  $('#mode-help').textContent=manual
    ?'Tu joues une vraie partie. Tu saisis chaque coup de l\'adversaire sur l\'échiquier et le coach te répond.'
    :'L\'ordinateur joue les coups de l\'adversaire à ta place.';
});
$('#levels').addEventListener('click',e=>{
  const b=e.target.closest('[data-l]');if(!b)return;level=+b.dataset.l;
  for(const x of $('#levels').children)x.setAttribute('aria-pressed',String(x===b));
});
$('#t-play').addEventListener('click',()=>show(G?'game':'clan'));
$('#t-hist').addEventListener('click',()=>show('hist'));
$('#t-acc').addEventListener('click',()=>show('acc'));
$('#t-set').addEventListener('click',()=>show('set'));
$('#skip').addEventListener('click',endLogo);
$('#h-list').addEventListener('click',e=>{
  const del=e.target.closest('[data-del]');
  if(del&&HSRC==='practice'){saveH(loadH().filter(r=>String(r.id)!==del.dataset.del));renderHist();return;}
  if(e.target.closest('#h-go'))show(G?'game':'clan');
  if(e.target.closest('#h-acc'))show('acc');
});
show('logo');
logoTimer=setTimeout(endLogo,4300);

/* ===== Rang et progression ===== */
const RANKS=[[0,'Novice'],[600,'Apprenti'],[1000,'Tacticien'],[1400,'Stratège'],[1800,'Expert'],[2200,'Maître'],[2600,'Grand Maître'],[3000,'Légende']];
const CPU_R=[900,1300,1700];
const RES_FR={win:'Victoire',draw:'Nulle',loss:'Défaite',start:'Départ'};
let PR={mode:'score',last:1000,ser:[],geo:null,cur:null};
let DM={};

function rankOf(r){
  let k=0;for(let i=0;i<RANKS.length;i++)if(r>=RANKS[i][0])k=i;
  const lo=RANKS[k][0],hi=RANKS[k+1]?RANKS[k+1][0]:null;
  return {name:RANKS[k][1],lo,hi,next:hi===null?null:RANKS[k+1][1],pct:hi===null?100:Math.max(4,Math.round((r-lo)/(hi-lo)*100))};
}
function eloDelta(r,man,lv,res){
  const ro=man?r:CPU_R[lv||0];
  const e=1/(1+Math.pow(10,(ro-r)/400));
  const sc=res==='win'?1:res==='draw'?0.5:0;
  return Math.round(32*(sc-e));
}
function ratingSeries(a,r0){
  if(a.length&&a[0].srv){
    const arr=a.slice().reverse(),out=[{r:arr[0].before,d:0,res:'start',id:null}];
    for(const g of arr)out.push({r:g.after,d:g.d,res:g.res,id:g.id});
    return out;
  }
  let r=r0||1000;const out=[{r,d:0,res:'start',id:null}];
  for(const g of a.slice().reverse()){
    const d=eloDelta(r,g.man,g.level,g.res);
    r=Math.max(100,r+d);
    out.push({r,d,res:g.res,id:g.id});
  }
  return out;
}
const accOf=g=>g.mv>0?Math.round((g.mv-(g.wk||0))/g.mv*100):null;
const sgn=d=>d>0?'+'+d:d<0?'−'+Math.abs(d):'±0';
function dchip(r){
  const d=DM[r.id];if(d==null)return '';
  return '<span class="chip '+(d>0?'good':d<0?'bad':'')+'">'+sgn(d)+' pts</span>';
}
function projDelta(g){
  const ser=ratingSeries(loadH()),r=ser[ser.length-1].r;
  return {r,d:eloDelta(r,g.manual,g.level,g.over.res)};
}
function countUp(el,to){
  const from=PR.last,dur=reduce?0:800;PR.last=to;
  if(!dur||from===to){el.textContent=to;return;}
  const t0=performance.now();
  (function step(now){
    const k=Math.min(1,(now-t0)/dur),e=1-Math.pow(1-k,3);
    el.textContent=Math.round(from+(to-from)*e);
    if(k<1)requestAnimationFrame(step);
  })(t0);
}
function smoothPath(P,top,bot){
  if(P.length<2)return '';
  const cl=y=>Math.max(top,Math.min(bot,y));
  let d='M'+P[0][0].toFixed(1)+','+P[0][1].toFixed(1);
  for(let i=0;i<P.length-1;i++){
    const p0=P[i-1]||P[i],p1=P[i],p2=P[i+1],p3=P[i+2]||p2;
    const c1=[p1[0]+(p2[0]-p0[0])/6,cl(p1[1]+(p2[1]-p0[1])/6)],c2=[p2[0]-(p3[0]-p1[0])/6,cl(p2[1]-(p3[1]-p1[1])/6)];
    d+=' C'+c1[0].toFixed(1)+','+c1[1].toFixed(1)+' '+c2[0].toFixed(1)+','+c2[1].toFixed(1)+' '+p2[0].toFixed(1)+','+p2[1].toFixed(1);
  }
  return d;
}
function chartSVG(pts,opt){
  const W=340,H=178,L=36,R=14,T=14,B=26,n=pts.length;
  const vals=pts.map(p=>p.v);
  let lo=Math.min.apply(null,vals),hi=Math.max.apply(null,vals);
  if(opt.base!=null){lo=Math.min(lo,opt.base);hi=Math.max(hi,opt.base);}
  if(opt.clamp){lo=opt.clamp[0];hi=opt.clamp[1];}
  else{const pad=Math.max(12,(hi-lo)*0.25);lo-=pad;hi+=pad;}
  if(hi-lo<20){hi+=10;lo-=10;}
  const xs=pts.map((p,i)=>n<2?(L+W-R)/2:L+i*(W-L-R)/(n-1));
  const Y=v=>T+(1-(v-lo)/(hi-lo))*(H-T-B);
  const ys=pts.map(p=>Y(p.v));
  let g='',lab='';
  for(let k=0;k<4;k++){
    const v=lo+(hi-lo)*k/3,y=Y(v);
    g+='<line class="cg" x1="'+L+'" x2="'+(W-R)+'" y1="'+y.toFixed(1)+'" y2="'+y.toFixed(1)+'"/>';
    lab+='<text class="cl" x="'+(L-6)+'" y="'+(y+3).toFixed(1)+'" text-anchor="end">'+Math.round(v)+'</text>';
  }
  let base='';
  if(opt.base!=null){const y=Y(opt.base);base='<line class="cb" x1="'+L+'" x2="'+(W-R)+'" y1="'+y.toFixed(1)+'" y2="'+y.toFixed(1)+'"/>';}
  const P=xs.map((x,i)=>[x,ys[i]]);
  const line=smoothPath(P,T,H-B);
  const area=n>1?line+' L'+xs[n-1].toFixed(1)+','+(H-B)+' L'+xs[0].toFixed(1)+','+(H-B)+' Z':'';
  let dots='';
  pts.forEach((p,i)=>{dots+='<circle class="pt '+(p.res||'start')+'" style="--i:'+i+'" cx="'+xs[i].toFixed(1)+'" cy="'+ys[i].toFixed(1)+'" r="'+(i===n-1?4.8:3.4)+'"/>';});
  const ring=n>0?'<circle class="ring" cx="'+xs[n-1].toFixed(1)+'" cy="'+ys[n-1].toFixed(1)+'" r="8"/>':'';
  const xl='<text class="cl" x="'+xs[0].toFixed(1)+'" y="'+(H-8)+'" text-anchor="start">'+(opt.first||'départ')+'</text>'
    +(n>1?'<text class="cl" x="'+xs[n-1].toFixed(1)+'" y="'+(H-8)+'" text-anchor="end">'+(opt.lastLabel||'match '+(n-1))+'</text>':'');
  const mk='<g id="pr-mk" style="display:none"><line class="mk" id="pr-mkl" y1="'+T+'" y2="'+(H-B)+'"/><circle class="mkc" id="pr-mkc" r="6.5"/></g>';
  const svg='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+(opt.aria||'Courbe de progression')+'"><defs><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F2B134" stop-opacity=".42"/><stop offset="1" stop-color="#F2B134" stop-opacity="0"/></linearGradient></defs>'
    +g+base+lab+(n>1?'<path class="ca" d="'+area+'"/><path class="cln" pathLength="1" d="'+line+'"/>':'')+ring+dots+xl+mk+'</svg>';
  return {svg,xs,ys};
}
function showPt(i){
  const g=PR.geo;if(!g||!g.pts[i])return;
  const mk=$('#pr-mk');
  if(mk){
    mk.style.display='';
    const l=$('#pr-mkl'),c=$('#pr-mkc');
    l.setAttribute('x1',g.xs[i]);l.setAttribute('x2',g.xs[i]);c.setAttribute('cx',g.xs[i]);c.setAttribute('cy',g.ys[i]);
  }
  $('#pr-cap').textContent=g.pts[i].cap;
}
function resetPt(){
  const g=PR.geo;if(!g)return;
  const mk=$('#pr-mk');if(mk)mk.style.display='none';
  $('#pr-cap').textContent=g.pts[g.pts.length-1].cap;
}
function chartMove(e){
  const sv=$('#pr-chart svg');if(!sv||!PR.geo)return;
  const r=sv.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*340;
  let bi=0,bd=1e9;
  PR.geo.xs.forEach((v,i)=>{const d=Math.abs(v-x);if(d<bd){bd=d;bi=i;}});
  showPt(bi);
}
function drawChart(a){
  const box=$('#pr-chart');let pts,opt;
  if(PR.mode==='acc'){
    const rs=a.slice().reverse().filter(g=>g.mv>0);
    pts=rs.map((g,i)=>({v:accOf(g),res:g.res,cap:'Match '+(i+1)+' · précision '+accOf(g)+' % · '+RES_FR[g.res]}));
    if(pts.length<2){
      PR.geo=null;
      box.innerHTML='<p class="muted" style="padding:28px 8px;text-align:center">La courbe de précision apparaît dès ton 2e match enregistré. Elle mesure la part de tes coups sans faiblesse.</p>';
      $('#pr-cap').textContent='';return;
    }
    opt={clamp:[0,100],first:'1er match',lastLabel:'match '+pts.length,aria:'Courbe de précision'};
  }else{
    pts=PR.ser.map((p,i)=>({v:p.r,res:p.res,cap:i===0?'Départ · '+p.r+' pts':'Match '+i+' · '+RES_FR[p.res]+' · '+p.r+' pts ('+sgn(p.d)+')'}));
    opt={base:PR.ser[0].r,aria:'Courbe du score de progression'};
  }
  const c=chartSVG(pts,opt);
  PR.geo={pts,xs:c.xs,ys:c.ys};
  box.innerHTML=c.svg;
  $('#pr-cap').textContent=a.length||PR.mode==='acc'?pts[pts.length-1].cap:'Joue ta première partie pour lancer ta courbe.';
}
function renderProg(a){
  const ser=ratingSeries(a,HSRC==='ranked'&&ME?ME.elo:1000);PR.ser=ser;DM={};
  for(const p of ser)if(p.id!=null)DM[p.id]=p.d;
  const n=a.length,cur=ser[ser.length-1].r,last=n?ser[ser.length-1].d:0;
  countUp($('#pr-score'),cur);
  const dl=$('#pr-delta');
  dl.className='pdelta '+(last>0?'up':last<0?'down':'flat');
  dl.textContent=last>0?'▲ +'+last:last<0?'▼ −'+Math.abs(last):'= 0';
  dl.hidden=!n;
  const rk=rankOf(cur);
  $('#pr-rank').textContent=rk.name;
  const rb=$('#pr-rbar');rb.style.width='0%';
  requestAnimationFrame(()=>requestAnimationFrame(()=>{rb.style.width=rk.pct+'%';}));
  $('#pr-next').textContent=rk.next?(rk.hi-cur)+' points pour devenir '+rk.next:'Rang maximum atteint';
  const w=a.filter(r=>r.res==='win').length;
  let streak=0;for(const g of a){if(g.res==='win')streak++;else break;}
  const accs=a.filter(g=>g.mv>0).map(accOf);
  const avg=accs.length?Math.round(accs.reduce((x,y)=>x+y,0)/accs.length):null;
  $('#k-win').textContent=n?Math.round(w/n*100)+' %':'–';
  $('#k-str').textContent=streak?streak+(streak>1?' victoires':' victoire'):'–';
  $('#k-acc').textContent=avg!==null?avg+' %':'–';
  const k=Math.min(5,n),t=ser.slice(1).slice(-5).reduce((s,p)=>s+p.d,0);
  $('#pr-note').textContent=!n?'Enregistre une partie pour suivre ta progression.'
    :t>0?'Tu progresses : '+sgn(t)+' points sur tes '+k+' dernier'+(k>1?'s matchs.':' match.')
    :t<0?'Sur tes '+k+' dernier'+(k>1?'s matchs':' match')+' : '+sgn(t)+' points. Reprends les coups faibles avec le bouton Rejouer.'
    :'Score stable sur tes '+k+' dernier'+(k>1?'s matchs.':' match.');
  if(HSRC==='ranked'&&ME)$('#pr-note').textContent+=' Plafond actuel : '+ME.ceiling+' ('+ME.tierLabel+').';
  drawChart(a);
}
$('#pr-seg').addEventListener('click',e=>{
  const b=e.target.closest('[data-p]');if(!b)return;
  PR.mode=b.dataset.p;
  for(const x of $('#pr-seg').children)x.setAttribute('aria-pressed',String(x===b));
  drawChart(HDATA);
});
$('#pr-chart').addEventListener('pointermove',chartMove);
$('#pr-chart').addEventListener('click',chartMove);
$('#pr-chart').addEventListener('pointerleave',resetPt);

/* ===== Scènes de résultat en 3D ===== */
const THEMES={
  win:{back:[104,70,8],front:[252,203,96],glow:'242,177,52'},
  draw:{back:[64,80,106],front:[214,222,236],glow:'183,178,164'},
  loss:{back:[20,32,56],front:[104,128,166],glow:'229,96,77'}
};
function frontExtras(th){
  let x='<g clip-path="url(#kclip)"><rect class="shine" x="-34" y="-10" width="22" height="150"/></g>';
  if(th==='loss'){
    const c='M52 30L47 50L55 64L46 82L54 98L49 124',c2='M55 64L66 72L70 88',c3='M46 82L35 92';
    x='<g clip-path="url(#kclip)"><path class="crack-g" d="'+c+' '+c2+' '+c3+'"/><path class="crack" d="'+c+'"/><path class="crack" d="'+c2+'"/><path class="crack" d="'+c3+'"/></g>';
  }
  return x;
}
function solidHTML(th){
  const N=26,t=THEMES[th];let h='';
  for(let i=0;i<N;i++){
    const k=i/(N-1);
    const c=t.back.map((v,j)=>Math.round(v+(t.front[j]-v)*Math.pow(k,1.7)));
    h+='<div class="ly'+(i===N-1?' front':'')+'" style="transform:translateZ('+((i-N/2)*1.15).toFixed(2)+'px);color:rgb('+c.join(',')+')"><svg viewBox="0 0 100 130" aria-hidden="true"><use href="#kingp"/>'+(i===N-1?frontExtras(th):'')+'</svg></div>';
  }
  return h;
}
function stageHTML(th){
  return '<div class="stage '+th+'" id="stage" style="--glow:'+THEMES[th].glow+'">'
    +'<div class="rays"></div><div class="floor"></div><div class="halo"></div>'
    +'<div class="shadow"></div>'
    +'<div class="scene3d"><div class="rise"><div class="tilt" id="tilt"><div class="fall"><div class="solid">'+solidHTML(th)+'</div></div></div></div></div>'
    +(th==='loss'?'<div class="dust d1"></div><div class="dust d2"></div><div class="flash"></div>':'')
    +'</div>';
}
function showResult(res,o){
  const th=res==='win'?'win':res==='draw'?'draw':'loss';
  const title={win:'VICTOIRE',draw:'NULLE',loss:'DÉFAITE'}[th];
  const letters=title.split('').map((c,i)=>'<i style="--i:'+i+'">'+c+'</i>').join('');
  box('<div class="rs">'+stageHTML(th)+'<h3 class="rt '+th+'" aria-label="'+title+'">'+letters+'</h3><p class="rtx">'+o.text+'</p>'+(o.chips||'')+'<div class="btns">'+o.btns+'</div></div>');
  $('#ov').classList.add('fx');
  startFX(th);
  bindTilt();
}
function previewResult(res){
  showResult(res,{
    text:{win:'Aperçu de l\'animation de victoire. Glisse le doigt sur le roi pour le faire tourner.',draw:'Aperçu de l\'animation de nulle.',loss:'Aperçu de l\'animation de défaite. Le coach te propose toujours de reprendre ton coup.'}[res],
    btns:'<button type="button" class="btn pri" data-a="close">Fermer</button>'
  });
}
function bindTilt(){
  const st=$('#stage'),ti=$('#tilt');if(!st||!ti||reduce)return;
  st.addEventListener('pointermove',e=>{
    const r=st.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
    ti.style.transform='rotateY('+(x*50).toFixed(1)+'deg) rotateX('+(-y*24).toFixed(1)+'deg)';
  });
  st.addEventListener('pointerleave',()=>{ti.style.transform='';});
}

/* ----- Particules : confettis 3D (victoire), braises (défaite) ----- */
let FX=null;
function stopFX(){
  if(FX){FX.stop();FX=null;}
}
function startFX(th){
  stopFX();
  if(reduce||th==='draw')return;
  const cv=$('#fx');if(!cv)return;
  const ctx=cv.getContext('2d');if(!ctx)return;
  const dpr=Math.min(2,window.devicePixelRatio||1);
  const W=cv.width=Math.round(innerWidth*dpr),H=cv.height=Math.round(innerHeight*dpr);
  const ps=[];let alive=true,raf=0,burst1=false,burst2=false;
  const t0=performance.now();
  const cols=['#F2B134','#FFD983','#EDE6D3','#6B87AD','#B7B2A4','#F6C65B'];
  const burst=(n,cx,cy)=>{
    for(let i=0;i<n;i++){
      const a=-Math.PI/2+(Math.random()-.5)*2.3,sp=(6+Math.random()*11)*dpr;
      ps.push({x:cx,y:cy,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,w:(5+Math.random()*7)*dpr,h:(9+Math.random()*9)*dpr,r:Math.random()*6,vr:(Math.random()-.5)*.35,ph:Math.random()*6,dph:.08+Math.random()*.2,c:cols[i%cols.length],g:.2*dpr,dr:.986});
    }
  };
  const rain=()=>{ps.push({x:Math.random()*W,y:-20*dpr,vx:(Math.random()-.5)*1.2*dpr,vy:(1+Math.random()*2.2)*dpr,w:(5+Math.random()*6)*dpr,h:(8+Math.random()*8)*dpr,r:Math.random()*6,vr:(Math.random()-.5)*.25,ph:Math.random()*6,dph:.07+Math.random()*.16,c:cols[Math.floor(Math.random()*cols.length)],g:.015*dpr,dr:.998});};
  const ember=()=>{ps.push({x:Math.random()*W,y:H+10*dpr,vx:(Math.random()-.5)*.5*dpr,vy:-(.5+Math.random()*1.3)*dpr,s:(1.2+Math.random()*2.6)*dpr,a:.9,ph:Math.random()*6,c:Math.random()<.65?'229,96,77':'237,230,211'});};
  function frame(now){
    if(!alive)return;
    const t=(now-t0)/1000;
    ctx.clearRect(0,0,W,H);
    if(th==='win'){
      if(!burst1&&t>.95){burst1=true;burst(120,W/2,H*.36);}
      if(!burst2&&t>1.4){burst2=true;burst(70,W*.3,H*.42);burst(70,W*.7,H*.42);}
      if(t>1.2&&t<5.5)for(let i=0;i<2;i++)rain();
      for(let i=ps.length-1;i>=0;i--){
        const p=ps[i];
        p.vx*=p.dr;p.vy=p.vy*p.dr+p.g;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;p.ph+=p.dph;
        if(p.y>H+40*dpr){ps.splice(i,1);continue;}
        ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.r);ctx.scale(1,Math.cos(p.ph));
        ctx.fillStyle=p.c;ctx.fillRect(-p.w/2,-p.h/2,p.w,p.h);ctx.restore();
      }
      if(t<6||ps.length)raf=requestAnimationFrame(frame);else alive=false;
    }else{
      if(t>1.6&&t<14&&ps.length<46&&Math.random()<.45)ember();
      for(let i=ps.length-1;i>=0;i--){
        const p=ps[i];
        p.ph+=.04;p.x+=p.vx+Math.sin(p.ph)*.35*dpr;p.y+=p.vy;p.a-=.0035;
        if(p.a<=0||p.y<-20){ps.splice(i,1);continue;}
        ctx.fillStyle='rgba('+p.c+','+p.a.toFixed(2)+')';
        ctx.beginPath();ctx.arc(p.x,p.y,p.s,0,6.283);ctx.fill();
      }
      if(t<14||ps.length)raf=requestAnimationFrame(frame);else alive=false;
    }
  }
  raf=requestAnimationFrame(frame);
  FX={stop(){alive=false;cancelAnimationFrame(raf);ctx.clearRect(0,0,W,H);}};
}
$('#pv-seg').addEventListener('click',e=>{const b=e.target.closest('[data-r]');if(b)previewResult(b.dataset.r);});

/* ===== Parties classées : abandon ===== */
function rankedResign(){
  const g=G;if(!g||!g.ranked)return;
  closeBox();g.busy=true;g.sending=true;render();
  Net.post('api/game/resign',{gameId:g.ranked.id}).then(r=>{
    if(g!==G)return;
    ME=r.me;g.sending=false;g.busy=false;g.srvOver=r.over;g.finalAt=0;g.over={kind:'resign',res:'loss'};g.eval=-99999;g.thr=[];
    render();showOver();
  }).catch(e=>{if(g!==G)return;g.sending=false;g.busy=false;toast(errMsg(e));render();});
}

/* ===== Écran « Jouer » : type de partie, reprise ===== */
let kindTouched=false;
function renderClan(){
  for(const b of $('#kinds').children)b.setAttribute('aria-pressed',String(b.dataset.k===kind));
  const ranked=kind==='ranked';
  $('#opp-panel').hidden=ranked;$('#lvl-panel').hidden=ranked||manual;
  let t;
  if(!ranked)t='Entraînement : adversaire réel que tu saisis, ou ordinateur. Fonctionne hors-ligne, sans Elo officiel. « Rejouer » est disponible.';
  else if(!ME)t='Connecte-toi (onglet Compte) pour jouer des parties classées : Elo, Pass et parties gratuites sont gérés par le serveur.';
  else{
    const d=ME.daily,n=d.remaining;
    const left=n===null?'parties illimitées (Pass)':n+' partie'+(n>1?'s':'')+' gratuite'+(n>1?'s':'')+' restante'+(n>1?'s':'')+' aujourd\'hui';
    t=ME.username+' · Elo '+ME.elo+' (plafond '+ME.ceiling+') · '+left+'. '
      +(ME.ranked?'Adversaire calibré sur ton niveau, résultat vérifié par le serveur. « Rejouer » est désactivé.':'Sans Pass, ces parties ne font pas évoluer ton Elo : débloque le Pass Simple (400–1 000).');
  }
  $('#kind-help').textContent=t;
  let h='';
  if(ranked&&ME&&ME.active)h='<b>Partie classée en cours</b> · '+Math.ceil(ME.active.moves.length/2)+' coups<div class="actions" style="margin-top:8px"><button class="btn pri" type="button" data-r="rk">Reprendre</button></div>';
  else if(!ranked){const c=readCur();if(c)h='<b>Partie d\'entraînement en cours</b> · '+Math.ceil(c.mv.length/2)+' coups<div class="actions" style="margin-top:8px"><button class="btn pri" type="button" data-r="pr">Reprendre</button><button class="btn" type="button" data-r="del">Abandonner</button></div>';}
  const rp=$('#resume-panel');rp.hidden=!h;rp.innerHTML=h;
}
$('#kinds').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(!b)return;kind=b.dataset.k;kindTouched=true;renderClan();});
$('#resume-panel').addEventListener('click',e=>{
  const b=e.target.closest('[data-r]');if(!b)return;
  if(b.dataset.r==='rk'&&ME&&ME.active)beginRanked({id:ME.active.id,side:ME.active.side,oppElo:ME.active.oppElo,moves:ME.active.moves});
  else if(b.dataset.r==='pr'){const c=readCur();if(c)resumePractice(c);}
  else if(b.dataset.r==='del'){clearCur();renderClan();}
});

/* ===== Écran « Compte » : connexion, Elo, Pass ===== */
let ACC_TAB='login';
const CFG_DEFAULT={tiers:{none:{label:'Gratuit',min:400,max:400,price:0},simple:{label:'Pass Simple',min:400,max:1000,price:2000},max:{label:'Pass Max',min:1000,max:2000,price:4000},premium:{label:'Pass Premium Plus',min:2000,max:3600,price:10000}},order:['simple','max','premium'],freeDaily:5,purchaseInfo:''};
function cfgNow(){return CFG||CFG_DEFAULT;}

const PERKS={none:['5 parties classées par jour','Entraînement illimité hors-ligne','Coach stratégique'],
  simple:['Parties illimitées','Progression Elo 400 → 1\u00a0000','Historique et courbe Elo'],
  max:['Parties illimitées','Progression Elo 1\u00a0000 → 2\u00a0000','Adversaires plus forts'],
  premium:['Parties illimitées','Progression Elo 2\u00a0000 → 3\u00a0600','Niveau expert, rang Légende']};
function pricingHTML(owned){
  const c=cfgNow(),ids=['none'].concat(c.order);
  let h='<h4 style="margin:6px 0 0">Tarifs</h4><div class="pz" id="pz" tabindex="0" aria-label="Choisis ton Pass : fais glisser les cartes">';
  ids.forEach((t,i)=>{
    const x=c.tiers[t]||CFG_DEFAULT.tiers[t],own=t==='none'?false:owned.includes(t);
    h+='<article class="pc pc-'+t+'" data-i="'+i+'"><div class="pc-sh"></div><div class="pc-in"><span class="pc-k">'+(t==='premium'?'Le plus complet':t==='max'?'Populaire':t==='none'?'Pour commencer':'Essentiel')+'</span>'
      +'<h3>'+esc(x.label)+'</h3><div class="pc-p">'+(x.price?'<b>'+x.price.toLocaleString('fr-FR')+'</b> <small>FCFA</small>':'<b>0</b> <small>FCFA</small>')+'</div>'
      +'<div class="pc-e">Elo '+x.min.toLocaleString('fr-FR')+(x.max>x.min?' – '+x.max.toLocaleString('fr-FR'):'')+'</div><ul>'+PERKS[t].map(k=>'<li>'+esc(k)+'</li>').join('')+'</ul>'
      +(t==='none'?'<div class="pc-b off">Inclus</div>':own?'<div class="pc-b own">Actif</div>':'<button type="button" class="pc-b" data-go="'+(ME?'redeem':'signup')+'">'+(ME?'Activer avec un code':'Créer un compte')+'</button>')
      +'</div></article>';
  });
  return h+'</div><div class="pz-dots" id="pz-dots">'+ids.map((_,i)=>'<i data-i="'+i+'"></i>').join('')+'</div>';
}
function initPricing(start){
  const z=$('#pz');if(!z)return;
  const cards=[...z.children],dots=[...document.querySelectorAll('#pz-dots i')];
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf=0;
  function paint(){
    raf=0;const mid=z.scrollLeft+z.clientWidth/2;let best=0,bd=1e9;
    cards.forEach((c,i)=>{
      const d=(c.offsetLeft+c.offsetWidth/2-mid)/c.offsetWidth,a=Math.min(Math.abs(d),2);
      c.style.transform=calm?'none':'translateZ('+(-a*90)+'px) rotateY('+(-Math.max(-1.6,Math.min(1.6,d))*32)+'deg) scale('+(1-a*.08)+')';
      c.style.opacity=String(1-Math.min(a,1.4)*.32);
      c.style.zIndex=String(10-Math.round(a*3));
      if(Math.abs(d)<bd){bd=Math.abs(d);best=i;}
    });
    dots.forEach((e,i)=>e.classList.toggle('on',i===best));
  }
  z.addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(paint);},{passive:true});
  dots.forEach((e,i)=>e.addEventListener('click',()=>z.scrollTo({left:cards[i].offsetLeft-(z.clientWidth-cards[i].offsetWidth)/2,behavior:calm?'auto':'smooth'})));
  const go=cards[Math.min(start,cards.length-1)];
  z.scrollLeft=go.offsetLeft-(z.clientWidth-go.offsetWidth)/2;paint();
}
function oauthHTML(){
  const pv=(cfgNow().providers||[]);if(!pv.length)return '';
  const lab={google:'Google',microsoft:'Microsoft'},ic={google:'G',microsoft:'M'};
  return '<div class="oa">'+pv.map(k=>'<a class="oab oab-'+k+'" href="api/oauth/'+k+'/start"><i>'+ic[k]+'</i>Continuer avec '+lab[k]+'</a>').join('')+'<div class="oa-or"><span>ou avec un pseudo</span></div></div>';
}
function renderAcc(){
  const el=$('#acc-root');
  if(!ME){
    const reg=ACC_TAB==='register';
    el.innerHTML='<h2>'+(gated()?'Bienvenue':'Compte')+'</h2>'+(gated()?'<p class="muted" style="margin:-6px 0 12px">Crée ton compte gratuit pour accéder à VICTOIRE &amp; MAT.</p>':'')+'<div class="panel"><div class="seg" id="acc-tabs"><button type="button" data-t="login" aria-pressed="'+!reg+'">Connexion</button><button type="button" data-t="register" aria-pressed="'+reg+'">Créer un compte</button></div>'
      +oauthHTML()+'<form id="acc-form" novalidate style="display:grid;gap:12px;margin-top:14px">'
      +'<label class="lbl">Pseudo<input class="inp" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="20" required></label>'
      +'<label class="lbl">Mot de passe<input class="inp" name="password" type="password" autocomplete="'+(reg?'new-password':'current-password')+'" maxlength="128" required></label>'
      +'<p class="muted" id="acc-err" role="alert" style="min-height:20px;font-size:13px">'+(reg?'Pseudo : 3 à 20 caractères. Mot de passe : 8 caractères minimum.':'')+'</p>'
      +'<button class="btn pri" type="submit">'+(reg?'Créer mon compte':'Se connecter')+'</button></form></div>'
      +'<div class="panel"><h4 style="margin-top:0">Pourquoi un compte ?</h4><p class="muted" style="font-size:13px">Ton Elo, tes Pass et ton compteur de '+cfgNow().freeDaily+' parties gratuites par jour sont conservés sur le serveur : ils ne peuvent pas être modifiés depuis ton téléphone. L\'entraînement reste libre et hors-ligne.</p></div>'+pricingHTML([]);
    initPricing(2);
    return;
  }
  const c=cfgNow(),d=ME.daily;
  const pct=Math.max(0,Math.min(100,Math.round((ME.elo-400)/Math.max(1,ME.ceiling-400)*100)));
  let h='<h2>Compte</h2><div class="panel"><div class="prog-top"><div><div class="plabel">'+esc(ME.username)+'</div><div class="pscore"><span style="font-family:var(--f-display);font-weight:800;font-size:40px">'+ME.elo+'</span><span class="muted">Elo</span></div></div><span class="chip gold">'+esc(ME.tierLabel)+'</span></div>'
    +'<div class="rbar" style="margin-top:10px"><i style="width:'+(ME.ceiling>400?pct:0)+'%"></i></div>'
    +'<p class="muted" style="font-size:13px;margin-top:6px">'+(ME.ceiling>400?'Plafond actuel : '+ME.ceiling+' (progression dans la limite de ton Pass).':'Sans Pass, l\'Elo reste à 400. Débloque un Pass pour progresser.')+'</p>'
    +'<p style="margin-top:8px">'+(d.remaining===null?'<b>Parties illimitées</b> avec ton Pass.':'<b>'+d.remaining+' / '+d.limit+'</b> parties gratuites restantes aujourd\'hui (remise à zéro à minuit, heure d\'Abidjan).')+'</p>'
    +'<p class="muted" style="font-size:13px;margin-top:4px">'+ME.games+' partie'+(ME.games>1?'s':'')+' · '+ME.wins+' V · '+ME.draws+' N · '+ME.losses+' D</p></div>';
  h+=pricingHTML(ME.passes);
  h+='<div class="panel" id="redeem-box"><h4 style="margin-top:0">Activer un Pass</h4>'
    +'<form id="redeem-form" novalidate style="display:grid;gap:10px"><label class="lbl">Code d\'activation<input class="inp" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="32" placeholder="XXXX-XXXX-XXXX-XXXX"></label>'
    +'<p class="muted" id="red-err" role="alert" style="min-height:20px;font-size:13px"></p><button class="btn pri" type="submit">Activer</button></form>'
    +'<p class="muted" style="font-size:13px;margin-top:10px">'+esc(c.purchaseInfo||'Pour obtenir un code, contacte l\'administrateur de VICTOIRE & MAT.')+' Le Pass débloque la progression de sa tranche : il ne donne pas automatiquement l\'Elo maximum.</p></div>'
    +'<div class="actions"><button class="btn" id="b-logout" type="button">Se déconnecter</button></div>';
  el.innerHTML=h;
  initPricing(Math.max(1,ME.passes.length?cfgNow().order.indexOf(ME.passes[ME.passes.length-1])+2:1));
}
$('#acc-root').addEventListener('click',e=>{
  const g=e.target.closest('[data-go]');
  if(g){if(g.dataset.go==='signup'){ACC_TAB='register';renderAcc();const f=$('#acc-form');if(f)f.scrollIntoView({behavior:'smooth'});}else{const b=$('#redeem-box');if(b){b.scrollIntoView({behavior:'smooth',block:'center'});const i=b.querySelector('input');if(i)i.focus({preventScroll:true});}}return;}
  const t=e.target.closest('#acc-tabs [data-t]');
  if(t){ACC_TAB=t.dataset.t;renderAcc();return;}
  if(e.target.closest('#b-logout')){
    Net.post('api/logout').catch(()=>{}).then(()=>{ME=null;if(G&&G.ranked)G=null;kind='practice';renderAcc();toast('Déconnecté.');});
  }
});
$('#acc-root').addEventListener('submit',async e=>{
  e.preventDefault();
  const f=e.target,btn=f.querySelector('button[type=submit]');
  const err=$('#acc-err'),rerr=$('#red-err');
  btn.disabled=true;
  try{
    if(f.id==='acc-form'){
      const r=await Net.post(ACC_TAB==='login'?'api/login':'api/register',{username:f.username.value.trim(),password:f.password.value});
      ME=r.me;kind='ranked';
      toast(ACC_TAB==='login'?'Connecté.':'Compte créé. Bienvenue !');show('clan');
    }else if(f.id==='redeem-form'){
      const r=await Net.post('api/redeem',{code:f.code.value});
      ME=r.me;toast('Pass activé : '+ME.tierLabel+'.');renderAcc();
    }
  }catch(x){
    const m=errMsg(x);if(f.id==='acc-form'&&err)err.textContent=m;else if(rerr)rerr.textContent=m;
    btn.disabled=false;
  }
});

/* ===== Écran « Réglages » ===== */
function renderSet(){
  $('#about').textContent='VICTOIRE & MAT · version '+APP_VERSION+' · moteur : '+Eng.mode()+'. Application web installable (PWA) : ce n\'est pas un APK et le Play Store n\'est pas nécessaire.';
  if(typeof PWA!=='undefined')PWA.renderSettings();
}
$('#b-wipe').addEventListener('click',()=>box('<h3>Effacer l\'historique ?</h3><p class="muted">Seul l\'historique d\'entraînement de cet appareil sera effacé. Ton compte, ton Elo et tes parties classées ne sont pas touchés.</p><div class="btns"><button type="button" class="btn pri" data-a="close">Annuler</button><button type="button" class="btn" data-a="wipe-yes">Effacer</button></div>'));
$('#hsrc').addEventListener('click',e=>{const b=e.target.closest('[data-h]');if(!b)return;HSRC=b.dataset.h;renderHist();});

/* ===== Bouton Retour d'Android ===== */
addEventListener('popstate',e=>{
  if(!$('#ov').hidden){closeBox();try{history.pushState({s:CUR_SCREEN},'');}catch(x){}return;}
  let s=e.state&&e.state.s;
  if(s==='game'&&!G)s='clan';
  if(s&&s!==CUR_SCREEN&&SCREENS.includes(s)&&s!=='logo')show(s,'none');
});

/* ===== Démarrage du compte ===== */
function oauthHash(){
  const h=location.hash;if(!/^#oauth(_err=|=)/.test(h))return;
  history.replaceState(null,'',location.pathname+location.search);
  if(h==='#oauth=ok'){kind='ranked';setTimeout(()=>toast('Connecté.'),300);}
  else{const k=h.split('=')[1];setTimeout(()=>toast(ERR[k]||ERR.echec),300);}
  show(ME?'clan':'acc');
}
async function initAccount(){
  try{CFG=await Net.get('api/config');SRV='ok';}catch(e){SRV=(e&&e.error==='serveur_absent')||!e||!e.status?'absent':'ok';}
  try{const r=await Net.get('api/me');ME=r.me;SRV='ok';if(!kindTouched)kind='ranked';}catch(e){ME=null;}
  if(CUR_SCREEN!=='logo'&&gated()){show('acc','replace');return;}
  if(CUR_SCREEN==='clan')renderClan();else if(CUR_SCREEN==='acc')renderAcc();
  oauthHash();
}
initAccount();

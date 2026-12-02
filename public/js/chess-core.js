/* VICTOIRE & MAT — moteur d'échecs partagé (navigateur, Web Worker, Node). Aucune dépendance. */
(function(root){
const FILES='abcdefgh';
const GL={k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟︎'};
const NAME_FR={k:'roi',q:'dame',r:'tour',b:'fou',n:'cavalier',p:'pion'};
const ART={k:'le roi',q:'la dame',r:'la tour',b:'le fou',n:'le cavalier',p:'le pion'};
const LETTER={k:'R',q:'D',r:'T',b:'F',n:'C',p:''};
const VAL={p:100,n:320,b:330,r:500,q:900,k:0};
const KN=[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
const DG=[[-1,-1],[-1,1],[1,-1],[1,1]], OR=[[-1,0],[1,0],[0,-1],[0,1]], AL=DG.concat(OR);
const START='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
const sqName=i=>FILES[i&7]+(8-(i>>3));
const isW=p=>p<'a';
const col=p=>p?(isW(p)?'w':'b'):'';
const other=c=>c==='w'?'b':'w';

function newState(){
  const b=[];
  for(const ch of START.replace(/\//g,'')){ if(ch>='1'&&ch<='8'){for(let k=0;k<+ch;k++)b.push('');} else b.push(ch); }
  return {b,turn:'w',cast:{K:1,Q:1,k:1,q:1},ep:-1,half:0,full:1};
}
function kingSq(b,c){const k=c==='w'?'K':'k';for(let i=0;i<64;i++)if(b[i]===k)return i;return -1;}
function attacked(b,sq,by){
  const r=sq>>3,c=sq&7,w=by==='w';
  const pr=w?r+1:r-1,P=w?'P':'p';
  for(const dc of[-1,1]){const cc=c+dc;if(pr>=0&&pr<8&&cc>=0&&cc<8&&b[pr*8+cc]===P)return true;}
  const N=w?'N':'n',K=w?'K':'k',B=w?'B':'b',R=w?'R':'r',Q=w?'Q':'q';
  for(const [dr,dc] of KN){const rr=r+dr,cc=c+dc;if(rr>=0&&rr<8&&cc>=0&&cc<8&&b[rr*8+cc]===N)return true;}
  for(const [dr,dc] of AL){const rr=r+dr,cc=c+dc;if(rr>=0&&rr<8&&cc>=0&&cc<8&&b[rr*8+cc]===K)return true;}
  for(const [dr,dc] of DG){let rr=r+dr,cc=c+dc;while(rr>=0&&rr<8&&cc>=0&&cc<8){const p=b[rr*8+cc];if(p){if(p===B||p===Q)return true;break;}rr+=dr;cc+=dc;}}
  for(const [dr,dc] of OR){let rr=r+dr,cc=c+dc;while(rr>=0&&rr<8&&cc>=0&&cc<8){const p=b[rr*8+cc];if(p){if(p===R||p===Q)return true;break;}rr+=dr;cc+=dc;}}
  return false;
}
function pseudo(s){
  const b=s.b,me=s.turn,res=[];
  for(let i=0;i<64;i++){
    const p=b[i];if(!p||col(p)!==me)continue;
    const r=i>>3,c=i&7,t=p.toLowerCase();
    if(t==='p'){
      const dir=me==='w'?-1:1,st=me==='w'?6:1,last=me==='w'?0:7,r1=r+dir;
      const push=(to,cap)=>{const m={f:i,t:to};if(cap)m.cap=cap;if((to>>3)===last)m.pc='q';res.push(m);};
      if(r1>=0&&r1<8){
        if(!b[r1*8+c]){push(r1*8+c);if(r===st&&!b[(r+2*dir)*8+c])res.push({f:i,t:(r+2*dir)*8+c,dbl:1});}
        for(const dc of[-1,1]){const cc=c+dc;if(cc<0||cc>7)continue;const to=r1*8+cc,q=b[to];
          if(q&&col(q)!==me)push(to,q);
          else if(to===s.ep)res.push({f:i,t:to,cap:me==='w'?'p':'P',ep:1});}
      }
    } else if(t==='n'){
      for(const [dr,dc] of KN){const rr=r+dr,cc=c+dc;if(rr<0||rr>7||cc<0||cc>7)continue;const to=rr*8+cc,q=b[to];
        if(!q)res.push({f:i,t:to});else if(col(q)!==me)res.push({f:i,t:to,cap:q});}
    } else if(t==='k'){
      for(const [dr,dc] of AL){const rr=r+dr,cc=c+dc;if(rr<0||rr>7||cc<0||cc>7)continue;const to=rr*8+cc,q=b[to];
        if(!q)res.push({f:i,t:to});else if(col(q)!==me)res.push({f:i,t:to,cap:q});}
      const home=me==='w'?60:4,opp=other(me),rk=me==='w'?'R':'r';
      if(i===home&&!attacked(b,i,opp)){
        if(s.cast[me==='w'?'K':'k']&&b[home+3]===rk&&!b[home+1]&&!b[home+2]&&!attacked(b,home+1,opp)&&!attacked(b,home+2,opp))res.push({f:i,t:home+2,cs:'K'});
        if(s.cast[me==='w'?'Q':'q']&&b[home-4]===rk&&!b[home-1]&&!b[home-2]&&!b[home-3]&&!attacked(b,home-1,opp)&&!attacked(b,home-2,opp))res.push({f:i,t:home-2,cs:'Q'});
      }
    } else {
      const dirs=t==='b'?DG:t==='r'?OR:AL;
      for(const [dr,dc] of dirs){let rr=r+dr,cc=c+dc;
        while(rr>=0&&rr<8&&cc>=0&&cc<8){const to=rr*8+cc,q=b[to];
          if(!q)res.push({f:i,t:to});else{if(col(q)!==me)res.push({f:i,t:to,cap:q});break;}
          rr+=dr;cc+=dc;}}
    }
  }
  return res;
}
function apply(s,m){
  const b=s.b.slice(),p=b[m.f],me=s.turn;
  b[m.t]=m.pc?(me==='w'?m.pc.toUpperCase():m.pc):p;b[m.f]='';
  if(m.ep)b[m.t+(me==='w'?8:-8)]='';
  if(m.cs){const h=me==='w'?60:4;if(m.cs==='K'){b[h+1]=b[h+3];b[h+3]='';}else{b[h-1]=b[h-4];b[h-4]='';}}
  const cast={K:s.cast.K,Q:s.cast.Q,k:s.cast.k,q:s.cast.q};
  if(p==='K'){cast.K=0;cast.Q=0;}if(p==='k'){cast.k=0;cast.q=0;}
  if(m.f===63||m.t===63)cast.K=0;if(m.f===56||m.t===56)cast.Q=0;
  if(m.f===7||m.t===7)cast.k=0;if(m.f===0||m.t===0)cast.q=0;
  return {b,turn:other(me),cast,ep:m.dbl?(m.f+m.t)/2:-1,half:(p.toLowerCase()==='p'||m.cap)?0:s.half+1,full:s.full+(me==='b'?1:0)};
}
function okMove(me,ns){const k=kingSq(ns.b,me);return k>=0&&!attacked(ns.b,k,other(me));}
function legal(s){const out=[];for(const m of pseudo(s)){if(okMove(s.turn,apply(s,m)))out.push(m);}return out;}
function inCheck(s){const k=kingSq(s.b,s.turn);return k>=0&&attacked(s.b,k,other(s.turn));}

function evalW(s){
  const b=s.b;let sc=0,mat=0,wk=-1,bk=-1;
  for(let i=0;i<64;i++){
    const p=b[i];if(!p)continue;const t=p.toLowerCase(),w=isW(p);
    if(t==='k'){if(w)wk=i;else bk=i;continue;}
    const r=i>>3,c=i&7;let v=VAL[t];const cd=Math.abs(3.5-c)+Math.abs(3.5-r);
    if(t==='n'||t==='b')v+=(7-cd)*4;
    else if(t==='p'){const adv=w?6-r:r-1;v+=adv*6+((c>=2&&c<=5)?adv*3:0);}
    else if(t==='r'){if(w?r===1:r===6)v+=12;}
    if(t!=='p')mat+=VAL[t];
    sc+=w?v:-v;
  }
  const endg=mat<2600;
  for(const [k,w] of [[wk,1],[bk,-1]]){
    if(k<0)continue;const r=k>>3,c=k&7;let v;
    if(endg)v=(7-(Math.abs(3.5-c)+Math.abs(3.5-r)))*9;
    else{const home=w===1?7:0;v=-Math.abs(r-home)*14+((c>=6||c<=2)?22:0);}
    sc+=w*v;
  }
  return sc;
}
const ev=s=>s.turn==='w'?evalW(s):-evalW(s);
function order(s,ms){
  for(const m of ms){m.o=(m.cap?10*VAL[m.cap.toLowerCase()]-VAL[s.b[m.f].toLowerCase()]:0)+(m.pc?800:0);}
  ms.sort((a,b)=>b.o-a.o);
}
function qs(s,alpha,beta,qd){
  const stand=ev(s);if(qd<=0)return stand;if(stand>=beta)return beta;if(stand>alpha)alpha=stand;
  const caps=pseudo(s).filter(m=>m.cap);order(s,caps);
  for(const m of caps){const ns=apply(s,m);if(!okMove(s.turn,ns))continue;
    const sc=-qs(ns,-beta,-alpha,qd-1);if(sc>=beta)return beta;if(sc>alpha)alpha=sc;}
  return alpha;
}
function search(s,d,alpha,beta,ply){
  if(s.half>=100)return 0;
  if(d<=0)return qs(s,alpha,beta,3);
  const ms=pseudo(s);order(s,ms);let best=-Infinity,n=0;
  for(const m of ms){const ns=apply(s,m);if(!okMove(s.turn,ns))continue;n++;
    const sc=-search(ns,d-1,-beta,-alpha,ply+1);
    if(sc>best){best=sc;if(sc>alpha)alpha=sc;}if(alpha>=beta)break;}
  if(n===0)return inCheck(s)?-99999+ply:0;
  return best;
}
function rootScores(s,d){
  const ms=legal(s);order(s,ms);const out=[];
  for(const m of ms){const ns=apply(s,m);out.push({m,sc:-search(ns,d-1,-Infinity,Infinity,1)});}
  out.sort((a,b)=>b.sc-a.sc);return out;
}

/* Fin de partie */
function epReal(s){if(s.ep<0)return -1;const P=s.turn==='w'?'P':'p',r=s.ep>>3,c=s.ep&7,rr=s.turn==='w'?r+1:r-1;if(rr<0||rr>7)return -1;
  for(const dc of[-1,1]){const cc=c+dc;if(cc>=0&&cc<8&&s.b[rr*8+cc]===P){const m={f:rr*8+cc,t:s.ep,cap:s.turn==='w'?'p':'P',ep:1};if(okMove(s.turn,apply(s,m)))return s.ep;}}
  return -1;}
function posKey(s){return s.b.map(p=>p||'.').join('')+s.turn+s.cast.K+s.cast.Q+s.cast.k+s.cast.q+epReal(s);}
function insufficient(b){
  const idx=[];for(let i=0;i<64;i++){const p=b[i];if(p&&p.toLowerCase()!=='k')idx.push(i);}
  if(!idx.length)return true;
  if(idx.length===1)return /[nb]/i.test(b[idx[0]]);
  // uniquement des fous, tous sur des cases de même couleur (quel que soit le camp) : mat impossible
  if(idx.every(i=>b[i].toLowerCase()==='b')){const c0=((idx[0]>>3)+(idx[0]&7))&1;return idx.every(i=>(((i>>3)+(i&7))&1)===c0);}
  return false;
}
function endCheck(s,keys){
  if(!legal(s).length)return inCheck(s)?{kind:'mate',winner:other(s.turn)}:{kind:'pat'};
  if(s.half>=100)return {kind:'50'};
  if(insufficient(s.b))return {kind:'mat'};
  const k=posKey(s);let n=0;for(const x of keys)if(x===k)n++;
  if(n>=3)return {kind:'rep'};
  return null;
}

/* Texte des coups et explications du coach */
function moveText(s,m){
  let t;
  if(m.cs)t=m.cs==='K'?'O-O':'O-O-O';
  else{const p=s.b[m.f].toLowerCase();t=LETTER[p]+sqName(m.f)+(m.cap?'x':'-')+sqName(m.t)+(m.pc?'='+LETTER[m.pc]:'');}
  const ns=apply(s,m);
  if(inCheck(ns))t+=legal(ns).length?'+':'#';
  return t;
}
function describe(s,m){
  const p=s.b[m.f].toLowerCase(),ns=apply(s,m),chk=inCheck(ns);
  if(m.cs)return 'Roque : le roi se met à l\'abri et la tour entre en jeu.';
  if(chk&&!legal(ns).length)return 'Échec et mat !';
  if(m.pc)return 'Promotion : le pion devient '+ART[m.pc]+'.';
  if(m.cap)return 'Prend '+ART[m.cap.toLowerCase()]+' en '+sqName(m.t)+(chk?' avec échec':'')+'.';
  if(chk)return 'Donne échec et force la réponse.';
  const back=isW(s.b[m.f])?7:0;
  if((p==='n'||p==='b')&&(m.f>>3)===back)return 'Développe '+ART[p]+' vers le centre.';
  if(p==='p'&&[3,4].includes(m.t>>3)&&[3,4].includes(m.t&7))return 'Un pion prend le centre.';
  if(p==='p')return 'Avance un pion pour gagner de l\'espace.';
  if(p==='r')return 'Place la tour sur une ligne plus active.';
  if(p==='k')return 'Met le roi en sécurité.';
  return 'Améliore la position de '+ART[p]+'.';
}
function analyze(s,me){
  const b=s.b,opp=other(me),mine=me==='w'?'P':'p',theirs=me==='w'?'p':'P',dir=me==='w'?-1:1;
  let mat=0;
  for(const p of b){if(p){const t=p.toLowerCase();if(t!=='p'&&t!=='k')mat+=VAL[t];}}
  const phase=(s.full<=8&&mat>=5000)?'Ouverture':mat<2600?'Finale':'Milieu de partie';
  const strat={
    'Ouverture':'Occupe le centre (e4, d4), sors cavaliers et fous, puis fais le roque. Évite de jouer deux fois la même pièce.',
    'Milieu de partie':'Cherche les pièces non protégées, crée des menaces doubles et garde ton roi à l\'abri. Échange quand tu es devant.',
    'Finale':'Active ton roi, pousse le pion passé et garde tes pions protégés. Si tu es en difficulté, vise la nulle : pat ou répétition.'
  }[phase];
  const pawns=[];
  for(let i=0;i<64;i++){
    if(b[i]!==mine)continue;
    const r=i>>3,c=i&7,tags=[];let adj=false,dbl=false,passed=true;
    for(let j=0;j<64;j++){
      const cj=j&7,rj=j>>3;
      if(b[j]===mine&&j!==i){if(cj===c)dbl=true;if(Math.abs(cj-c)===1)adj=true;}
      if(b[j]===theirs&&Math.abs(cj-c)<=1&&(me==='w'?rj<r:rj>r))passed=false;
    }
    if(!adj)tags.push('isolé');if(dbl)tags.push('doublé');if(passed)tags.push('passé');
    const prot=attacked(b,i,me),att=attacked(b,i,opp);let danger=false;
    if(att&&!prot){tags.push('en danger');danger=true;}else if(att)tags.push('attaqué');else if(prot)tags.push('protégé');
    const ahead=b[i+dir*8];if(ahead&&col(ahead)===opp)tags.push('bloqué');
    pawns.push({sq:sqName(i),tags:tags.length?tags:['calme'],danger,adv:me==='w'?6-r:r-1});
  }
  pawns.sort((a,b2)=>b2.adv-a.adv);
  const threats=[],chances=[];
  for(let i=0;i<64;i++){
    const p=b[i];if(!p)continue;const t=p.toLowerCase();if(t==='k')continue;
    if(col(p)===me&&attacked(b,i,opp)&&!attacked(b,i,me))threats.push('Ton '+NAME_FR[t]+' en '+sqName(i)+' est en prise.');
    if(col(p)===opp&&attacked(b,i,me)&&!attacked(b,i,opp))chances.push('Tu peux prendre '+ART[t]+' en '+sqName(i)+'.');
  }
  return {phase,strat,pawns,threats,chances};
}

/* ===== Recherche avec ligne principale (mat forcé, ligne conseillée) ===== */
let PV=[],PVL=[],DL=0,ABORT=false,NODES=0;
function pvs(s,d,alpha,beta,ply){
  PVL[ply]=ply;
  if(ABORT)return 0;
  if((++NODES&1023)===0&&Date.now()>DL){ABORT=true;return 0;}
  if(s.half>=100)return 0;
  if(d<=0)return qs(s,alpha,beta,3);
  if(!PV[ply])PV[ply]=[];
  const ms=pseudo(s);order(s,ms);let best=-Infinity,n=0;
  for(const m of ms){
    const ns=apply(s,m);if(!okMove(s.turn,ns))continue;n++;
    const sc=-pvs(ns,d-1,-beta,-alpha,ply+1);
    if(ABORT)return 0;
    if(sc>best){best=sc;if(sc>alpha){alpha=sc;PV[ply][ply]=m;for(let j=ply+1;j<PVL[ply+1];j++)PV[ply][j]=PV[ply+1][j];PVL[ply]=PVL[ply+1];}}
    if(alpha>=beta)break;
  }
  if(n===0)return inCheck(s)?-99999+ply:0;
  return best;
}
function deepen(s,maxD,ms){
  DL=Date.now()+ms;ABORT=false;NODES=0;let res=null;
  for(let d=1;d<=maxD;d++){
    PV.length=0;PVL.length=0;
    const sc=pvs(s,d,-Infinity,Infinity,0);
    if(ABORT)break;
    res={d,score:sc,line:(PV[0]||[]).slice(0,PVL[0])};
    if(Math.abs(sc)>90000)break;
  }
  return res;
}
function lineText(s,line){
  let cur=s,out=[],first=true;
  for(const m of line){
    const t=moveText(cur,m);
    if(cur.turn==='w')out.push(cur.full+'. '+t);else out.push(first?cur.full+'… '+t:t);
    first=false;cur=apply(cur,m);
  }
  return out.join('  ');
}

/* ===== Outils d'analyse ===== */
function attacksFrom(b,i){
  const p=b[i];if(!p)return[];
  const t=p.toLowerCase(),r=i>>3,c=i&7,out=[];
  if(t==='p'){const rr=isW(p)?r-1:r+1;if(rr>=0&&rr<8){if(c>0)out.push(rr*8+c-1);if(c<7)out.push(rr*8+c+1);}return out;}
  if(t==='n'||t==='k'){for(const [dr,dc] of (t==='n'?KN:AL)){const rr=r+dr,cc=c+dc;if(rr>=0&&rr<8&&cc>=0&&cc<8)out.push(rr*8+cc);}return out;}
  const dirs=t==='b'?DG:t==='r'?OR:AL;
  for(const [dr,dc] of dirs){let rr=r+dr,cc=c+dc;while(rr>=0&&rr<8&&cc>=0&&cc<8){const j=rr*8+cc;out.push(j);if(b[j])break;rr+=dr;cc+=dc;}}
  return out;
}
function attackersOf(b,sq,by){const out=[];for(let i=0;i<64;i++){const p=b[i];if(p&&col(p)===by&&attacksFrom(b,i).includes(sq))out.push(i);}return out;}
function matOf(b){let m=0;for(const p of b){if(p){const t=p.toLowerCase();if(t!=='p'&&t!=='k')m+=VAL[t];}}return m;}
function material(b,c){let m=0;for(const p of b){if(p&&col(p)===c)m+=VAL[p.toLowerCase()];}return m;}
function control(b){
  const w=new Set(),k=new Set();
  for(let i=0;i<64;i++){const p=b[i];if(!p)continue;const st=isW(p)?w:k;for(const j of attacksFrom(b,i))st.add(j);}
  return {w:w.size,b:k.size};
}
function zoneOf(ek){
  const z=new Set(),kr=ek>>3,kc=ek&7;
  for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const rr=kr+dr,cc=kc+dc;if(rr>=0&&rr<8&&cc>=0&&cc<8)z.add(rr*8+cc);}
  return z;
}

/* ===== Techniques tactiques d'un coup ===== */
const PRIO=['Échec et mat','Mat du couloir','Menace de mat','Échec double','Fourchette','Clouage absolu','Clouage','Enfilade','Échec à la découverte','Attaque à la découverte','Capture gratuite','Promotion','Échange favorable','Sacrifice calculé','Échec','Attaque du roi','Menace de capture','Pion passé','Colonne ouverte','Colonne semi-ouverte','Roque','Développement','Contrôle du centre','Centralisation','Activation du roi','Échange','Coup positionnel'];
const KEYT=['Échec et mat','Mat du couloir','Menace de mat','Échec double','Fourchette','Clouage absolu','Clouage','Enfilade','Échec à la découverte','Attaque à la découverte','Capture gratuite','Promotion','Échange favorable','Sacrifice calculé'];
function tactics(s,m,isBest){
  const me=s.turn,opp=other(me),b=s.b,p=b[m.f],t=p.toLowerCase();
  const ns=apply(s,m),nb=ns.b,tags=[];
  const mt=m.pc||t,mv=VAL[mt]||0;
  const ek=kingSq(nb,opp);
  const chk=inCheck(ns),nl=chk?legal(ns):null,mate=chk&&nl.length===0;
  const lowAtt=()=>{let lo=1e9;for(const i of attackersOf(nb,m.t,opp)){const x=nb[i].toLowerCase();lo=Math.min(lo,x==='k'?2000:VAL[x]);}return lo;};
  const att=attacked(nb,m.t,opp);
  const hang=att&&(!attacked(nb,m.t,me)||lowAtt()<mv-20);

  if(mate){
    tags.push('Échec et mat');
    if(ek>=0&&((ek>>3)===0||(ek>>3)===7)&&(mt==='r'||mt==='q')&&(m.t>>3)===(ek>>3))tags.push('Mat du couloir');
  }else if(chk){
    if(attackersOf(nb,ek,me).length>=2)tags.push('Échec double');
    else if(!attacksFrom(nb,m.t).includes(ek))tags.push('Échec à la découverte');
    else tags.push('Échec');
  }
  if(m.cap){
    const cv=VAL[m.cap.toLowerCase()];
    if(!attacked(nb,m.t,opp))tags.push('Capture gratuite');
    else if(cv>mv+20)tags.push('Échange favorable');
    else if(cv>=mv-20)tags.push('Échange');
    else if(isBest)tags.push('Sacrifice calculé');
  }else if(isBest&&hang)tags.push('Sacrifice calculé');

  const tg=attacksFrom(nb,m.t).filter(j=>nb[j]&&col(nb[j])===opp);
  let forkN=0;
  for(const j of tg){const x=nb[j].toLowerCase();if(x==='k'||VAL[x]>mv+20||!attacked(nb,j,opp))forkN++;}
  if(forkN>=2&&(!hang||chk)&&!mate)tags.push('Fourchette');

  if(mt==='b'||mt==='r'||mt==='q'){
    const dirs=mt==='b'?DG:mt==='r'?OR:AL,r0=m.t>>3,c0=m.t&7;
    for(const [dr,dc] of dirs){
      let rr=r0+dr,cc=c0+dc,x=-1;
      while(rr>=0&&rr<8&&cc>=0&&cc<8){const j=rr*8+cc;if(nb[j]){x=j;break;}rr+=dr;cc+=dc;}
      if(x<0||col(nb[x])!==opp)continue;
      rr+=dr;cc+=dc;let y=-1;
      while(rr>=0&&rr<8&&cc>=0&&cc<8){const j=rr*8+cc;if(nb[j]){y=j;break;}rr+=dr;cc+=dc;}
      if(y<0||col(nb[y])!==opp)continue;
      const xt=nb[x].toLowerCase(),yt=nb[y].toLowerCase();
      if(xt==='k'){if(VAL[yt]>=500||(VAL[yt]>=300&&!attacked(nb,y,opp)))tags.push('Enfilade');}
      else if(yt==='k')tags.push('Clouage absolu');
      else if(VAL[yt]>VAL[xt]+20)tags.push('Clouage');
      else if(VAL[xt]>VAL[yt]+20&&VAL[xt]>=500)tags.push('Enfilade');
    }
  }
  if(!mate){
    for(let i=0;i<64;i++){
      const q=b[i];if(!q||col(q)!==me||i===m.f)continue;
      const qt=q.toLowerCase();if(qt!=='b'&&qt!=='r'&&qt!=='q')continue;
      const before=new Set(attacksFrom(b,i)),after=attacksFrom(nb,i);
      for(const j of after){
        if(before.has(j))continue;const x=nb[j];if(!x||col(x)!==opp)continue;
        const xt=x.toLowerCase();
        if(xt==='k'){if(!tags.includes('Échec à la découverte')&&!tags.includes('Échec double'))tags.push('Échec à la découverte');}
        else if(VAL[xt]>=300||!attacked(nb,j,opp))tags.push('Attaque à la découverte');
      }
    }
  }
  if(!chk&&!hang){
    const s2={b:nb,turn:me,cast:ns.cast,ep:-1,half:0,full:ns.full};
    for(const m2 of legal(s2)){const n2=apply(s2,m2);if(inCheck(n2)&&legal(n2).length===0){tags.push('Menace de mat');break;}}
  }
  if(m.pc)tags.push('Promotion');
  if(m.cs)tags.push('Roque');
  const hr=me==='w'?7:0;
  if((t==='n'||t==='b')&&(m.f>>3)===hr)tags.push('Développement');
  if(t==='p'&&!m.pc){
    const r=m.t>>3,c=m.t&7;
    if(r>=3&&r<=4&&c>=3&&c<=4)tags.push('Contrôle du centre');
    let pass=true;
    for(let j=0;j<64;j++){if(nb[j]===(me==='w'?'p':'P')&&Math.abs((j&7)-c)<=1&&(me==='w'?(j>>3)<r:(j>>3)>r))pass=false;}
    if(pass&&(me==='w'?6-r:r-1)>=3)tags.push('Pion passé');
  }
  if((t==='n'||t==='b')&&(m.t>>3)>=2&&(m.t>>3)<=5&&(m.t&7)>=2&&(m.t&7)<=5)tags.push('Centralisation');
  if(t==='r'){
    const f=m.t&7;let own=0,their=0;
    for(let j=f;j<64;j+=8){if(nb[j]===(me==='w'?'P':'p'))own++;if(nb[j]===(me==='w'?'p':'P'))their++;}
    if(!own&&!their)tags.push('Colonne ouverte');else if(!own)tags.push('Colonne semi-ouverte');
  }
  if(t==='k'&&!m.cs&&matOf(b)<2600)tags.push('Activation du roi');
  if(!mate&&ek>=0&&t!=='k'){
    const zone=zoneOf(ek);
    const cnt=bb=>{let n=0;for(let i=0;i<64;i++){const q=bb[i];if(q&&col(q)===me){for(const j of attacksFrom(bb,i))if(zone.has(j))n++;}}return n;};
    if(cnt(nb)>=cnt(b)+2)tags.push('Attaque du roi');
  }
  if(!tags.length){
    const und=tg.some(j=>{const x=nb[j].toLowerCase();return x!=='p'&&x!=='k'&&(VAL[x]>mv||!attacked(nb,j,opp));});
    tags.push(und?'Menace de capture':'Coup positionnel');
  }
  const idx=x=>{const k=PRIO.indexOf(x);return k<0?99:k;};
  return [...new Set(tags)].sort((x,y)=>idx(x)-idx(y));
}
function opportunities(s){
  const out=[];
  for(const m of legal(s)){
    if(m.cap&&m.cap.toLowerCase()==='k')continue;
    const tg=tactics(s,m,false).filter(x=>KEYT.includes(x));
    if(tg.length)out.push({m,txt:moveText(s,m),tags:tg,pr:Math.min(...tg.map(x=>KEYT.indexOf(x)))});
  }
  out.sort((a,b)=>a.pr-b.pr);
  return out.slice(0,5);
}

/* ===== Plan de victoire en 19 coups ===== */
function planInfo(s,me,mateSoon){
  const b=s.b,opp=other(me),hr=me==='w'?7:0,startRow=me==='w'?6:1,mk=kingSq(b,me),ek=kingSq(b,opp);
  const myP=me==='w'?'P':'p',thP=me==='w'?'p':'P';
  let dev=0,cen=0,openRook=false,passed=false;
  for(let i=0;i<64;i++){
    const p=b[i];if(!p||col(p)!==me)continue;
    const t=p.toLowerCase(),r=i>>3,c=i&7;
    if((t==='n'||t==='b')&&r!==hr)dev++;
    if(t==='p'&&(c===3||c===4)&&r!==startRow)cen++;
    if(t==='r'){let own=0;for(let j=c;j<64;j+=8)if(b[j]===myP)own++;if(!own)openRook=true;}
    if(t==='p'){
      let ps=true;
      for(let j=0;j<64;j++)if(b[j]===thP&&Math.abs((j&7)-c)<=1&&(me==='w'?(j>>3)<r:(j>>3)>r))ps=false;
      if(ps&&(me==='w'?6-r:r-1)>=3)passed=true;
    }
  }
  const endg=matOf(b)<2600;
  const mc=mk&7;
  const castled=endg||((mk>>3)===hr&&(mc===6||mc===2||mc===1));
  let press=0;
  if(ek>=0){const zone=zoneOf(ek);for(let i=0;i<64;i++){const p=b[i];if(p&&col(p)===me&&attacksFrom(b,i).some(j=>zone.has(j)))press++;}}
  const diff=material(b,me)-material(b,opp);
  const phases=[
    {name:'Développer',range:'coups 1 à 6',items:[{t:'Centre occupé (pions d et e)',ok:cen>=1},{t:'3 pièces légères sorties',ok:dev>=3},{t:'Roi en sécurité',ok:castled}]},
    {name:'Prendre l\'initiative',range:'coups 7 à 13',items:[{t:'Tour sur une colonne ouverte',ok:openRook},{t:'2 pièces ou plus contre le roi adverse',ok:press>=2},{t:'Avantage matériel',ok:diff>=100}]},
    {name:'Conclure',range:'coups 14 à 19',items:[{t:'Avance nette d\'au moins 3 pions',ok:diff>=300},{t:'Pion passé avancé',ok:passed},{t:'Mat forcé ou promotion en vue',ok:!!mateSoon}]} // inchangé : fenêtre déjà 14-19
  ];
  return {phases,active:s.full<=6?0:s.full<=13?1:2};
}

/* ===== Moteur v2 : approfondissement itératif, table de transposition, élagages ===== */
const V2={p:100,n:320,b:330,r:500,q:900,k:0};
const PST={
P:[0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
N:[-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
B:[-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
R:[0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
Q:[-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
K:[-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
E:[-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50]
};
const PASSB=[0,10,20,35,55,90,140,0];
const PID={P:0,N:1,B:2,R:3,Q:4,K:5,p:6,n:7,b:8,r:9,q:10,k:11};
let _sd=2463534242;
function rnd32(){let x=_sd;x^=x<<13;x>>>=0;x^=x>>>17;x^=x<<5;x>>>=0;_sd=x;return x;}
const Z1=[],Z2=[];for(let i=0;i<768;i++){Z1.push(rnd32());Z2.push(rnd32());}
const ZS1=rnd32(),ZS2=rnd32(),ZC1=[rnd32(),rnd32(),rnd32(),rnd32()],ZC2=[rnd32(),rnd32(),rnd32(),rnd32()],ZE1=[],ZE2=[];
for(let i=0;i<8;i++){ZE1.push(rnd32());ZE2.push(rnd32());}
function hashOf(s){
  let h1=0,h2=0;const b=s.b;
  for(let i=0;i<64;i++){const p=b[i];if(p){const k=PID[p]*64+i;h1^=Z1[k];h2^=Z2[k];}}
  if(s.turn==='b'){h1^=ZS1;h2^=ZS2;}
  if(s.cast.K){h1^=ZC1[0];h2^=ZC2[0];}if(s.cast.Q){h1^=ZC1[1];h2^=ZC2[1];}
  if(s.cast.k){h1^=ZC1[2];h2^=ZC2[2];}if(s.cast.q){h1^=ZC1[3];h2^=ZC2[3];}
  const eR=epReal(s);if(eR>=0){h1^=ZE1[eR&7];h2^=ZE2[eR&7];}
  return (h1>>>0)*1048576+((h2>>>0)>>>12);
}

/* Évaluation (du point de vue du camp qui joue) */
function eval2(s){
  const b=s.b;
  let base=0,kmg=0,keg=0,np=0;
  const pf=[[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0]];
  const wMin=[8,8,8,8,8,8,8,8],bMax=[-1,-1,-1,-1,-1,-1,-1,-1],bMin=[8,8,8,8,8,8,8,8],wMax=[-1,-1,-1,-1,-1,-1,-1,-1];
  let wb=0,bb=0,wk=-1,bk=-1;
  const rooks=[];
  for(let i=0;i<64;i++){
    const p=b[i];if(!p)continue;
    const w=p<'a',t=w?p:p.toUpperCase(),idx=w?i:i^56,sg=w?1:-1;
    if(t==='K'){if(w){wk=i;kmg+=PST.K[idx];keg+=PST.E[idx];}else{bk=i;kmg-=PST.K[idx];keg-=PST.E[idx];}continue;}
    const v=V2[t.toLowerCase()];
    base+=sg*(v+PST[t][idx]);
    if(t==='P'){
      const c=i&7,r=i>>3;
      if(w){pf[0][c]++;if(r<wMin[c])wMin[c]=r;if(r>wMax[c])wMax[c]=r;}
      else{pf[1][c]++;if(r<bMin[c])bMin[c]=r;if(r>bMax[c])bMax[c]=r;}
    }else{
      np+=v;
      if(t==='B'){if(w)wb++;else bb++;}
      else if(t==='R')rooks.push(i);
    }
  }
  const ph=Math.min(1,np/6400);
  if(wb>=2)base+=30;if(bb>=2)base-=30;
  for(let f=0;f<8;f++){
    for(let c=0;c<2;c++){
      const n=pf[c][f];if(!n)continue;
      const sg=c===0?1:-1;
      if(n>1)base-=sg*10*(n-1);
      const l=f>0?pf[c][f-1]:0,r2=f<7?pf[c][f+1]:0;
      if(!l&&!r2)base-=sg*12*n;
    }
  }
  for(let f=0;f<8;f++){
    if(pf[0][f]){
      const r=wMin[f];let pass=true;
      for(let g=Math.max(0,f-1);g<=Math.min(7,f+1);g++)if(bMin[g]<r){pass=false;break;}
      if(pass)base+=PASSB[6-r>0?6-r:0]*(1+(1-ph));
    }
    if(pf[1][f]){
      const r=bMax[f];let pass=true;
      for(let g=Math.max(0,f-1);g<=Math.min(7,f+1);g++)if(wMax[g]>r){pass=false;break;}
      if(pass)base-=PASSB[r-1>0?r-1:0]*(1+(1-ph));
    }
  }
  for(const i of rooks){
    const w=b[i]<'a',f=i&7,own=pf[w?0:1][f],their=pf[w?1:0][f];
    const bonus=(!own&&!their)?20:(!own?10:0);
    base+=w?bonus:-bonus;
  }
  let ks=0;
  if(wk>=0&&(wk>>3)>=6){const r=wk>>3,c=wk&7;for(let dc=-1;dc<=1;dc++){const cc=c+dc;if(cc<0||cc>7)continue;if(b[(r-1)*8+cc]==='P')ks+=10;else if(r>=2&&b[(r-2)*8+cc]==='P')ks+=5;}}
  if(bk>=0&&(bk>>3)<=1){const r=bk>>3,c=bk&7;for(let dc=-1;dc<=1;dc++){const cc=c+dc;if(cc<0||cc>7)continue;if(b[(r+1)*8+cc]==='p')ks-=10;else if(r<=5&&b[(r+2)*8+cc]==='p')ks-=5;}}
  const total=base+(kmg+ks)*ph+keg*(1-ph);
  return Math.round(s.turn==='w'?total+10:-total+10);
}

/* Recherche */
const E2={tt:new Map(),kill:[],hist:new Int32Array(4096),nodes:0,deadline:0,abort:false,path:[],maxPly:48};
const INF2=1e9,MATEB=90000;
function mvScore(s,m,ttm,ply){
  if(ttm&&m.f===ttm.f&&m.t===ttm.t&&m.pc===ttm.pc)return 2e6;
  if(m.cap)return 1e6+10*V2[m.cap.toLowerCase()]-V2[s.b[m.f].toLowerCase()]/10;
  if(m.pc)return 9e5;
  const k=E2.kill[ply];
  if(k){if(k[0]&&k[0].f===m.f&&k[0].t===m.t)return 8e5;if(k[1]&&k[1].f===m.f&&k[1].t===m.t)return 7.9e5;}
  return E2.hist[m.f*64+m.t];
}
function e2qs(s,alpha,beta,ply,qd){
  if((++E2.nodes&2047)===0&&Date.now()>E2.deadline)E2.abort=true;
  if(E2.abort)return 0;
  const inChk=qd>0&&inCheck(s);
  let best;
  if(inChk)best=-99999+ply;
  else{best=eval2(s);if(best>=beta)return best;if(best>alpha)alpha=best;if(qd<=0)return best;}
  let ms=pseudo(s);
  if(!inChk)ms=ms.filter(m=>m.cap||m.pc);
  for(const m of ms)m.o=m.cap?10*V2[m.cap.toLowerCase()]-V2[s.b[m.f].toLowerCase()]/10+(m.pc?800:0):(m.pc?900:0);
  ms.sort((a,c)=>c.o-a.o);
  for(const m of ms){
    if(!inChk&&m.cap&&!m.pc&&best+V2[m.cap.toLowerCase()]+200<alpha)continue;
    const ns=apply(s,m);if(!okMove(s.turn,ns))continue;
    const sc=-e2qs(ns,-beta,-alpha,ply+1,qd-1);
    if(E2.abort)return 0;
    if(sc>best){best=sc;if(sc>alpha){alpha=sc;if(alpha>=beta)break;}}
  }
  return best;
}
function e2search(s,d,alpha,beta,ply,nullOk){
  const h=hashOf(s);
  E2.path.push(h);
  const r=e2node(s,d,alpha,beta,ply,nullOk,h);
  E2.path.pop();
  return r;
}
function e2node(s,d,alpha,beta,ply,nullOk,h){
  if((++E2.nodes&2047)===0&&Date.now()>E2.deadline)E2.abort=true;
  if(E2.abort)return 0;
  if(ply>0){
    if(s.half>=100)return 0;
    const P=E2.path,lim=Math.max(0,P.length-1-s.half);
    for(let i=P.length-3;i>=lim;i-=2)if(P[i]===h)return 0;
  }
  const inChk=inCheck(s);
  if(inChk&&ply<E2.maxPly)d++;
  if(d<=0)return e2qs(s,alpha,beta,ply,6);
  const isPV=beta-alpha>1;
  let ttm=null;
  const te=E2.tt.get(h);
  if(te){
    ttm=te.m;
    if(te.d>=d&&ply>0&&!isPV){
      let v=te.s;if(v>MATEB)v-=ply;else if(v<-MATEB)v+=ply;
      if(te.f===0)return v;
      if(te.f===1&&v>=beta)return v;
      if(te.f===2&&v<=alpha)return v;
    }
  }
  if(!isPV&&!inChk&&nullOk&&d>=3&&ply>0){
    let has=false;
    for(let i=0;i<64;i++){const p=s.b[i];if(p&&col(p)===s.turn){const t=p.toLowerCase();if(t!=='p'&&t!=='k'){has=true;break;}}}
    if(has&&eval2(s)>=beta){
      const ns={b:s.b,turn:other(s.turn),cast:s.cast,ep:-1,half:s.half+1,full:s.full};
      const v=-e2search(ns,d-3,-beta,-beta+1,ply+1,false);
      if(E2.abort)return 0;
      if(v>=beta)return v>MATEB?beta:v;
    }
  }
  const ms=pseudo(s);
  for(const m of ms)m.o=mvScore(s,m,ttm,ply);
  ms.sort((a,c)=>c.o-a.o);
  let best=-INF2,bestM=null,n=0,flag=2;
  const a0=alpha;
  for(const m of ms){
    const ns=apply(s,m);if(!okMove(s.turn,ns))continue;n++;
    const quiet=!m.cap&&!m.pc;
    let sc;
    if(n===1)sc=-e2search(ns,d-1,-beta,-alpha,ply+1,true);
    else{
      let r=0;
      if(d>=3&&n>4&&quiet&&!inChk){r=1;if(n>10&&d>=5)r=2;if(inCheck(ns))r=0;}
      sc=-e2search(ns,d-1-r,-alpha-1,-alpha,ply+1,true);
      if(sc>alpha&&r>0)sc=-e2search(ns,d-1,-alpha-1,-alpha,ply+1,true);
      if(sc>alpha&&sc<beta)sc=-e2search(ns,d-1,-beta,-alpha,ply+1,true);
    }
    if(E2.abort)return 0;
    if(sc>best){best=sc;bestM=m;if(sc>alpha){alpha=sc;flag=0;}}
    if(alpha>=beta){
      flag=1;
      if(quiet){
        const k=E2.kill[ply]||(E2.kill[ply]=[null,null]);
        if(!(k[0]&&k[0].f===m.f&&k[0].t===m.t)){k[1]=k[0];k[0]=m;}
        E2.hist[m.f*64+m.t]+=d*d;
      }
      break;
    }
  }
  if(n===0)return inChk?-99999+ply:0;
  if(!te||te.d<=d){
    let v=best;if(v>MATEB)v+=ply;else if(v<-MATEB)v-=ply;
    E2.tt.set(h,{d,s:v,f:best<=a0?2:flag,m:bestM});
  }
  return best;
}
function e2think(s,ms,maxD,hist){
  E2.deadline=Date.now()+ms;E2.abort=false;E2.nodes=0;
  E2.path=(hist||[]).slice();E2.kill=[];E2.hist=new Int32Array(4096);
  if(E2.tt.size>250000)E2.tt.clear();
  const rm=legal(s);if(!rm.length)return null;
  const h0=hashOf(s),t0=Date.now();
  let best=null,score=0,depth=0;
  for(let d=1;d<=maxD;d++){
    const sc=e2search(s,d,-INF2,INF2,0,false);
    if(E2.abort)break;
    const te=E2.tt.get(h0);
    if(te&&te.m){const mm=rm.find(x=>x.f===te.m.f&&x.t===te.m.t&&x.pc===te.m.pc);if(mm)best=mm;}
    score=sc;depth=d;
    if(Math.abs(sc)>MATEB)break;
    if(rm.length===1&&d>=2)break;
    if(Date.now()-t0>ms*0.55)break;
  }
  if(!best){
    let bs=-INF2;
    for(const m of rm){const v=-eval2(apply(s,m));if(v>bs){bs=v;best=m;}}
    score=bs;
  }
  const line=[];let cur=s,m=best;const seen=new Set([h0]);
  for(let i=0;i<20&&m;i++){
    line.push(m);cur=apply(cur,m);
    const hh=hashOf(cur);if(seen.has(hh))break;seen.add(hh);
    const t=E2.tt.get(hh);m=null;
    if(t&&t.m){const lm=legal(cur).find(x=>x.f===t.m.f&&x.t===t.m.t&&x.pc===t.m.pc);if(lm)m=lm;}
  }
  return {best,score,depth,line,nodes:E2.nodes,mate:score>MATEB?((99999-score)+1)>>1:0,mated:score<-MATEB};
}

/* ===== API partagée client / serveur (ajoutée en phase 3-4) ===== */
const MOVE_RE=/^[a-h][1-8][a-h][1-8][qrbn]?$/;
function sqIdx(n){return FILES.indexOf(n[0])+(8-(+n[1]))*8;}
function moveToStr(m){return sqName(m.f)+sqName(m.t)+(m.pc||'');}
/* Trouve le coup légal f→t. Les sous-promotions (t, f, c) sont acceptées : la légalité est identique à celle de la dame. */
function resolveMove(s,f,t,pc){
  for(const m of legal(s)){
    if(m.f!==f||m.t!==t)continue;
    if(m.pc){const p=pc||'q';if(!'qrbn'.includes(p))return null;return Object.assign({},m,{pc:p});}
    return pc?null:m;
  }
  return null;
}
function moveFromStr(s,str){
  if(typeof str!=='string'||!MOVE_RE.test(str))return null;
  return resolveMove(s,sqIdx(str.slice(0,2)),sqIdx(str.slice(2,4)),str[4]||null);
}
function replayMoves(list){
  let s=newState();const keys=[posKey(s)],hh=[hashOf(s)],ms=[];
  for(const str of list){
    const m=moveFromStr(s,str);if(!m)return {err:'illegal',at:ms.length};
    ms.push(m);s=apply(s,m);keys.push(posKey(s));hh.push(hashOf(s));
  }
  return {s,keys,hh,moves:ms};
}
/* Racine à fenêtre complète : sert aux niveaux faibles (choix parmi les coups proches du meilleur) */
function e2rootScores(s,d,hist){
  E2.deadline=Date.now()+4000;E2.abort=false;E2.nodes=0;E2.path=(hist||[]).slice();E2.kill=[];E2.hist=new Int32Array(4096);
  E2.path.push(hashOf(s));
  const out=[];
  for(const m of legal(s)){const ns=apply(s,m);out.push({m,sc:-e2search(ns,Math.max(0,d-1),-INF2,INF2,1,true)});}
  E2.path.pop();out.sort((a,b)=>b.sc-a.sc);return out;
}
/* Échelle interne des adversaires : [Elo max du palier, profondeur, tolérance cp, taille du lot, proba de coup aléatoire] */
const CPU_TIERS=[[600,1,350,10,.2],[800,1,200,8,.08],[1000,2,140,6,.03],[1300,2,70,5,0],[1600,3,35,4,0],[1900,3,10,3,0]];
const CPU_MAX_ELO=2300;
function cpuMove(s,elo,hist,rng){
  rng=rng||Math.random;
  const ms=legal(s);if(!ms.length)return null;if(ms.length===1)return ms[0];
  for(const [mx,d,tol,pool,rp] of CPU_TIERS){
    if(elo>mx)continue;
    if(rp&&rng()<rp)return ms[Math.floor(rng()*ms.length)];
    const sc=e2rootScores(s,d,hist),best=sc[0].sc,cand=sc.filter(e=>e.sc>=best-tol).slice(0,pool);
    return cand[Math.floor(rng()*cand.length)].m;
  }
  const ms2=elo<=2100?220:500,md=elo<=2100?8:11;
  const r=e2think(s,ms2,md,hist);return r?r.best:ms[0];
}

const api={FILES,GL,NAME_FR,ART,LETTER,VAL,KN,DG,START,sqName,isW,col,other,newState,kingSq,attacked,pseudo,apply,okMove,legal,inCheck,evalW,ev,order,qs,search,rootScores,epReal,posKey,insufficient,endCheck,moveText,describe,analyze,pvs,deepen,lineText,attacksFrom,attackersOf,matOf,material,control,zoneOf,PRIO,KEYT,tactics,opportunities,planInfo,V2,PST,PASSB,PID,rnd32,hashOf,eval2,E2,INF2,mvScore,e2qs,e2search,e2node,e2think,MOVE_RE,sqIdx,moveToStr,resolveMove,moveFromStr,replayMoves,e2rootScores,CPU_TIERS,CPU_MAX_ELO,cpuMove,AL,MATEB,OR};
if(typeof module==='object'&&module.exports)module.exports=api;else Object.assign(root,api);
})(typeof self!=='undefined'?self:globalThis);

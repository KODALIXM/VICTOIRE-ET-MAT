/* Vérifie que l'échelle des niveaux de l'adversaire est cohérente (niveau supérieur > niveau inférieur). Usage : node tests/strength.js */
const {C,fen}=require('./helpers');
function game(eW,eB,maxPly){
  let s=C.newState(),keys=[C.posKey(s)],hh=[C.hashOf(s)];
  for(let ply=0;ply<maxPly;ply++){
    const e=C.endCheck(s,keys);if(e)return e.kind==='mate'?(e.winner==='w'?1:0):.5;
    const m=C.cpuMove(s,s.turn==='w'?eW:eB,hh.slice(0,-1));if(!m)break;
    s=C.apply(s,m);keys.push(C.posKey(s));hh.push(C.hashOf(s));
  }
  const ev=C.eval2(Object.assign({},s,{turn:'w'}));return ev>250?1:ev<-250?0:.5;   // adjudication par évaluation
}
const pairs=[[700,1300],[1300,1900],[1900,2300]],N=+process.argv[2]||4;let allok=true;
for(const [lo,hi] of pairs){
  let sc=0,n=0;
  for(let i=0;i<N;i++){sc+=1-game(i%2?hi:lo,i%2?lo:hi,i%2?0:0)*0;} // placeholder remplacé ci-dessous
  sc=0;n=0;
  for(let i=0;i<N;i++){const hiWhite=i%2===0;const r=game(hiWhite?hi:lo,hiWhite?lo:hi,110);sc+=hiWhite?r:1-r;n++;}
  console.log('Elo interne '+hi+' contre '+lo+' : '+sc+'/'+n+' points pour le niveau supérieur');
  if(sc<=n/2)allok=false;
}
console.log(allok?'ÉCHELLE COHÉRENTE':'ÉCHELLE INCOHÉRENTE');process.exit(allok?0:1);

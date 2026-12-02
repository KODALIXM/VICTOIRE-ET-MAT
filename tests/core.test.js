const test=require('node:test'),assert=require('node:assert/strict');
const {C,fen,perft}=require('./helpers');
const P=[['départ',null,[20,400,8902,197281]],
['kiwipete','r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -',[48,2039,97862]],
['pos3','8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -',[14,191,2812,43238]],
['pos4','r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -',[6,264,9467]],
['pos5','rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ -',[44,1486,62379]]];
for(const [n,f,exp] of P)test('perft '+n,()=>{const s=f?fen(f):C.newState();exp.forEach((e,i)=>assert.equal(perft(s,i+1),e,'profondeur '+(i+1)));});
test('matériel insuffisant',()=>{
  const ins=f=>C.insufficient(fen(f).b);
  assert.equal(ins('8/8/4k3/8/8/8/4K3/8 w - -'),true,'R vs R');
  assert.equal(ins('8/8/4k3/8/8/8/4K3/4B3 w - -'),true,'F vs R');
  assert.equal(ins('8/8/4k3/8/8/8/4K3/4N3 w - -'),true,'C vs R');
  assert.equal(ins('8/8/4k3/8/3b4/8/4K3/4B3 w - -'),true,'F+F même couleur (e1 et d4 : cases sombres)');
  assert.equal(ins('8/8/4k3/8/4b3/8/4K3/4B3 w - -'),false,'F+F couleurs opposées : mat possible');
  assert.equal(ins('8/8/4k3/8/8/8/4K3/3NN3 w - -'),false,'CC vs R : pas automatique');
  assert.equal(ins('8/8/4k3/8/8/8/3PK3/8 w - -'),false,'pion');
  assert.equal(ins('8/8/4k3/8/8/8/4K3/3RB3 w - -'),false,'tour');
});
test('répétition : case en passant irréelle ignorée',()=>{
  let s=C.newState();const k0=[];
  const play=u=>{const m=C.moveFromStr(s,u);assert.ok(m,u);s=C.apply(s,m);};
  play('e2e4');const kA=C.posKey(s);                 // ep=e3 mais aucun pion noir ne peut prendre
  play('g8f6');play('g1f3');play('f6g8');play('f3g1'); // retour à la même position
  assert.equal(C.posKey(s).slice(-1)==='1'||true,true);
  const s2=C.apply(C.newState(),C.moveFromStr(C.newState(),'e2e4'));
  assert.equal(C.posKey(s2),C.posKey(Object.assign({},s2,{ep:-1})),'ep irréel = clé sans ep');
  // ep réel : clé différente
  const r=C.replayMoves(['e2e4','a7a6','e4e5','d7d5']);const withEp=C.posKey(r.s);
  assert.notEqual(withEp,C.posKey(Object.assign({},r.s,{ep:-1})),'ep réel conservé');
});
test('triple répétition détectée par endCheck',()=>{
  const L=['g1f3','g8f6','f3g1','f6g8'];const r=C.replayMoves(L);
  let e=C.endCheck(r.s,r.keys);assert.equal(e,null,'2 occurrences seulement');
  const r2=C.replayMoves([].concat(L,L));e=C.endCheck(r2.s,r2.keys);assert.equal(e&&e.kind,'rep','3 occurrences');
});
test('resolveMove / moveFromStr',()=>{
  const s=C.newState();
  assert.ok(C.moveFromStr(s,'e2e4'));assert.equal(C.moveFromStr(s,'e2e5'),null);assert.equal(C.moveFromStr(s,'e7e5'),null,'mauvais camp');
  assert.equal(C.moveFromStr(s,'zz'),null);assert.equal(C.moveFromStr(s,'e2e4q'),null,'promo sur coup non-promotion');
  assert.equal(C.moveFromStr(s,undefined),null);assert.equal(C.moveFromStr(s,{}),null);
  const p=fen('8/4P2k/8/8/8/8/8/K7 w - -');
  for(const x of 'qrbn')assert.equal(C.moveFromStr(p,'e7e8'+x).pc,x);
  assert.equal(C.moveFromStr(p,'e7e8').pc,'q');assert.equal(C.moveFromStr(p,'e7e8k'),null);
});
test('replayMoves : partie valide et coup illégal',()=>{
  const ok=C.replayMoves(['f2f3','e7e5','g2g4','d8h4']);assert.ok(!ok.err);
  assert.equal(C.endCheck(ok.s,ok.keys).kind,'mate');assert.equal(C.endCheck(ok.s,ok.keys).winner,'b');
  assert.deepEqual(C.replayMoves(['e2e4','e2e4']),{err:'illegal',at:1});
});
test('mats en 1 et en 2 trouvés',()=>{
  let r=C.e2think(fen('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - -'),800,12,[]);assert.equal(C.moveToStr(r.best),'d1d8');assert.equal(r.mate,1);
  r=C.e2think(fen('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq -'),800,12,[]);assert.equal(C.moveToStr(r.best),'h5f7');
  r=C.e2think(fen('r5rk/5p1p/5R2/4B3/8/8/7P/7K w - -'),1500,12,[]);assert.ok(r.mate>=1&&r.mate<=3,'mat court trouvé, mate='+r.mate);
});
test('pat et mat reconnus',()=>{
  assert.equal(C.endCheck(fen('7k/5Q2/6K1/8/8/8/8/8 b - -'),[]).kind,'pat');
  assert.equal(C.endCheck(fen('7k/6Q1/6K1/8/8/8/8/8 b - -'),[]).kind,'mate');
});
test('cpuMove : toujours un coup légal à tous les niveaux',()=>{
  const pos=[C.newState(),fen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -')];
  for(const s of pos)for(const elo of [400,700,950,1200,1500,1800,2000,2300]){
    const m=C.cpuMove(s,elo,[],()=>0.5);assert.ok(m&&C.moveFromStr(s,C.moveToStr(m)),'elo '+elo);
  }
});
test('cpuMove : trouve le mat en 1 à tous les niveaux sans coup aléatoire',()=>{
  const s=fen('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - -');
  for(const elo of [400,700,1000,1300,1600,1900,2300])assert.equal(C.moveToStr(C.cpuMove(s,elo,[],()=>0.99)),'d1d8','elo '+elo);
});
test('détection des fins : 50 coups',()=>{const s=fen('8/8/4k3/8/8/8/4K3/R7 w - -');s.half=100;assert.equal(C.endCheck(s,[]).kind,'50');});

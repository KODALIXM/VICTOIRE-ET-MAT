/* Web Worker : le calcul du moteur ne bloque jamais l'interface. */
importScripts('chess-core.js');
self.onmessage=function(e){
  const d=e.data;let res=null;
  try{
    if(d.type==='think')res=e2think(d.a.s,d.a.ms,d.a.d,d.a.hist);
    else if(d.type==='cpu')res=cpuMove(d.a.s,d.a.elo,d.a.hist);
  }catch(err){res=null;}
  self.postMessage({id:d.id,res:res});
};

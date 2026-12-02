'use strict';
const {parentPort}=require('worker_threads');
const C=require('../public/js/chess-core.js');
parentPort.on('message',({id,moves,elo})=>{
  try{
    const r=C.replayMoves(moves);if(r.err)return parentPort.postMessage({id,err:'illegal'});
    const m=C.cpuMove(r.s,elo,r.hh.slice(0,-1));
    parentPort.postMessage({id,move:m?C.moveToStr(m):null});
  }catch(e){parentPort.postMessage({id,err:String(e&&e.message||e)});}
});

'use strict';
/* Calcul des coups de l'adversaire dans des threads séparés : la boucle HTTP n'est jamais bloquée. */
const {Worker}=require('worker_threads'),path=require('path');
const cfg=require('./config');
function createPool(n=cfg.ENGINE_THREADS,timeout=cfg.ENGINE_TIMEOUT_MS){
  const slots=[];let seq=0;const queue=[];let closed=false;
  function spawn(){const w=new Worker(path.join(__dirname,'engine-thread.js'));const s={w,job:null,timer:null};
    w.on('message',m=>{if(s.job&&s.job.id===m.id){clearTimeout(s.timer);const j=s.job;s.job=null;m.err?j.rej(new Error(m.err)):j.res(m.move);next();}});
    w.on('error',e=>fail(s,e));w.on('exit',()=>{if(!closed&&slots.includes(s)){slots[slots.indexOf(s)]=spawn();next();}});
    return s;}
  function fail(s,e){clearTimeout(s.timer);const j=s.job;s.job=null;if(j)j.rej(e);try{s.w.terminate();}catch(_){}}
  for(let i=0;i<n;i++)slots.push(spawn());
  function next(){
    if(closed)return;
    for(const s of slots){if(!s.job&&queue.length){const j=queue.shift();s.job=j;
      s.timer=setTimeout(()=>fail(s,new Error('timeout moteur')),timeout);
      s.w.postMessage({id:j.id,moves:j.moves,elo:j.elo});}}
  }
  return {
    pick(moves,elo){return new Promise((res,rej)=>{if(queue.length>200)return rej(new Error('surcharge'));queue.push({id:++seq,moves,elo,res,rej});next();});},
    close(){closed=true;return Promise.all(slots.map(s=>s.w.terminate()));}
  };
}
module.exports={createPool};

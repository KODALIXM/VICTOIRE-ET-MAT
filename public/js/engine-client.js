/* Pont vers le moteur : Web Worker si possible, sinon repli sur le thread principal (ex. ouverture en file://). */
const Eng=(function(){
  let w=null,seq=0,sync=false;const pend=new Map();
  function local(type,a){
    if(type==='think')return e2think(a.s,a.ms,a.d,a.hist);
    if(type==='cpu')return cpuMove(a.s,a.elo,a.hist);
    return null;
  }
  function fallback(){
    sync=true;if(w){try{w.terminate();}catch(e){}w=null;}
    const arr=[...pend.values()];pend.clear();arr.forEach(p=>p.retry());
  }
  function spawn(){
    if(sync||typeof Worker==='undefined'){sync=true;return;}
    try{
      w=new Worker('js/engine-worker.js');
      w.onmessage=function(e){const p=pend.get(e.data.id);if(p){pend.delete(e.data.id);p.res(e.data.res);}};
      w.onerror=function(){fallback();};
    }catch(e){fallback();}
  }
  function call(type,a){
    return new Promise(function(res){
      const run=function(){setTimeout(function(){let r=null;try{r=local(type,a);}catch(e){}res(r);},0);};
      if(sync||!w){run();return;}
      const id=++seq;pend.set(id,{res:res,retry:run});
      w.postMessage({id:id,type:type,a:a});
    });
  }
  /* Abandonne les calculs en cours (ils renvoient null) ; le Worker est recréé à la demande. */
  function cancel(){
    if(!pend.size)return;
    if(w){try{w.terminate();}catch(e){}w=null;}
    const arr=[...pend.values()];pend.clear();arr.forEach(function(p){p.res(null);});
    spawn();
  }
  spawn();
  return {call:call,cancel:cancel,mode:function(){return sync?'thread principal':'Web Worker';}};
})();

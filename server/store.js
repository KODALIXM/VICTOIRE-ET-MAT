'use strict';
/* Stockage JSON atomique (écriture temporaire + rename). Un seul processus serveur. Zéro dépendance. */
const fs=require('fs'),path=require('path');
function createStore(dir){
  fs.mkdirSync(dir,{recursive:true});
  const file=path.join(dir,'db.json');
  let db={v:1,users:{},names:{},sessions:{},codes:{},games:{}};
  try{const t=JSON.parse(fs.readFileSync(file,'utf8'));if(t&&t.v===1)db=t;}catch(e){if(e.code!=='ENOENT')console.error('[store] lecture impossible :',e.message);}
  let dirty=false,timer=null;
  function flush(){
    if(!dirty)return;dirty=false;
    const tmp=file+'.'+process.pid+'.tmp';
    fs.writeFileSync(tmp,JSON.stringify(db));fs.renameSync(tmp,file);
  }
  function save(){dirty=true;if(!timer){timer=setTimeout(()=>{timer=null;try{flush();}catch(e){console.error('[store] écriture :',e.message);}},50);if(timer.unref)timer.unref();}}
  return {db,save,flush,close(){if(timer){clearTimeout(timer);timer=null;}flush();}};
}
module.exports={createStore};

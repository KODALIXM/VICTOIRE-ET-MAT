'use strict';
const crypto=require('crypto'),{promisify}=require('util');
const cfg=require('./config');
const scrypt=promisify(crypto.scrypt);
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const USER_RE=/^[A-Za-z0-9_.-]{3,20}$/;
async function hashPassword(pw){const salt=crypto.randomBytes(16);const h=await scrypt(pw,salt,64,{N:16384,r:8,p:1});return {salt:salt.toString('hex'),hash:h.toString('hex')};}
async function verifyPassword(pw,rec){const h=await scrypt(pw,Buffer.from(rec.salt,'hex'),64,{N:16384,r:8,p:1});const a=Buffer.from(rec.hash,'hex');return a.length===h.length&&crypto.timingSafeEqual(a,h);}
function newSession(db,uid){
  const tok=crypto.randomBytes(32).toString('hex');
  db.sessions[sha(tok)]={uid,exp:Date.now()+cfg.SESSION_MS};
  return tok;
}
function sessionUser(db,tok){
  if(!tok||typeof tok!=='string'||tok.length!==64)return null;
  const k=sha(tok),s=db.sessions[k];
  if(!s)return null;
  if(s.exp<Date.now()){delete db.sessions[k];return null;}
  return db.users[s.uid]||null;
}
function dropSession(db,tok){if(tok)delete db.sessions[sha(tok)];}
function purgeSessions(db){const n=Date.now();for(const k in db.sessions)if(db.sessions[k].exp<n)delete db.sessions[k];}
/* Limiteur de débit en mémoire (fenêtre glissante) */
function limiter(max,windowMs){
  const m=new Map();
  return {hit(key){const n=Date.now(),a=(m.get(key)||[]).filter(t=>n-t<windowMs);a.push(n);m.set(key,a);if(m.size>5000){for(const [k,v] of m)if(!v.length||n-v[v.length-1]>windowMs)m.delete(k);}return a.length<=max;},
    count(key){const n=Date.now();return(m.get(key)||[]).filter(t=>n-t<windowMs).length;},reset(key){m.delete(key);}};
}
module.exports={sha,USER_RE,hashPassword,verifyPassword,newSession,sessionUser,dropSession,purgeSessions,limiter};

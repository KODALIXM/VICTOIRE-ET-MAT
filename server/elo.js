'use strict';
const cfg=require('./config');
const expected=(r,o)=>1/(1+Math.pow(10,(o-r)/400));
/* Plafond d'Elo = plus haut Pass actif ; sans Pass : plafond = Elo de départ (parties non classées). */
function ceilingOf(u){let m=cfg.TIERS.none.max;for(const t of cfg.TIER_ORDER)if(u.passes&&u.passes[t])m=Math.max(m,cfg.TIERS[t].max);return m;}
function tierOf(u){let k='none';for(const t of cfg.TIER_ORDER)if(u.passes&&u.passes[t])k=t;return k;}
/* Progression DYNAMIC : coefficient K variable et adversaire ajusté à la série en cours. */
function kFactor(u){return u.games<10?40:u.elo<2000?32:u.elo<2400?24:16;}
function opponentElo(u){
  const dyn=Math.max(-150,Math.min(150,50*(u.winStreak||0)-50*(u.lossStreak||0)));
  const nominal=Math.max(cfg.ELO_FLOOR,Math.min(cfg.ELO_CEIL,Math.round((u.elo+dyn)/25)*25));
  return {nominal,engine:Math.min(nominal,cfg.ENGINE_MAX_ELO)};
}
/* res : 'win' | 'draw' | 'loss' du point de vue du joueur ; renvoie le nouvel Elo et la variation réellement appliquée */
function applyResult(u,res,oppEngineElo){
  const ceil=ceilingOf(u),before=u.elo;
  const score=res==='win'?1:res==='draw'?.5:0;
  const raw=Math.round(kFactor(u)*(score-expected(u.elo,oppEngineElo)));
  u.elo=Math.max(cfg.ELO_FLOOR,Math.min(ceil,u.elo+raw));
  u.games++;
  if(res==='win'){u.wins++;u.winStreak=(u.winStreak||0)+1;u.lossStreak=0;}
  else if(res==='loss'){u.losses++;u.lossStreak=(u.lossStreak||0)+1;u.winStreak=0;}
  else{u.draws++;u.winStreak=0;u.lossStreak=0;}
  return {before,after:u.elo,delta:u.elo-before,capped:u.elo===ceil&&raw>0&&before+raw>ceil,ceiling:ceil};
}
module.exports={expected,ceilingOf,tierOf,kFactor,opponentElo,applyResult};

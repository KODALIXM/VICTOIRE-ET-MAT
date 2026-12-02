'use strict';
const path=require('path');
const env=process.env;
module.exports={
  PORT:+env.PORT||3000,
  HOST:env.HOST||'0.0.0.0',
  DATA_DIR:env.DATA_DIR||path.join(__dirname,'..','data'),
  PUBLIC_DIR:path.join(__dirname,'..','public'),
  ADMIN_TOKEN:env.ADMIN_TOKEN||'',            // vide = routes admin désactivées
  TRUST_PROXY:env.TRUST_PROXY==='1',           // à activer derrière Render/Nginx/Cloudflare (lit X-Forwarded-*)
  SECURE_COOKIE:env.SECURE_COOKIE?env.SECURE_COOKIE==='1':env.NODE_ENV==='production',
  /* ===== Règles métier (validées par le propriétaire) ===== */
  FREE_DAILY_GAMES:5,            // parties gratuites par jour et par compte (compteur serveur, jour UTC = Abidjan)
  PASS_DAILY_GAMES:Infinity,     // DÉCISION À CONFIRMER : parties illimitées avec un Pass
  TIERS:{                        // plafonds Elo (Intervalles : KEEP)
    none:{label:'Gratuit',min:400,max:400,price:0},
    simple:{label:'Pass Simple',min:400,max:1000,price:2000},
    max:{label:'Pass Max',min:1000,max:2000,price:4000},
    premium:{label:'Pass Premium Plus',min:2000,max:3600,price:10000}
  },
  TIER_ORDER:['simple','max','premium'],
  CURRENCY:'FCFA',
  PUBLIC_URL:(env.PUBLIC_URL||'').replace(/\/+$/,''),   // ex. https://mon-site.onrender.com (sert d'URI de retour OAuth)
  OAUTH:{                                      // connexion Google / Microsoft : actif seulement si l'identifiant est fourni
    google:{id:env.GOOGLE_CLIENT_ID||'',secret:env.GOOGLE_CLIENT_SECRET||'',label:'Google',
      auth:'https://accounts.google.com/o/oauth2/v2/auth',token:'https://oauth2.googleapis.com/token',info:'https://openidconnect.googleapis.com/v1/userinfo'},
    microsoft:{id:env.MS_CLIENT_ID||'',secret:env.MS_CLIENT_SECRET||'',label:'Microsoft',
      auth:'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',token:'https://login.microsoftonline.com/common/oauth2/v2.0/token',info:'https://graph.microsoft.com/oidc/userinfo'}
  },
  PURCHASE_INFO:env.PURCHASE_INFO||'',        // texte affiché pour obtenir un code (ex. numéro WhatsApp du vendeur)
  START_ELO:400,
  ELO_FLOOR:400,
  ELO_CEIL:3600,
  ENGINE_MAX_ELO:+env.ENGINE_MAX_ELO||2300,  // force nominale max de l'adversaire intégré (Stockfish nécessaire au-delà)
  GAME_IDLE_MS:24*3600*1000,                 // partie classée inactive > 24 h = abandon (défaite)
  SESSION_MS:30*24*3600*1000,
  ENGINE_THREADS:Math.max(1,Math.min(2,require('os').cpus().length)),
  ENGINE_TIMEOUT_MS:10000
};

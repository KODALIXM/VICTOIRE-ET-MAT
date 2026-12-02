/* PWA : enregistrement du Service Worker, bouton Installer, instructions par navigateur, mises à jour. */
const PWA=(function(){
  let deferred=null,reg=null,waiting=null,online=true;
  const $=s=>document.querySelector(s);
  const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const ua=navigator.userAgent||'';
  const isIOS=/iPhone|iPad|iPod/.test(ua),isAndroid=/Android/.test(ua),isSamsung=/SamsungBrowser/.test(ua),isFirefox=/Firefox|FxiOS/.test(ua);
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;refresh();});
  addEventListener('appinstalled',()=>{deferred=null;refresh();if(typeof toast==='function')toast('Application installée.');});
  addEventListener('online',refresh);addEventListener('offline',refresh);
  function showUpdate(w){waiting=w;const b=$('#upd-bar');if(b)b.hidden=false;refresh();}
  function track(r){
    reg=r;
    if(r.waiting&&navigator.serviceWorker.controller)showUpdate(r.waiting);
    r.addEventListener('updatefound',()=>{const n=r.installing;if(!n)return;n.addEventListener('statechange',()=>{if(n.state==='installed'&&navigator.serviceWorker.controller)showUpdate(n);});});
  }
  if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')){
    addEventListener('load',()=>navigator.serviceWorker.register('sw.js').then(track).catch(()=>{}));
    let reloading=false;
    navigator.serviceWorker.addEventListener('controllerchange',()=>{if(reloading)return;reloading=true;location.reload();});
  }
  function applyUpdate(){if(waiting)waiting.postMessage('SKIP_WAITING');}
  async function install(){
    if(!deferred)return;
    deferred.prompt();
    try{await deferred.userChoice;}catch(e){}
    deferred=null;refresh();
  }
  function help(){
    if(standalone())return '';
    if(isIOS)return '<div class="help"><b>Sur iPhone / iPad (Safari)</b><ol><li>Touche le bouton Partager.</li><li>Choisis « Sur l\'écran d\'accueil ».</li><li>Valide avec « Ajouter ».</li></ol></div>';
    if(isSamsung)return '<div class="help"><b>Samsung Internet</b><ol><li>Ouvre le menu (≡).</li><li>Touche « Ajouter la page à » puis « Écran d\'accueil ».</li></ol></div>';
    if(isFirefox&&isAndroid)return '<div class="help"><b>Firefox Android</b><ol><li>Ouvre le menu (⋮).</li><li>Touche « Installer ».</li></ol></div>';
    if(isAndroid)return '<div class="help"><b>Chrome / Edge Android</b><ol><li>Ouvre le menu (⋮).</li><li>Touche « Installer l\'application » (ou « Ajouter à l\'écran d\'accueil »).</li></ol><p>Si l\'option est absente : ouvre le site en HTTPS dans Chrome, attends quelques secondes, puis réessaie.</p></div>';
    return '<div class="help"><b>Ordinateur</b><p>Chrome et Edge : icône d\'installation à droite de la barre d\'adresse.</p></div>';
  }
  function refresh(){
    if(!$('#inst-state'))return;
    const secure=location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1';
    const st=standalone()?'Application installée : tu l\'utilises en mode plein écran.'
      :!secure?'L\'installation exige une adresse HTTPS.'
      :deferred?'Ton navigateur peut installer l\'application, gratuitement, sans passer par le Play Store.'
      :'Utilise le menu de ton navigateur pour installer (voir ci-dessous).';
    $('#inst-state').textContent=st;
    $('#b-install').hidden=!deferred;
    $('#inst-help').innerHTML=help()+'<p class="help">PWA ≠ APK : la PWA s\'installe depuis le site, se met à jour toute seule et ne demande aucun fichier. Un APK est un fichier à distribuer à part (ou via le Play Store).</p>';
    const offline=navigator.onLine===false;
    $('#upd-state').textContent=(reg&&reg.active?'Mode hors-ligne prêt : l\'entraînement fonctionne sans connexion. ':'Mode hors-ligne : préparation en cours (ou indisponible sans HTTPS). ')
      +(offline?'Tu es actuellement hors-ligne ; les parties classées exigent une connexion. ':'')+(waiting?'Une nouvelle version est prête.':'Aucune mise à jour en attente.');
    $('#b-update').textContent=waiting?'Installer la mise à jour':'Rechercher une mise à jour';
  }
  $('#b-install').addEventListener('click',install);
  $('#b-upd-now').addEventListener('click',applyUpdate);
  $('#b-update').addEventListener('click',async()=>{
    if(waiting){applyUpdate();return;}
    if(!reg){if(typeof toast==='function')toast('Service Worker indisponible (HTTPS requis).');return;}
    try{await reg.update();}catch(e){}
    setTimeout(()=>{refresh();if(!waiting&&typeof toast==='function')toast('Tu as la dernière version.');},800);
  });
  return {renderSettings:refresh,isStandalone:standalone};
})();

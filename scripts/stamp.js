/* Hébergement statique (sans serveur Node) : remplace __BUILD__ dans sw.js par une empreinte. Usage : node scripts/stamp.js */
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.join(__dirname,'..','public'),h=crypto.createHash('sha256');
(function walk(d){for(const n of fs.readdirSync(d).sort()){const f=path.join(d,n);if(fs.statSync(f).isDirectory())walk(f);else if(n!=='sw.js'){h.update(path.relative(root,f));h.update(fs.readFileSync(f));}}})(root);
const p=path.join(root,'sw.js');fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace(/const BUILD='[^']*'/,"const BUILD='"+h.digest('hex').slice(0,12)+"'"));console.log('sw.js tamponné');

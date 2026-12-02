/* Génère les icônes PNG (192, 512, maskable, apple-touch) depuis le logo. Usage : node scripts/make-icons.js */
const {chromium}=require('playwright');const path=require('path');
const king='M46 4H54V12H62V20H54V28H46V20H38V12H46Z M50 30C34 30 26 42 30 54C32 60 38 64 42 66L38 100H62L58 66C62 64 68 60 70 54C74 42 66 30 50 30Z M32 100H68L72 108H28Z M24 108H76L80 122H20Z';
const svg=(size,scale,round)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512"><rect width="512" height="512" ${round?'rx="96"':''} fill="#12203A"/><g transform="translate(${256-62*scale} ${256-63*scale}) scale(${scale})" fill="#F2B134"><path d="${king}"/></g></svg>`;
(async()=>{
  const b=await chromium.launch();const out=path.join(__dirname,'..','public','icons');
  const jobs=[['icon-192.png',192,3.0,true],['icon-512.png',512,3.0,true],['icon-maskable-512.png',512,2.3,false],['apple-touch-icon.png',180,3.0,false]];
  for(const [n,size,scale,round] of jobs){
    const p=await b.newPage({viewport:{width:size,height:size}});
    await p.setContent('<body style="margin:0;background:transparent">'+svg(size,scale,round)+'</body>');
    await p.screenshot({path:path.join(out,n),omitBackground:true});await p.close();
  }
  await b.close();console.log('icônes générées');
})();

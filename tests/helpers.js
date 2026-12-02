const C=require('../public/js/chess-core.js');
function fen(f){const [pp,t,c,e]=f.split(' ');const b=[];for(const ch of pp.replace(/\//g,'')){if(ch>='1'&&ch<='8'){for(let k=0;k<+ch;k++)b.push('')}else b.push(ch)}
 return {b,turn:t,cast:{K:+c.includes('K'),Q:+c.includes('Q'),k:+c.includes('k'),q:+c.includes('q')},ep:e==='-'?-1:'abcdefgh'.indexOf(e[0])+(8-+e[1])*8,half:0,full:1};}
function perft(s,d){if(d===0)return 1;let n=0;for(const m of C.legal(s)){if(m.pc){for(const p of 'qrbn')n+=perft(C.apply(s,Object.assign({},m,{pc:p})),d-1);}else n+=perft(C.apply(s,m),d-1);}return n;}
module.exports={C,fen,perft};

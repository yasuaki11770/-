import fs from 'fs';
const html=fs.readFileSync(process.argv[2]||new URL('../index.html',import.meta.url),'utf8');
const code=html.slice(html.indexOf('/*SIM*/'),html.indexOf('/*ENDSIM*/'));
const api=new Function(code+';return{newGame,turn,get S(){return S},landed,regs,fname};')();
const N=+process.argv[3]||400;let rev210=0,rev200=0,chg=0,big=0,sh={},maxShare=0,ends=0;
for(let i=1;i<=N;i++){api.newGame(i*7919%999983+1,'watch');let top={},lastTop=null,c=0;
 while(!api.S.end){await api.turn();const S=api.S;if(S.s===0&&S.y>=195){const L=api.landed().map(F=>[F.id,api.regs(F.id).length]).sort((a,b)=>b[1]-a[1]);if(L.length){const t=L[0][0];top[S.y]=t;if(L[0][1]>=4&&lastTop&&t!==lastTop&&L[0][1]>(L[1]?L[1][1]:0))c++;if(L[0][1]>(L[1]?L[1][1]:0))lastTop=t}}}
 const S=api.S;const L=api.landed().map(F=>[F.id,api.regs(F.id).length]).sort((a,b)=>b[1]-a[1]);const fin=L[0][0];
 if(top[210]&&top[210]!==fin)rev210++;if(top[200]&&top[200]!==fin)rev200++;chg+=c;sh[S.end.shape]=(sh[S.end.shape]||0)+1;}
console.log({N,rev200:Math.round(rev200/N*100)+'%',rev210:Math.round(rev210/N*100)+'%',leadChanges:(chg/N).toFixed(2)},sh);

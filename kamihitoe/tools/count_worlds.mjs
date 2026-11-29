import fs from 'fs';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const code=html.slice(html.indexOf('/*SIM*/'),html.indexOf('/*ENDSIM*/'));
const api=new Function(code+';return{newGame,turn,get S(){return S},REGS,lead,EV};')();
const maps=new Set(),sigs=new Set(),tops=new Set();const N=+process.argv[2]||2000;
const t0=Date.now();
for(let i=1;i<=N;i++){api.newGame(i*31337%999983+1,'watch');while(!api.S.end)await api.turn();const S=api.S;
 maps.add(api.REGS.map(([r])=>S.reg[r].o?(api.lead(S.reg[r].o)||'?')[0]:'0').join(''));
 sigs.add(api.EV.map(e=>S.done[e.id]||'-').join(''));tops.add(S.end.who)}
console.log('N',N,'distinct final maps',maps.size,'distinct branch outcomes',sigs.size,'distinct top lords',tops.size,'ms/world',Math.round((Date.now()-t0)/N));

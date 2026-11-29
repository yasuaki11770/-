/* 立身三国志：一人の武将として生きる部分 */
'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const HN={};HEROES.forEach(h=>{if(!HN[h.n])HN[h.n]=h});
const TER={涼州:'hills',雍州:'gate',并州:'mountain',幽州:'plain',遼東:'forest',冀州:'plain',青州:'hills',司隷:'castle',兗州:'plain',徐州:'river',豫州:'plain',漢中:'mountain',益州:'mountain',荊北:'river',揚州:'river',江東:'yangtze',荊南:'forest',交州:'forest'};
const RANKS=['従事','校尉','中郎将','将軍','大将軍','都督'],RMERIT=[0,120,300,600,1000,1600];
const ORIG={bu:{n:'武門の子',d:'武と統に強い。金100',st:[8,0,6,0],g:100,f:20},ga:{n:'学者の家',d:'知と魅に強い。金150',st:[0,9,0,5],g:150,f:20},sho:{n:'商家の子',d:'魅に強く、金600',st:[0,3,0,7],g:600,f:0},kyo:{n:'侠客',d:'武に強く、名が知られている。金50',st:[10,0,2,2],g:50,f:80}};
const ITEMS={名馬:{lead:4,d:'統+4（戦で）'},赤兎馬:{lead:6,war:4,d:'武+4・統+6（戦で）'},宝剣:{war:4,d:'武+4'},倚天の剣:{war:6,d:'武+6'},兵法書:{lead:5,d:'統+5'},孟徳新書:{lead:4,int:4,d:'知+4・統+4'},太平要術:{int:6,cha:3,d:'知+6・魅+3'},玉璽:{cha:8,d:'魅+8。持つ者は天命を語れる'}};
let busy=false,saveTick=0;
/* ---------- 基本 ---------- */
function me(){return S&&S.pl?S.C[S.pl.n]:null}
function pf(){const c=me();return c&&c.alive?c.f:null}
function role(){const f=pf();if(!f||!S.F[f]||!S.F[f].alive)return'ronin';const F=S.F[f];if(F.lead===S.pl.n)return F.guest?'wander':'lord';return'officer'}
const ROLE_N={ronin:'在野',officer:'仕官',lord:'君主',wander:'流浪の将'};
function chaOf(c){if(c.cha!=null)return c.cha;const h=HN[c.n];return h?h.cha:Math.round((c.int+c.lead)/2)}
function bonus(k){return(S.pl.items||[]).reduce((a,n)=>a+((ITEMS[n]||{})[k]||0),0)}
function st(k){const c=me();const v=k==='cha'?chaOf(c):c[k];return Math.min(120,v+bonus(k))}
function rankN(){return RANKS[S.pl.rank||0]}
function toast(t,g){const box=$('#toast');const d=document.createElement('div');d.textContent=t;if(g)d.className='g';box.appendChild(d);while(box.children.length>3)box.firstChild.remove();setTimeout(()=>d.remove(),3600)}
function deed(t){S.pl.deeds.push(`${S.y}年 ${t}`)}
function plog(t){log(t,'me')}
function bondOf(n){return S.pl.bond[n]||0}
function addBond(n,v){S.pl.bond[n]=clamp(bondOf(n)+v,0,100)}
function addMerit(v){S.pl.merit=Math.max(0,S.pl.merit+v)}
function addFame(v){S.pl.fame=Math.max(0,S.pl.fame+v)}
/* ---------- 顔 ---------- */
const PC={};
function sealFace(n){const h=[...n].reduce((a,c)=>a+c.charCodeAt(0),0);const hue=h%360;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="144"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue},28%,32%)"/><stop offset="1" stop-color="hsl(${hue},30%,12%)"/></linearGradient></defs><rect width="128" height="144" fill="url(#g)"/><ellipse cx="64" cy="66" rx="30" ry="34" fill="#d9b991"/><path d="M6 144Q12 108 44 104L84 104Q116 108 122 144Z" fill="hsl(${hue},35%,26%)"/><path d="M34 52Q64 18 94 52L94 40Q64 10 34 40Z" fill="#1c1410"/><text x="64" y="138" text-anchor="middle" font-size="30" font-family="serif" fill="#f4e6c4">${n[0]}</text></svg>`;
  return'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)}
function face(n){if(PC[n])return PC[n];let u='';const h=S&&S.pl&&S.pl.n===n&&S.pl.hero?S.pl.hero:HN[n];if(h){try{u=portrait(h)}catch(e){u=''}}if(!u)u=sealFace(n);PC[n]=u;return u}
/* ---------- 地図 ---------- */
const LAND=[[0,1.6],[1.6,.4],[3.6,.1],[5.6,-.2],[7.6,-.1],[9.9,-.3],[9.9,1.4],[8.7,1.6],[8.5,2.0],[9.0,2.9],[8.4,3.5],[8.5,4.6],[9.1,5.6],[8.9,6.9],[8.0,7.7],[6.6,8.4],[5.2,9.1],[3.0,9.1],[1.6,8.1],[.2,7.0],[-.1,4.3]];
const HUANG=[[1.2,2.0],[2.5,1.05],[3.4,.9],[3.3,2.5],[4.6,2.65],[6.4,2.45],[7.4,1.75],[8.3,1.95]];
const CHANG=[[.6,5.6],[2.3,5.95],[3.4,6.15],[4.9,6.1],[6.1,5.9],[7.0,6.0],[8.0,5.65],[9.3,5.75]];
function px(W,H,x,y){const p=20;return[p+(x+.1)/10.1*(W-2*p),p+(y+.3)/9.5*(H-2*p)]}
function smooth(pts){let d=`M${pts[0][0]},${pts[0][1]}`;for(let i=0;i<pts.length-1;i++){const p0=pts[i-1]||pts[i],p1=pts[i],p2=pts[i+1],p3=pts[i+2]||p2;d+=` C${p1[0]+(p2[0]-p0[0])/6},${p1[1]+(p2[1]-p0[1])/6} ${p2[0]-(p3[0]-p1[0])/6},${p2[1]-(p3[1]-p1[1])/6} ${p2[0]},${p2[1]}`}return d}
function clipHalf(poly,a,b){const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,dx=b[0]-a[0],dy=b[1]-a[1];const f=q=>(q[0]-mx)*dx+(q[1]-my)*dy;const out=[];for(let i=0;i<poly.length;i++){const P=poly[i],Q=poly[(i+1)%poly.length],fp=f(P),fq=f(Q);if(fp<=0)out.push(P);if((fp<0)!==(fq<0)&&fp!==fq){const t=fp/(fp-fq);out.push([P[0]+(Q[0]-P[0])*t,P[1]+(Q[1]-P[1])*t])}}return out}
const cellCache={};
function cellsFor(W,H){const k=W+'x'+H;if(cellCache[k])return cellCache[k];const P=(x,y)=>px(W,H,x,y);const land=LAND.map(q=>P(...q));const sites=REGS.map(r=>P(r[2],r[3]));const cells=sites.map((p,i)=>{let c=land;sites.forEach((q,j)=>{if(j!==i)c=clipHalf(c,p,q)});return c});cellCache[k]=cells;return cells}
let selReg=null;
function drawMap(host,st,opt){
  opt=opt||{};const W=host.clientWidth,H=host.clientHeight;if(!W||!H)return;
  const P=(x,y)=>px(W,H,x,y),cells=cellsFor(W,H),wide=W>=560,myF=opt.me?pf():null;
  let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="勢力図">`;
  s+=`<path d="M${LAND.map(q=>P(...q).join(',')).join('L')}Z" fill="#1a211d" stroke="#3a463f" stroke-width="2"/>`;
  REGS.forEach(([n],i)=>{const g=st.reg[n],F=g.o&&st.F[g.o];const c=cells[i];if(c.length<3)return;
    const hit=st.flash&&st.flash[n]!=null&&st.turn-st.flash[n]<=1;
    s+=`<path d="M${c.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join('L')}Z" fill="${F?F.col:'#2b322e'}" fill-opacity="${F?(myF&&g.o!==myF?.62:.85):1}" stroke="${hit?'var(--red)':'#0d110f'}" stroke-width="${hit?3:1.5}" stroke-linejoin="round" data-r="${n}" style="cursor:pointer"/>`});
  if(myF&&regs(myF).length<8)REGS.forEach(([n],i)=>{if(st.reg[n].o!==myF)return;const c=cells[i];s+=`<path d="M${c.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join('L')}Z" fill="none" stroke="var(--gold)" stroke-width="2.5" stroke-dasharray="6 4" style="pointer-events:none"/>`});
  if(selReg){const i=REGS.findIndex(r=>r[0]===selReg);const c=cells[i];s+=`<path d="M${c.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join('L')}Z" fill="none" stroke="#fff" stroke-width="3" style="pointer-events:none"/>`}
  s+=`<path d="${smooth(HUANG.map(p=>P(...p)))}" fill="none" stroke="#d7c48a" stroke-width="3" stroke-linecap="round" opacity=".45" style="pointer-events:none"/>`;
  s+=`<path d="${smooth(CHANG.map(p=>P(...p)))}" fill="none" stroke="#9fd0e6" stroke-width="4" stroke-linecap="round" opacity=".55" style="pointer-events:none"/>`;
  const rad=Math.max(11,Math.min(15,W/34));
  for(const r of Object.values(RG)){const g=st.reg[r.n];const [x,y]=P(r.x,r.y);
    s+=`<g style="pointer-events:none"><circle cx="${x}" cy="${y}" r="${rad}" fill="#0f1311" fill-opacity=".82"/><text x="${x}" y="${y+4.5}" text-anchor="middle" font-size="13" font-weight="700" fill="#f2ecdc" style="stroke:none">${Math.round(g.t)}</text>`;
    if(wide)s+=`<text x="${x}" y="${y+rad+14}" text-anchor="middle" font-size="13" fill="#e9e3d2" opacity=".8">${r.n}</text>`;s+='</g>';
    if(st.emp&&!st.emp.dep&&st.emp.h&&st.emp.at===r.n)s+=`<g style="pointer-events:none"><circle cx="${x-rad-4}" cy="${y-rad+1}" r="10" fill="var(--gold)" stroke="#0b0e0c" stroke-width="2"/><text x="${x-rad-4}" y="${y-rad+5.5}" text-anchor="middle" font-size="13" font-weight="700" fill="#111" style="stroke:none">帝</text></g>`;
    const gs=Object.values(st.F).filter(G=>G.alive&&G.guest&&G.at===r.n&&G.lead);
    gs.forEach((G,i)=>{const gx=x+rad+6+i*21,gy=y-rad+2;s+=`<g style="pointer-events:none"><rect x="${gx-10}" y="${gy-10}" width="20" height="20" rx="4" fill="${G.col}" stroke="#0b0e0c" stroke-width="2"/><text x="${gx}" y="${gy+5}" text-anchor="middle" font-size="13" font-weight="700" fill="#0d100e" style="stroke:none">${esc(G.lead[0])}</text></g>`});}
  for(const F of Object.values(st.F).filter(F=>F.alive&&!F.guest)){const rs=REGS.map((r,i)=>i).filter(i=>st.reg[REGS[i][0]].o===F.id);if(!rs.length)continue;
    let cx=0,cy=0;rs.forEach(i=>{const q=P(REGS[i][2],REGS[i][3]);cx+=q[0];cy+=q[1]});cx/=rs.length;cy/=rs.length;
    let best=rs[0],bd=1e9;rs.forEach(i=>{const q=P(REGS[i][2],REGS[i][3]);const d=(q[0]-cx)**2+(q[1]-cy)**2;if(d<bd){bd=d;best=i}});
    const q=P(REGS[best][2],REGS[best][3]);const fz=Math.round(Math.min(24,14+rs.length*1.5));
    const keep=S;S=st;const nm=fname(F.id);S=keep;
    s+=`<text x="${q[0]}" y="${q[1]-rad-7}" text-anchor="middle" font-size="${fz}" font-weight="900" fill="${F.id===myF?'var(--gold2)':'#fff'}" style="pointer-events:none;stroke:#0b0e0c;stroke-width:5px;font-family:'Zen Old Mincho',serif">${esc(nm)}</text>`}
  if(opt.me&&S.pl){const r=RG[S.pl.at];if(r){const [x,y]=P(r.x,r.y);const sx=x-rad-2,sy=y+rad-2;
    s+=`<g style="pointer-events:none"><circle cx="${sx}" cy="${sy}" r="13" fill="var(--gold)" stroke="#0b0e0c" stroke-width="2.5"/><path d="M${sx},${sy-8} L${sx+2.4},${sy-2.5} L${sx+8},${sy-2.5} L${sx+3.5},${sy+1.2} L${sx+5},${sy+7} L${sx},${sy+3.6} L${sx-5},${sy+7} L${sx-3.5},${sy+1.2} L${sx-8},${sy-2.5} L${sx-2.4},${sy-2.5}Z" fill="#1a1206" style="stroke:none"/></g>`}}
  s+='</svg>';host.innerHTML=s;
}
/* ---------- 画面の骨組み ---------- */
function sheet(title,body,foot,o){o=o||{};const v=document.createElement('div');v.className='veil';
  v.innerHTML=`<div class="sheet"><div class="sh-h">${o.seal?`<span class="seal">${esc(o.seal)}</span>`:''}<h2>${title}</h2>${o.noX?'':'<button class="x" aria-label="とじる">×</button>'}</div><div class="sh-b">${body}</div>${foot?`<div class="sh-f">${foot}</div>`:''}</div>`;
  $('#sheets').appendChild(v);const x=v.querySelector('.x');if(x)x.onclick=()=>{v.remove();o.onClose&&o.onClose()};return v}
function closeAll(){$('#sheets').innerHTML=''}
function ask(title,body,choices,o){return new Promise(res=>{const foot='';const b=body+`<div style="display:grid;gap:8px">${choices.map((c,i)=>`<button class="opt" data-i="${i}" ${c.dis?'disabled':''}><span><b>${esc(c.t)}</b>${c.d?`<small>${esc(c.d)}</small>`:''}</span>${c.e?`<em>${esc(c.e)}</em>`:''}</button>`).join('')}</div>`;
  const v=sheet(title,b,foot,Object.assign({noX:true},o||{}));v.querySelectorAll('[data-i]').forEach(e=>e.onclick=()=>{v.remove();res(+e.dataset.i)})})}
function story(who,text,choices,o){o=o||{};const img=who?`<img alt="" src="${face(who)}">`:'';
  return ask(o.title||(who||'出来事'),`<div class="story">${img}<div class="t">${esc(text)}</div></div>`,choices.map(c=>typeof c==='string'?{t:c}:c),o)}
/* ---------- 位置 ---------- */
function placeChars(){
  for(const c of Object.values(S.C)){if(!c.alive||c.pl)continue;
    const F=c.f&&S.F[c.f]&&S.F[c.f].alive?S.F[c.f]:null;
    if(F){if(F.guest){c.at=F.at;continue}const rs=regs(F.id);if(!rs.length)continue;if(F.lead===c.n){c.at=F.cap&&S.reg[F.cap].o===F.id?F.cap:rs[0];continue}if(!c.at||S.reg[c.at].o!==F.id||R()<.06)c.at=pick(rs)}
    else{if(!c.at)c.at=S.reg[c.home]?c.home:'司隷';else if(R()<.05)c.at=pick(RG[c.at].a)}}
}
const here=r=>Object.values(S.C).filter(c=>c.alive&&!c.pl&&c.joined!==false&&c.at===r&&age(c)>=14&&!c.fl.includes('emp')&&(c.debut<=S.y));
/* ---------- 新しく始める ---------- */
function makeHero(name,az,base,c){return Object.assign({},base,{id:'pl_'+(S?S.seed:1)+'_'+name,n:name,az:az||'',f:'群',s:name[0],p:Math.min(110,c.war+4),hp:Math.round(85+c.war/3),df:Math.round(68+c.lead/4),cmd:c.lead,i:c.int,pol:c.int,cha:chaOf(c),sp:'我が名を、天下に刻む!',win:'まだまだ、ここからだ。',lose:'無念…だが、まだ終わらぬ…'})}
function newPl(n,custom){S.pl={n,custom,hero:null,hid:null,merit:0,fame:0,gold:100,rank:0,trust:50,gov:null,at:null,ap:3,bond:{},fol:[],sworn:[],items:[],deeds:[],vol:false,auto:false,wound:0,sick:0,missions:[],evcd:{},seen:{},start:S.y,bestRank:0,maxReg:0,oath:null};
  const c=S.C[n];c.pl=true;c.joined=true;S.pl.at=c.at||c.home||'司隷'}
async function ffTo(y){S.ff=1;let g=0;while(S.y<y&&g++<200){await turn();if(S.end)break}if(S.y===190&&S.s===0)await turn();S.ff=0}
async function startGame(cfg){
  newGame(cfg.seed,'rissin');S.endY=280;
  const sy=+cfg.sc;
  if(cfg.hist){let c=S.C[cfg.hist],keepD=c.death;
    for(let t=0;t<12;t++){if(t){newGame(cfg.seed+t*7919,'rissin');S.endY=280}c=S.C[cfg.hist];c.pl=true;keepD=c.death;c.death=999;S.pl={n:cfg.hist};if(sy>184)await ffTo(sy);if(c.alive)break}
    c.death=Math.max(keepD,c.hd||0,S.y+1);if(!c.alive)throw new Error(cfg.hist+'はこの年まで生きのびられなかった');
    newPl(cfg.hist,false);S.pl.hero=Object.assign({},HN[cfg.hist]);S.pl.hid=S.pl.hero.id;
    const h=HN[cfg.hist];if(h){c.cha=h.cha}
    S.pl.fame=Math.round((c.war+c.int+c.lead)/1.5);S.pl.gold=300;
    const F=c.f&&S.F[c.f];if(F&&F.lead===c.n)S.pl.gold=800;
    if(c.f&&F&&F.lead!==c.n){S.pl.rank=c.lead+c.int>=160?3:c.lead+c.int>=130?2:1;S.pl.merit=RMERIT[S.pl.rank];S.pl.trust=60}
    placeChars();S.pl.at=c.f&&F?(F.guest?F.at:(F.lead===c.n?F.cap:(own(c.home,c.f)?c.home:pick(regs(c.f)))))||c.home:c.home||'司隷';
  }else{
    if(sy>184){S.pl=null;await ffTo(sy)}
    const o=ORIG[cfg.orig];const born=S.y-19;
    const c={n:cfg.name,pref:[],born,hd:0,v:0,debut:S.y,war:cfg.st[0],int:cfg.st[1],lead:cfg.st[2],cha:cfg.st[3],home:cfg.home,fl:[],alive:true,f:null,joined:true,loy:100,wait:false,at:cfg.home,pl:true};
    c.death=born+60+Math.floor(R()*20);S.C[c.n]=c;
    newPl(cfg.name,true);S.pl.gold=o.g;S.pl.fame=o.f;S.pl.at=cfg.home;
    S.pl.hero=makeHero(cfg.name,cfg.az,HEROES.find(h=>h.id===cfg.look)||HEROES[0],c);S.pl.hid=S.pl.hero.id;
    placeChars();
  }
  S.log.push({y:S.y,s:S.s,x:`${S.pl.n}の物語がはじまる`,k:'me'});deed(`${S.pl.n}、${S.pl.at}で志を立てる`);
  installHooks();showApp();await seasonStart(true);render();save();
}
/* ---------- 世界からの声かけ ---------- */
function installHooks(){
  HOOK.log=e=>{};
  HOOK.decide=async info=>{
    if(S.ff||!S.pl)return null;
    if(info.kind!=='hist'||!info.sides)return null;
    const mf=pf();if(!mf||role()==='ronin')return null;const side=info.sides.indexOf(mf);if(side<0)return null;
    const mine=side===0?info.A:info.B,other=side===0?info.B:info.A;const pct=Math.round((side===0?info.p:1-info.p)*100);
    const sw=Math.max(0,(st('war')-40)/220),si=Math.max(0,(st('int')-40)/220);
    const i=await ask(`${info.e.t} ― あなたの働き`,`<p class="mute" style="margin:0">${esc(info.date)}。${esc(fname(mf))}の将として、この分かれ道に立ち会う。</p><div class="card"><h3>${esc(info.e.q)}</h3><p>のぞむ行方：${esc(mine)}（いまの見こみ ${pct}%）</p><p>おそれる行方：${esc(other)}</p></div>`,
      [{t:'武で尽くす',d:'先陣に立って流れを引きよせる。負ければ傷を負うことも',e:`+${Math.round(sw*100)}%`},{t:'知で尽くす',d:'策を献じて流れを変える',e:`+${Math.round(si*100)}%`},{t:'見守る',d:'手を出さない'}],{seal:info.e.t.slice(0,3)});
    info.pl={side,act:i};if(i===2)return null;const sh=i===0?sw:si;return{shift:side===0?sh:-sh};
  };
  HOOK.result=async(info,r)=>{
    if(!info.pl||S.ff)return;const won=(r.res==='A')===(info.pl.side===0);
    if(info.pl.act===2){toast(`【${info.e.t}】${info[r.res]}`);return}
    if(won){addMerit(90);addFame(45);S.pl.trust=clamp(S.pl.trust+10,0,100);deed(`${info.e.t}で${info.pl.act===0?'先陣に立ち':'策を献じ'}、勝ちを引きよせる`);toast(`【${info.e.t}】あなたの働きもあり、${info[r.res]}`,1)}
    else{addMerit(15);if(info.pl.act===0&&R()<.3){S.pl.wound=2;toast(`【${info.e.t}】${info[r.res]}。あなたは傷を負った`)}else toast(`【${info.e.t}】${info[r.res]}`)}
  };
  HOOK.wants=(f,d,to,from)=>{if(S.ff||!S.pl)return false;const m=pf();if(!m||(f!==m&&d!==m))return false;const ro=role();
    if(S.pl.at===to&&d===m)return true;
    if(ro==='lord'||ro==='wander')return !S.pl.auto||S.pl.at===to;
    if(S.pl.gov&&((d===m&&to===S.pl.gov)||(f===m&&from===S.pl.gov)))return true;
    if(S.pl.vol&&f===m)return true;return false};
  HOOK.battle=async ctx=>{const r=await fight(ctx);return r};
  HOOK.death=(c,how)=>{if(S.ff)return;S.pl.dead=how;const F=Object.values(S.F).find(F=>F.alive&&F.lead===c.n);S.pl.lordOf=F?F.id:null};
  HOOK.save=(c,how)=>{if(S.ff||!S.pl)return false;if(S.pl.noSave){S.pl.noSave=false;return false}if(/病/.test(how))return false;
    if(S.y>=(S.pl.luckY||0)&&R()<.65){S.pl.luckY=S.y+6;S.pl.wound=3;const t=how.replace(/。.*$/,'');plog(`${S.pl.n}、あやうく${t}ところを、九死に一生を得る`);deed(`あやうく${t}ところを、九死に一生を得る`);toast('九死に一生を得た！（深手を負った）');return true}return false};
  HOOK.fallen=(f,by)=>{if(S.ff)return;toast(`仕えていた${fname(f)}が滅びた。あなたは在野にもどる`);plog(`主家の${fname(f)}が滅び、${S.pl.n}は在野となる`);S.pl.gov=null;S.pl.rank=0;S.pl.merit=0};
  HOOK.after=async()=>{};
}
/* ---------- 戦 ---------- */
function heroIdOf(n){if(S.pl&&n===S.pl.n)return S.pl.hid;const h=HN[n];return h?h.id:null}
function tjob(h){if(h.i>=88&&h.p<80)return'kuro';if(h.w==='弓'||h.w==='弩')return'yumi';if(['トンファー','拳','大鎚','爪','三節棍'].includes(h.w))return'monk';if(h.p>=96)return'samurai';if(['方天画戟','蛇矛','槍','戟','鉄脊蛇矛'].includes(h.w))return'ryu';if(h.i>=80)return'shiro';return'knight'}
const SOLD=n=>({曹:'wei',劉:'shu',孫:'wu',袁:'yuan',呂:'lu',董:'dong',張:'kokin',公孫:'gongsun',馬:'uhan'})[house(n||'？')]||'rengo';
function bestCmd(f,ex){if(!f||!S.F[f])return null;const g=Object.values(S.C).filter(c=>c.alive&&c.f===f&&age(c)>=16&&!c.pl&&!c.fl.includes('emp')&&c.n!==ex);g.sort((a,b)=>b.lead-a.lead);return g[0]||null}
function plHero(kind){const h=Object.assign({},S.pl.hero);const w=st('war'),l=st('lead'),i=st('int'),c=st('cha');
  if(kind==='duel'){h.p=w;h.hp=Math.round((70+w*.6)/2);h.df=Math.round(55+l/5+w/10);h.mu=Math.round(50+w/3);h.cmd=l;h.i=i;h.pol=i;h.charm=c;h.eva=Math.max(5,100-h.df);h.cha=Math.max(h.p,h.df,h.i,h.cmd,h.eva,h.charm,h.pol);return h}
  h.p=Math.min(112,w+4);h.cmd=l;h.i=i;h.cha=c;h.pol=i;h.hp=Math.round(85+w/3);h.df=Math.round(68+l/4);return h}
function frameRun(src,readyT,msg,endT,title,a,b){return new Promise(res=>{
  const ld=document.createElement('div');ld.id='loading';ld.innerHTML=`<div><b>${esc(title)}</b>${a&&b?`<div class="vs" style="margin:14px auto;width:260px"><div><img src="${face(a)}"></div><span class="v">対</span><div><img src="${face(b)}"></div></div>`:''}<small>戦場を整えている…</small><br><button class="btn" id="ld-x" style="margin-top:18px">開けないときは、ここで任せる</button></div>`;document.body.appendChild(ld);
  const f=document.createElement('iframe');f.className='bframe';f.src=src+'#ext';f.setAttribute('allow','autoplay');f.title=title;f.style.visibility='hidden';document.body.appendChild(f);
  let done=false;const fin=m=>{if(done)return;done=true;removeEventListener('message',on);f.remove();ld.remove();res(m)};
  ld.querySelector('#ld-x').onclick=()=>fin({t:'fail'});
  const tm=setTimeout(()=>{const x=ld.querySelector('#ld-x');if(x)x.textContent='まだ開かない。ここで任せる'},9000);
  const on=e=>{if(e.source!==f.contentWindow)return;const m=e.data||{};
    if(m.t===readyT){try{const h=plHero(src.indexOf('duel')>=0?'duel':'tac');f.contentWindow.eval('(function(h){var o=HEROES.find(function(x){return x.id===h.id});if(o)Object.assign(o,h);else HEROES.push(h)})('+JSON.stringify(h)+')')}catch(err){}
      f.contentWindow.postMessage(msg,'*');f.style.visibility='visible';setTimeout(()=>{if(!done)ld.style.display='none'},700)}
    else if(m.t==='duelStarted'){f.style.visibility='visible';ld.style.display='none'}
    else if(endT.includes(m.t)){clearTimeout(tm);fin(m)}};
  addEventListener('message',on)})}
async function fight(ctx){
  const mine=pf();const atkSide=ctx.atk===mine;const foe=atkSide?ctx.def:ctx.atk;
  const myTr=Math.max(.5,atkSide?ctx.sent:S.reg[ctx.to].t),foeTr=Math.max(.3,atkSide?S.reg[ctx.to].t:ctx.sent);
  const ec=bestCmd(foe);const myLead=Math.max(st('lead'),(bestCmd(mine)||{lead:40}).lead*.9);
  const capM=!atkSide&&S.F[mine].cap===ctx.to?1.2:1,capF=atkSide&&foe&&S.F[foe]&&S.F[foe].cap===ctx.to?1.2:1;
  const A=myTr*(1+myLead/220)*(atkSide?1:1.25*capM),D=(foeTr+.3)*(1+(ec?ec.lead:40)/250)*(atkSide?1.25*capF:1);
  let p=clamp(A*A/(A*A+D*D),.05,.95);
  if(!foe){return atkSide?'A':'B'}
  const foeHeroes=Object.values(S.C).filter(c=>c.alive&&c.f===foe&&HN[c.n]&&age(c)>=16&&!c.pl).sort((a,b)=>b.war-a.war).slice(0,3);
  const verb=atkSide?`${ctx.to}へ攻め入る`:`${fname(foe)}が${ctx.to}へ攻め寄せる`;
  const vs=`<div class="vs"><div><img src="${face(S.pl.n)}"><b>${esc(S.pl.n)}</b><small>${esc(fname(mine))}・兵${Math.round(myTr)}万</small></div><span class="v">対</span><div><img src="${face(ec?ec.n:fname(foe))}"><b>${esc(ec?ec.n:fname(foe))}</b><small>${esc(fname(foe))}・兵${Math.round(foeTr)}万</small></div></div><div><div class="pbar"><i style="width:${p*100}%"></i></div><p class="mute small" style="margin:4px 0 0">勝つ見こみ ${Math.round(p*100)}%（あなたの統 ${st('lead')} が効いている）</p></div>`;
  const ch=[{t:'自ら指揮する（戦術戦）',d:'自分の手で軍を動かす。勝てば必ず勝ち'},{t:'一騎打ちを挑む',d:foeHeroes.length?`相手：${foeHeroes.map(c=>c.n).join('・')}。勝てば見こみが大きく上がる`:'名のある敵将がいない',dis:!foeHeroes.length},{t:'すぐに決着をつける',d:'見こみのまま、運にまかせる'}];
  const i=await ask(`${ctx.title?'【'+ctx.title+'】':''}${verb}`,vs,ch,{seal:'戦'});
  let win=null,how='';
  if(i===0){const r=await tacBattle(ctx,atkSide,mine,foe,myTr,foeTr);if(r==null){win=R()<p;how='任せた'}else{win=r;how='指揮'}}
  else if(i===1){let target=foeHeroes[0];if(foeHeroes.length>1){const j=await ask('だれに挑むか','',foeHeroes.map(c=>({t:c.n,d:`武${c.war}・${age(c)}歳`,e:`あなたの武 ${st('war')}`})));target=foeHeroes[j]}
    const dw=await duel(target.n);
    if(dw==null){const pp=clamp(.5+(st('war')-target.war)/40,.05,.95);const w=R()<pp;await ask('一騎打ち',`<div class="story"><img src="${face(target.n)}"><div class="t">${w?`${S.pl.n}の一撃が、${target.n}をとらえた。`:`${target.n}の腕は、あなたを上まわっていた。`}</div></div>`,[{t:'つづける'}]);afterDuel(w,target)}
    else afterDuel(dw,target);
    const won=S.pl.lastDuel;p=clamp(p+(won?.32:-.25),.03,.97);win=R()<p;how=won?'一騎打ちに勝ち':'一騎打ちに敗れ'}
  else{win=R()<p;how='任せた'}
  const res=(atkSide===win)?'A':'B';
  if(win){addMerit(atkSide?60:45);addFame(25);if(role()==='officer')S.pl.trust=clamp(S.pl.trust+5,0,100);deed(`${ctx.to}の戦いに勝つ（${how}）`);toast(`勝利！ ${ctx.to}の戦い`,1)}
  else{addMerit(8);toast(`敗北… ${ctx.to}の戦い`);if(i!==2&&R()<.25){S.pl.wound=Math.max(S.pl.wound,2);toast('あなたは傷を負った（しばらく行動が減る）')}
    if(!atkSide&&S.pl.at===ctx.to){if(i!==2&&R()<.12&&role()!=='lord'){await captured(foe);}else{const rs=regs(mine).filter(r=>r!==ctx.to);if(rs.length){S.pl.at=rs.find(r=>RG[r].a.includes(ctx.to))||rs[0];toast(`${S.pl.at}へ退いた`)}}}}
  return res;
}
function afterDuel(w,t){S.pl.lastDuel=w;if(w){addFame(40);addMerit(30);deed(`一騎打ちで${t.n}を破る`);
  if(t.n==='呂布'&&!S.pl.items.includes('赤兎馬')){S.pl.items.push('赤兎馬');toast('呂布の愛馬・赤兎馬を得た！',1)}
  const r=R();if(r<.25&&t.n!==S.F[t.f].lead)kill(t.n,`一騎打ちで${S.pl.n}に討たれる`);else if(r<.5&&t.loy<100&&role()!=='ronin'&&R()<.3+st('cha')/250){t.f=pf();addBond(t.n,30);toast(`${t.n}はあなたに降った`,1);plog(`${t.n}、${S.pl.n}に降る`)}}
  else{S.pl.wound=Math.max(S.pl.wound,1)}}
async function duel(foeName){const fid=heroIdOf(foeName);if(!fid)return null;
  const m=await frameRun('duel.html','duelReady',{t:'duel',id:Date.now()%1e6,me:S.pl.hid,foe:fid,strat:'bal',mm:1,fm:1},['duelEnd'],'一騎打ち',S.pl.n,foeName);
  if(!m||m.t==='fail'||m.err||m.quit)return null;return !!m.win}
async function tacBattle(ctx,atkSide,mine,foe,myTr,foeTr){
  const party=[S.pl.hid];const allies=Object.values(S.C).filter(c=>c.alive&&c.f===mine&&!c.pl&&HN[c.n]&&age(c)>=16).sort((a,b)=>(bondOf(b.n)-bondOf(a.n))||(b.lead-a.lead)).slice(0,3);allies.forEach(c=>party.push(HN[c.n].id));
  const fs=Object.values(S.C).filter(c=>c.alive&&c.f===foe&&HN[c.n]&&age(c)>=16).sort((a,b)=>(b.n===S.F[foe].lead)-(a.n===S.F[foe].lead)||b.lead-a.lead).slice(0,4);
  const per=Math.round(myTr*10000/party.length/100)*100;const fper=Math.round(foeTr*10000/Math.max(1,fs.length)/100)*100;
  const foeStr=fs.length?fs.map((c,i)=>(i===0?'*':'')+(HN[c.n].p>=98?'!':'')+HN[c.n].id+':'+tjob(HN[c.n])).join(' '):'*g:knight g:yumi g:senshi';
  const fTr={};fs.forEach(c=>fTr[HN[c.n].id]=fper);
  const lv=clamp(1+Math.floor((S.pl.merit+S.pl.fame)/220),1,12);
  const msg={t:'tac',id:Date.now()%1e6,n:RG[ctx.to].c,y:S.y,p:ctx.to,map:TER[ctx.to]||'plain',opt:{},side:atkSide?'atk':'def',fname:fname(mine),fcol:S.F[mine].col,fch:fname(mine)[0],ef:SOLD(lead(foe)),ech:fname(foe)[0],ecol:S.F[foe].col,
    party:party.map((id,i)=>({id,lv:i===0?lv:4,tr:per})),foeTr:fTr,foe:foeStr,s:(atkSide?`${fname(mine)}は${ctx.to}へ攻め入った。`:`${fname(foe)}が${ctx.to}に攻め寄せた。`)+'敵の総大将を倒せば勝ち。'};
  const m=await frameRun('tactics.html','tacReady',msg,['tacEnd','tacCancel'],(atkSide?'出撃 ― ':'迎撃 ― ')+RG[ctx.to].c,S.pl.n,fs[0]?fs[0].n:null);
  if(!m||m.t!=='tacEnd')return null;return !!m.win}
async function captured(by){
  const i=await story(lead(by),`あなたは${fname(by)}の兵に捕らえられた。\n${lead(by)}は言う。「その腕、わが家で振るう気はないか」`,[{t:'降る',d:`${fname(by)}に仕える（いまの身分は失う）`},{t:'拒む',d:'斬られるかもしれない。放たれるかもしれない'}],{title:'捕らわれる'});
  if(i===0){me().f=by;S.pl.rank=0;S.pl.merit=0;S.pl.trust=30;S.pl.gov=null;S.pl.at=S.F[by].cap||regs(by)[0];plog(`${S.pl.n}、${fname(by)}に降る`);deed(`捕らわれて${fname(by)}に降る`)}
  else if(R()<.4){S.pl.noSave=true;kill(S.pl.n,`${fname(by)}に降るのを拒み、斬られる`)}
  else{me().f=null;S.pl.gov=null;S.pl.rank=0;S.pl.at=pick(RG[S.pl.at].a);toast(`${lead(by)}はあなたの気骨に感じ入り、放った`,1);deed(`捕らわれても屈せず、放たれる`)}
}
/* ---------- 季節のはじめ ---------- */
function genMissions(){const m=pf();const rs=regs(m);if(!rs.length){S.pl.missions=[];return}const L=[];
  const r=pick(rs);L.push({k:'bohei',r,t:`${r}で兵を集めよ`,d:'統と魅で、兵を増やす'});
  const ron=Object.values(S.C).filter(c=>c.alive&&!c.f&&c.joined&&!c.pl&&c.at&&rs.concat(rs.flatMap(x=>RG[x].a)).includes(c.at)&&age(c)>=16&&!c.fl.includes('emp'));
  if(ron.length){const c=pick(ron);L.push({k:'toyo',who:c.n,r:c.at,t:`在野の${c.n}を登用せよ`,d:`${c.at}にいる。魅が効く`})}
  const nb=landed().filter(F=>F.id!==m&&facAdj(F.id,m)&&!isAlly(F.id,m)&&F.id!=='kokin'&&m!=='kokin'&&S.y>=190);if(nb.length){const F=pick(nb);L.push({k:'shisha',to:F.id,t:`${fname(F.id)}へ使者に立て`,d:'同盟を結ぶ。知と魅が効く'})}
  const er=rs.flatMap(x=>RG[x].a).filter(x=>S.reg[x].o&&S.reg[x].o!==m&&!isAlly(S.reg[x].o,m));if(er.length){const x=pick(er);L.push({k:'tei',r:x,t:`${x}の様子を探れ`,d:'知が効く。主君の狙いが定まる'})}
  L.push({k:'zoku',r:pick(rs),t:`${pick(rs)}の賊を討て`,d:'武が効く。名声も上がる'});
  S.pl.missions=shuffle(L).slice(0,3)}
async function seasonStart(first){
  const P=S.pl;P.ap=3-(P.wound>0?1:0)-(P.sick?1:0);if(P.wound>0)P.wound--;P.sick=0;P.vol=false;
  const ro=role();
  if(ro==='lord'){const n=regs(pf()).length;P.gold+=20*n;P.maxReg=Math.max(P.maxReg,n)}
  if(ro==='wander'){P.gold+=10}
  if(ro==='officer'){genMissions();if(S.s===0&&!first)await hyotei()}
  if(!first&&!S.end)await personalEvent();
}
async function hyotei(){
  const P=S.pl,L=lead(pf());let msg=[];
  const pay=40*(P.rank+1);P.gold+=pay;msg.push(`俸禄として金${pay}を得た。`);
  let up=P.rank;while(up+1<RANKS.length&&P.merit>=RMERIT[up+1])up++;
  if(up>P.rank&&P.trust>=25){P.rank=up;P.bestRank=Math.max(P.bestRank,up);msg.push(`功をみとめられ、${RANKS[up]}に取り立てられた！`);deed(`${fname(pf())}の${RANKS[up]}となる`);addFame(30)}
  if(P.rank>=3&&!P.gov&&R()<.7){const rs=regs(pf()).filter(r=>r!==S.F[pf()].cap&&!Object.values(S.C).some(c=>c.gov===r));if(rs.length){P.gov=pick(rs);P.at=P.gov;msg.push(`${P.gov}の太守に任じられた。この州の守りはあなたの手にかかる。`);deed(`${P.gov}の太守となる`)}}
  if(P.gov&&S.reg[P.gov].o!==pf())P.gov=null;
  P.trust=clamp(P.trust+(P.merit>RMERIT[P.rank]+100?5:-3),0,100);
  await story(L,`春の評定。${L}は諸将を集めた。\n\n${msg.join('\n')}`,['ありがたく'],{title:'評定'});
}
/* ---------- 一人の出来事 ---------- */
const PEV=[
 {id:'toen',once:1,cond:()=>S.y<=185&&role()==='ronin'&&S.pl.at==='幽州'&&['劉備','関羽','張飛'].every(n=>al(n)&&!isPL(n)),run:async()=>{
   const i=await story('劉備','桃の花の咲く園で、三人の男が義兄弟の誓いを立てようとしている。\n劉備「あなたも、乱れた世を正したいと思う一人か。ならば、ともに誓おう」',[{t:'誓いに加わる',d:'劉備・関羽・張飛と義兄弟になる'},{t:'自分の道を行く'}],{title:'桃園'});
   if(i===0){['劉備','関羽','張飛'].forEach(n=>{S.pl.bond[n]=100;S.pl.sworn.push(n);S.pl.fol.push(n)});S.pl.oath='liu';addFame(30);deed('劉備・関羽・張飛と桃園で義兄弟の誓いを結ぶ')}}},
 {id:'kokin',once:1,cond:()=>S.y<=185&&role()==='ronin'&&fa('kokin')&&(own(S.pl.at,'kokin')||RG[S.pl.at].a.some(r=>own(r,'kokin'))),run:async()=>{
   const i=await story('張角','黄色い頭巾の男が、あなたの手をとる。「蒼天はすでに死んだ。黄天の世を、ともにひらこうではないか」',[{t:'黄巾に加わる',d:'張角の軍の将になる'},{t:'断る',d:'名声が少し上がる'}],{title:'黄天の誘い'});
   if(i===0){me().f='kokin';S.pl.rank=1;S.pl.merit=RMERIT[1];S.pl.at=pick(regs('kokin'));deed('黄巾の将となる')}else addFame(15)}},
 {id:'suikyo',once:1,cond:()=>S.y>=192&&S.pl.at==='荊北'&&me().int>=50,run:async()=>{
   await story(null,'襄陽の郊外。水鏡と名のる隠者の庵で、一夜語り明かした。\n「臥龍と鳳雛、そのどちらかを得れば天下を安んじられよう」',['礼を言って去る'],{title:'水鏡の庵'});me().int=Math.min(100,me().int+4);toast('知 +4',1);deed('水鏡先生に教えを受ける')}},
 {id:'meiba',cd:8,cond:()=>S.pl.gold>=200&&!S.pl.items.includes('名馬'),run:async()=>{
   const i=await story(null,'西から来た馬商人が、汗血の名馬を連れている。「金200でゆずりましょう」',[{t:'買う',d:'統+4（戦で）',e:'金200'},{t:'見送る'}],{title:'名馬'});if(i===0){S.pl.gold-=200;S.pl.items.push('名馬');toast('名馬を手に入れた',1)}}},
 {id:'houken',cd:8,cond:()=>S.pl.fame>=150&&S.pl.gold>=300&&!S.pl.items.includes('宝剣'),run:async()=>{
   const i=await story(null,'名高い刀匠が、あなたの名を聞いて一振りを持ってきた。',[{t:'金300でゆずり受ける',d:'武+4',e:'金300'},{t:'見送る'}],{title:'宝剣'});if(i===0){S.pl.gold-=300;S.pl.items.push('宝剣');toast('宝剣を手に入れた',1)}}},
 {id:'heiho',once:1,cond:()=>me().int>=58&&S.y>=186,run:async()=>{
   await story(null,'旅の老人が一巻の書を置いていった。「お主なら、読みこなせよう」',['ひもとく'],{title:'兵法書'});S.pl.items.push('兵法書');toast('兵法書を得た（統+5）',1)}},
 {id:'gyokuji',once:1,cond:()=>S.y>=190&&S.y<=191&&S.pl.at==='司隷'&&!S.flags.jade,run:async()=>{
   const i=await story(null,'焼けおちた洛陽の井戸から、五色の光が立ちのぼっている。',[{t:'井戸をさらう'},{t:'通りすぎる'}],{title:'洛陽の井戸'});if(i===0){S.pl.items.push('玉璽');S.flags.jade=pf()||'pl';S.done.gyokuji='X';addFame(80);deed('洛陽の井戸で伝国の玉璽を見つける');toast('伝国の玉璽を手に入れた！',1)}}},
 {id:'shikaku',cd:5,cond:()=>S.pl.fame>=300&&R()<.5,run:async()=>{
   const i=await story(null,'夜半、屋根の上にかすかな足音がした。刺客だ。',[{t:'迎え撃つ',d:`武が効く（武 ${st('war')}）`},{t:'抜け道から逃れる',d:`知が効く（知 ${st('int')}）`}],{title:'刺客'});
   const ok=R()<(i===0?st('war'):st('int'))/115;if(ok){addFame(20);toast('刺客を退けた',1);deed('夜半の刺客を退ける')}else{S.pl.wound=3;S.pl.gold=Math.floor(S.pl.gold*.7);toast('深手を負った（しばらく行動が減る）')}}},
 {id:'hikinuki',cd:4,cond:()=>role()==='officer'&&S.pl.fame>=220&&S.pl.trust<65,run:async()=>{
   const m=pf();const F=pick(landed().filter(G=>G.id!==m&&facAdj(G.id,m)&&!isPL(G.lead)));if(!F)return;const nr=Math.min(RANKS.length-1,S.pl.rank+1);
   const i=await story(F.lead,`${F.lead}の使者が、ひそかにあなたを訪ねてきた。\n「わが主は、あなたを${RANKS[nr]}として迎えたいと申しております」`,[{t:`${fname(F.id)}へ移る`,d:`${RANKS[nr]}として仕える`},{t:'断る',d:'主君の信が少し上がる'}],{title:'引き抜き'});
   if(i===0){const old=fname(m);me().f=F.id;S.pl.rank=nr;S.pl.merit=RMERIT[nr];S.pl.trust=55;S.pl.gov=null;S.pl.at=F.cap||regs(F.id)[0];deed(`${old}を去り、${fname(F.id)}の${RANKS[nr]}となる`);followMe(m,F.id)}else S.pl.trust=clamp(S.pl.trust+8,0,100)}},
 {id:'endan',once:1,cond:()=>role()==='officer'&&S.pl.rank>=2&&S.pl.trust>=50,run:async()=>{
   const L=lead(pf());const i=await story(L,`${L}「わが一族の娘を、そなたにめあわせたいと思うが、どうか」`,[{t:'ありがたく受ける',d:'主君の信が大きく上がる'},{t:'辞退する'}],{title:'縁談'});
   if(i===0){S.pl.trust=clamp(S.pl.trust+30,0,100);addBond(L,40);deed(`${L}の一族の娘をめとる`)}else S.pl.trust=clamp(S.pl.trust-10,0,100)}},
 {id:'zangen',cd:4,cond:()=>role()==='officer'&&S.pl.trust<40,run:async()=>{
   const rv=bestCmd(pf());const L=lead(pf());const i=await story(rv?rv.n:L,`${rv?rv.n:'同輩の将'}が、あなたに二心ありと${L}に吹きこんでいる。`,[{t:'弁明する',d:`知が効く（知 ${st('int')}）`},{t:'黙って働きで示す',d:'信は下がるが、功で取りかえす'}],{title:'讒言'});
   if(i===0&&R()<st('int')/110){S.pl.trust=clamp(S.pl.trust+15,0,100);toast('弁明は聞き入れられた',1)}else{S.pl.trust=clamp(S.pl.trust-15,0,100);if(S.pl.trust<10){me().f=null;S.pl.gov=null;S.pl.rank=0;toast('あなたは追放された。在野にもどる');deed(`讒言により${fname(pf()||'')||'主家'}を追われる`)}}}},
 {id:'chinjo',cd:3,cond:()=>S.pl.gov&&own(S.pl.gov,pf()),run:async()=>{
   const r=S.pl.gov;const i=await story(null,`${r}の民が、凶作で年貢を減らしてほしいと願い出てきた。`,[{t:'年貢を減らす',d:'名声と魅が上がる。兵は少し減る'},{t:'そのまま取り立てる',d:'兵は保てるが、名声が下がる'}],{title:'民の願い'});
   if(i===0){addFame(30);me().cha=Math.min(100,chaOf(me())+2);S.reg[r].t*=.92}else{addFame(-20)}}},
 {id:'tenshi',once:1,cond:()=>!S.emp.dep&&S.emp.h&&S.emp.h===pf()&&(role()==='lord'||S.pl.rank>=3),run:async()=>{
   await story(null,'献帝が、あなたを宮中に召した。\n「そなたの働き、朕も聞いておる」',['ひれ伏す'],{title:'拝謁'});addFame(80);deed('献帝に拝謁する')}},
 {id:'uwasa',cd:3,cond:()=>Object.keys(PEOPLE).some(n=>!S.C[n]),run:async()=>{
   const n=pick(Object.keys(PEOPLE).filter(n=>!S.C[n]));const r=pick(REGS.map(x=>x[0]).filter(x=>x===S.pl.at||RG[S.pl.at].a.includes(x)));const c=person(n,null,PEOPLE[n]);if(!c)return;c.at=r;
   await story(null,`酒場で噂を聞いた。\n「${r}に、${n}という才ある人が埋もれているそうだ」`,['覚えておく'],{title:'噂'});toast(`${n}は${r}にいる（会いに行ける）`,1)}},
 {id:'kyuyu',cd:3,cond:()=>Object.keys(S.pl.bond).some(n=>al(n)&&bondOf(n)>=40&&bondOf(n)<95),run:async()=>{
   const n=pick(Object.keys(S.pl.bond).filter(n=>al(n)&&bondOf(n)>=40&&bondOf(n)<95));
   const i=await story(n,`${n}から便りが届いた。\n「近いうちに酒でも酌みかわしたいものだ」`,[{t:'返事を書く',d:'親しさが上がる'},{t:'贈り物をそえる',d:'金50。親しさが大きく上がる',e:'金50'}],{title:'便り'});
   if(i===1&&S.pl.gold>=50){S.pl.gold-=50;addBond(n,15)}else addBond(n,6)}},
 {id:'yamai',cd:4,cond:()=>age(me())>=45,run:async()=>{
   await story(null,'このところ体が重い。季節の変わり目に、少し休むことにした。',['静かに過ごす'],{title:'病'});S.pl.sick=1}},
 {id:'rouo',cd:6,cond:()=>role()==='lord'&&regs(pf()).length>=3,run:async()=>{
   const g=bestCmd(pf());if(!g)return;const i=await story(g.n,`${g.n}「殿、わが軍は勢いづいております。いまこそ大きく打って出るときかと」`,[{t:'その言やよし',d:'この一年、諸将が自ら攻めるようになる（任せる）'},{t:'まだ早い',d:'これまでどおり、自分で決める'}],{title:'進言'});
   if(i===0){S.pl.auto=true;toast('諸将に攻めを任せた（「軍」からもどせる）',1)}}},
];
async function personalEvent(){
  if(R()>.42)return;const L=shuffle(PEV.filter(e=>!(e.once&&S.pl.seen[e.id])&&!(S.pl.evcd[e.id]>S.y)));
  for(const e of L){let ok=false;try{ok=e.cond()}catch(x){ok=false}if(!ok)continue;S.pl.seen[e.id]=1;if(e.cd)S.pl.evcd[e.id]=S.y+e.cd;await e.run();return}}
/* ---------- 行動 ---------- */
function useAP(n){if(S.pl.ap<(n||1)){toast('この季節にできることは、もうない');return false}S.pl.ap-=(n||1);return true}
function followMe(fromF,toF){for(const n of S.pl.fol){const c=S.C[n];if(!c||!c.alive||c.f!==fromF||c.n===lead(fromF))continue;if(R()<(S.pl.sworn.includes(n)?.95:.6)){c.f=toF;c.at=S.pl.at;plog(`${n}、${S.pl.n}について行く`)}}}
async function actTrain(){
  const opts=[['war','武'],['int','知'],['lead','統'],['cha','魅']];
  const ments=here(S.pl.at).filter(c=>bondOf(c.n)>=50);
  const i=await ask('鍛錬','<p class="mute" style="margin:0">何をみがくか。親しい名人が同じ州にいると、教えを受けて伸びが大きい。</p>',opts.map(([k,n])=>{const m=ments.filter(c=>(k==='cha'?chaOf(c):c[k])>=85);return{t:`${n}をみがく`,d:m.length?`${m[0].n}に教わる`:'',e:`いま ${k==='cha'?chaOf(me()):me()[k]}`}}).concat([{t:'やめる'}]));
  if(i===4||!useAP())return;const [k,n]=opts[i];const m=ments.find(c=>(k==='cha'?chaOf(c):c[k])>=85);
  const c=me();const cur=k==='cha'?chaOf(c):c[k];const ag=age(c)>50?.5:1;const g=Math.max(1,Math.round((.8+R()*1.6+(m?2:0))*ag*(cur>85?.5:1)));
  if(k==='cha')c.cha=Math.min(100,cur+g);else c[k]=Math.min(100,cur+g);addFame(2);toast(`${n} +${g}${m?`（${m.n}の教え）`:''}`,1);if(m)addBond(m.n,4);render()}
async function actMeet(){
  const L=here(S.pl.at);if(!L.length){toast(`${S.pl.at}には、会える人がいない`);return}
  const body=`<p class="mute" style="margin:0">${esc(S.pl.at)}にいる人々。会って語らうと親しくなる。親しさが高いと、仲間にしたり、義兄弟の誓いを結んだりできる。</p>`+L.sort((a,b)=>bondOf(b.n)-bondOf(a.n)||(b.war+b.int)-(a.war+a.int)).map(c=>`<button class="opt" data-n="${esc(c.n)}"><span style="display:grid;grid-template-columns:40px minmax(0,1fr);gap:8px;align-items:center"><img src="${face(c.n)}" style="width:40px;height:45px;border-radius:4px"><span><b>${esc(c.n)}${S.pl.sworn.includes(c.n)?'（義兄弟）':S.pl.fol.includes(c.n)?'（仲間）':''}</b><small>${esc(c.f&&S.F[c.f]?fname(c.f):'在野')}・武${c.war} 知${c.int} 統${c.lead}・${age(c)}歳</small></span></span><em>親${bondOf(c.n)}</em></button>`).join('');
  const v=sheet('人と会う',body,'');v.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{v.remove();talkTo(b.dataset.n)})}
async function talkTo(n){
  const c=S.C[n];const b=bondOf(n);const same=c.f===pf();const ro=role();
  const ch=[{t:'語らう',d:'親しさが上がる',e:'行動1'},{t:'贈り物をする',d:'親しさが大きく上がる',e:'金60'}];
  const canInv=b>=70&&!S.pl.fol.includes(n);
  if(ro==='lord'||ro==='wander'){ch.push({t:'家臣に迎える',d:c.f?`${fname(c.f)}から引き抜く。忠義が高いと難しい`:'在野の者を登用する',e:'行動1',dis:same})}
  else ch.push({t:'仲間にさそう',d:'あなたが主家を移るとき、ついて来てくれる（親しさ70以上）',dis:!canInv||(!same&&!!c.f&&!!pf()),e:'行動1'});
  ch.push({t:'義兄弟の誓いを結ぶ',d:'親しさ95以上。生死をともにする',dis:b<95||S.pl.sworn.includes(n)});
  if(ro==='officer'&&!c.f)ch.push({t:'主君に推挙する',d:'在野の者を、自分の主家に推す。功になる',e:'行動1'});
  ch.push({t:'立ち去る'});
  const i=await ask(n,`<div class="story"><img src="${face(n)}"><div><div class="t" style="font-size:16px">${esc(c.f&&S.F[c.f]?fname(c.f)+'の将':'在野の人')}・${age(c)}歳<br>武${c.war} 知${c.int} 統${c.lead} 魅${chaOf(c)}</div><div class="pbar" style="margin-top:8px"><i style="width:${b}%"></i></div><small class="mute">親しさ ${b}</small></div></div>`,ch);
  const t=ch[i].t;
  if(t==='語らう'){if(!useAP())return;const g=Math.round(5+st('cha')/12+R()*6);addBond(n,g);toast(`${n}と語らった（親しさ +${g}）`,1)}
  else if(t==='贈り物をする'){if(S.pl.gold<60){toast('金が足りない');return}S.pl.gold-=60;addBond(n,12+Math.round(R()*8));toast(`${n}に贈り物をした`,1)}
  else if(t==='仲間にさそう'){if(!useAP())return;if(R()<.5+b/200){S.pl.fol.push(n);toast(`${n}が仲間になった`,1);deed(`${n}を仲間にする`)}else toast(`${n}は、まだ心を決めかねている`)}
  else if(t==='家臣に迎える'){if(!useAP())return;const p=clamp(.25+st('cha')/250+b/220+S.pl.fame/3000-(c.f?c.loy/150:0),.05,.92);if(R()<p){const old=c.f;c.f=pf();c.at=S.pl.at;if(!S.pl.fol.includes(n))S.pl.fol.push(n);toast(`${n}が家臣になった！`,1);deed(`${n}を家臣に迎える`);plog(`${n}、${fname(pf())}に加わる`)}else{toast(`${n}は首を縦にふらなかった`);addBond(n,3)}}
  else if(t==='義兄弟の誓いを結ぶ'){await story(n,`${n}「生まれた日は違えども、死ぬときは同じ日を願わん」\n二人は杯をかわした。`,['誓う'],{title:'義兄弟'});S.pl.sworn.push(n);if(!S.pl.fol.includes(n))S.pl.fol.push(n);addBond(n,5);addFame(30);deed(`${n}と義兄弟の誓いを結ぶ`)}
  else if(t==='主君に推挙する'){if(!useAP())return;if(R()<.35+st('cha')/250+b/250){c.f=pf();addMerit(50);S.pl.trust=clamp(S.pl.trust+5,0,100);toast(`${n}が召し抱えられた（功績 +50）`,1)}else toast(`${n}は仕官を断った`)}
  render()}
async function actMove(target){
  const nb=RG[S.pl.at].a;let r=target;
  if(!r){const i=await ask('移動',`<p class="mute" style="margin:0">いまは${esc(S.pl.at)}。となりの州へ行く。</p>`,nb.map(x=>({t:x,d:`${S.reg[x].o?fname(S.reg[x].o):'主なし'}・兵${Math.round(S.reg[x].t)}万・会える人${here(x).length}`})).concat([{t:'やめる'}]));if(i===nb.length)return;r=nb[i]}
  if(!nb.includes(r)){toast('となりの州にしか行けない');return}
  const ro=role();if(ro==='lord'||ro==='wander'){if(ro==='wander'){toast('流浪の軍は「軍」から身を寄せる先を変える');return}if(S.reg[r].o!==pf()&&!(S.reg[r].o&&isAlly(S.reg[r].o,pf()))){toast('君主は自分の領地の中を動く（攻めるときは「軍」から）');return}}
  if(!useAP())return;S.pl.at=r;toast(`${r}へ移った`);render()}
async function actWork(){
  const ro=role();
  if(ro==='ronin')return roninWork();if(ro==='officer')return officerWork();return lordWork()}
async function roninWork(){
  const o=S.reg[S.pl.at].o;const F=o&&fa(o)&&!S.F[o].guest?S.F[o]:null;
  const gs=Object.values(S.F).filter(G=>G.alive&&G.guest&&G.at===S.pl.at&&G.lead);
  const ch=[];
  if(F)ch.push({t:`${fname(F.id)}に仕官する`,d:`主君は${F.lead}。名声と魅が効く`,e:'行動1',k:'shikan',F});
  gs.forEach(G=>ch.push({t:`流浪の${fname(G.id)}に加わる`,d:`${G.lead}の軍に身を投じる`,e:'行動1',k:'shikan',F:G}));
  ch.push({t:'用心棒・賊退治',d:'武が効く。金と名声',e:'行動1',k:'zoku'},{t:'商い',d:'知が効く。金を得る',e:'行動1',k:'aki'});
  const can=S.pl.fame>=150&&S.pl.gold>=200;ch.push({t:'義兵を挙げる',d:can?'自分の軍を旗あげする（金200）':'名声150・金200が要る',e:'行動2',k:'kyohei',dis:!can});
  ch.push({t:'やめる',k:'x'});
  const i=await ask('在野の仕事','',ch);const c=ch[i];if(c.k==='x')return;
  if(c.k==='shikan'){if(!useAP())return;const L=S.C[c.F.lead];const p=clamp(.3+S.pl.fame/600+st('cha')/300+bondOf(c.F.lead)/200,.1,.95);
    if(R()<p){me().f=c.F.id;const rk=S.pl.fame>=500?3:S.pl.fame>=300?2:S.pl.fame>=120?1:0;S.pl.rank=Math.max(S.pl.rank,rk);S.pl.merit=Math.max(S.pl.merit,RMERIT[S.pl.rank]);S.pl.trust=50;S.pl.bestRank=Math.max(S.pl.bestRank,S.pl.rank);
      await story(c.F.lead,`${c.F.lead}「よくぞ来た。${RANKS[S.pl.rank]}として、わが軍に力を貸してくれ」`,['身命を賭して'],{title:'仕官'});deed(`${fname(c.F.id)}に${RANKS[S.pl.rank]}として仕える`);plog(`${S.pl.n}、${fname(c.F.id)}に仕える`);genMissions()}
    else toast(`${c.F.lead}は、まだあなたを知らないようだ（名声を上げよう）`)}
  if(c.k==='zoku'){if(!useAP())return;const p=clamp(st('war')/110,.2,.95);if(R()<p){const g=40+Math.round(R()*60);S.pl.gold+=g;addFame(18);toast(`賊を討った（金+${g}・名声+18）`,1)}else{S.pl.wound=Math.max(S.pl.wound,1);toast('賊にてこずり、傷を負った')}}
  if(c.k==='aki'){if(!useAP())return;const g=Math.round(30+st('int')*1.2*(.6+R()*.8));S.pl.gold+=g;toast(`商いで金${g}を得た`,1)}
  if(c.k==='kyohei'){if(!useAP(2))return;S.pl.gold-=200;const id='pl'+(++S.nid);const host=S.reg[S.pl.at].o&&fa(S.reg[S.pl.at].o)?S.reg[S.pl.at].o:null;
    mkFac(id,{lead:S.pl.n,col:'#f0cf5a',guest:true,host,at:S.pl.at,tr:1.2+S.pl.fame/250+S.pl.fol.filter(n=>al(n)).length*.4,wander:true});me().f=id;
    if(!host)rehost(S.F[id]);for(const n of S.pl.fol){const c2=S.C[n];if(c2&&c2.alive&&(!c2.f||R()<.5)&&!isPL(lead(c2.f||''))){c2.f=id;plog(`${n}、${S.pl.n}の旗のもとへ`)}}
    await story(S.pl.n,`${S.pl.n}は、ついに自らの旗を立てた。\n集まった義兵は${Math.round(S.F[id].tr*10)/10}万。まずは身を寄せる先で力をたくわえ、いずれ一州を手にする。`,['天下へ'],{title:'挙兵'});deed('義兵を挙げ、自らの旗を立てる')}
  render()}
async function officerWork(){
  const P=S.pl,m=pf();const ch=P.missions.map(x=>({t:'主命：'+x.t,d:x.d,e:'行動1',x}));
  ch.push({t:P.vol?'出陣志願（申し出ずみ）':'出陣を志願する',d:'この季節、主家が攻めるときは戦に加わる',dis:P.vol,k:'vol'});
  if(P.rank>=2)ch.push({t:'献策する',d:'主君に、攻める先を進言する。知と信が効く',e:'行動1',k:'ken'});
  ch.push({t:'出奔する',d:'主家を去り、在野にもどる。仲間はついて来る',k:'shuppon'});
  const can=P.rank>=3||P.gov;ch.push({t:'謀反を起こす',d:can?`${P.gov||P.at}で独立する。しくじれば命はない`:'将軍以上か、太守でないとできない',dis:!can,k:'muhon'});
  ch.push({t:'やめる',k:'x'});
  const i=await ask(`${fname(m)}の${rankN()}`,`<p class="mute" style="margin:0">功績 ${P.merit}（次の位まで ${P.rank+1<RANKS.length?Math.max(0,RMERIT[P.rank+1]-P.merit):'―'}）・主君の信 ${P.trust}${P.gov?'・'+P.gov+'太守':''}</p>`,ch);const c=ch[i];
  if(c.k==='x')return;
  if(c.x){if(!useAP())return;await doMission(c.x);P.missions=P.missions.filter(x=>x!==c.x)}
  if(c.k==='vol'){P.vol=true;toast('出陣を志願した。主家が攻めるとき、声がかかる',1)}
  if(c.k==='ken'){const tg=regs(m).flatMap(x=>RG[x].a).filter((x,j,a)=>a.indexOf(x)===j&&S.reg[x].o!==m&&!(S.reg[x].o&&isAlly(S.reg[x].o,m)));if(!tg.length){toast('攻める先がない');return}
    const j=await ask('どこを攻めるべきか','',tg.map(x=>({t:x,d:`${S.reg[x].o?fname(S.reg[x].o):'主なし'}・兵${Math.round(S.reg[x].t)}万`})).concat([{t:'やめる'}]));if(j===tg.length||!useAP())return;
    if(R()<.3+st('int')/250+P.trust/250){S.F[m].goal=tg[j];S.F[m].goalY=S.y+1;addMerit(25);toast(`献策が用いられた。主家は${tg[j]}をめざす`,1)}else{toast('献策は用いられなかった');P.trust=clamp(P.trust-3,0,100)}}
  if(c.k==='shuppon'){const j=await ask('本当に出奔するか','',[{t:'去る'},{t:'思いとどまる'}]);if(j)return;const old=m;me().f=null;P.gov=null;P.rank=0;P.merit=0;P.trust=50;for(const n of P.fol){const c2=S.C[n];if(c2&&c2.alive&&c2.f===old&&R()<(P.sworn.includes(n)?.9:.5)&&c2.n!==lead(old)){c2.f=null;c2.at=P.at}}deed(`${fname(old)}を出奔する`);plog(`${P.n}、${fname(old)}を去る`)}
  if(c.k==='muhon'){const r=P.gov&&own(P.gov,m)?P.gov:own(P.at,m)?P.at:null;if(!r){toast('自分の主家の州にいないとできない');return}
    const p=clamp(.32+P.fame/2400+(60-P.trust)/220+P.fol.filter(n=>inF(n,m)).length*.06,.12,.85);
    const j=await ask('謀反',`<p>${esc(r)}を拠点に、${esc(fname(m))}から独立する。成る見こみ ${Math.round(p*100)}%。しくじれば、斬られるかもしれない。</p>`,[{t:'旗をひるがえす'},{t:'思いとどまる'}]);if(j)return;if(!useAP())return;
    if(R()<p){const id='pl'+(++S.nid);mkFac(id,{lead:P.n,col:'#f0cf5a',wander:true});const old=m;me().f=id;give(r,id,S.reg[r].t);followMe(old,id);P.gov=null;P.at=r;S.ally=S.ally.filter(a=>!a.includes(id));
      await story(P.n,`${P.n}は${r}で旗をひるがえした。\n${fname(old)}は激しく怒っている。ここからは、自分の国を守り、広げていく。`,['覚悟の上'],{title:'独立'});deed(`${fname(old)}から独立し、${r}の主となる`)}
    else if(R()<.45){P.noSave=true;kill(P.n,'謀反がしくじり、斬られる')}else{me().f=null;P.gov=null;P.rank=0;P.merit=0;P.at=pick(RG[P.at].a);toast('謀反はしくじった。命からがら逃れた');deed('謀反にしくじり、落ちのびる')}}
  render()}
async function doMission(x){const P=S.pl,m=pf();
  if(x.k==='bohei'){const g=Math.round((1+st('lead')/45+st('cha')/80)*10)/10;if(own(x.r,m)){S.reg[x.r].t+=g;addMerit(25);toast(`${x.r}で兵${g}万を集めた（功績 +25）`,1)}}
  if(x.k==='toyo'){const c=S.C[x.who];if(c&&c.alive&&!c.f&&R()<.3+st('cha')/220+bondOf(x.who)/250){c.f=m;addMerit(45);toast(`${x.who}が仕官した（功績 +45）`,1)}else{addMerit(5);toast(`${x.who}は首を縦にふらなかった`)}}
  if(x.k==='shisha'){if(fa(x.to)&&R()<.2+(st('int')+st('cha'))/320){S.ally.push([m,x.to,S.y+5]);addMerit(55);addFame(20);toast(`${fname(x.to)}と盟を結んだ（功績 +55）`,1);deed(`使者として${fname(x.to)}との同盟をまとめる`)}else{addMerit(8);toast('使者の役目は果たせなかった')}}
  if(x.k==='tei'){addMerit(15+Math.round(st('int')/10));S.F[m].goal=x.r;S.F[m].goalY=S.y+1;toast(`${x.r}を探った。主家は${x.r}をうかがう`,1)}
  if(x.k==='zoku'){if(R()<st('war')/105){addMerit(30);addFame(15);toast('賊を討った（功績 +30）',1)}else{addMerit(5);S.pl.wound=Math.max(S.pl.wound,1);toast('賊にてこずり、傷を負った')}}
  S.pl.trust=clamp(S.pl.trust+2,0,100)}
async function lordWork(){
  const P=S.pl,m=pf(),F=S.F[m],ro=role();const ch=[];
  if(ro==='lord'){
    const tg=[];regs(m).forEach(r=>RG[r].a.forEach(x=>{if(S.reg[x].o!==m&&!(S.reg[x].o&&isAlly(S.reg[x].o,m))&&!tg.find(t=>t.to===x))tg.push({to:x,from:r})}));
    tg.forEach(t=>{const fr=RG[t.to].a.filter(r=>own(r,m)).sort((a,b)=>S.reg[b].t-S.reg[a].t)[0];t.from=fr});
    ch.push({t:'攻める',d:tg.length?`攻められる州 ${tg.length}`:'となりに敵がいない',e:'行動1',k:'atk',dis:!tg.length,tg});
    ch.push({t:'兵を募る',d:'州の兵を増やす。統と魅が効く',e:'行動1・金80',k:'bo'});
    ch.push({t:'同盟を申しこむ',d:'知と魅が効く',e:'行動1',k:'al'});
    ch.push({t:'諸将に褒美を与える',d:'家臣の忠義が上がり、謀反や寝返りが起きにくくなる',e:'金150',k:'hobi'});
    ch.push({t:P.auto?'諸将に任せる：いま任せている':'諸将に任せる：いまは自分で決める',d:P.auto?'選ぶと、攻めを自分で決めるようにもどす':'選ぶと、諸将が自ら攻める（守りは任せず声がかかる）',k:'auto'});
  }else{
    const tg=RG[F.at].a.filter(x=>S.reg[x].o!==F.host&&!(S.reg[x].o&&S.reg[x].o!==null&&isAlly(S.reg[x].o,F.host)));
    ch.push({t:'州を奪う',d:tg.length?`兵${Math.round(F.tr*10)/10}万で、となりの州を攻めとる`:'攻められる州がない',e:'行動1',k:'gatk',dis:!tg.length,tg});
    ch.push({t:'義兵を募る',d:'名声と魅が効く',e:'行動1・金60',k:'gbo'});
    ch.push({t:'身を寄せる先を変える',d:`いまは${F.host?fname(F.host):'なし'}のもと`,e:'行動1',k:'reh'});
  }
  ch.push({t:'やめる',k:'x'});
  const i=await ask(ro==='lord'?`${fname(m)}の主として`:'流浪の軍',`<p class="mute" style="margin:0">${ro==='lord'?`領地 ${regs(m).length}州・兵 ${Math.round(troops(m))}万`:`兵 ${Math.round(F.tr*10)/10}万・${F.at}にいる`}・金 ${P.gold}</p>`,ch);const c=ch[i];if(c.k==='x')return;
  if(c.k==='atk'){const j=await ask('どこを攻めるか','',c.tg.map(t=>({t:t.to,d:`${S.reg[t.to].o?fname(S.reg[t.to].o):'主なし'}・兵${Math.round(S.reg[t.to].t)}万 ← ${t.from}から兵${Math.round(S.reg[t.from].t*.75)}万`})).concat([{t:'やめる'}]));if(j===c.tg.length||!useAP())return;const t=c.tg[j];
    const sent=S.reg[t.from].t*.75;const d=S.reg[t.to].o;let res;if(!d){res=battle(m,t.from,t.to,sent)?'A':'B'}else{res=await fight({atk:m,def:d,to:t.to,from:t.from,sent,big:true});battle(m,t.from,t.to,sent,res==='A')}
    if(res==='A'){addFame(30);S.pl.at=t.to;deed(`${t.to}を攻めとる`)}}
  if(c.k==='bo'){if(P.gold<80){toast('金が足りない');return}if(!useAP())return;P.gold-=80;const r=regs(m).sort((a,b)=>RG[a].a.some(x=>S.reg[x].o!==m)?-1:1)[0];const g=Math.round((1.5+st('lead')/40+st('cha')/60)*10)/10;const rr=own(P.at,m)?P.at:r;S.reg[rr].t+=g;toast(`${rr}で兵${g}万を募った`,1)}
  if(c.k==='al'){const nb=landed().filter(G=>G.id!==m&&!isAlly(G.id,m));const j=await ask('だれと結ぶか','',nb.map(G=>({t:fname(G.id),d:`${G.lead}・${regs(G.id).length}州・兵${Math.round(troops(G.id))}万`})).concat([{t:'やめる'}]));if(j===nb.length||!useAP())return;const G=nb[j];
    const p=clamp(.15+(st('int')+st('cha'))/400+(troops(m)>troops(G.id)?.1:0),.05,.85);if(R()<p){S.ally.push([m,G.id,S.y+6]);toast(`${fname(G.id)}と同盟を結んだ`,1);deed(`${fname(G.id)}と同盟を結ぶ`)}else toast(`${G.lead}は申し出を断った`)}
  if(c.k==='hobi'){if(P.gold<150){toast('金が足りない');return}P.gold-=150;let n=0;for(const x of Object.values(S.C))if(x.alive&&x.f===m&&!x.pl){x.loy=Math.min(100,x.loy+8);addBond(x.n,4);n++}addFame(10);toast(`諸将${n}人に褒美を与えた（忠義が上がった）`,1)}
  if(c.k==='auto'){P.auto=!P.auto;toast(P.auto?'諸将に攻めを任せた':'攻めは自分で決める',1)}
  if(c.k==='gatk'){const j=await ask('どこを奪うか','',c.tg.map(x=>({t:x,d:`${S.reg[x].o?fname(S.reg[x].o):'主なし'}・兵${Math.round(S.reg[x].t)}万`})).concat([{t:'やめる'}]));if(j===c.tg.length||!useAP())return;const to=c.tg[j];const d=S.reg[to].o;const sent=F.tr*.9;
    let res;if(!d){res=battle(m,null,to,sent)?'A':'B'}else{res=await fight({atk:m,def:d,to,from:null,sent,big:true});battle(m,null,to,sent,res==='A')}
    if(res==='A'){S.pl.at=to;addFame(40);if(!P.seized){P.seized=1;await story(P.n,`${P.n}は${to}を手に入れた。ついに、自分の国を持ったのだ。`,['ここからが本番だ'],{title:'一州の主'});deed(`${to}を奪い、一州の主となる`)}else{toast(`${to}を奪いかえした！`,1);deed(`${to}を奪う`)}}}
  if(c.k==='gbo'){if(P.gold<60){toast('金が足りない');return}if(!useAP())return;P.gold-=60;const g=Math.round((.4+S.pl.fame/600+st('cha')/200)*10)/10;F.tr+=g;toast(`義兵${g}万が集まった`,1)}
  if(c.k==='reh'){const nb=landed().filter(G=>G.id!==F.host&&G.id!==m&&regs(G.id).some(r=>r===F.at||RG[r].a.includes(F.at)));if(!nb.length){toast('近くに頼れる勢力がない');return}
    const j=await ask('だれを頼るか','',nb.map(G=>({t:fname(G.id),d:G.lead})).concat([{t:'やめる'}]));if(j===nb.length||!useAP())return;const G=nb[j];if(R()<.4+S.pl.fame/1200+st('cha')/300){F.host=G.id;F.at=regs(G.id).find(r=>r===F.at||RG[r].a.includes(F.at))||regs(G.id)[0];S.pl.at=F.at;toast(`${G.lead}のもとに身を寄せた`,1)}else toast(`${G.lead}は迎え入れを断った`)}
  render()}
/* ---------- 季節を進める ---------- */
async function nextSeason(){
  if(busy||!S||S.end)return;busy=true;$('#busy').hidden=false;
  try{
    await turn();placeChars();fixAt();
    if(S.pl.oath==='liu'&&role()==='ronin'&&fa('liu')&&!isPL(lead('liu'))&&S.F.liu.lead){me().f='liu';S.pl.rank=Math.max(1,S.pl.rank);S.pl.merit=Math.max(S.pl.merit,RMERIT[S.pl.rank]);S.pl.trust=80;S.pl.at=S.F.liu.guest?S.F.liu.at:(S.F.liu.cap||S.pl.at);toast('義兄弟の劉備のもとに加わった',1);S.pl.oath=null}
    if(role()==='ronin'&&S.pl.gov)S.pl.gov=null;
    const m=pf();if(m&&S.F[m]&&S.F[m].guest&&role()!=='wander')S.pl.at=S.F[m].at;
    if(role()==='lord'||role()==='wander'){const ro=role();if(ro==='lord'&&!own(S.pl.at,m))S.pl.at=S.F[m].cap||regs(m)[0];if(ro==='lord')S.pl.bestRank=Math.max(S.pl.bestRank,6)}
    const nr=role();if(S.pl.lastRole&&nr!==S.pl.lastRole){if(nr==='lord'&&S.pl.lastRole==='officer'){toast(`主君亡きあと、${fname(pf())}はあなたを主に迎えた！`,1);deed(`${fname(pf())}の主となる`)}else if(nr==='ronin'&&S.pl.lastRole==='officer'&&!S.pl.dead)toast('仕えていた家はなくなり、あなたは在野にもどった')}S.pl.lastRole=nr;
    if(S.pl.dead){$('#busy').hidden=true;busy=false;return await onDeath()}
    if(S.end){$('#busy').hidden=true;busy=false;return await ending()}
    $('#busy').hidden=true;await seasonStart(false);
    if(S.pl.dead){busy=false;return await onDeath()}
  }catch(e){console.error(e);toast('不具合：'+e.message)}
  $('#busy').hidden=true;busy=false;render();save();
}
async function onDeath(){
  const how=S.pl.dead;const heirs=S.pl.fol.filter(n=>al(n)&&!isPL(n));
  const i=await ask('志、ここに絶える',`<div class="story"><img src="${face(S.pl.n)}"><div class="t">${esc(S.pl.n)}、${esc(how)}（${age(me())}歳）。</div></div>`,heirs.map(n=>({t:`${n}が志を継ぐ`,d:`${n}として、つづきを生きる`})).concat([{t:'物語を閉じる',d:'列伝を記す'}]));
  if(i<heirs.length){const n=heirs[i];await saveBio('志を継がれる');const old=S.pl;const c=S.C[n];delete c.pl;c.pl=true;S.C[old.n].pl=false;
    const P=Object.assign({},old,{n,dead:null,hero:Object.assign({},HN[n]||makeHero(n,'',HEROES[0],c)),fol:old.fol.filter(x=>x!==n),sworn:old.sworn.filter(x=>x!==n),bond:{},start:S.y,deeds:[],at:c.at||old.at,merit:Math.round(old.merit/2),fame:Math.round(old.fame/2)});P.hid=P.hero.id;P.n=n;S.pl=P;
    for(const k in old.bond)if(k!==n)P.bond[k]=Math.round(old.bond[k]/2);P.bond[old.n]=100;
    const F=c.f&&S.F[c.f];if(old.lordOf&&c.f===old.lordOf&&F&&F.alive){F.lead=n;setAggr(F)}else if(F&&F.lead!==n){P.rank=Math.max(1,old.rank-1)}P.lordOf=null;
    deed(`${old.n}の志を継ぐ`);plog(`${n}、${old.n}の志を継ぐ`);render();save();return}
  await ending(true)}
/* ---------- 終わり・列伝 ---------- */
function grade(){const P=S.pl;const m=pf();const n=m?regs(m).length:0;
  if(S.end&&m&&S.end.regions===18&&S.F[m]&&S.F[m].lead===P.n)return'天下人';if(n>=10&&role()==='lord')return'覇王';if(n>=3&&role()==='lord')return'一国の君主';if(role()==='lord')return'一州の主';
  if(P.bestRank>=5)return'大都督';if(P.bestRank>=3)return'名将';if(P.bestRank>=1)return'将';if(P.fame>=300)return'名のある士';return'在野の士'}
async function saveBio(endTxt){const P=S.pl;const b={id:'b'+Date.now().toString(36),n:P.n,from:P.start,to:S.y,grade:grade(),fame:P.fame,deeds:P.deeds.slice(-40),end:endTxt,at:Date.now(),text:''};S.lastBio=b;try{await store.put('bio_'+b.id,b)}catch(e){}return b}
async function ending(dead){
  const P=S.pl;const b=await saveBio(dead?`${S.pl.dead||'世を去る'}`:S.end?(S.end.shape==='天下統一'?`${S.end.who}が天下を統一する`:`${S.y}年、時は流れる`):'');
  store.del('save');
  const uni=S.end&&S.end.shape==='天下統一'&&pf()&&S.F[pf()]&&S.end.regions===18;
  const v=sheet('列伝',`<p class="endbig">${esc(b.grade)}</p><p class="mincho" style="font-size:20px;margin:0">${esc(P.n)}（${b.from}〜${b.to}年）</p><p class="mute">${esc(b.end)}${uni&&S.F[pf()].lead===P.n?'。あなたの手で、乱世は終わった':''}</p><h3 class="mincho" style="margin:4px 0">生涯の歩み</h3><ul class="deeds">${b.deeds.map(d=>`<li>${esc(d)}</li>`).join('')}</ul><div id="bio-box"></div><p class="mute small" id="bio-msg"></p>`,
    `<button class="btn gold" id="bio-w" hidden>Claudeに列伝を書かせる</button><button class="btn" id="bio-t" hidden>読み上げる</button><button class="btn" id="bio-d">書き出す</button><button class="btn red" id="bio-x">題字へもどる</button>`,{noX:true,seal:'伝'});
  v.querySelector('#bio-x').onclick=()=>{v.remove();S=null;showTitle()};
  v.querySelector('#bio-d').onclick=()=>dl(b);
  const cap=await capReady;if(cap.sample){const w=v.querySelector('#bio-w');w.hidden=false;w.onclick=()=>writeBio(b,cap)}
}
async function writeBio(b,cap){const box=$('#bio-box');box.innerHTML='<div class="bio" id="bio-t2">筆をとっています…</div>';const t=$('#bio-t2');
  const prompt=`あなたは三国志の史官です。次の人物の一代記を、正史の列伝のような重みと、講談のような熱をあわせた日本語で書いてください。800〜1100字。最初の一文は「${b.n}は、」で始める。出来事は下の記録だけを使い、ないことを作らない。むずかしい漢語は少なめに。最後に「評して曰く」で始まる短い評を一段落そえる。\n人物：${b.n}\n生涯：${b.from}年〜${b.to}年\n到達：${b.grade}\n結末：${b.end}\n記録：\n${b.deeds.join('\n')}`;
  try{const r=await cap.sample(prompt,{modelTier:'default',onText:({text})=>{t.textContent=text}});b.text=(r&&r.text)||t.textContent;t.textContent=b.text;await store.put('bio_'+b.id,b);$('#bio-msg').textContent='列伝を記録した。';
    if(cap.tts){const tb=$('#bio-t');tb.hidden=false;tb.onclick=()=>{cap.tts.speak(b.text.split(/\n+/).filter(Boolean).flatMap(p=>p.match(/[\s\S]{1,1800}/g)).map(text=>({text,language:'ja'})),{voice:'rounded'}).catch(()=>{})}}}
  catch(e){t.textContent=e&&e.code==='not_granted'?'列伝を書く許しが得られなかった。':'列伝を書けなかった。'}}
async function dl(b){const data=`立身三国志 列伝\n${b.n}（${b.from}〜${b.to}年） ${b.grade}\n${b.end}\n\n`+(b.text?b.text+'\n\n':'')+'―生涯の歩み―\n'+b.deeds.join('\n');const fn=`列伝_${b.n}.txt`;const cap=await capReady;
  if(cap.downloads){try{await cap.downloads.save({filename:fn,data});toast('書き出した',1)}catch(e){toast('書き出しはとりやめになった')}return}
  try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'text/plain'}));a.download=fn;document.body.appendChild(a);a.click();a.remove()}catch(e){toast('この画面では書き出せない')}}
/* ---------- 保存 ---------- */
const store={db:null,uid:null,ready:null,
  init(){if(this.ready)return this.ready;this.ready=(async()=>{try{const c=window.claude;if(!c||!c.use)return;const[db,user]=await Promise.all([c.use('db'),c.use('user')]);if(db&&user){const id=await user.id();if(id){this.db=db;this.uid=id}}}catch(e){}})();return this.ready},
  col(){return this.db.collection('data/users/'+this.uid)},
  lk:k=>'rissin_'+k,
  async put(k,v){try{localStorage.setItem(this.lk(k),JSON.stringify(v))}catch(e){}await this.init();if(this.db){try{await this.col().doc('rs_'+k).set({v:JSON.stringify(v)})}catch(e){}}},
  async get(k){await this.init();if(this.db){try{const d=await this.col().doc('rs_'+k).get();if(d.exists)return JSON.parse(d.data().v)}catch(e){}}try{const s=localStorage.getItem(this.lk(k));return s?JSON.parse(s):null}catch(e){return null}},
  async del(k){try{localStorage.removeItem(this.lk(k))}catch(e){}await this.init();if(this.db){try{await this.col().doc('rs_'+k).delete()}catch(e){}}},
  async bios(){await this.init();let out=[];if(this.db){try{const q=await this.col().get();out=q.docs.filter(d=>d.id.startsWith('rs_bio_')).map(d=>JSON.parse(d.data().v))}catch(e){}}
    if(!out.length){try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith('rissin_bio_'))out.push(JSON.parse(localStorage.getItem(k)))}}catch(e){}}return out.sort((a,b)=>b.at-a.at)}};
function save(){if(!S||!S.pl)return;S.log=S.log.slice(-260);for(const k in S.flash)if(S.turn-S.flash[k]>2)delete S.flash[k];store.put('save',S)}
const capReady=(async()=>{const cap={};try{const c=window.claude;if(c&&c.use){const[a,b,d]=await Promise.all([c.use('sample'),c.use('tts'),c.use('downloads')]);cap.sample=a;cap.tts=b;cap.downloads=d}}catch(e){}return cap})();
/* ---------- 画面 ---------- */
function showApp(){$('#title').hidden=true;$('#make').hidden=true;$('#app').hidden=false}
function fixAt(){const P=S.pl;if(RG[P.at])return;const m=pf();const rs=m?regs(m):[];P.at=(m&&S.F[m].guest?S.F[m].at:null)||rs[0]||me().home||'司隷';if(!RG[P.at])P.at='司隷'}
function render(){if(!S||!S.pl)return;fixAt();const P=S.pl,c=me();const ro=role();
  $('#b-face').src=face(P.n);$('#b-name').textContent=P.n;
  $('#b-role').textContent=`${ROLE_N[ro]}${ro==='officer'?`・${fname(pf())}の${rankN()}${P.gov?'・'+P.gov+'太守':''}`:ro==='lord'?`・${fname(pf())}（${regs(pf()).length}州）`:ro==='wander'?`・${fname(pf())}`:''}・${P.at}`;
  $('#b-date').textContent=`${S.y}年 ${SEASON[S.s]}`;
  $('#b-res').innerHTML=`<span class="ap">${[0,1,2].map(i=>`<i class="${i<P.ap?'on':''}"></i>`).join('')}</span> 金<span class="v">${P.gold}</span> 名<span class="v">${P.fame}</span>`;
  drawMap($('#map'),S,{me:true});
  const L=S.log.slice(-3).reverse();$('#strip').innerHTML=L.map(l=>`<div>${l.y}年${SEASON[l.s]}　${esc(l.x)}</div>`).join('');
  const work={ronin:['仕事','仕官・挙兵'],officer:['主命','出世・独立'],lord:['軍','攻め・外交'],wander:['軍','州を奪う']}[ro];
  $('#cmd').innerHTML=`<button data-c="me"><b>己</b><span>自分</span></button><button data-c="train"><b>鍛</b><span>鍛錬</span></button><button data-c="meet"><b>会</b><span>会う</span></button><button data-c="move"><b>行</b><span>移動</span></button><button data-c="work"><b>${work[0][0]}</b><span>${work[0]}</span></button><button data-c="news"><b>便</b><span>便り</span></button><button data-c="next" class="next"><b>進</b><span>次の季節</span></button>`;
  $('#cmd').querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>cmdGo(b.dataset.c));
  ['train','meet','move','work'].forEach(k=>{const b=$('#cmd').querySelector(`[data-c="${k}"]`);if(b&&P.ap<=0)b.disabled=true});
}
async function cmdGo(k){if(busy)return;busy=true;try{
  if(k==='me')showMe();if(k==='train')await actTrain();if(k==='meet')await actMeet();if(k==='move')await actMove();if(k==='work')await actWork();if(k==='news')showNews();
  }finally{busy=false}
  if(k==='next'){await nextSeason();return}
  if(S&&S.pl&&S.pl.dead){await onDeath()}render()}
function showMe(){const P=S.pl,c=me();const ro=role();
  const items=P.items.length?P.items.map(n=>`<li>${esc(n)}：${esc(ITEMS[n].d)}</li>`).join(''):'<li class="mute">まだない</li>';
  const bonds=Object.keys(P.bond).filter(n=>S.C[n]).sort((a,b)=>P.bond[b]-P.bond[a]).slice(0,12).map(n=>{const x=S.C[n];return`<div class="bond"><img src="${face(n)}"><div><b class="mincho">${esc(n)}</b>${P.sworn.includes(n)?' <small class="mute">義兄弟</small>':P.fol.includes(n)?' <small class="mute">仲間</small>':''}${x.alive?'':' <small class="mute">（故人）</small>'}<i><u style="width:${P.bond[n]}%"></u></i></div><small class="mute">${x.alive&&x.f&&S.F[x.f]?esc(fname(x.f)):x.alive?'在野':''}</small></div>`}).join('')||'<p class="mute">まだ知り合いがいない。「人と会う」から。</p>';
  sheet(`${esc(P.n)}<small>${ROLE_N[ro]}・${age(c)}歳・${esc(P.at)}</small>`,
   `<div class="story"><img src="${face(P.n)}"><div><div class="stats4"><div><b>${st('war')}</b><span>武</span></div><div><b>${st('int')}</b><span>知</span></div><div><b>${st('lead')}</b><span>統</span></div><div><b>${st('cha')}</b><span>魅</span></div></div></div></div>
   <dl class="kv"><dt>身分</dt><dd>${ro==='officer'?esc(fname(pf())+'の'+rankN())+(P.gov?'・'+esc(P.gov)+'太守':''):ro==='lord'?esc(fname(pf()))+'の主':ro==='wander'?'流浪の軍を率いる':'在野'}</dd>${ro==='officer'?`<dt>功績</dt><dd>${P.merit}（次の位まで ${P.rank+1<RANKS.length?Math.max(0,RMERIT[P.rank+1]-P.merit):'―'}）</dd><dt>主君の信</dt><dd>${P.trust}</dd>`:''}<dt>名声</dt><dd>${P.fame}</dd><dt>金</dt><dd>${P.gold}</dd>${P.wound?`<dt>傷</dt><dd>あと${P.wound}季節</dd>`:''}</dl>
   <h3 class="mincho" style="margin:4px 0 0">持ち物</h3><ul style="margin:0;padding-left:1.2em">${items}</ul>
   <h3 class="mincho" style="margin:4px 0 0">人とのつながり</h3>${bonds}
   <h3 class="mincho" style="margin:4px 0 0">歩み</h3><ul class="deeds">${P.deeds.slice(-10).reverse().map(d=>`<li>${esc(d)}</li>`).join('')}</ul>`,'')}
function showNews(){const L=S.log.slice(-160).reverse();const top=landed().map(F=>({F,n:regs(F.id).length})).sort((a,b)=>b.n-a.n).slice(0,8);
  sheet('天下の便り',`<div>${top.map(x=>`<div class="bond" style="grid-template-columns:14px minmax(0,1fr) auto"><span style="width:12px;height:12px;border-radius:3px;background:${x.F.col}"></span><span><b>${esc(fname(x.F.id))}</b> <small class="mute">${esc(x.F.lead||'')}</small></span><small class="mute">${x.n}州・${Math.round(troops(x.F.id))}万</small></div>`).join('')}</div><ol id="log">${L.map(l=>`<li class="k-${esc(l.k||'n')}"><time>${l.y}年${SEASON[l.s]}</time><span>${esc(l.x)}</span></li>`).join('')}</ol>`,'')}
function regionSheet(r){selReg=r;render();const g=S.reg[r],F=g.o&&S.F[g.o];const ppl=here(r);const nb=RG[S.pl.at].a.includes(r);
  const v=sheet(`${esc(r)}<small>${esc(RG[r].c)}・${F?esc(fname(F.id))+(F.lead?'・'+esc(F.lead):''):'主なし'}・兵${Math.round(g.t*10)/10}万</small>`,
   `${ppl.length?`<div class="grid">${ppl.slice(0,12).map(c=>`<div class="hc"><img src="${face(c.n)}"><span><b>${esc(c.n)}</b><small>${esc(c.f&&S.F[c.f]?fname(c.f):'在野')}・親${bondOf(c.n)}</small></span></div>`).join('')}</div>`:'<p class="mute">名のある人は見あたらない。</p>'}`,
   `${nb&&S.pl.ap>0?'<button class="btn gold" id="rg-mv">ここへ移る</button>':''}${S.pl.at===r&&ppl.length&&S.pl.ap>0?'<button class="btn" id="rg-mt">人と会う</button>':''}`,{onClose:()=>{selReg=null;render()}});
  const mv=v.querySelector('#rg-mv');if(mv)mv.onclick=async()=>{v.remove();selReg=null;busy=true;try{await actMove(r)}finally{busy=false}render()};
  const mt=v.querySelector('#rg-mt');if(mt)mt.onclick=async()=>{v.remove();selReg=null;busy=true;try{await actMeet()}finally{busy=false}render()}}
$('#map').addEventListener('click',e=>{const r=e.target.dataset&&e.target.dataset.r;if(r&&!busy)regionSheet(r)});
$('#strip').onclick=()=>{if(!busy)showNews()};$('#b-face').onclick=()=>{if(!busy)showMe()};
new ResizeObserver(()=>{if(S&&S.pl&&!$('#app').hidden)drawMap($('#map'),S,{me:true})}).observe($('#map'));
/* ---------- 題字と人物づくり ---------- */
let preview=null;
async function showTitle(){$('#app').hidden=true;$('#make').hidden=true;$('#title').hidden=false;closeAll();
  if(!preview){const keep=S;newGame(77,'p');preview=S;S=keep}
  drawMap($('#tmap'),preview);
  const sv=await store.get('save');const bios=await store.bios();
  $('#tmenu').innerHTML=`${sv&&sv.pl?`<button class="main" id="t-cont"><b>つづきから</b><span>${esc(sv.pl.n)}・${sv.y}年${SEASON[sv.s]}</span></button>`:''}<button class="${sv?'':'main'}" id="t-new"><b>新しく生きる</b><span>史実の武将か、自分でつくった武将で</span></button><button id="t-bio"><b>列伝</b><span>${bios.length?`これまでに生きた${bios.length}人`:'まだだれも記されていない'}</span></button>`;
  const tc=$('#t-cont');if(tc)tc.onclick=()=>{S=sv;installHooks();showApp();render()};
  $('#t-new').onclick=()=>showMake();$('#t-bio').onclick=()=>showBios(bios)}
function showBios(bios){sheet('列伝',bios.length?bios.map(b=>`<div class="card"><h3>${esc(b.n)}　<small class="mute">${esc(b.grade)}・${b.from}〜${b.to}年</small></h3><p>${esc(b.end)}</p>${b.text?`<details><summary class="mute" style="cursor:pointer">列伝を読む</summary><div class="bio">${esc(b.text)}</div></details>`:`<ul class="deeds">${b.deeds.slice(-5).map(d=>`<li>${esc(d)}</li>`).join('')}</ul>`}</div>`).join(''):'<p class="mute">一生を終えた武将は、ここに記される。</p>','')}
let mk={tab:'h',hist:null,orig:'bu',look:null,st:null,home:'幽州',name:'',az:''};
function rollSt(){const o=ORIG[mk.orig].st;mk.st=[0,1,2,3].map(i=>Math.min(92,42+Math.floor(Math.random()*26)+o[i]))}
function showMake(){$('#title').hidden=true;$('#make').hidden=false;if(!mk.st)rollSt();drawMake()}
function drawMake(){
  $('#tab-h').classList.toggle('on',mk.tab==='h');$('#tab-c').classList.toggle('on',mk.tab==='c');$('#mk-h').hidden=mk.tab!=='h';$('#mk-c').hidden=mk.tab!=='c';
  const sc=+$('#mk-sc').value;
  const list=CH.filter(d=>HN[d.n]&&d.born<=sc-16&&d.hd>sc&&!d.fl.includes('emp')&&d.debut<=sc+2).sort((a,b)=>(b.war+b.int+b.lead)-(a.war+a.int+a.lead));
  if(mk.tab==='h'){
    $('#mk-h').innerHTML=`<p class="mute" style="margin:0 0 8px">${list.length}人から選べる。君主ならはじめから軍を率い、家臣なら主君に仕えるところから。世界の行方は史実どおりとは限らない。</p><div class="grid">${list.map(d=>`<button class="hc${mk.hist===d.n?' on':''}" data-h="${esc(d.n)}"><img src="${face(d.n)}"><span><b>${esc(d.n)}</b><small>武${d.war} 知${d.int} 統${d.lead}<br>${sc-d.born+1}歳</small></span></button>`).join('')}</div>
    <div class="row" style="margin-top:12px"><label class="mute">世界番号 <input type="number" id="mk-seed" value="${Math.floor(Math.random()*99999)+1}" style="width:7em"></label><button class="btn red" id="mk-go1" ${mk.hist?'':'disabled'}>${mk.hist?esc(mk.hist)+'として生きる':'武将を選ぶ'}</button></div>`;
    $('#mk-h').querySelectorAll('[data-h]').forEach(b=>b.onclick=()=>{mk.hist=b.dataset.h;drawMake()});
    $('#mk-go1').onclick=()=>{if(!mk.hist)return;go({hist:mk.hist,sc,seed:+$('#mk-seed').value||1})};
  }else{
    const looks=HEROES.filter(h=>!['呂布','関羽','張飛','劉備','曹操','孫権','諸葛亮'].includes(h.n)).slice(0,60);if(!mk.look)mk.look=looks[8].id;
    $('#mk-c').innerHTML=`<div class="row"><div class="field" style="flex:1;min-width:9em"><label for="mk-n">名前（姓と名）</label><input type="text" id="mk-n" maxlength="6" value="${esc(mk.name)}" placeholder="例：陳 安"></div><div class="field" style="width:8em"><label for="mk-az">字（あざな）</label><input type="text" id="mk-az" maxlength="3" value="${esc(mk.az)}" placeholder="例：子達"></div></div>
    <div class="field"><label for="mk-home">生まれた州</label><select id="mk-home">${REGS.map(r=>`<option ${r[0]===mk.home?'selected':''}>${r[0]}</option>`).join('')}</select></div>
    <div class="field"><label>生まれ</label><div class="grid">${Object.entries(ORIG).map(([k,o])=>`<button class="hc${mk.orig===k?' on':''}" style="grid-template-columns:1fr" data-o="${k}"><span><b>${o.n}</b><small>${o.d}</small></span></button>`).join('')}</div></div>
    <div class="stats4">${['武','知','統','魅'].map((n,i)=>`<div><b>${mk.st[i]}</b><span>${n}</span></div>`).join('')}</div><button class="btn" id="mk-roll">能力をふり直す</button>
    <div class="field"><label>すがた（戦場での見た目）</label><div class="grid">${looks.map(h=>`<button class="hc${mk.look===h.id?' on':''}" data-l="${h.id}" style="grid-template-columns:44px minmax(0,1fr)"><img src="${face(h.n)}"><span><small>${esc(h.w||'')}</small></span></button>`).join('')}</div></div>
    <div class="row" style="margin-top:12px"><label class="mute">世界番号 <input type="number" id="mk-seed2" value="${Math.floor(Math.random()*99999)+1}" style="width:7em"></label><button class="btn red" id="mk-go2">この武将で生きる</button></div>`;
    const keep=()=>{mk.name=$('#mk-n').value;mk.az=$('#mk-az').value;mk.home=$('#mk-home').value};
    $('#mk-c').querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>{keep();mk.orig=b.dataset.o;rollSt();drawMake()});
    $('#mk-c').querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{keep();mk.look=b.dataset.l;drawMake()});
    $('#mk-roll').onclick=()=>{keep();rollSt();drawMake()};
    $('#mk-go2').onclick=()=>{keep();const n=mk.name.replace(/\s/g,'');if(n.length<2){toast('名前を2文字以上で');return}if(CH.some(d=>d.n===n)||HN[n]){toast('史実の武将と同じ名前は使えない');return}
      go({name:n,az:mk.az.trim(),home:mk.home,orig:mk.orig,st:mk.st,look:mk.look,sc,seed:+$('#mk-seed2').value||1})};
  }}
async function go(cfg){$('#make').hidden=true;$('#busy').hidden=false;$('#busy').textContent=cfg.sc>184?`${cfg.sc}年まで時が流れる…`:'乱世がはじまる…';await sleep(30);
  try{await startGame(cfg)}catch(e){console.error(e);toast('はじめられなかった：'+e.message);$('#busy').hidden=true;showTitle();return}
  $('#busy').hidden=true;$('#busy').textContent='時が流れる…';
  await story(S.pl.n,intro(),['はじめる'],{title:`${S.y}年 ${SEASON[S.s]}`});render()}
function intro(){const ro=role();const P=S.pl;
  const base=`季節ごとに、行動が3つ（右上の◆）。使いきったら「季節を進める」。\n州をさわると、そこにいる人と、移れる州がわかる。`;
  if(ro==='ronin')return`${P.n}は${P.at}で志を立てた。まだ何者でもない。\n人と会い、腕をみがき、名を上げて仕官するか、義兵を挙げるか。\n\n${base}`;
  if(ro==='officer')return`${P.n}は${fname(pf())}の${rankN()}。主君は${lead(pf())}。\n主命を果たして功を積めば、位が上がり、やがて一州をあずかる。独立するのも、あなたしだい。\n\n${base}`;
  return`${P.n}は${fname(pf())}を率いる。「軍」から攻める先を決め、国を広げる。\n天下の十八州をすべて手にすれば、天下統一。\n\n${base}`}
$('#mk-back').onclick=()=>showTitle();$('#tab-h').onclick=()=>{mk.tab='h';drawMake()};$('#tab-c').onclick=()=>{mk.tab='c';drawMake()};$('#mk-sc').onchange=()=>{mk.hist=null;drawMake()};
showTitle();

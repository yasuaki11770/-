/* 立身三国志：世界の動き（紙一重の三国志の仕組みを、自分の武将が加われる形にしたもの） */

const SEASON=['春','夏','秋','冬'];
const REGS=[['涼州','武威',.9,2.6,5],['雍州','長安',2.5,3.5,7],['并州','晋陽',3.9,1.7,4],['幽州','薊',6.6,.7,6],['遼東','襄平',8.9,.6,4],['冀州','鄴',5.6,1.9,10],['青州','臨淄',7.6,2.5,6],['司隷','洛陽',4.2,3.4,6],['兗州','陳留',5.9,3.2,7],['徐州','下邳',7.5,3.9,6],['豫州','許',5.7,4.4,8],['漢中','南鄭',2.5,4.9,4],['益州','成都',1.4,6.3,9],['荊北','襄陽',4.2,5.4,8],['揚州','寿春',6.8,5.3,6],['江東','建業',7.9,6.5,7],['荊南','長沙',4.6,6.9,5],['交州','番禺',3.9,8.4,4]];
const RG={};REGS.forEach(([n,c,x,y,b])=>RG[n]={n,c,x,y,b,a:[]});
'涼州雍州 涼州漢中 雍州司隷 雍州漢中 雍州并州 并州司隷 并州冀州 并州幽州 幽州冀州 幽州遼東 遼東青州 冀州青州 冀州兗州 冀州司隷 青州兗州 青州徐州 司隷兗州 司隷豫州 司隷荊北 兗州豫州 兗州徐州 徐州豫州 徐州揚州 豫州揚州 豫州荊北 漢中益州 漢中荊北 益州荊北 益州荊南 益州交州 荊北揚州 荊北荊南 荊北江東 揚州江東 江東荊南 江東交州 荊南交州'.split(' ').forEach(p=>{const a=p.slice(0,2),b=p.slice(2);RG[a].a.push(b);RG[b].a.push(a)});
const JING=['荊北','荊南'];
const CH=`霊帝|han|156|189|0|184|20|30|20|司隷|heir,L,fix
献帝|han|181|234|0|184|10|50|20|司隷|emp,L
何進|han|140|189|1|184|50|40|60|豫州|
皇甫嵩|dong,mateng|130|195|0|184|75|70|90|涼州|
朱儁|dong,yuanshu|135|195|0|184|72|65|85|揚州|
盧植|gongsun,dong|139|192|0|184|50|85|80|幽州|
張角|kokin|140|184|1|184|40|85|80|冀州|L
張宝|kokin|145|184|1|184|65|70|60|冀州|heir,L
張梁|kokin|147|184|1|184|70|50|65|冀州|heir,L
波才|kokin|150|184|1|184|70|40|65|豫州|
張曼成|kokin|150|184|1|184|65|40|60|荊北|
董卓|dong,mateng|139|192|1|184|85|60|85|涼州|
李傕|dong,mateng|150|198|1|184|80|30|70|涼州|heir
郭汜|dong,mateng|150|197|1|184|78|30|68|涼州|
賈詡|dong,mateng|147|223|0|184|30|97|70|涼州|d
呂布|dong,zhangyang|161|198|1|184|100|30|90|并州|treach,d
張遼|lubu,dong,zhangyang|169|222|0|188|92|75|92|并州|
高順|lubu,dong,zhangyang|160|198|1|188|88|50|85|并州|
陳宮|cao|150|198|1|190|40|88|70|兗州|d
袁紹|ys|154|202|0|184|70|75|85|冀州|
袁尚|ys|179|207|1|184|70|50|65|冀州|heir,L
袁譚|ys|175|205|1|184|65|50|65|冀州|heir,L
顔良|ys|160|200|1|184|93|30|75|冀州|
文醜|ys|160|200|1|184|94|30|74|冀州|
田豊|ys|150|200|1|184|30|94|70|冀州|
沮授|ys|155|200|1|184|30|93|80|冀州|
審配|ys|155|204|1|184|40|80|78|冀州|L
許攸|ys|150|204|1|184|20|85|40|豫州|d
張郃|ys|167|231|1|184|89|69|88|冀州|d
曹操|cao|155|220|0|184|72|91|98|兗州|L
曹昂|cao|177|197|1|190|60|50|55|兗州|heir,L
曹丕|cao|187|226|0|187|60|75|70|兗州|heir,L
曹叡|cao|205|239|0|205|40|80|65|兗州|heir,L
夏侯惇|cao|160|220|0|184|88|60|82|兗州|L
夏侯淵|cao|163|219|1|184|90|55|84|兗州|L
曹仁|cao|168|223|0|184|86|62|86|兗州|L
曹洪|cao|169|232|0|184|80|50|72|兗州|L
典韋|cao|160|197|1|190|97|30|60|兗州|
許褚|cao|170|230|0|192|96|35|65|豫州|
荀彧|cao,ys|163|212|0|189|20|95|60|豫州|
荀攸|cao|157|214|0|196|30|94|70|豫州|
郭嘉|cao|170|207|0|196|20|98|65|豫州|
程昱|cao|141|220|0|192|40|90|70|兗州|
徐晃|cao|169|227|0|196|90|60|85|司隷|
于禁|cao|165|221|0|192|80|55|82|兗州|
楽進|cao|165|218|0|190|85|45|75|兗州|
司馬懿|cao|179|251|0|208|60|96|95|司隷|
曹真|cao|185|231|0|210|80|60|82|兗州|L
劉備|liu|161|223|0|184|73|75|80|幽州|L
関羽|liu|160|219|1|184|97|75|95|并州|L
張飛|liu|165|221|1|184|98|30|85|幽州|L
簡雍|liu|162|214|0|184|20|70|30|幽州|L
趙雲|gongsun,liu|168|229|0|190|96|76|90|冀州|toLiu
諸葛亮|-|181|234|0|207|38|100|95|荊北|wait,L
龐統|liu,liubiao|179|214|1|209|34|97|80|荊北|
法正|liuyan|176|220|0|200|40|94|70|益州|d
馬超|mateng|176|222|0|191|97|45|88|涼州|d
黄忠|liubiao|148|220|0|190|93|60|85|荊南|
魏延|liubiao|175|234|1|200|90|60|85|荊北|d
姜維|cao,mateng|202|264|1|225|88|90|90|涼州|
劉禅|liu|207|271|0|207|10|30|20|-|heir,L
蒋琬|liu|190|246|0|215|30|85|75|荊南|
費禕|liu|195|253|1|220|30|85|70|荊北|
馬謖|liu|190|228|1|212|50|85|50|荊北|
王平|liu|190|248|0|215|80|60|80|益州|
孫堅|sun|155|191|1|184|90|72|92|江東|L
孫策|sun|175|200|1|184|94|70|92|江東|heir,L
孫権|sun|182|252|0|184|65|84|86|江東|heir,L
孫登|sun|209|241|0|209|30|70|50|江東|heir,L
周瑜|sun|175|210|0|190|75|96|97|揚州|L
程普|sun|150|215|0|184|80|65|80|幽州|L
黄蓋|sun|150|215|0|184|82|70|78|荊南|L
韓当|sun|150|226|0|184|80|50|75|幽州|L
太史慈|liuyao|166|206|0|190|94|65|80|青州|d
魯粛|sun|172|217|0|198|50|93|85|徐州|
呂蒙|sun|178|219|0|195|82|88|90|豫州|
甘寧|liubiao,sun|175|220|0|195|94|60|85|益州|d
陸遜|sun|183|245|0|205|60|95|96|江東|
諸葛瑾|sun|174|241|0|200|40|85|70|徐州|
周泰|sun|170|225|0|195|88|40|70|揚州|L
袁術|yuanshu|155|199|0|184|60|55|65|豫州|
紀霊|yuanshu|160|199|1|184|85|40|72|豫州|
劉表|liubiao|142|208|0|184|50|75|70|荊北|
劉琮|liubiao|190|230|0|190|20|40|30|荊北|heir,L
蔡瑁|liubiao|160|215|0|184|60|60|70|荊北|
黄祖|liubiao|150|208|1|184|60|50|68|荊北|
劉焉|liuyan|140|194|0|184|40|70|60|益州|
劉璋|liuyan|162|219|0|184|30|40|40|益州|heir,L
張任|liuyan|165|213|1|184|85|60|82|益州|L
黄権|liuyan|170|240|0|195|40|80|70|益州|
馬騰|mateng|156|212|1|184|85|50|80|涼州|L
韓遂|mateng|145|215|0|184|75|65|78|涼州|d
公孫瓚|gongsun|152|199|1|184|85|60|85|幽州|
陶謙|tao|132|194|0|184|40|60|55|徐州|
糜竺|tao,liu|165|221|0|184|20|70|40|徐州|
孔融|kong|153|208|1|184|20|80|40|青州|
劉繇|liuyao|157|197|0|184|30|60|50|江東|
張魯|zhanglu|165|216|0|184|40|70|60|漢中|
士燮|shixie|137|226|0|184|40|75|60|交州|
公孫度|gsd|150|204|0|184|60|60|70|遼東|
公孫康|gsd|175|221|0|184|60|60|65|遼東|heir,L
公孫淵|gsd|200|238|1|215|60|60|60|遼東|heir
張楊|zhangyang|155|198|1|184|60|50|60|并州|`.split('\n').map(l=>{const p=l.split('|');return{n:p[0],pref:p[1].split(','),born:+p[2],hd:+p[3],v:+p[4],debut:+p[5],war:+p[6],int:+p[7],lead:+p[8],home:p[9],fl:p[10]?p[10].split(','):[]}});
const AGG={曹操:.55,袁紹:.4,孫堅:.5,孫策:.62,劉備:.4,呂布:.52,董卓:.3,何進:.25,孫権:.34,公孫瓚:.3,袁術:.3,馬騰:.3,張角:.5,曹丕:.38,袁尚:.32,袁譚:.36,劉表:.14,劉璋:.08,劉焉:.12,士燮:.05,張魯:.1,公孫度:.15,陶謙:.12,孔融:.05,劉繇:.1,張楊:.12,献帝:0,霊帝:.3,李傕:.3,関羽:.45,諸葛亮:.5};
const DYNERA={魏:['黄初','太和','青龍','景初'],漢:['章武','建興','延熙'],呉:['黄武','黄龍','嘉禾','赤烏'],晋:['泰始','咸寧']};
const ERAPOOL=['天鳳','永安','建平','太初','神武','承天','元興','景福','龍興','正徳','天授','光和'];
const DYNPOOL=['秦','楚','斉','趙','燕','梁','涼','蜀','宋','韓','衛'];
let S,HOOK={decide:async()=>null,result:async()=>{},log:()=>{},battle:async()=>null,wants:()=>false,death:()=>{},fallen:()=>{}};
const isPL=n=>!!(S.pl&&S.pl.n===n);
const plF=()=>S.pl&&S.C[S.pl.n]&&S.C[S.pl.n].alive?S.C[S.pl.n].f:null;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
function R(){let t=S.rs=(S.rs+0x6D2B79F5)|0;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}
const gauss=()=>(R()+R()+R()+R()-2)*1.73;
const pick=a=>a[Math.floor(R()*a.length)];
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const C=n=>S.C[n];
const al=n=>!!(S.C[n]&&S.C[n].alive);
const fa=id=>S.F[id]&&S.F[id].alive?S.F[id]:null;
const inF=(n,f)=>al(n)&&S.C[n].f===f;
const lead=f=>S.F[f]?S.F[f].lead:null;
const isLead=(n,f)=>!!fa(f)&&S.F[f].lead===n&&al(n);
const regs=f=>REGS.map(r=>r[0]).filter(r=>S.reg[r].o===f);
const own=(r,f)=>S.reg[r].o===f;
const adjF=(f,r)=>RG[r].a.some(n=>S.reg[n].o===f);
const facAdj=(a,b)=>regs(a).some(r=>adjF(b,r));
const age=c=>S.y-c.born+1;
const house=n=>{for(const h of['司馬','公孫','夏侯','諸葛'])if(n.startsWith(h))return h;return n[0]};
const isAlly=(a,b)=>S.ally.some(p=>(p[0]===a&&p[1]===b)||(p[0]===b&&p[1]===a));
const troops=f=>{const F=S.F[f];return regs(f).reduce((s,r)=>s+S.reg[r].t,0)+(F&&F.guest?F.tr:0)};
function fname(f){const F=S.F[f];if(!F)return'？';if(F.dyn)return F.dyn.n;if(f==='han')return'漢朝';if(f==='kokin')return'黄巾';return F.lead||F.last||'？'}
function kn(n){if(n===1)return'元';const d=['','一','二','三','四','五','六','七','八','九'];const t=Math.floor(n/10),o=n%10;return(t?(t>1?d[t]:'')+'十':'')+d[o]}
function era(y){
  if(!S.emp.dep){if(y<190)return'中平'+kn(y-183)+'年';if(y<194)return'初平'+kn(y-189)+'年';if(y<196)return'興平'+kn(y-193)+'年';return'建安'+kn(y-195)+'年'}
  let F=fa(S.emp.dyn);if(!F||!F.dyn){F=Object.values(S.F).filter(f=>f.alive&&f.dyn).sort((a,b)=>regs(b.id).length-regs(a.id).length)[0]}
  if(!F)return'';const d=F.dyn,list=DYNERA[d.n]||d.eras;const k=Math.floor((y-d.y)/6);return list[k%list.length]+kn((y-d.y)%6+1)+'年';
}
function log(x,k){S.log.push({y:S.y,s:S.s,x,k:k||''});HOOK.log(S.log[S.log.length-1])}
function newChar(d){
  const c=Object.assign({},d,{alive:true,f:null,joined:false,loy:d.fl.includes('L')?100:d.fl.includes('d')?55:75});
  if(d.fl.includes('fix'))c.death=d.hd;
  else if(d.v)c.death=Math.max(d.hd+1,d.born+52+Math.floor(R()*24));
  else c.death=d.hd+Math.floor(R()*R()*11);
  c.wait=d.fl.includes('wait');
  return c;
}
function mkFac(id,o){
  const F=Object.assign({id,alive:true,lead:null,heirs:[],col:'#888',guest:false,host:null,at:null,tr:0,cap:null,dyn:null,flags:{},wander:false,aggr:.2},o);
  S.F[id]=F;setAggr(F);return F;
}
const HT0={曹操:y=>y<200?['lubu','yuanshu','tao','kokin','zhangyang','dong']:y<207?['ys','yt','zhangyang','kong']:['liubiao','mateng','zhanglu','sun','liu'],袁紹:['gongsun','kong','zhangyang','kokin'],孫策:['liuyao','yuanshu','liubiao'],孫堅:['liubiao'],孫権:['liubiao','yuanshu'],劉備:['liuyan','zhanglu'],曹丕:['sun','liu'],諸葛亮:['cao'],公孫瓚:['kokin'],袁術:['tao','liubiao'],呂布:['tao','cao','yuanshu']};
function setAggr(F){const n=F.lead;const c=S.C[n];F.aggr=n in AGG?AGG[n]:c?clamp(.08+(c.lead-50)/200,.04,.35):.15;if(F.flags.regent)F.aggr=Math.max(F.aggr,.48)}
function newGame(seed,mode){
  S={seed,rs:seed*2654435761|0,mode,y:184,s:0,turn:0,reg:{},F:{},C:{},emp:{h:'han',recv:'霊帝',dep:false,dyn:null,at:'司隷'},ally:[],log:[],hist:[],ibs:[],ibcd:{},flags:{},pend:[],done:{},end:null,flash:{},acts:0,nid:0};
  for(let i=0;i<7;i++)R();
  CH.forEach(d=>S.C[d.n]=newChar(d));
  REGS.forEach(([n,,,,b])=>S.reg[n]={o:'han',t:Math.round(b*.7*10)/10});
  mkFac('han',{lead:'霊帝',heirs:['献帝'],col:'#bdb49b',cap:'司隷'});
  mkFac('kokin',{lead:'張角',heirs:['張宝','張梁'],col:'#d8c43a',cap:'冀州',aggr:.6});
  S.F.kokin.aggr=.7;
  [['冀州',7],['青州',5],['豫州',5],['荊北',4]].forEach(([r,t])=>S.reg[r]={o:'kokin',t});
  Object.values(S.C).forEach(c=>{if(c.debut<=184&&c.born<=170||c.fl.includes('heir')&&c.born<=184){c.f=c.pref[0]==='kokin'?'kokin':'han';c.joined=true}});
  S.C['献帝'].f='han';S.C['霊帝'].f='han';
  log('甲子の年。張角が「蒼天すでに死す」と唱え、黄色い頭巾の数十万が各地で立ちあがる','dyn');
  log('涿郡で劉備が関羽・張飛とともに義勇兵を挙げる。曹操・孫堅も官軍として出陣する');
}
function join(n,f,quiet){const c=S.C[n];if(!c||!c.alive||!S.F[f])return;const old=c.f;c.f=f;c.joined=true;c.wait=false;if(!quiet&&old!==f)log(`${n}、${fname(f)}に加わる`)}
function kill(n,how){
  const c=S.C[n];if(!c||!c.alive)return;if(c.pl&&HOOK.save&&HOOK.save(c,how))return;c.alive=false;c.dy=S.y;
  log(`${n}、${how}（${age(c)}歳）`,c.pl?'me':'death');if(c.pl)HOOK.death(c,how);
  if(n==='献帝'&&!S.emp.dep){S.emp.dep=true;S.emp.dyn=null;log('献帝が崩じ、漢の帝統が絶える','dyn')}
  for(const F of Object.values(S.F))if(F.alive&&F.lead===n)succeed(F);
}
function succeed(F){
  const prev=F.lead;if(prev)F.last=prev;
  const h=F.heirs.find(x=>inF(x,F.id));
  if(h){F.heirs=F.heirs.filter(x=>x!==h);F.lead=h;const c=S.C[h];log(`${h}が${age(c)<15?'幼くして':''}${fname(F.id)==='？'?'':''}跡を継ぐ`);
    if(F.id==='liu'&&prev==='劉備'&&inF('諸葛亮','liu')){F.flags.regent=1;log('白帝城にて劉備、諸葛亮に後を託す')}
    setAggr(F);return}
  if(F.id==='han'){F.lead=null;return}
  const gens=Object.values(S.C).filter(c=>c.alive&&c.f===F.id&&age(c)>=16&&!c.fl.includes('emp')).sort((a,b)=>(b.lead+b.int)-(a.lead+a.int));
  if(F.id==='tao'&&own('徐州','tao')&&fa('liu')&&S.F.liu.guest&&al('劉備')&&!S.done.tao){F.lead=null;S.pend.push('tao');return}
  if(gens.length&&!F.guest||gens.length&&F.guest){const g=gens[0];F.lead=g.n;log(`${g.n}が${prev?prev+'の':''}軍をまとめる`);setAggr(F);return}
  F.lead=null;collapse(F.id);
}
function strongestNeighbor(r,ex){let best=null,bt=-1;for(const n of RG[r].a){const o=S.reg[n].o;if(o&&o!==ex&&fa(o)&&!S.F[o].guest){const t=troops(o);if(t>bt){bt=t;best=o}}}return best}
function collapse(f){
  const F=S.F[f];if(!F||!F.alive)return;
  const rs=regs(f);log(`${fname(f)}の勢力は主を失い、散りぢりになる`);
  F.alive=false;F.lead=null;
  for(const r of rs){const to=strongestNeighbor(r,f);if(to){S.reg[r].o=to;S.flash[r]=S.turn;log(`${r}は${fname(to)}に降る`)}else{S.reg[r].o=null}}
  for(const c of Object.values(S.C))if(c.alive&&c.f===f){c.f=null}
  cleanup(f);
}
function cleanup(f){S.ally=S.ally.filter(p=>p[0]!==f&&p[1]!==f);for(const G of Object.values(S.F))if(G.alive&&G.guest&&G.host===f)G.host=null;if(S.emp.h===f&&!S.emp.dep){const to=S.reg[S.emp.at]&&S.reg[S.emp.at].o;if(to&&fa(to))setEmp(to,true);else S.emp.h=null}}
function setEmp(f,quiet){S.emp.h=f;S.emp.recv=S.F[f].lead;S.emp.at=S.F[f].cap||regs(f)[0];if(!quiet)log(`献帝は${fname(f)}の手に移る`)}
function surrender(f,to,quiet){
  const F=S.F[f];if(!F||!F.alive)return;
  for(const r of regs(f)){S.reg[r].o=to;S.flash[r]=S.turn}
  for(const c of Object.values(S.C))if(c.alive&&c.f===f)c.f=to;
  F.alive=false;if(!quiet)log(`${fname(f)}の領地と将はすべて${fname(to)}のものとなる`);cleanup(f);
}
function destroy(f,by){
  const F=S.F[f];if(!F||!F.alive)return;
  if(F.wander&&al(F.lead)&&!F.guest){F.guest=true;F.tr=1.5;F.host=null;rehost(F,by);log(`${fname(f)}は国を失い、${F.host?fname(F.host)+'を頼る':'流浪する'}`);return}
  F.alive=false;log(`${fname(f)}の勢力が滅びる`);
  const L=F.lead;
  for(const c of Object.values(S.C))if(c.alive&&c.f===f){
    if(c.pl){c.f=null;HOOK.fallen(f,by);continue}
    if(c.n===L){if(R()<.45)kill(c.n,'捕らえられて斬られる');else c.f=null}
    else if(by&&R()<.5)c.f=by;else c.f=null;
  }
  cleanup(f);
}
function give(r,f,t){
  const prev=S.reg[r].o;if(t!=null)S.reg[r].t=Math.max(.5,Math.round(t*10)/10);
  S.reg[r].o=f;S.flash[r]=S.turn;const F=S.F[f];
  if(F.guest){F.guest=false;F.tr=0;F.host=null;F.cap=r}
  if(!F.cap||S.reg[F.cap].o!==f)F.cap=r;
  if(!S.emp.dep&&S.emp.at===r&&S.emp.h===prev&&prev!==f){if(R()<.6){setEmp(f)}else{const rest=regs(prev);if(rest.length){S.emp.at=rest[0]}else setEmp(f)}}
  if(prev&&prev!==f&&S.F[prev]&&S.F[prev].alive&&!S.F[prev].guest){const P=S.F[prev];if(P.cap===r){const rest=regs(prev);P.cap=rest[0]||null;if(S.emp.h===prev&&!S.emp.dep&&rest.length)S.emp.at=rest[0]}if(regs(prev).length===0)destroy(prev,f)}
}
function rehost(F,ex){
  const cands=Object.values(S.F).filter(G=>G.alive&&!G.guest&&G.id!==F.id&&G.id!==ex&&regs(G.id).length);
  if(!cands.length){F.host=null;return}
  let G=null;
  if(F.id==='liu'&&S.y>=199&&fa('liubiao')&&R()<.6)G=S.F.liubiao;
  if(!G&&F.at){const near=cands.filter(G=>regs(G.id).some(r=>r===F.at||RG[r].a.includes(F.at)));if(near.length)G=pick(near)}
  if(!G)G=pick(cands);
  F.host=G.id;const rs=regs(G.id);F.at=(F.at&&rs.find(r=>RG[r].a.includes(F.at)))||pick(rs);
}
function cmd(f){const g=Object.values(S.C).filter(c=>c.alive&&c.f===f&&age(c)>=16&&!c.fl.includes('emp')&&!c.pl);if(!g.length)return null;g.sort((a,b)=>b.lead-a.lead);return pick(g.slice(0,3))}
function battle(f,from,to,sent,force){
  const d=S.reg[to].o,ca=cmd(f),cd=d?cmd(d):null;
  const A=sent*(1+(ca?ca.lead:40)/250)*(.7+.6*R());
  const DL=d&&S.F[d]&&S.C[S.F[d].lead];const D=(S.reg[to].t*1.25+.4)*(d&&S.F[d]&&S.F[d].cap===to?1.25:1)*(DL&&DL.lead>=90?1.15:1)*(1+(cd?cd.lead:40)/250)*(.7+.6*R());
  if(from)S.reg[from].t=Math.max(.5,S.reg[from].t-sent);else S.F[f].tr=Math.max(0,S.F[f].tr-sent);
  const who=`${fname(f)}${ca&&ca.n!==S.F[f].lead?'の'+ca.n:''}`;
  const win=force==null?A>D:force;
  if(win){
    const left=sent*(1-.55*Math.min(D,A*.95)/A);
    const big=d&&(regs(d).length>=3||regs(f).length>=3||S.turn<30);
    log(`${who}が${to}を攻め取る${d&&d!=='han'&&d!=='kokin'||d==='kokin'?'（'+fname(d)+'から）':''}`,'war');
    if(cd&&R()<.1&&cd.n!==S.F[d].lead)kill(cd.n,`${to}の戦いで討たれる`);
    else if(cd&&R()<.12&&cd.n!==S.F[d].lead){if(R()<.45&&cd.loy<100){cd.f=f;log(`${cd.n}は捕らわれ、${fname(f)}に降る`)}else if(R()<.4)kill(cd.n,'捕らわれ、降らずに斬られる')}
    give(to,f,left);
    return true;
  }else{
    S.reg[to].t=Math.max(.5,S.reg[to].t-Math.min(A,D)*.3);
    if(force==null&&sent>=5&&(S.reg[to].t>3))log(`${who}は${to}を攻めるが、${d?fname(d):'守り'}に退けられる`,'war');
    if(ca&&R()<.05&&ca.n!==S.F[f].lead)kill(ca.n,`${to}攻めで討たれる`);
    if(from)S.reg[from].t+=sent*.3;else S.F[f].tr+=sent*.3;
    return false;
  }
}
const BF={涼州:'武威',雍州:'長安',并州:'晋陽',幽州:'易京',遼東:'襄平',冀州:'鄴',青州:'臨淄',司隷:'洛陽',兗州:'濮陽',徐州:'下邳',豫州:'許',漢中:'陽平関',益州:'成都',荊北:'襄陽',揚州:'合肥',江東:'長江',荊南:'長沙',交州:'番禺'};
async function bigBattle(f,from,to,sent){
  const d=S.reg[to].o,ca=cmd(f),cd=cmd(d);const DL=S.C[S.F[d].lead];
  const A=sent*(1+(ca?ca.lead:40)/250),D=(S.reg[to].t*1.25+.4)*(S.F[d].cap===to?1.25:1)*(DL&&DL.lead>=90?1.15:1)*(1+(cd?cd.lead:40)/250);
  const p=clamp(A*A/(A*A+D*D),.08,.92);S.lastBig=S.y;S.big=(S.big||0)+1;
  const e={t:BF[to],q:`${fname(f)}の大軍${Math.round(sent)}万、${to}へ。${fname(d)}は守りきれるか`,g:[{t:`${fname(f)}の軍に追い風を`,c:10,d:.15},{t:`${fname(d)}に援軍を急がせる`,c:10,d:-.15},{t:`${ca?ca.n:fname(f)}の陣に疫病を`,c:15,d:-.2},{t:`${fname(d)}の城内に裏切りを`,c:15,d:.2}]};
  const info={e,p,A:`${fname(f)}${ca&&ca.n!==S.F[f].lead?'の'+ca.n:''}が${to}を落とす`,B:`${fname(d)}${cd&&cd.n!==S.F[d].lead?'の'+cd.n:''}が${to}を守りぬく`,la:'攻め手',lb:'守り手',kind:'big',date:`${S.y}年 ${SEASON[S.s]}`};
  let r=null;if(HOOK.wants(f,d,to,from)){const pr=await HOOK.battle({atk:f,def:d,to,from,sent,big:true,title:e.t});if(pr==='A'||pr==='B')r={res:pr,pp:p,eff:[],r:null}}
  if(!r)r=await decideRoll(info,p,false);
  log(`【${e.t}】${info[r.res]}`,'big');if(r.god)log('天の意志により、この道が選ばれた','god');
  S.bigs=S.bigs||[];S.bigs.push(r.res);
  battle(f,from,to,sent,r.res==='A');
  await HOOK.result(info,r);
}
async function anyBattle(f,from,to,sent){const d=S.reg[to].o;
  if(HOOK.wants(f,d,to,from)){const r=await HOOK.battle({atk:f,def:d,to,from,sent,big:false});if(r==='A'||r==='B'){battle(f,from,to,sent,r==='A');return r}}
  return battle(f,from,to,sent)?'A':'B';}
async function landAI(F){
  if(!F.lead)return;
  if(isPL(F.lead)&&!S.pl.auto)return;
  const n=regs(F.id).length;if(!n)return;
  const tries=n>=7?2:1;
  for(let k=0;k<tries;k++){
    let ag=(S.y>=190?Math.min(1,(S.y-189+S.s/4)/5):1)*F.aggr*.55+(F.flags.north?.2:0)+(F.flags.revenge?.15:0);if(n>=7)ag*=.75;
    if(S.y<190&&F.id==='han')ag=.75;
    const h0=HT0[F.lead];const ht=typeof h0==='function'?h0(S.y):h0||[];
    if(R()>ag)continue;
    let best=null;
    for(const r of regs(F.id)){const t=S.reg[r].t;if(t<1.5)continue;
      for(const m of RG[r].a){const o=S.reg[m].o;if(o===F.id)continue;if(o&&isAlly(F.id,o))continue;
        if(o&&S.F[o]&&S.F[o].guest)continue;
        if(S.y<190&&!((F.id==='han'&&o==='kokin')||(F.id==='kokin'&&o==='han')))continue;
        for(const G of Object.values(S.F))if(G.alive&&G.guest&&G.host===F.id&&o===null);
        const sent=t*.75;let sc=sent/(S.reg[m].t*1.3+.6);
        if(!o)sc*=1.6;
        if(F.flags.north&&o==='cao')sc*=1.5;
        if(F.flags.revenge&&o==='sun')sc*=1.6;
        if(F.flags.regent&&(m==='雍州'||m==='涼州'))sc*=1.35;
        if(o==='kokin'||F.id==='kokin')sc*=1.2;
        if(o&&ht.includes(o))sc*=1.35;
        if(F.goal&&m===F.goal&&S.y<=F.goalY)sc*=1.9;else if(o&&regs(o).length>=4)sc*=.8;
        if(!best||sc>best.sc)best={sc,r,m,sent};
      }}
    if(best&&best.sc>1.1+R()*.5+(F.aggr<.16?.9:0)){const o=S.reg[best.m].o;
      if(o&&S.y>=192&&S.lastBig!==S.y&&best.sent>=6&&regs(F.id).length>=3&&regs(o).length>=2)await bigBattle(F.id,best.r,best.m,best.sent);else await anyBattle(F.id,best.r,best.m,best.sent)}
  }
}
function guestAI(F){
  if(!F.lead)return;
  if(!F.host||!fa(F.host)||S.F[F.host].guest)rehost(F);
  if(!F.host)return;
  F.tr=Math.min(F.tr+.2,F.id==='liu'?4.5:6);
  if(S.reg[F.at].o!==F.host){const rs=regs(F.host);if(!rs.length){rehost(F);if(!F.host)return}else F.at=pick(rs)}
  if(S.y<190||isPL(F.lead))return;
  const LC=S.C[F.lead];if(R()<.13+(LC&&LC.fl.includes('treach')?.05:0)+(LC&&LC.lead>=85?.06:0)){
    const opts=RG[F.at].a.filter(m=>{const o=S.reg[m].o;return o!==F.host&&(!o||(!isAlly(o,F.host)&&!(S.F[o]&&S.F[o].guest)))&&F.tr>S.reg[m].t*1.05});
    if(opts.length){const m=pick(opts);battle(F.id,null,m,F.tr*.9);return}
  }
  if(S.C[F.lead]&&S.C[F.lead].fl.includes('treach')&&R()<.07&&S.reg[F.at].t<F.tr){const at=F.at,h=F.host;log(`${F.lead}が主の${fname(h)}を裏切り、${at}を奪う`,'war');give(at,F.id,F.tr);return}
  if(R()<(F.id==='liu'&&S.y>=199&&F.host!=='liubiao'&&fa('liubiao')?.08:.03)){const old=F.host;rehost(F,old);if(F.host&&F.host!==old)log(`${F.lead}は${fname(old)}のもとを去り、${fname(F.host)}を頼る`)}
}
function split(){
  const hj=!!S.flags.hejin;
  const T=[
    ['dong',{lead:hj?'何進':'董卓',heirs:hj?[]:['李傕'],col:'#8d62c9'},{雍州:7,司隷:5}],
    ['mateng',{lead:'馬騰',heirs:['馬超'],col:'#a8955a'},{涼州:6}],
    ['zhangyang',{lead:'張楊',col:'#7378a8'},{并州:3}],
    ['gongsun',{lead:'公孫瓚',col:'#7aa3c4'},{幽州:7}],
    ['gsd',{lead:'公孫度',heirs:['公孫康','公孫淵'],col:'#8f8576'},{遼東:3}],
    ['ys',{lead:'袁紹',heirs:['袁尚','袁譚'],col:'#e0b22c',wander:true},{冀州:9}],
    ['kong',{lead:'孔融',col:'#b3a58f'},{青州:3}],
    ['cao',{lead:'曹操',heirs:['曹昂','曹丕','曹叡'],col:'#3f80e0',wander:true},{兗州:6}],
    ['tao',{lead:'陶謙',col:'#86a95e'},{徐州:5}],
    ['yuanshu',{lead:'袁術',col:'#cf7430'},{豫州:6,揚州:4}],
    ['liubiao',{lead:'劉表',heirs:['劉琮'],col:'#2fa7a2'},{荊北:7,荊南:3}],
    ['liuyao',{lead:'劉繇',col:'#c98c8c'},{江東:3}],
    ['liuyan',{lead:'劉焉',heirs:['劉璋'],col:'#b15c86'},{益州:8}],
    ['zhanglu',{lead:'張魯',col:'#d48cc5'},{漢中:3}],
    ['shixie',{lead:'士燮',col:'#7fa9a6'},{交州:2}],
  ];
  if(hj){S.C['董卓'].pref=['mateng'];['李傕','郭汜','賈詡'].forEach(n=>S.C[n].pref=['mateng']);S.C['呂布'].pref=['zhangyang']}
  const kok=fa('kokin');
  const hanReg={};REGS.forEach(([r])=>{if(S.reg[r].o==='han')hanReg[r]=S.reg[r].t});
  delete S.F.han;
  for(const [id,o,rs] of T){
    let L=o.lead;if(!al(L)){const alt=Object.values(S.C).filter(c=>c.alive&&c.pref[0]===id&&c.born<=172).sort((a,b)=>b.lead-a.lead)[0];if(!alt)continue;L=alt.n}
    const F=mkFac(id,Object.assign({},o,{lead:L}));
    let got=0;for(const r in rs){if(r in hanReg){S.reg[r]={o:id,t:rs[r]};if(!F.cap)F.cap=r;got++}}
    if(!got){if(F.wander||id==='ys'){F.guest=true;F.tr=3;F.at=Object.keys(rs)[0];F.wander=true}else{F.alive=false;continue}}
  }
  mkFac('sun',{lead:al('孫堅')?'孫堅':'孫策',heirs:['孫策','孫権','孫登'].filter(n=>n!==(al('孫堅')?'':'孫策')),col:'#e5463a',guest:true,host:'yuanshu',at:'豫州',tr:4,wander:true});
  mkFac('liu',{lead:'劉備',heirs:['劉禅'],col:'#45b25f',guest:true,host:'gongsun',at:'幽州',tr:1.5,wander:true});
  if(!al('劉備'))S.F.liu.lead=null,succeed(S.F.liu);
  if(!al('孫堅')&&!al('孫策'))succeed(S.F.sun);
  if(fa('cao')&&fa('ys'))S.ally.push(['cao','ys',199]);
  if(fa('sun')&&fa('yuanshu'))S.ally.push(['sun','yuanshu',196]);
  for(const r in hanReg)if(S.reg[r].o==='han'){const to=strongestNeighbor(r);S.reg[r].o=to}
  for(const c of Object.values(S.C)){if(!c.alive||c.f==='kokin')continue;if(c.pl){c.f=null;c.joined=true;continue}if(c.f==='han'||c.joined&&c.f==null){c.f=null;c.joined=false}}
  for(const c of Object.values(S.C))if(c.alive&&!c.joined&&c.debut<=190&&!c.wait)resolveJoin(c,true);
  for(const F of Object.values(S.F))if(F.alive&&F.guest&&(!F.host||!fa(F.host)))rehost(F);
  for(const F of Object.values(S.F))if(F.alive&&F.lead&&!inF(F.lead,F.id)&&al(F.lead))S.C[F.lead].f=F.id;
  S.F.dong&&S.F.dong.alive?setEmp('dong',true):S.emp.h=null;
  S.emp.at=S.F.dong&&S.F.dong.cap||'司隷';
  log(hj?'何進のもとで朝廷は保たれるが、乱で力を失った漢に、各地の牧や太守がしたがわなくなる':'董卓が帝を立てかえて洛陽をにぎり、東の諸侯は反董卓の兵を挙げる。天下は群雄の割拠となる','dyn');
  if(kok)log('黄巾の張角はなお冀州・青州に「黄天」の国を保つ','dyn');
}
function resolveJoin(c,quiet){
  for(const p of c.pref){const F=fa(p);if(F&&(F.guest||regs(p).length)){c.f=p;c.joined=true;if(!quiet&&(c.int>=90||c.war>=94||c.lead>=92))log(`${c.n}、${fname(p)}に仕える`);return}}
  const o=c.home&&S.reg[c.home]?S.reg[c.home].o:null;
  if(o&&fa(o)){c.f=o;c.joined=true;if(!quiet&&(c.int>=90||c.war>=94||c.lead>=92))log(`${c.n}、${fname(o)}に仕える`)}
}
function joins(){
  if(S.y<190)return;
  for(const c of Object.values(S.C)){
    if(!c.alive||c.pl)continue;
    if(!c.joined){if(S.y<c.debut)continue;if(c.wait){if(S.y>=211||!al('劉備')){c.wait=false;c.debut=S.y}else continue}resolveJoin(c);continue}
    if(c.f==null&&R()<.15){const o=S.reg[c.home]?S.reg[c.home].o:null;if(c.fl.includes('toLiu')&&fa('liu'))join(c.n,'liu');else if(o&&fa(o))join(c.n,o);else{const fs=Object.values(S.F).filter(F=>F.alive&&F.lead);if(fs.length)join(c.n,pick(fs).id)}}
    if(c.fl.includes('toLiu')&&c.f&&c.f!=='liu'&&fa('liu')&&isLead('劉備','liu')&&!S.F.liu.guest&&R()<.08&&lead(c.f)!==c.n){c.f='liu';log(`${c.n}、劉備のもとへ駆けつける`)}
  }
}
function deaths(){
  for(const c of Object.values(S.C)){
    if(!c.alive||S.y<c.death||R()>.33)continue;
    if(c.n==='諸葛亮'&&c.f==='liu'&&!S.done.gojo){if(!S.pend.includes('gojo'))S.pend.push('gojo');continue}
    kill(c.n,c.v&&S.y>c.hd?'病に倒れる':'病没');
  }
}
function growth(){
  for(const [r] of REGS){const g=S.reg[r];if(!g.o)continue;const b=RG[r].b;let inc=.15+b*.035;if(S.emp.h===g.o&&!S.emp.dep)inc*=1.1;const LL=S.F[g.o]&&S.C[S.F[g.o].lead];if(LL&&LL.lead>=90)inc*=1.15;g.t=Math.min(b*2.2+2,g.t+inc)}
  for(const F of Object.values(S.F)){if(!F.alive||F.guest)continue;
    for(const r of regs(F.id)){const g=S.reg[r];const front=RG[r].a.some(m=>S.reg[m].o!==F.id);if(front||g.t<=3)continue;
      const to=RG[r].a.filter(m=>S.reg[m].o===F.id&&RG[m].a.some(k=>S.reg[k].o!==F.id));if(to.length){const m=pick(to);const mv=(g.t-2)*.5;g.t-=mv;S.reg[m].t+=mv}}}
}
function diplomacy(){
  if(S.y<191)return;
  S.ally=S.ally.filter(p=>{if(p[2]&&S.y>=p[2]&&p[3]!==1&&(p[0]==='cao'&&p[1]==='ys')){log('曹操と袁紹の仲が決裂する');return false}if(R()<.04&&!(p[2]&&S.y<p[2])){if(fa(p[0])&&fa(p[1]))log(`${fname(p[0])}と${fname(p[1])}の盟約がやぶれる`);return false}return fa(p[0])&&fa(p[1])});
  if(S.s!==0)return;
  const L=Object.values(S.F).filter(F=>F.alive&&!F.guest&&regs(F.id).length);
  L.sort((a,b)=>regs(b.id).length-regs(a.id).length);
  const top=L[0];if(!top)return;
  if(regs(top.id).length/18>=.33){
    const nb=L.slice(1).filter(F=>facAdj(F.id,top.id)).sort((a,b)=>troops(b.id)-troops(a.id));
    if(nb.length>=2&&!isAlly(nb[0].id,nb[1].id)&&R()<.35){S.ally.push([nb[0].id,nb[1].id]);log(`${fname(nb[0].id)}と${fname(nb[1].id)}が、${fname(top.id)}に対して手を結ぶ`)}
  }
}
function dynName(F){
  const h=house(F.lead||'？');const taken=Object.values(S.F).filter(G=>G.dyn).map(G=>G.dyn.n);
  const m={曹:'魏',孫:'呉',司馬:'晋',劉:'漢',袁:F.lead==='袁術'?'仲':'燕',張:F.id==='kokin'?'黄天':null};
  let n=m[h];if(n&&!taken.includes(n))return n;
  return DYNPOOL.find(x=>!taken.includes(x))||'新';
}
function declare(F,how){const n=dynName(F);F.dyn={n,y:S.y,eras:shuffle(ERAPOOL).slice(0,4)};log(how||`${F.lead}、帝位について国を${n}と号す`,'dyn')}
function dynasties(){
  if(S.y<195)return;
  const H=fa(S.emp.h);
  if(!S.emp.dep&&H&&!H.guest&&H.lead&&H.lead!==S.emp.recv&&regs(H.id).length>=4&&S.y>=205&&R()<.3){
    S.emp.dep=true;const n=dynName(H);H.dyn={n,y:S.y,eras:shuffle(ERAPOOL).slice(0,4)};S.emp.dyn=H.id;
    log(`献帝は${H.lead}に位を譲る。四百年の漢はここに終わり、${n}が建つ`,'dyn');if(al('献帝'))S.C['献帝'].f=null;return;
  }
  if(!S.emp.dep&&!S.emp.h&&S.y>=197){const o=S.reg[S.emp.at].o;if(o&&fa(o)&&!S.F[o].guest&&R()<.25)setEmp(o)}
  if(!S.emp.dep)return;
  for(const F of Object.values(S.F)){
    if(!F.alive||F.guest||F.dyn||!F.lead||regs(F.id).length<3)continue;
    const p=house(F.lead)==='劉'&&!Object.values(S.F).some(G=>G.dyn&&G.dyn.n==='漢')?.22:F.lead.startsWith('孫')?.06:.04;
    if(R()<p)declare(F);
  }
}
function rebellion(){
  if(S.y<192)return;
  for(const F of Object.values(S.F)){
    if(!F.alive||F.guest)continue;const rs=regs(F.id);if(rs.length<6||R()>.018*(rs.length-5))continue;
    const g=Object.values(S.C).filter(c=>c.alive&&c.f===F.id&&c.loy<75&&c.lead>=68&&c.n!==F.lead&&!F.heirs.includes(c.n)&&!c.pl);
    const r=rs.filter(x=>x!==F.cap);if(!g.length||!r.length)continue;
    const c=pick(g),at=pick(r);const id='x'+(++S.nid);
    mkFac(id,{lead:c.n,col:['#d98f5c','#9ac46a','#6fb0d6','#c9a0dc','#e07a7a','#b8b860'][S.nid%6]});c.f=id;
    log(`${c.n}が${fname(F.id)}にそむき、${at}で自立する`,'war');give(at,id,S.reg[at].t);
  }
}
const EV=[];const EVM={};
function ev(o){EV.push(o);EVM[o.id]=o}
ev({id:'kokin',y0:184,y1:184,s:2,t:'黄巾',q:'張角の乱は鎮まるか',A:'皇甫嵩・朱儁らが黄巾を破り、張角は陣中で病に倒れる',B:'張角は広宗の囲みを破り、冀州に「黄天」の国を立てる',p:.72,
 cond:()=>fa('kokin')&&al('張角'),
 g:[{t:'皇甫嵩に火攻めを思いつかせる',c:15,d:.15},{t:'張角の病を癒す',c:20,d:-.25},{t:'官軍の兵糧を腐らせる',c:10,d:-.1}],
 a(){for(const r of regs('kokin'))give(r,'han',2.5);kill('張角','広宗で病没');kill('張宝','下曲陽で討たれる');kill('張梁','広宗で討たれる');kill('波才','長社で討たれる');kill('張曼成','宛で討たれる')},
 b(){for(const r of regs('kokin'))if(r!=='冀州'&&r!=='青州')give(r,'han',2.5);if(!own('冀州','kokin'))give('冀州','kokin',5);if(!own('青州','kokin'))give('青州','kokin',3);S.F.kokin.aggr=.35;S.flags.kokin=1}});
ev({id:'kashin',y0:189,y1:189,s:1,t:'洛陽',q:'何進は宦官に勝てるか',A:'何進は宮中で宦官に斬られ、乱れた洛陽に董卓が乗りこむ',B:'何進は宦官を除き、董卓の入京を許さない',p:.65,
 cond:()=>al('何進'),
 g:[{t:'何進に参内を思いとどまらせる',c:20,d:-.25},{t:'袁紹に宦官を急ぎ討たせる',c:10,d:-.1},{t:'董卓の軍を速く進ませる',c:10,d:.1}],
 a(){kill('何進','宮中で宦官に斬られる');S.flags.dong=1},b(){S.flags.hejin=1;log('何進が朝廷をにぎる')}});
ev({id:'keiyo',y0:190,y1:190,s:1,t:'滎陽',q:'董卓を追った曹操は生きのびるか',A:'曹操は徐栄に敗れるが、曹洪が馬をゆずって逃げのびる',B:'曹操、滎陽の矢の雨に倒れる',p:.88,
 cond:()=>inF('曹操','cao')&&fa('dong')&&isLead('董卓','dong'),
 g:[{t:'曹洪をそばに置く',c:10,d:.08},{t:'徐栄の伏兵を増やす',c:15,d:-.15}],
 a(){const g=S.reg['兗州'];if(own('兗州','cao'))g.t=Math.max(1,g.t-1)},b(){kill('曹操','滎陽で討たれる')}});
ev({id:'gyokuji',y0:190,y1:191,s:3,t:'玉璽',q:'焼けた洛陽で、玉璽は見つかるか',A:'孫堅、洛陽の井戸から伝国の玉璽を見つける',B:'玉璽は井戸の底に眠ったまま',p:.6,
 cond:()=>fa('sun')&&inF('孫堅','sun'),
 g:[{t:'井戸に五色の光を立たせる',c:10,d:.15},{t:'井戸を瓦礫でうめる',c:10,d:-.2}],
 a(){S.flags.jade='sun'},b(){}});
ev({id:'kenzan',y0:191,y1:191,t:'峴山',q:'孫堅は黄祖の伏兵を逃れられるか',A:'孫堅、峴山で矢を受けて戦死する',B:'孫堅、伏兵を破って襄陽を落とす',p:.6,
 cond:()=>isLead('孫堅','sun')&&fa('liubiao')&&own('荊北','liubiao'),
 g:[{t:'孫堅に馬を止めさせる夢を見せる',c:20,d:-.25},{t:'黄祖の陣に霧を降らせる',c:15,d:.15}],
 a(){kill('孫堅','峴山で戦死');const F=S.F.sun;if(F.guest)F.tr=Math.max(1,F.tr*.5)},
 b(){give('荊北','sun',Math.max(4,S.F.sun.tr));kill('黄祖','襄陽で討たれる')}});
ev({id:'renkan',y0:192,y1:192,t:'連環',q:'王允の計は成るか',A:'呂布、長安の宮門で董卓を刺す',B:'計略が漏れ、王允が処刑される',p:.65,
 cond:()=>isLead('董卓','dong')&&inF('呂布','dong'),
 g:[{t:'貂蝉の涙を呂布に見せる',c:15,d:.15},{t:'董卓に不吉な夢を見せる',c:20,d:-.2}],
 a(){mkFac('lubu',{lead:'呂布',col:'#e0559b',guest:true,tr:3,at:'雍州',wander:true});['呂布','張遼','高順'].forEach(n=>{if(inF(n,'dong'))S.C[n].f='lubu'});rehost(S.F.lubu);kill('董卓','長安で呂布に討たれる');for(const r of regs('dong'))S.reg[r].t=Math.max(1,S.reg[r].t*.6);log(`呂布は長安を逃れ、${S.F.lubu.host?fname(S.F.lubu.host)+'を頼る':'さまよう'}`)},
 b(){S.F.dong.aggr+=.12}});
ev({id:'rikaku',y0:194,y1:195,t:'長安',q:'李傕と郭汜は争うか',A:'李傕と郭汜が長安で争い、献帝は東の洛陽へ逃れる',B:'二人は手を結び、長安は保たれる',p:.8,
 cond:()=>fa('dong')&&lead('dong')==='李傕'&&inF('郭汜','dong'),
 g:[{t:'賈詡に二人の仲を取りもたせる',c:15,d:-.2},{t:'楊奉に帝を連れ出させる',c:10,d:.1}],
 a(){for(const r of regs('dong'))S.reg[r].t=Math.max(1,S.reg[r].t*.5);if(S.emp.h==='dong'&&!S.emp.dep){S.emp.h=null;S.emp.at='司隷'}if(R()<.5)kill('郭汜','部下に討たれる')},b(){for(const r of regs('dong'))S.reg[r].t+=1}});
ev({id:'seishu',y0:192,y1:192,t:'青州兵',q:'曹操は青州の黄巾を従えられるか',A:'曹操、降った黄巾三十万から精兵を選び「青州兵」とする',B:'曹操は黄巾に苦しみ、兵を失う',p:.8,
 cond:()=>fa('cao')&&own('兗州','cao')&&!fa('kokin'),
 g:[{t:'黄巾の頭目に曹操の夢を見せる',c:10,d:.1}],
 a(){S.reg['兗州'].t+=5},b(){S.reg['兗州'].t=Math.max(1,S.reg['兗州'].t-2)}});
ev({id:'bokuyo',y0:193,y1:195,t:'濮陽',q:'濮陽の炎から、曹操は逃げのびるか',A:'陳宮が寝返り呂布を迎える。曹操は火傷を負いながら逃げのびる',B:'陳宮が寝返り呂布を迎える。曹操は炎の中に倒れる',p:.88,
 cond:()=>fa('lubu')&&isLead('呂布','lubu')&&own('兗州','cao')&&isLead('曹操','cao')&&inF('陳宮','cao'),
 g:[{t:'曹操の馬を速くする',c:15,d:.07},{t:'呂布に曹操の顔を見覚えさせる',c:20,d:-.2},{t:'陳宮に曹操への恩を思い出させる',c:20,av:.6}],X:'陳宮は寝返らず、兗州は静かなまま',
 a(){S.C['陳宮'].f='lubu';S.reg['兗州'].t=Math.max(1,S.reg['兗州'].t-3);if(S.F.lubu.guest)S.F.lubu.tr+=1},
 b(){S.C['陳宮'].f='lubu';kill('曹操','濮陽で焼け死ぬ');if(fa('lubu'))give('兗州','lubu',(S.F.lubu.tr||3)+2)}});
ev({id:'tao',push:1,t:'徐州',q:'陶謙の遺言を、劉備は受けるか',A:'劉備、陶謙の遺言を受けて徐州を治める',B:'劉備は辞退し、徐州は乱れる',p:.7,
 cond:()=>fa('liu')&&isLead('劉備','liu')&&fa('tao')&&own('徐州','tao'),
 g:[{t:'糜竺に強く推させる',c:10,d:.1},{t:'劉備に遠慮の心を強める',c:15,d:-.2}],
 a(){const tr=S.F.liu.tr;const t=S.reg['徐州'].t;if(own('徐州','tao')){surrender('tao','liu',true);give('徐州','liu',t+tr)}else collapse('tao')},b(){collapse('tao')}});
ev({id:'koto',y0:194,y1:197,t:'江東',q:'孫策は江東を平らげられるか',A:'孫策、袁術から兵を借りて長江を渡り、江東を平らげる',B:'劉繇の守りは固く、孫策は退く',p:.78,
 cond:()=>fa('sun')&&S.F.sun.guest&&isLead('孫策','sun')&&fa('liuyao')&&own('江東','liuyao'),
 g:[{t:'周瑜を孫策のもとへ急がせる',c:10,d:.1},{t:'太史慈に孫策を討たせる',c:20,d:-.2}],
 a(){if(S.flags.jade==='sun')S.flags.jade='yuanshu';const t=S.F.sun.tr+2;if(inF('太史慈','liuyao'))S.C['太史慈'].f='sun';give('江東','sun',t);if(al('劉繇')&&fa('liuyao'))kill('劉繇','豫章へ逃れ、病没')},
 b(){S.F.sun.tr=Math.max(1,S.F.sun.tr-1)}});
ev({id:'hogei',y0:196,y1:196,t:'奉迎',q:'長安を逃れた献帝を、だれが迎えるか',A:'曹操が献帝を迎え、許を都とする',B:()=>fa('ys')?'袁紹が献帝を鄴に迎える':'献帝は荒れた洛陽にとどまる',p:()=>isLead('曹操','cao')?.62:.4,
 cond:()=>!S.emp.dep&&fa('cao')&&!S.F.cao.guest&&S.emp.h!=='cao'&&(!S.emp.h||S.emp.h==='dong')&&(adjF('cao','司隷')||own('司隷','cao')),
 g:[{t:'荀彧の声を曹操に届ける',c:15,d:.15},{t:'沮授の言葉を袁紹に聞かせる',c:15,d:-.2}],
 a(){setEmp('cao');if(!own('豫州','cao')&&adjF('cao','豫州')){give('豫州','cao',S.reg['豫州'].t*.6+3);S.emp.at='豫州';log('曹操は許に都をおく')}},b(){if(fa('ys')&&!S.F.ys.guest)setEmp('ys')}});
ev({id:'shuhai',y0:196,y1:197,t:'下邳',q:'張飛は下邳を守れるか',A:'張飛が酒に酔い、呂布が下邳を奪う',B:'張飛は酒を断ち、城を守りぬく',p:.6,
 cond:()=>own('徐州','liu')&&fa('lubu')&&isLead('呂布','lubu')&&S.F.lubu.guest&&inF('張飛','liu'),
 g:[{t:'張飛の酒を水に変える',c:15,d:-.25},{t:'曹豹に門を開かせる',c:10,d:.1}],
 a(){const tr=S.F.lubu.tr;give('徐州','lubu',S.reg['徐州'].t*.5+tr);const L=S.F.liu;if(!L.alive||L.guest){}},b(){rehost(S.F.lubu,'liu')}});
ev({id:'enjo',y0:197,y1:197,t:'宛城',q:'宛城の夜、曹操は生きのびるか',A:'曹操は逃れ、典韋と曹昂が身代わりに散る',B:'曹操、宛城の乱戦に倒れる',p:.85,X:'宛城の変は起こらず、張繍は静かに降る',
 cond:()=>isLead('曹操','cao')&&inF('典韋','cao'),
 g:[{t:'曹操に張済の未亡人をあきらめさせる',c:20,av:.6},{t:'典韋に夜の異変を知らせる',c:15,d:.07},{t:'張繍の夜襲を勢いづける',c:15,d:-.15}],
 a(){kill('典韋','宛城で主を守り討ち死に');kill('曹昂','宛城で父に馬をゆずり討たれる')},b(){kill('典韋','宛城で討ち死に');kill('曹操','宛城で討たれる')}});
ev({id:'enjutsu',y0:197,y1:197,t:'仲',q:'袁術は帝を名乗るか',A:'袁術、玉璽を手に皇帝を名乗る',B:'袁術、閻象の諫めに従い思いとどまる',p:()=>S.flags.jade==='yuanshu'?.8:.35,
 cond:()=>isLead('袁術','yuanshu')&&regs('yuanshu').length>0&&!S.emp.dep,
 g:[{t:'閻象の諫言を強める',c:10,d:-.2},{t:'空に吉兆の星を見せる',c:10,d:.12}],
 a(){declare(S.F.yuanshu,'袁術、寿春で皇帝を名乗り、国を仲と号す。諸侯はこぞって背を向ける');for(const r of regs('yuanshu'))S.reg[r].t*=.7;if(fa('sun')&&S.F.sun.guest&&S.F.sun.host==='yuanshu')rehost(S.F.sun,'yuanshu');S.F.yuanshu.aggr=.2},b(){}});
ev({id:'kahi',y0:198,y1:199,t:'白門楼',q:'下邳の呂布は落ちるか',A:'呂布、水攻めの下邳で捕らわれ、白門楼で斬られる',B:'下邳は落ちず、曹操は兵を引く',p:.68,
 cond:()=>fa('lubu')&&!S.F.lubu.guest&&isLead('呂布','lubu')&&fa('cao')&&facAdj('cao','lubu'),
 g:[{t:'陳宮の策を呂布に聞かせる',c:20,d:-.25},{t:'泗水と沂水を城に流しこむ',c:10,d:.1}],
 a(){if(inF('張遼','lubu'))join('張遼','cao');kill('陳宮','曹操の誘いを断り、斬られる');kill('高順','斬られる');for(const r of regs('lubu')){S.reg[r].o='cao';S.flash[r]=S.turn;S.reg[r].t*=.6}S.F.lubu.alive=false;cleanup('lubu');kill('呂布','白門楼で斬られる')},
 b(){for(const r of regs('cao'))if(RG[r].a.some(m=>S.reg[m].o==='lubu'))S.reg[r].t=Math.max(1,S.reg[r].t-3)}});
ev({id:'sonsaku',y0:200,y1:200,t:'丹徒',q:'孫策は刺客の矢を逃れられるか',A:'孫策、狩りの最中に許貢の食客に襲われ、その傷で世を去る',B:'孫策、刺客を退け、曹操の留守の許を狙う',p:.55,X:'孫策は狩りに出ず、何ごとも起こらない',
 cond:()=>isLead('孫策','sun')&&!S.F.sun.guest,
 g:[{t:'狩りに出ぬよう夢で告げる',c:20,av:.5},{t:'孫策の馬を速くして供から離す',c:10,d:.1},{t:'程普をそばにつける',c:10,d:-.15}],
 a(){kill('孫策','刺客の傷がもとで世を去る')},b(){S.F.sun.flags.north=1}});
ev({id:'kanto1',y0:200,y1:201,s:1,t:'官渡',q:'許攸は曹操に寝返るか',A:'許攸、曹操の陣に走り、烏巣の兵糧のありかを告げる',B:'許攸は袁紹のもとにとどまる',p:.55,
 cond:()=>isLead('袁紹','ys')&&fa('cao')&&!S.F.cao.guest&&!S.F.ys.guest&&facAdj('ys','cao')&&inF('許攸','ys'),
 g:[{t:'袁紹に許攸の言葉を聞かせる',c:20,d:-.25},{t:'審配に許攸の家族を捕らえさせる',c:10,d:.12}],
 a(){S.flags.ukasu=1;S.C['許攸'].f='cao';S.pend.push('kanto2')},b(){S.flags.ukasu=0;S.pend.push('kanto2')}});
ev({id:'kanto2',y0:200,y1:202,s:2,t:'官渡',q:'官渡の決着',A:'曹操、烏巣を焼き、袁紹の大軍を打ち破る',B:'袁紹、数にまかせて曹操を押しつぶす',p:()=>S.flags.ukasu===1?.85:S.flags.ukasu===0?.33:.5,
 cond:()=>isLead('袁紹','ys')&&fa('cao')&&!S.F.cao.guest&&!S.F.ys.guest&&facAdj('ys','cao'),
 g:[{t:'烏巣に風を吹かせる',c:20,d:.15},{t:'曹操の陣に疫病を',c:20,d:-.2},{t:'田豊の策を袁紹に聞かせる',c:20,d:-.15}],
 a(){for(const r of regs('ys'))S.reg[r].t*=.45;kill('顔良','白馬で討たれる');kill('文醜','延津で討たれる');kill('沮授','捕らわれ、逃げようとして斬られる');kill('田豊','獄中で斬られる');if(inF('張郃','ys'))join('張郃','cao');const r=regs('cao')[0];if(r)S.reg[r].t+=3},
 b(){for(const r of regs('cao'))S.reg[r].t*=.55;if(own('兗州','cao'))give('兗州','ys',6);else{const r=regs('cao').find(r=>adjF('ys',r));if(r)give(r,'ys',6)}if(fa('cao')&&R()<.35)kill(S.F.cao.lead,'官渡の敗走中に討たれる')}});
ev({id:'enke',y0:202,y1:207,t:'袁家',q:'袁紹の子らは手を結べるか',A:'袁譚と袁尚、跡目をめぐって兄弟で争う',B:'兄弟は手を結び、父の地を守る',p:.75,
 cond:()=>fa('ys')&&!S.F.ys.guest&&['袁尚','袁譚'].includes(lead('ys'))&&inF('袁尚','ys')&&inF('袁譚','ys')&&regs('ys').length>=2,
 g:[{t:'審配の讒言を止める',c:15,d:-.2},{t:'郭図に兄をあおらせる',c:10,d:.1}],
 a(){const other=lead('ys')==='袁尚'?'袁譚':'袁尚';const rs=regs('ys').filter(r=>r!==S.F.ys.cap);const r=rs.includes('青州')?'青州':rs[rs.length-1];S.F.ys.heirs=S.F.ys.heirs.filter(x=>x!==other);mkFac('yt',{lead:other,col:'#b8902a'});S.C[other].f='yt';give(r,'yt',S.reg[r].t)},
 b(){for(const r of regs('ys'))S.reg[r].t+=1}});
ev({id:'sanko',y0:206,y1:209,t:'三顧',q:'諸葛亮は劉備に仕えるか',A:'劉備、三度たずねて隆中の諸葛亮を迎える',B:'諸葛亮、隆中の庵を出ない',p:.75,
 cond:()=>{const c=S.C['諸葛亮'];const L=fa('liu');return c.alive&&c.wait&&!c.joined&&L&&isLead('劉備','liu')&&(L.guest?JING.includes(L.at)||JING.some(j=>RG[j].a.includes(L.at)):regs('liu').some(r=>JING.includes(r)||JING.some(j=>RG[j].a.includes(r))))},
 g:[{t:'徐庶に推挙させる',c:10,d:.1},{t:'雪の日にたどり着かせる',c:10,d:.08},{t:'張飛にしびれを切らさせる',c:10,d:-.15}],
 a(){S.C['諸葛亮'].wait=false;join('諸葛亮','liu',true);S.F.liu.aggr+=.05},b(){const c=S.C['諸葛亮'];c.wait=false;c.debut=S.y+2}});
ev({id:'keishu',y0:207,y1:211,t:'荊州',q:'劉表の死後、荊州は戦うか',A:'劉琮、戦わずして曹操に降る',B:'蔡瑁らが抗戦を決め、荊州は門を閉ざす',p:.7,
 cond:()=>fa('liubiao')&&lead('liubiao')==='劉琮'&&!S.F.liubiao.guest&&fa('cao')&&!S.F.cao.guest&&regs('liubiao').some(r=>JING.includes(r)&&adjF('cao',r)),
 g:[{t:'劉琮に父の遺志を思い出させる',c:15,d:-.2},{t:'蔡瑁に降伏を説かせる',c:10,d:.1}],
 a(){const here=fa('liu')&&S.F.liu.guest&&S.F.liu.host==='liubiao';['黄忠','魏延'].forEach(n=>{if(inF(n,'liubiao'))S.C[n].f=null});surrender('liubiao','cao');if(here){S.F.liu.host=null;S.pend.push('chouhan')}},
 b(){for(const r of regs('liubiao'))S.reg[r].t+=2}});
ev({id:'chouhan',push:1,t:'長坂',q:'長坂で、劉備は逃げきれるか',A:'趙雲は阿斗を抱いて敵中を駆け、劉備は江夏へ逃れる',B:'劉備、長坂で曹操の騎兵に追いつかれる',p:.75,
 cond:()=>fa('liu')&&isLead('劉備','liu')&&S.F.liu.guest,
 g:[{t:'張飛に長坂橋を守らせる',c:15,d:.1},{t:'趙雲の槍に力を',c:10,d:.08},{t:'虎豹騎を速める',c:15,d:-.15}],
 a(){const L=S.F.liu;L.tr=Math.max(1,L.tr*.6);if(fa('sun')&&!S.F.sun.guest){L.host='sun';L.at=regs('sun').find(r=>RG[r].a.includes('荊北'))||regs('sun')[0]}else rehost(L,'cao')},
 b(){kill('劉備','長坂で討たれる');if(R()<.5)kill('劉禅','長坂の乱戦で行方知れずとなる')}});
ev({id:'sonryu',y0:208,y1:210,t:'柴桑',q:'孫氏は曹操と戦うか',A:()=>`魯粛と周瑜の言に、${lead('sun')}は机を斬って戦いを決める`,B:'張昭らの言に従い、孫氏は曹操に降る',p:()=>(inF('周瑜','sun')||inF('魯粛','sun'))?.72:.45,
 cond:()=>fa('cao')&&!S.F.cao.guest&&JING.some(j=>own(j,'cao')&&adjF('sun',j))&&fa('sun')&&!S.F.sun.guest&&!S.done.sekiheki,
 g:[{t:'周瑜を鄱陽から呼び戻す',c:10,d:.1},{t:'諸葛亮を柴桑へ送る',c:10,d:.08},{t:'曹操の大軍を大きく見せる',c:15,d:-.15}],
 a(){if(fa('liu'))S.ally.push(['sun','liu',S.y+8]);S.pend.push('sekiheki')},
 b(){const L=fa('liu');surrender('sun','cao');if(L&&L.guest)rehost(L,'cao')}});
ev({id:'sekiheki',push:1,t:'赤壁',q:'東南の風は吹くか',A:'黄蓋の火船が、曹操の大船団を焼きつくす',B:'風は吹かず、曹操の大軍が長江を渡る',p:()=>clamp(.55+(inF('周瑜','sun')?0:-.12)+(inF('黄蓋','sun')?0:-.1)+(inF('諸葛亮','liu')?.04:0),.1,.9),
 cond:()=>fa('cao')&&fa('sun')&&!S.F.sun.guest,
 g:[{t:'東南の風を呼ぶ',c:25,d:.2},{t:'曹操の陣に疫病を広める',c:15,d:.1},{t:'程昱に火計を見抜かせる',c:20,d:-.2}],
 a(){for(const j of JING)if(own(j,'cao'))S.reg[j].t*=.3;for(const r of regs('cao'))if(r!=='荊北')S.reg[r].t*=.85;
   const L=fa('liu');if(L&&own('荊南','cao'))give('荊南','liu',3);else if(L&&L.guest)L.tr+=2;
   if(own('荊北','cao')&&R()<.6){give('荊北','sun',4);log('周瑜が江陵を落とす')}S.flags.sekiheki=1},
 b(){if(own('揚州','sun'))give('揚州','cao',5);else if(own('江東','sun')&&R()<.5)give('江東','cao',5);for(const r of regs('sun'))S.reg[r].t*=.6;if(R()<.4)kill('周瑜','赤壁で討たれる');const L=fa('liu');if(L&&L.guest)L.tr=Math.max(.5,L.tr*.5)}});
ev({id:'nyushoku',y0:211,y1:214,t:'入蜀',q:'劉璋は劉備を蜀に招くか',A:'劉璋、法正のすすめで劉備を蜀に招く',B:'劉璋、黄権の諫めに従い門を閉ざす',p:.65,
 cond:()=>isLead('劉備','liu')&&!S.F.liu.guest&&fa('liuyan')&&lead('liuyan')==='劉璋'&&adjF('liu','益州')&&own('益州','liuyan'),
 g:[{t:'張松に地図を届けさせる',c:10,d:.1},{t:'黄権の諫めを強める',c:15,d:-.2}],
 a(){if(inF('法正','liuyan'))join('法正','liu');if(inF('龐統','liu'))S.pend.push('rakuho');else{kill('張任','雒城で捕らわれ斬られる');surrender('liuyan','liu')}},b(){}});
ev({id:'rakuho',push:1,t:'落鳳坡',q:'龐統は落鳳坡を越えられるか',A:'龐統、落鳳坡で流れ矢に倒れる。劉備はそれでも成都を囲む',B:'龐統は張任の伏兵を見抜き、雒城を落とす',p:.5,
 cond:()=>inF('龐統','liu')&&fa('liuyan'),
 g:[{t:'龐統に白馬を降りさせる',c:15,d:-.2},{t:'張任の弓兵を増やす',c:10,d:.1}],
 a(){kill('龐統','落鳳坡で討たれる');kill('張任','雒城で捕らわれ斬られる');surrender('liuyan','liu')},
 b(){kill('張任','雒城で捕らわれ斬られる');surrender('liuyan','liu');S.reg['益州'].t+=2}});
ev({id:'choro',y0:213,y1:216,t:'陽平関',q:'張魯は降るか',A:'張魯、陽平関を破られて曹操に降る',B:'陽平関は落ちず、曹操は兵を引く',p:.7,
 cond:()=>isLead('張魯','zhanglu')&&fa('cao')&&!S.F.cao.guest&&adjF('cao','漢中'),
 g:[{t:'夜に鹿の群れを陣に走らせる',c:10,d:.1},{t:'張衛に関を固く守らせる',c:15,d:-.2}],
 a(){surrender('zhanglu','cao')},b(){for(const r of regs('cao'))if(RG[r].a.includes('漢中'))S.reg[r].t=Math.max(1,S.reg[r].t-2)}});
ev({id:'gappi',y0:214,y1:216,t:'合肥',q:'張遼の八百騎から、孫権は逃れられるか',A:'張遼の八百騎、孫権を追いつめるも逃す',B:'孫権、逍遥津で討たれる',p:.85,
 cond:()=>isLead('孫権','sun')&&inF('張遼','cao')&&own('揚州','cao')&&adjF('sun','揚州'),
 g:[{t:'孫権の馬に橋を跳ばせる',c:10,d:.08},{t:'張遼の騎兵を増やす',c:15,d:-.12}],
 a(){for(const r of regs('sun'))if(RG[r].a.includes('揚州'))S.reg[r].t=Math.max(1,S.reg[r].t-2)},b(){kill('孫権','逍遥津で討たれる')}});
ev({id:'teigun',y0:217,y1:219,t:'定軍山',q:'漢中はだれのものに',A:'黄忠、定軍山で夏侯淵を斬り、漢中は劉備のものに',B:'夏侯淵、定軍山を守りぬく',p:()=>clamp(.55+(inF('黄忠','liu')?.05:-.1)+(inF('法正','liu')?.05:0),.2,.9),
 cond:()=>isLead('劉備','liu')&&own('益州','liu')&&own('漢中','cao')&&inF('夏侯淵','cao'),
 g:[{t:'法正に攻めどきを告げさせる',c:10,d:.1},{t:'夏侯淵に前へ出させない',c:15,d:-.2}],
 a(){kill('夏侯淵','定軍山で討たれる');give('漢中','liu',4);log('劉備、漢中王を名乗る')},b(){S.reg['益州'].t=Math.max(1,S.reg['益州'].t-3)}});
ev({id:'hanjo',y0:219,y1:220,t:'樊城',q:'関羽の背後を、呂蒙は突くか',A:'呂蒙は白い衣で長江を渡り、関羽は麦城で捕らわれる',B:'関羽は背後を固め、樊城を落として中原をふるわせる',p:.65,
 cond:()=>inF('関羽','liu')&&fa('sun')&&!S.F.sun.guest&&inF('呂蒙','sun')&&regs('liu').some(r=>JING.includes(r)&&adjF('sun',r)),
 g:[{t:'関羽に背後を振り向かせる',c:25,d:-.25},{t:'呂蒙の病を重くする',c:15,d:-.12},{t:'糜芳と士仁に城を開かせる',c:10,d:.1}],
 a(){for(const r of regs('liu'))if(JING.includes(r))give(r,'sun',S.reg[r].t*.7);S.ally=S.ally.filter(p=>!(p.includes('sun')&&p.includes('liu')));kill('関羽','麦城で捕らわれ斬られる');if(fa('liu'))S.F.liu.flags.revenge=1},
 b(){if(own('荊北','cao')){give('荊北','liu',5);log('関羽の名は中原をふるわせ、曹操は都を移すことまで考える')}else{for(const r of regs('liu'))if(JING.includes(r))S.reg[r].t+=3}S.flags.kanu=1}});
ev({id:'chouhi',y0:220,y1:222,t:'閬中',q:'張飛は部下に討たれるか',A:'張飛、出陣の前夜に部下に寝首をかかれる',B:'張飛は酒を断ち、部下をいたわる',p:.5,
 cond:()=>inF('張飛','liu')&&fa('liu').flags.revenge,
 g:[{t:'張飛の酒を絶たせる',c:15,d:-.25}],
 a(){kill('張飛','部下の范彊・張達に討たれる')},b(){}});
ev({id:'iryo',y0:221,y1:223,t:'夷陵',q:'劉備の復讐は成るか',A:'陸遜の火攻めに、七百里の陣が燃えあがる',B:'劉備、荊州を取り戻す',p:()=>inF('陸遜','sun')?.62:.38,
 cond:()=>fa('liu')&&S.F.liu.flags.revenge&&isLead('劉備','liu')&&fa('sun')&&regs('sun').some(r=>adjF('liu',r)),
 g:[{t:'劉備に陣を山から出させない',c:20,d:-.2},{t:'陸遜を都督に推す',c:10,d:.1},{t:'夏の暑さを強める',c:10,d:.08}],
 a(){for(const r of regs('liu'))S.reg[r].t*=.45;const c=S.C['劉備'];c.death=Math.max(c.hd,Math.min(c.death,S.y+1));S.F.liu.flags.revenge=0;log('劉備は白帝城へ退く')},
 b(){for(const r of regs('sun'))if(JING.includes(r)&&adjF('liu',r))give(r,'liu',4);if(inF('陸遜','sun')&&R()<.3)kill('陸遜','夷陵で討たれる');S.F.liu.flags.revenge=0}});
ev({id:'gaitei',y0:227,y1:230,t:'街亭',q:'街亭を守れるか',A:'馬謖は山の上に陣をしき、街亭を失う',B:'街亭は守られ、涼州が蜀に帰する',p:.6,
 cond:()=>fa('liu')&&!S.F.liu.guest&&lead('liu')!=='劉備'&&inF('諸葛亮','liu')&&inF('馬謖','liu')&&(adjF('liu','雍州')||adjF('liu','涼州'))&&!own('涼州','liu'),
 g:[{t:'馬謖に王平の言葉を聞かせる',c:20,d:-.25},{t:'張郃を急がせる',c:10,d:.1}],
 a(){kill('馬謖','軍令により斬られる');if(al('姜維')&&S.C['姜維'].f!=='liu')join('姜維','liu')},
 b(){if(S.reg['涼州'].o)give('涼州','liu',4);if(al('姜維')&&S.C['姜維'].f!=='liu')join('姜維','liu')}});
ev({id:'gojo',push:1,t:'五丈原',q:'五丈原の祈り。命の灯は消えずにすむか',A:'魏延が灯を倒し、諸葛亮は五丈原の陣中に没する',B:'祈りは天に届き、諸葛亮の命の灯は燃えつづける',p:.72,
 cond:()=>inF('諸葛亮','liu'),
 g:[{t:'七日の灯を風から守る',c:25,d:-.25},{t:'魏延を陣の外に置く',c:15,d:-.15}],
 a(){kill('諸葛亮','五丈原の陣中に没す')},b(){const c=S.C['諸葛亮'];c.death=S.y+3+Math.floor(R()*6)}});

ev({id:'kaikyo',y0:191,y1:192,t:'界橋',q:'白馬義従は袁紹を破るか',A:'麴義の弩兵が、公孫瓚の白馬義従を打ち破る',B:'公孫瓚の白馬義従が、袁紹の陣を踏みにじる',p:.65,
 cond:()=>isLead('袁紹','ys')&&!S.F.ys.guest&&fa('gongsun')&&facAdj('ys','gongsun'),
 g:[{t:'麴義の弩に力を',c:10,d:.1},{t:'白馬の脚を速める',c:10,d:-.12}],
 a(){for(const r of regs('gongsun'))S.reg[r].t*=.6},b(){for(const r of regs('ys'))S.reg[r].t*=.6;for(const r of regs('gongsun'))S.reg[r].t+=2}});
ev({id:'kanchu',y0:197,y1:200,t:'関中',q:'長安の李傕は討たれるか',A:'曹操の命を受けた関中の将たちが李傕を討ち、長安は曹操に従う',B:'李傕はなお長安に立てこもる',p:.72,
 cond:()=>fa('dong')&&!isLead('董卓','dong')&&!S.F.dong.guest&&fa('cao')&&!S.F.cao.guest&&S.emp.h==='cao'&&regs('dong').some(r=>adjF('cao',r)||r==='雍州'),
 g:[{t:'段煨に李傕を裏切らせる',c:10,d:.1},{t:'賈詡に李傕を守る策を',c:15,d:-.2}],
 a(){const L=lead('dong');for(const r of regs('dong'))give(r,'cao',S.reg[r].t*.7);kill(L,'一族とともに討たれる')},b(){for(const r of regs('dong'))S.reg[r].t+=1}});
ev({id:'ekikei',y0:198,y1:199,t:'易京',q:'易京の楼は落ちるか',A:'袁紹は易京の楼を地下から崩し、公孫瓚は自ら火を放つ',B:'易京の楼は落ちず、袁紹は兵を引く',p:.75,
 cond:()=>isLead('袁紹','ys')&&!S.F.ys.guest&&fa('gongsun')&&facAdj('ys','gongsun'),
 g:[{t:'黒山賊の援軍を遅らせる',c:10,d:.1},{t:'楼の土台を固める',c:15,d:-.2}],
 a(){const L=lead('gongsun');for(const r of regs('gongsun'))give(r,'ys',S.reg[r].t*.6);kill(L,'易京で自ら火を放つ')},b(){for(const r of regs('ys'))S.reg[r].t=Math.max(1,S.reg[r].t-2)}});
ev({id:'jushun',y0:199,y1:202,t:'寿春',q:'袁術の国は崩れるか',A:'袁術の国は崩れ、残る地は近くの群雄にのみこまれる',B:'袁術の残党が寿春を守りぬく',p:.72,
 cond:()=>fa('yuanshu')&&!S.F.yuanshu.guest&&S.y>=199&&fa('cao')&&!S.F.cao.guest&&facAdj('cao','yuanshu'),
 g:[{t:'寿春に飢饉を',c:10,d:.1},{t:'寿春の倉を満たす',c:10,d:-.15}],
 a(){for(const r of regs('yuanshu')){const to=fa('sun')&&!S.F.sun.guest&&adjF('sun',r)&&R()<.45?'sun':'cao';give(r,to,S.reg[r].t*.6)}if(al('袁術'))kill('袁術','血を吐いて世を去る')},b(){for(const r of regs('yuanshu'))S.reg[r].t+=2}});
ev({id:'kahoku',y0:203,y1:207,t:'鄴',q:'河北は曹操のものになるか',A:'曹操、鄴を水攻めで落とし、河北を平らげる',B:'袁家の残党が鄴を守りぬく',p:.75,
 cond:()=>S.done.kanto2==='A'&&fa('cao')&&!S.F.cao.guest&&((fa('ys')&&!S.F.ys.guest&&facAdj('cao','ys'))||(fa('yt')&&facAdj('cao','yt'))),
 g:[{t:'漳水の流れを鄴に向ける',c:10,d:.1},{t:'審配の守りを固める',c:15,d:-.2}],
 a(){for(const f of['yt','ys'])if(fa(f)&&!S.F[f].guest)for(const r of regs(f))give(r,'cao',S.reg[r].t*.6);kill('審配','鄴で斬られる');kill('袁譚','南皮で討たれる');if(al('袁尚')&&fa('gsd')){S.C['袁尚'].f='gsd';log('袁尚は遼東の公孫氏のもとへ逃れる')}},
 b(){for(const f of['yt','ys'])if(fa(f))for(const r of regs(f))S.reg[r].t+=2}});
ev({id:'ryoto',y0:205,y1:209,t:'遼東',q:'公孫氏は袁尚をどうするか',A:'公孫康、袁尚の首を曹操に送る',B:'公孫康は袁尚をかくまい、曹操と対する',p:.7,
 cond:()=>inF('袁尚','gsd')&&fa('cao'),
 g:[{t:'曹操に兵を引かせる',c:10,d:.1},{t:'公孫康に袁尚を哀れませる',c:10,d:-.2}],
 a(){kill('袁尚','遼東で斬られる')},b(){S.F.gsd.heirs.push('袁尚')}});
ev({id:'shishou',y0:209,y1:212,t:'交州',q:'南の士燮は孫氏に従うか',A:'士燮、孫氏に従い、交州は孫氏のものに',B:'士燮は南の地を固く守る',p:.7,
 cond:()=>isLead('士燮','shixie')&&fa('sun')&&!S.F.sun.guest&&adjF('sun','交州'),
 g:[{t:'歩騭を交州へ送る',c:10,d:.1}],
 a(){surrender('shixie','sun')},b(){S.reg['交州'].t+=1}});
ev({id:'tokan',y0:210,y1:212,t:'潼関',q:'曹操は馬超の槍から逃れられるか',A:'曹操は渭水で追いつめられるが逃れ、離間の計で西涼を平らげる',B:'馬超の槍が、渭水のほとりで曹操に届く',p:.78,
 cond:()=>fa('mateng')&&!S.F.mateng.guest&&isLead('曹操','cao')&&adjF('cao','涼州')&&own('涼州','mateng'),
 g:[{t:'許褚に船を守らせる',c:15,d:.1},{t:'韓遂に馬超を疑わせる',c:10,d:.06},{t:'馬超の馬を速める',c:15,d:-.15}],
 a(){if(al('馬超'))S.C['馬超'].f=null;give('涼州','cao',S.reg['涼州'].t*.6);kill('馬騰','鄴で一族とともに斬られる');log('馬超は西の果てへ逃れる')},
 b(){kill('曹操','渭水で馬超に討たれる');const r=regs('cao').find(r=>RG[r].a.includes('涼州'));if(r)give(r,'mateng',6)}});

const PEOPLE={徐庶:[65,90,72],張昭:[20,88,60],張紘:[20,85,55],虞翻:[30,85,50],鄧芝:[55,80,70],李厳:[70,75,78],楊修:[20,88,40],満寵:[60,82,80],臧覇:[82,50,75],文聘:[82,60,80],李典:[78,70,78],鍾繇:[30,85,60],陳羣:[20,88,60],孟達:[72,70,72],劉巴:[20,88,50],闞沢:[30,82,50],凌統:[88,55,78],朱桓:[82,65,82],徐盛:[85,65,82],歩騭:[40,80,70],陳到:[85,50,75],霍峻:[75,60,78],厳顔:[85,60,78],張嶷:[82,65,80],郝昭:[78,70,85],郭淮:[75,75,85],陳登:[60,85,75],田疇:[50,80,60],龐徳:[92,50,78],文鴦:[93,40,70]};
const REBELS=['張燕','管亥','于毒','白繞','眭固','楊鳳','郭大','李大目','厳白虎','祖郎'];
const TRIBE={幽州:'烏桓',涼州:'羌',并州:'匈奴',江東:'山越',益州:'南蛮',交州:'南蛮',遼東:'高句麗'};
function person(n,f,st,loy){if(S.C[n])return null;const born=S.y-24-Math.floor(R()*14);const c={n,pref:[f],born,hd:born+58+Math.floor(R()*16),v:0,debut:S.y,war:st[0],int:st[1],lead:st[2],home:f&&regs(f)[0]||'司隷',fl:[],alive:true,f,joined:true,loy:loy||70,wait:false};c.death=c.hd;S.C[c.n]=c;return c}
const LF=()=>landed().filter(F=>F.lead&&al(F.lead));
const gensOf=(f,fn)=>Object.values(S.C).filter(c=>c.alive&&c.f===f&&c.n!==S.F[f].lead&&age(c)>=16&&!c.fl.includes('emp')&&!c.pl&&(!fn||fn(c)));
function hostilePair(){const L=shuffle(LF());for(const a of L)for(const b of shuffle(L))if(a!==b&&facAdj(a.id,b.id)&&!isAlly(a.id,b.id))return[a,b];return null}
const IB=[
 {id:'ishi',t:()=>'名医',cond(){const c=shuffle(LF().map(F=>S.C[F.lead])).find(c=>c.death<=S.y+1&&age(c)>=45&&!c.pl);return c&&{c}},q:x=>`病の床にある${x.c.n}のもとへ、旅の名医があらわれる`,A:x=>`名医の手当てで、${x.c.n}は床をはなれる`,B:()=>'薬は効かず、名医は去っていく',la:()=>'治る',lb:()=>'治らない',p:()=>.5,a:x=>{x.c.death+=3+Math.floor(R()*8)},b:()=>{}},
 {id:'shikaku',t:()=>'刺客',cond(){const h=hostilePair();return h&&!isPL(h[1].lead)&&{F:h[0],T:h[1].lead}},q:x=>`${fname(x.F.id)}の放った刺客が、${x.T}の寝所にしのびこむ`,A:x=>`${x.T}は気づき、刺客は捕らえられる`,B:x=>`${x.T}、刺客の刃に倒れる`,la:()=>'しくじる',lb:()=>'討つ',p:()=>.78,a:()=>{},b:x=>kill(x.T,'刺客に討たれる')},
 {id:'muhon',t:()=>'謀反',cond(){for(const F of shuffle(LF())){if(regs(F.id).length<3||isPL(F.lead))continue;const g=gensOf(F.id,c=>c.loy<85&&c.lead+c.int>=140&&!F.heirs.includes(c.n));if(g.length)return{F,g:pick(g),L:F.lead}}return null},q:x=>`${x.g.n}が、主の${x.L}に兵を向ける`,A:x=>`謀反はしずめられ、${x.g.n}は斬られる`,B:x=>`${x.g.n}が${x.L}を討ち、軍をうばう`,la:()=>'しずまる',lb:()=>'成る',p:()=>.62,
  a:x=>kill(x.g.n,'謀反がしずまり斬られる'),b:x=>{if(!inF(x.g.n,x.F.id)||!al(x.L))return;x.F.heirs=[x.g.n].concat(x.F.heirs);kill(x.L,'家臣の謀反で討たれる')}},
 {id:'konin',t:()=>'縁組み',cond(){const h=hostilePair();return h&&{A:h[0],B:h[1]}},q:x=>`${fname(x.A.id)}が${fname(x.B.id)}へ娘をとつがせ、手を結ぼうとする`,A:()=>'婚礼がととのい、両家は手を結ぶ',B:()=>'縁談はこわれ、かえって仲がこじれる',la:()=>'結ぶ',lb:()=>'こわれる',p:()=>.55,a:x=>{S.ally.push([x.A.id,x.B.id,S.y+6])},b:x=>{x.A.aggr+=.05}},
 {id:'inago',t:()=>'蝗',cond(){const r=pick(REGS.map(r=>r[0]).filter(r=>S.reg[r].o&&S.reg[r].t>=3));return r&&{r}},q:x=>`${x.r}の空が、蝗の大群で暗くなる`,A:()=>'倉の備えで、民は冬を越す',B:x=>`${x.r}は飢饉となり、兵の多くが散っていく`,la:()=>'しのぐ',lb:()=>'飢える',p:()=>.5,a:x=>{S.reg[x.r].t*=.9},b:x=>{S.reg[x.r].t*=.5}},
 {id:'ekibyo',t:()=>'疫病',cond(){const r=pick(REGS.map(r=>r[0]).filter(r=>S.reg[r].o&&S.reg[r].t>=6));return r&&{r}},q:x=>`${x.r}の軍中で、疫病がはやりはじめる`,A:()=>'疫病は冬とともにおさまる',B:x=>`疫病は${x.r}からとなりの州へも広がる`,la:()=>'おさまる',lb:()=>'広がる',p:()=>.55,a:x=>{S.reg[x.r].t*=.85},b:x=>{S.reg[x.r].t*=.6;for(const m of RG[x.r].a)S.reg[m].t*=.8}},
 {id:'tribe',t:x=>x.tr,cond(){const r=pick(Object.keys(TRIBE).filter(r=>S.reg[r].o&&fa(S.reg[r].o)));return r&&{r,tr:TRIBE[r],o:S.reg[r].o}},q:x=>`${x.tr}の大軍が、${x.r}に攻めこむ`,A:x=>`${fname(x.o)}は${x.tr}を退け、降った兵を加える`,B:x=>`${x.tr}が${x.r}を荒らしまわる`,la:()=>'退ける',lb:()=>'荒らされる',p:x=>clamp(.35+S.reg[x.r].t/30,.3,.8),a:x=>{S.reg[x.r].t+=1.5},b:x=>{S.reg[x.r].t*=.45}},
 {id:'ikki',t:()=>'一騎打ち',cond(){const h=hostilePair();if(!h)return null;const a=gensOf(h[0].id,c=>c.war>=88),b=gensOf(h[1].id,c=>c.war>=88);return a.length&&b.length&&{g1:pick(a),g2:pick(b)}},q:x=>`陣の前で、${x.g1.n}と${x.g2.n}が一騎打ちにのぞむ`,A:x=>`${x.g1.n}が${x.g2.n}を打ち負かす`,B:x=>`${x.g2.n}が${x.g1.n}を打ち負かす`,la:x=>x.g1.n,lb:x=>x.g2.n,p:x=>clamp(.5+(x.g1.war-x.g2.war)/25,.15,.85),
  a:x=>{if(R()<.4)kill(x.g2.n,`一騎打ちで${x.g1.n}に討たれる`);else log(`${x.g2.n}は傷を負って退く`)},b:x=>{if(R()<.4)kill(x.g1.n,`一騎打ちで${x.g2.n}に討たれる`);else log(`${x.g1.n}は傷を負って退く`)}},
 {id:'kenjin',t:()=>'賢人',cond(){const n=pick(Object.keys(PEOPLE).filter(n=>!S.C[n]));const L=LF();if(!n||L.length<2)return null;const F=pick(L);return{n,F,O:pick(L.filter(G=>G!==F))}},q:x=>`在野の${x.n}を、${x.F.lead}が三たびたずねて招く`,A:x=>`${x.n}は招きに応じ、${fname(x.F.id)}に仕える`,B:x=>`${x.n}は断り、${fname(x.O.id)}を選ぶ`,la:()=>'応じる',lb:()=>'断る',p:()=>.55,a:x=>person(x.n,x.F.id,PEOPLE[x.n]),b:x=>person(x.n,x.O.id,PEOPLE[x.n])},
 {id:'mitsu',t:()=>'密詔',cond(){const H=fa(S.emp.h);if(S.emp.dep||!H||H.guest||!al('献帝')||isPL(H.lead))return null;const g=gensOf(H.id,c=>c.loy<90&&c.lead>=60);return g.length&&{H,g:pick(g),L:H.lead}},q:x=>`献帝がひそかに${x.g.n}へ、${x.L}を討てとの密詔を下す`,A:x=>`計画は漏れ、${x.g.n}は一族とともに斬られる`,B:x=>`${x.g.n}が${x.L}を討ち、帝を奉じて立つ`,la:()=>'漏れる',lb:()=>'成る',p:()=>.7,
  a:x=>kill(x.g.n,'密詔の計画が漏れ、斬られる'),b:x=>{if(!inF(x.g.n,x.H.id)||!al(x.L))return;x.H.heirs=[x.g.n].concat(x.H.heirs);kill(x.L,'密詔を受けた家臣に討たれる');S.emp.recv=x.H.lead}},
 {id:'kouga',t:()=>'黄河',cond(){return['冀州','兗州','青州','司隷'].some(r=>S.reg[r].o)&&{}},q:()=>'長雨で、黄河の堤が切れかけている',A:()=>'堤は持ちこたえる',B:()=>'黄河があふれ、冀州・兗州・青州・司隷が水につかる',la:()=>'持つ',lb:()=>'切れる',p:()=>.55,a:()=>{},b:()=>{for(const r of['冀州','兗州','青州','司隷'])S.reg[r].t*=.7}},
 {id:'kofuku',t:()=>'降伏',cond(){for(const W of shuffle(LF())){if(regs(W.id).length!==1||isPL(W.lead))continue;const B=LF().find(G=>G!==W&&facAdj(G.id,W.id)&&troops(G.id)>troops(W.id)*4&&!isAlly(G.id,W.id));if(B)return{W,B}}return null},q:x=>`${fname(x.B.id)}の使者が、${x.W.lead}に降るようすすめる`,A:x=>`${x.W.lead}は国をあげて${fname(x.B.id)}に降る`,B:x=>`${x.W.lead}は使者を斬り、戦う道を選ぶ`,la:()=>'降る',lb:()=>'戦う',p:()=>.45,a:x=>surrender(x.W.id,x.B.id),b:x=>{for(const r of regs(x.W.id))S.reg[r].t+=1.5}},
 {id:'atome',t:()=>'跡目',cond(){for(const F of shuffle(LF())){const L=S.C[F.lead];if(L.pl)continue;const hs=F.heirs.filter(h=>inF(h,F.id)&&age(S.C[h])>=16);if(age(L)>=58&&hs.length>=2&&regs(F.id).length>=3)return{F,h1:hs[0],h2:hs[1]}}return null},q:x=>`老いた${x.F.lead}の跡目をめぐり、${x.h1}と${x.h2}が争う`,A:x=>`${x.h1}が跡継ぎと定まり、家中はまとまる`,B:x=>`家中が割れ、${x.h2}が兵を挙げて自立する`,la:()=>'まとまる',lb:()=>'割れる',p:()=>.6,
  a:x=>{x.F.heirs=[x.h1].concat(x.F.heirs.filter(h=>h!==x.h1))},b:x=>{const rs=regs(x.F.id).filter(r=>r!==x.F.cap);if(!rs.length)return;const id='x'+(++S.nid);mkFac(id,{lead:x.h2,col:['#d98f5c','#9ac46a','#6fb0d6','#c9a0dc','#e07a7a','#b8b860'][S.nid%6]});x.F.heirs=x.F.heirs.filter(h=>h!==x.h2);S.C[x.h2].f=id;const r=pick(rs);give(r,id,S.reg[r].t)}},
 {id:'hoki',t:()=>'蜂起',cond(){for(const F of shuffle(LF())){const rs=regs(F.id).filter(r=>r!==F.cap);if(regs(F.id).length>=4&&rs.length){const n=REBELS.find(n=>!S.C[n]);if(n)return{F,r:pick(rs),n,who:pick(['黄巾の残党','豪族','山賊'])}}}return null},q:x=>`${x.r}で、${x.who}の${x.n}が民を集めて蜂起する`,A:x=>`${fname(x.F.id)}が乱をしずめる`,B:x=>`乱は広がり、${x.r}は${x.n}のものとなる`,la:()=>'しずまる',lb:()=>'広がる',p:()=>.62,
  a:x=>{S.reg[x.r].t*=.85},b:x=>{const c=person(x.n,null,[75+Math.floor(R()*12),40,68],50);if(!c)return;const id='x'+(++S.nid);mkFac(id,{lead:x.n,col:['#d98f5c','#9ac46a','#6fb0d6','#c9a0dc','#e07a7a','#b8b860'][S.nid%6]});c.f=id;give(x.r,id,Math.max(3,S.reg[x.r].t*.6))}},
 {id:'suisei',t:()=>'彗星',cond(){const F=pick(LF().filter(F=>regs(F.id).length>=3));return F&&{F}},q:x=>`${fname(x.F.id)}の空に、ほうき星があらわれる`,A:x=>`${x.F.lead}は「吉兆だ」と言いきり、兵の心をまとめる`,B:()=>'人の心がゆらぎ、将の一人が去っていく',la:()=>'吉兆',lb:()=>'凶兆',p:()=>.5,a:x=>{x.F.aggr+=.05},b:x=>{const g=gensOf(x.F.id,c=>c.loy<100);if(g.length){const c=pick(g);c.f=null;log(`${c.n}が${fname(x.F.id)}を去る`)}}},
];
async function fireIbun(ib,x){
  const la=ib.la(x),lb=ib.lb(x),p=clamp(ib.p(x),.05,.95);
  const e={t:ib.t(x),q:ib.q(x),g:[{t:`「${la}」へ天の力を`,c:10,d:.18},{t:`「${lb}」へ天の力を`,c:10,d:-.18}]};
  const info={e,p,A:ib.A(x),B:ib.B(x),la,lb,kind:'ibun',date:`${S.y}年 ${SEASON[S.s]}`};
  const r=await decideRoll(info,p,false);
  log(`【${e.t}】${info[r.res]}`,'ibun');if(r.god)log('天の意志により、この道が選ばれた','god');
  S.ibs.push(ib.id+r.res);if(r.res==='A')ib.a(x);else ib.b(x);
  await HOOK.result(info,r);
}
async function ibun(){
  if(S.y<190||R()>.11)return;
  const W={kouga:.35,inago:.55,ekibyo:.55,konin:.8,suisei:.7};
  for(const b of shuffle(IB)){if(S.ibcd[b.id]>S.y||R()>(W[b.id]||1))continue;const x=b.cond();if(x){S.ibcd[b.id]=S.y+4;await fireIbun(b,x);return}}
}
const SIDES={kokin:['han','kokin'],keiyo:['cao','dong'],kenzan:['liubiao','sun'],renkan:['lubu','dong'],seishu:['cao',null],bokuyo:['cao','lubu'],koto:['sun','liuyao'],hogei:['cao','ys'],shuhai:['lubu','liu'],enjo:['cao',null],kahi:['cao','lubu'],sonsaku:[null,'sun'],kanto1:['cao','ys'],kanto2:['cao','ys'],enke:[null,'ys'],sanko:['liu',null],keishu:['cao','liubiao'],chouhan:['liu','cao'],sonryu:['sun','cao'],sekiheki:['sun','cao'],nyushoku:['liu','liuyan'],rakuho:[null,'liu'],choro:['cao','zhanglu'],gappi:['sun','cao'],teigun:['liu','cao'],hanjo:['sun','liu'],chouhi:[null,'liu'],iryo:['sun','liu'],gaitei:['cao','liu'],kaikyo:['ys','gongsun'],kanchu:['cao','dong'],ekikei:['ys','gongsun'],jushun:['cao','yuanshu'],kahoku:['cao','ys'],tokan:['cao','mateng'],shishou:['sun','shixie'],tao:['liu',null],gojo:[null,'liu'],ryoto:[null,null],kashin:[null,'han'],gyokuji:['sun',null],enjutsu:['yuanshu',null],rikaku:[null,'dong']};EV.forEach(e=>e.sides=SIDES[e.id]||[null,null]);
const HIST_NOTE={};EV.forEach(e=>HIST_NOTE[e.id]=e.t);
function val(x){return typeof x==='function'?x():x}
function roll(p,gs){
  let pp=p,av=0;const eff=[];
  for(const g of gs){let e=.4+R()*.9;const back=R()<.12;if(back)e=-.5;eff.push({t:g.t,e,back});if(g.av!=null)av=1-(1-av)*(1-Math.max(0,g.av*e));else pp+=g.d*e}
  pp=clamp(pp,.03,.97);
  if(av>0&&R()<av)return{res:'X',pp,eff,r:null};
  const r=R();return{res:r<pp?'A':'B',pp,eff,r};
}
async function decideRoll(info,p,canSkip){
  info.canSkip=canSkip;const f=await HOOK.decide(info);
  if(f&&typeof f==='object'&&f.shift)p=clamp(p+f.shift,.03,.97);
  const r=roll(p,[]);if(r.res==='X')r.res='B';r.pp=p;return r;
}
async function fire(e){
  const p=clamp(val(e.p),.03,.97);
  const info={e,id:e.id,sides:e.sides,p,A:val(e.A),B:val(e.B),la:'史実',lb:'異説',kind:'hist',X:e.X||'この出来事は起こらなかった',date:`${S.y}年 ${SEASON[S.s]}`};
  const r=await decideRoll(info,p,true);
  S.done[e.id]=r.res;S.hist.push({y:S.y,s:S.s,id:e.id,t:e.t,res:r.res,x:info[r.res],q:e.q,god:r.god?1:0});
  log(`【${e.t}】${info[r.res]}`,r.res==='A'?'hist':'div');
  if(r.god)log('天の意志により、この道が選ばれた','god');
  if(r.res==='A')e.a();else if(r.res==='B')e.b();
  await HOOK.result(info,r);
}
async function events(){
  for(let guard=0;guard<14;guard++){
    let e=null;
    if(S.pend.length){const id=S.pend.shift();e=EVM[id];if(S.done[id]||!e.cond()){if(!S.done[id])S.done[id]='-';continue}}
    else{e=EV.find(x=>!x.push&&!S.done[x.id]&&S.y>=x.y0&&S.y<=x.y1&&!(S.y===x.y0&&x.s!=null&&S.s<x.s)&&x.cond());if(!e)break}
    await fire(e);if(S.end)return;
  }
  for(const x of EV)if(!x.push&&!S.done[x.id]&&S.y>x.y1)S.done[x.id]='-';
}
function landed(){return Object.values(S.F).filter(F=>F.alive&&!F.guest&&regs(F.id).length)}
function checkEnd(){
  const L=landed();
  if(L.length===1&&S.y>=190&&regs(L[0].id).length===18){finish(L[0].id);return}
  if(S.y===(S.endY||234)&&S.s===3)finish(null);
}
function shape(){
  const L=landed().map(F=>({id:F.id,n:regs(F.id).length})).sort((a,b)=>b.n-a.n);
  const big=L.filter(x=>x.n>=3);const top=L[0];
  if(top&&top.n===18)return{k:'天下統一',top};
  if(top&&top.n>=13)return{k:'統一目前',top};
  if(big.length<=2&&top&&top.n>=7)return{k:'南北の二強',top};
  if(big.length===3)return{k:'三国鼎立',top};
  return{k:'群雄割拠',top};
}
function finish(w){
  const sh=shape();const top=sh.top;
  const T=top?S.F[top.id]:null;
  const nm=T?fname(T.id):'—';
  const who=T?(T.dyn?`${T.dyn.n}（${T.lead}）`:`${T.lead}`):'—';
  const fp=fingerprint();
  S.end={y:S.y,s:S.s,shape:sh.k,win:nm,who,house:T&&T.lead?house(T.lead):'—',lead:T?T.lead:'',regions:top?top.n:0,fp};
  const txt=sh.k==='天下統一'?`${S.y}年、${who}が天下を統一する`:`${S.y}年の暮れ、天下は「${sh.k}」。最も大きいのは${who}（${top?top.n:0}州）`;
  log(txt,'dyn');
}
function fingerprint(){
  const s=EV.map(e=>S.done[e.id]||'-').join('')+'|'+(S.bigs||[]).join('')+'|'+S.ibs.join('')+'|'+REGS.map(([r])=>S.reg[r].o?house(lead(S.reg[r].o)||'?'):'0').join('');
  let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}
  return (h>>>0).toString(36).toUpperCase().padStart(7,'0');
}
async function turn(){
  if(S.end)return;
  if(S.y===190&&S.s===0)split();
  joins();
  deaths();
  await events();if(S.end)return;
  await ibun();if(S.end)return;
  for(const F of shuffle(Object.values(S.F).filter(F=>F.alive)))if(F.alive){if(F.guest)guestAI(F);else await landAI(F)}
  rebellion();growth();diplomacy();dynasties();
  if(S.y<190){if(!fa('kokin')){}}
  if(HOOK.after)await HOOK.after();
  checkEnd();if(S.end)return;
  S.turn++;S.s++;if(S.s>3){S.s=0;S.y++}
}

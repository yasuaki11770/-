const PW = 105, PH = 68, GW = 7.32, GY0 = PH / 2 - GW / 2, GY1 = PH / 2 + GW / 2, MATCH_T = 300;
const STAT_KEYS = ['k', 'sp', 'st', 'te', 'ph', 'ju', 'me'];
// 能力の内訳（カルチョビットAと同じ考え方）。表示の能力は内訳の平均
const SUBS = { te: ['kp', 'tr', 'tkl'], k: ['kpw', 'kac'] };
const SUB_OF = { kp: 'te', tr: 'te', tkl: 'te', kpw: 'k', kac: 'k' };
const SUB_NAME = { kp: 'キープ', tr: 'トラップ', tkl: 'タックル', kpw: 'キック力', kac: 'シュート精度' };
// ポジションごとの内訳の偏り（合計0：表示の能力値は変わらない）
function subProfile(pos) {
  if (pos === 'GK') return { kp: -6, tr: 8, tkl: -2, kpw: 6, kac: -6 };
  if (pos === 'CB') return { kp: -6, tr: -4, tkl: 10, kpw: 4, kac: -4 };
  if (['LB', 'RB', 'LWB', 'RWB'].includes(pos)) return { kp: -2, tr: -3, tkl: 5, kpw: 1, kac: -1 };
  if (pos === 'DM') return { kp: -4, tr: -2, tkl: 6, kpw: 2, kac: -2 };
  if (pos === 'CM') return { kp: 1, tr: 3, tkl: -4, kpw: 0, kac: 0 };
  if (pos === 'AM') return { kp: 4, tr: 5, tkl: -9, kpw: -3, kac: 3 };
  if (['LM', 'RM', 'LW', 'RW'].includes(pos)) return { kp: 6, tr: 2, tkl: -8, kpw: -2, kac: 2 };
  return { kp: 5, tr: 3, tkl: -8, kpw: -2, kac: 2 };   // CF
}
// ポジショニング値：出場したポジションほど慣れて上手くなる（カルチョビットの裏パラメータ）
const ADJ = { GK: [], CB: ['FB', 'DM'], FB: ['CB', 'WG'], DM: ['CB', 'CM'], CM: ['DM', 'AM'], AM: ['CM', 'CF', 'WG'], WG: ['FB', 'AM', 'CF'], CF: ['AM', 'WG'] };
function makePexp(d, rookie) {
  const g = POS_GRP(d.pos), own = rookie ? 40 : Math.min(90, 50 + ((d.age || 25) - 18) * 2.5); d.pexp = {};
  for (const x of Object.keys(POS_NEED)) d.pexp[x] = x === g ? own : ADJ[g].includes(x) ? Math.round(own * 0.45) : 10;
}
const pexpOf = (d, pos) => (d.pexp && d.pexp[POS_GRP(pos)]) ?? 50;
const aptOf = (d, pos) => 0.93 + 0.07 * pexpOf(d, pos) / 100;   // 不慣れなポジションでは最大7%力が落ちる
function syncParent(d) { const s = d.s; if (s.kp !== undefined) s.te = Math.round((s.kp + s.tr + s.tkl) / 3); if (s.kpw !== undefined) s.k = Math.round((s.kpw + s.kac) / 2); }
// 今の能力値はそのままに、ポジションと個人差から内訳を作る
function makeSub(d) {
  const pr = subProfile(d.pos), s = d.s;
  let x = 11; for (const ch of String(d.name)) x = (x * 131 + ch.charCodeAt(0)) >>> 0;
  const rn = () => { x = (x * 1103515245 + 12345) >>> 0; return ((x >>> 8) % 7) - 3; };
  for (const [par, keys] of Object.entries(SUBS)) {
    const base = s[par], vals = keys.map(k => base + pr[k] + rn());
    const fix = base * keys.length - vals.reduce((a, b) => a + b, 0);   // 平均がちょうど元の値になるように
    vals[vals.length - 1] += fix;
    keys.forEach((k, i) => { s[k] = clamp(Math.round(vals[i]), 20, 99); });
  }
  syncParent(d);
}
// 「テクニック」「キック」が伸びる時は、ポジションで使う内訳ほど伸びやすい
function pickSub(d, par) {
  const pr = subProfile(d.pos), keys = SUBS[par], w = keys.map(k => Math.max(0.4, 1 + pr[k] / 6)), tot = w.reduce((a, b) => a + b, 0);
  let r = Math.random() * tot; for (let i = 0; i < keys.length; i++) { r -= w[i]; if (r <= 0) return keys[i]; } return keys[0];
}
// ポジションに必要な能力（どのポジションもできるが、能力が合わないと力を出せない）
const POS_NEED = {
  GK: { ju: .3, me: .25, ph: .15, tr: .15, sp: .1, kpw: .05 },
  CB: { tkl: .25, ph: .25, ju: .2, me: .15, sp: .1, kpw: .05 },
  FB: { sp: .25, st: .2, tkl: .2, kac: .1, ph: .1, me: .1, tr: .05 },
  DM: { tkl: .25, st: .2, me: .15, ph: .15, tr: .15, kac: .1 },
  CM: { st: .2, tr: .2, kp: .15, kac: .15, me: .15, tkl: .1, sp: .05 },
  AM: { kp: .2, tr: .2, kac: .2, me: .15, sp: .1, kpw: .15 },
  WG: { sp: .3, kp: .2, kac: .2, st: .15, tr: .15 },
  CF: { kac: .25, kpw: .2, kp: .15, ph: .15, sp: .15, ju: .1 },
};
const POS_GRP = p => p === 'GK' ? 'GK' : p === 'CB' ? 'CB' : ['LB', 'RB', 'LWB', 'RWB'].includes(p) ? 'FB' : p === 'DM' ? 'DM' : p === 'CM' ? 'CM' : p === 'AM' ? 'AM' : ['LM', 'RM', 'LW', 'RW'].includes(p) ? 'WG' : 'CF';
const GRP_NAME = { GK: 'GK', CB: 'CB', FB: 'SB', DM: 'DM', CM: 'CM', AM: 'AM', WG: 'サイドハーフ・ウイング', CF: 'CF' };
function posFitVal(s, g) { const w = POS_NEED[g]; let v = 0; for (const k in w) v += (s[k] ?? s[SUB_OF[k]] ?? 50) * w[k]; return v; }
function posFit(d, pos) {
  const g = POS_GRP(pos || d.pos), v = posFitVal(d.s, g) + (pexpOf(d, pos || d.pos) - 60) / 12;   // 経験も適性に効く
  const isGK = POS_GRP(d.pos) === 'GK', fv = x => posFitVal(d.s, x) - (x === 'GK' && !isGK ? 4 : 0);
  const best = Math.max(...Object.keys(POS_NEED).map(fv));
  const gap = best - v, mark = gap <= 1.5 ? '◎' : gap <= 4 ? '○' : gap <= 8 ? '△' : '×';
  const w = POS_NEED[g], avg = STAT_KEYS.reduce((a, k) => a + d.s[k], 0) / 7;
  const weak = Object.keys(w).sort((a, b) => w[b] * (avg - (d.s[b] ?? 50)) - w[a] * (avg - (d.s[a] ?? 50)))[0];
  const fits = Object.keys(POS_NEED).filter(x => (x === 'GK') === isGK || (!isGK ? false : fv(x) >= best - 4)).filter(x => fv(x) >= best - 4).sort((a, b) => fv(b) - fv(a)).slice(0, 3);
  return { mark, gap, weak, fits };
}
// ボール物理の定数は Google Research Football（GameplayFootball, Apache-2.0）の ball.cpp に合わせた
const GRAV = 9.81, DRAG = 0.015, FRIC = 0.04, LFRIC = 1.6, BOUNCE = 0.62, LBOUNCE = 0.06, POST_R = 0.07 + 0.11, BAR_H = 2.44;
// 芝の摩擦 dv/dt = -(FRIC v^2 + LFRIC) で、距離Dを転がって速さvfになる初速
function rollSpeed(D, vf) { const k = 2 * FRIC; return Math.min(30, Math.sqrt(Math.max(0, ((FRIC * vf * vf + LFRIC) * dexp(k * D) - LFRIC) / FRIC))); }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// 乱数：試合ごとに種を持つ。同じ種・同じ選手・同じ声かけなら、いつどこで計算しても同じ試合になる。試合の外では、ふつうの乱数
let RG = null;   // いま計算している試合の乱数（{ s: 種 }）
const R = () => { if (!RG) return Math.random(); RG.s = RG.s + 0x6D2B79F5 | 0; let t = RG.s; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const newSeed = () => Math.random() * 4294967296 | 0;
const hyp = (x, y, z) => Math.sqrt(x * x + y * y + (z === undefined ? 0 : z * z));   // Math.hypot より何倍も速い
function gauss() { let u = 0, v = 0; while (!u) u = R(); while (!v) v = R(); return Math.sqrt(-2 * dlog(u)) * dcos(2 * Math.PI * v); }

// 並び順: GK, LB, CB, CB, RB, 中盤..., 前線...   [攻撃方向の深さ ax, 横位置 ay]
const FORMS = {
  '4-3-3':   [[.04,.5],[.22,.13],[.17,.38],[.17,.62],[.22,.87],[.45,.27],[.35,.5],[.45,.73],[.68,.15],[.74,.5],[.68,.85]],
  '4-2-3-1': [[.04,.5],[.22,.13],[.17,.38],[.17,.62],[.22,.87],[.37,.36],[.37,.64],[.6,.15],[.56,.5],[.6,.85],[.75,.5]],
  '4-4-2':   [[.04,.5],[.22,.13],[.17,.38],[.17,.62],[.22,.87],[.48,.14],[.42,.38],[.42,.62],[.48,.86],[.72,.38],[.72,.62]],
  '3-5-2':   [[.04,.5],[.18,.28],[.16,.5],[.18,.72],[.44,.1],[.46,.32],[.36,.5],[.46,.68],[.44,.9],[.72,.4],[.72,.6]],
};
const FPOS = {
  '4-3-3': ['GK', 'LB', 'CB', 'CB', 'RB', 'CM', 'DM', 'CM', 'LW', 'CF', 'RW'],
  '4-2-3-1': ['GK', 'LB', 'CB', 'CB', 'RB', 'DM', 'DM', 'LW', 'AM', 'RW', 'CF'],
  '4-4-2': ['GK', 'LB', 'CB', 'CB', 'RB', 'LM', 'CM', 'CM', 'RM', 'CF', 'CF'],
  '3-5-2': ['GK', 'CB', 'CB', 'CB', 'LWB', 'CM', 'DM', 'CM', 'RWB', 'CF', 'CF'],
};
// ポジションごとに重視する能力（総合値と、本職かどうかの判定に使う）
const ROLE_W = {
  FW: { k: .3, sp: .2, te: .15, ph: .15, ju: .1, me: .05, st: .05 },
  MF: { te: .3, st: .2, k: .15, me: .15, sp: .1, ph: .05, ju: .05 },
  DF: { ph: .25, ju: .2, sp: .15, me: .15, st: .15, te: .1 },
  GK: { ju: .3, me: .25, ph: .2, te: .15, sp: .1 },
};
function roleOverall(s, role) { const w = ROLE_W[role]; let v = 0; for (const k in w) v += s[k] * w[k]; return v; }
function bestRole(s) { let b = 'FW', bv = -1; for (const r of ['FW', 'MF', 'DF', 'GK']) { const v = roleOverall(s, r) - (r === 'GK' ? 6 : 0); if (v > bv) { bv = v; b = r; } } return b; }
// 本職でない位置では力が少し落ちる（最大12%）
function aptitude(s, role) { const best = Math.max(...['FW', 'MF', 'DF'].map(r => roleOverall(s, r)), roleOverall(s, 'GK') - 6); const cur = roleOverall(s, role); return clamp(1 - (best - cur) / 110, 0.88, 1) - (role === 'GK' && bestRole(s) !== 'GK' ? 0.06 : 0); }
function roleOf(pos) { return pos === 'GK' ? 'GK' : ['LB', 'CB', 'RB'].includes(pos) ? 'DF' : ['LW', 'RW', 'CF'].includes(pos) ? 'FW' : 'MF'; }
// 後半はサイドを入れ替える：L0(t) が真ならそのチームは +x 方向に攻める
let FLIP = false; const L0 = t => (t === 0) !== FLIP;
const toX = (t, ax) => L0(t) ? ax * PW : (1 - ax) * PW;
const toY = (t, ay) => L0(t) ? ay * PH : (1 - ay) * PH;
const attA = (t, x) => L0(t) ? x / PW : 1 - x / PW;
const goalX = t => L0(t) ? PW : 0;
const fat = p => 0.64 + 0.36 * p.energy / 100;   // 疲れると最大36%落ちる
let CHT = 0; const upOf = p => (p.boost || 0) + (p.cond || 0) * 3 + (p.cheer > CHT ? 7 : 0);   // 声援を受けている間は、力が少し上がる
const st = (p, k) => (p.s[k] + upOf(p) + (k === 'me' && p.lead ? 5 : 0))   // 調子：絶好調+6〜絶不調-6
  * fat(p) * (p.apt || 1);
function minute(m) {
  if (m.half === 1) return Math.min(45, Math.floor(m.t / MATCH_T * 90) + 1);
  return Math.min(90, 45 + Math.floor((m.t - (m.h2 || MATCH_T / 2)) / MATCH_T * 90) + 1);
}
// 表示用の時計（アディショナルタイムは 45+2' のように）
const half1 = m => m.half === 1 || m.h2 === undefined;   // 前半（終わりの笛から、後半のキックオフまでもふくむ）
function clockText(m) {
  const raw = half1(m) ? m.t / MATCH_T * 90 : 45 + (m.t - m.h2) / MATCH_T * 90;
  const cap = half1(m) ? 45 : 90;
  return raw >= cap ? `${cap}+${Math.floor(raw - cap) + 1}'` : `${Math.floor(raw) + 1}'`;
}
function log(m, type, team, text) { m.events.push({ min: minute(m), T: m.T, type, team, text }); }

// ===== 個人の役割：試合での動き方が変わり、その役割に必要な能力が育つ =====
const DUTIES = {
  striker: { n: 'ストライカー', g: 'FW', st: ['kac', 'me'], d: 'ゴール前で構え、チャンスがあれば迷わず打つ', act: { sh: 2, g: 1.3 } },
  post: { n: 'ポストプレー', g: 'FW', st: ['ph', 'kp'], d: '最前線でDFを背負ってボールを収め、味方に落とす', act: { post: 1 } },
  run: { n: '裏抜け', g: 'FW', st: ['sp', 'st'], d: '最終ラインの裏へ何度も走り込む', act: { run: 1.5 } },
  play: { n: '司令塔', g: 'MF', st: ['te', 'me'], d: '前を向いて縦パス・スルーパスを配る', act: { ps: 1.8, a: 1.3 } },
  drib: { n: 'ドリブラー', g: 'MF', st: ['kp', 'sp'], d: '1対1で積極的に仕掛けて突破する', act: { dr: 1.8 } },
  win: { n: 'ボール奪取', g: 'MF', st: ['tkl', 'ph'], d: '相手に激しく寄せてボールを奪う', act: { tk: 1.8 } },
  b2b: { n: 'ボックス・トゥ・ボックス', g: 'MF', st: ['st', 'ph'], d: '攻守両方のペナルティエリアまで走り続ける', act: { run: 1.2, tk: 1.3 } },
  stop: { n: 'ストッパー', g: 'DF', st: ['tkl', 'ju'], d: '相手FWに体を当て、空中戦で跳ね返す', act: { tk: 1.6, air: 1.6 } },
  build: { n: 'ビルドアップ', g: 'DF', st: ['tr', 'kpw'], d: '後ろから正確なパスで攻撃を組み立てる', act: { ps: 2 } },
  over: { n: 'オーバーラップ', g: 'DF', st: ['sp', 'st'], d: 'サイドを駆け上がって攻撃に加わる', act: { run: 1.5, a: 1.3 } },
  shot: { n: 'シュートストッパー', g: 'GK', st: ['ju', 'me'], d: 'ゴールライン近くで構え、反応で止める', act: { sv: 1.4 } },
  sweep: { n: 'スイーパーキーパー', g: 'GK', st: ['sp', 'tr'], d: '前に出て裏のボールを処理し、足元でつなぐ', act: { ps: 1.5 } },
};
function autoDuty(d) {
  const r = roleOf(d.pos), s = d.s;
  if (r === 'GK') return 'shot';
  if (r === 'FW') return s.ph >= s.sp + 4 ? 'post' : s.sp > s.k ? 'run' : 'striker';
  if (r === 'DF') return d.pos === 'CB' ? (s.te >= s.ph - 6 ? 'build' : 'stop') : 'over';
  if (d.pos === 'DM') return s.ph > s.te ? 'win' : 'play';
  return s.te >= s.sp + 6 ? 'play' : s.sp >= s.te - 2 ? 'drib' : 'b2b';
}
function dutyOf(d) { const du = DUTIES[d.duty]; return du && du.g === roleOf(d.pos) ? d.duty : autoDuty(d); }
// ===== チーム戦術 =====
const PLANS = {
  balance: { n: 'バランス', st: ['me'], d: '状況に応じて攻守を切り替える。' },
  possess: { n: 'ポゼッション', st: ['te', 'me'], d: '短いパスで三角形を作りながらつなぎ、相手を動かして崩す。遠目からは打たない。' },
  counter: { n: 'カウンター', st: ['sp', 'st'], d: '自陣で構えて奪ったら、一気に縦へ。前線の選手は裏を狙い続ける。' },
  press: { n: 'ハイプレス', st: ['st', 'ph'], d: '前線から2人がかりで追い込み、高い位置で奪う。走る量が増えて疲れやすい。' },
  wide: { n: 'サイド攻撃', st: ['sp', 'ju'], d: '幅を広く取り、サイドを突破してクロスを放り込む。' },
};
const PLAN_DEF = { koc: 'press', kag: 'possess', ehi: 'wide', tok: 'counter' };
const SIGNS = { attack1: '仕掛けろ！', possess: 'パスをつなげ！', counter: '裏を狙え！', wide: 'サイドから崩せ！', press: '前から行け！', balance: '落ち着いていこう' };
// 試合中の指示は数分間だけ効く。メンタルが高いチームほど指示を守る
const planOf = (m, ti) => (m.sign && m.sign[ti] && m.t < m.sign[ti].until) ? m.sign[ti].plan : (m.plan && m.plan[ti]) || 'balance';
function giveSign(m, ti, plan) {
  m.sign = m.sign || [null, null]; const me = m.side[ti].reduce((a, q) => a + q.s.me, 0) / 11;
  m.sign[ti] = { plan, until: m.t + MATCH_T * (6 + me / 20) / 90, at: m.t };
  log(m, 'sign', ti, `監督の指示：${SIGNS[plan]}`); m.fx.push({ t: 'sign', team: ti, plan });
}
function makeMatch(tA, tB, seed) {
  FLIP = false;   // 前の試合の後半の向きを、持ちこさない
  if (seed == null) seed = newSeed(); const g0 = RG, rg = RG = { s: seed | 0 };
  const m = { t: 0, score: [0, 0], events: [], goals: [], over: false, pause: 0, pending: null, half: 1, setPlay: null,
    shots: [0, 0], ont: [0, 0], poss: [0, 0], teams: [tA, tB], tactic: [0, 0], cpu: [true, true], players: [], side: [[], []], fx: [], mv: [], T: 0, seed, rg };
  [tA, tB].forEach((T, ti) => {
    const F = FORMS[T.form];
    T.players.forEach((pl, i) => {
      const p = { name: pl.name, ep: pl.ep, pos: pl.pos, role: roleOf(pl.pos), s: pl.s, team: ti, i, home: F[i], duty: dutyOf(pl),
        x: 0, y: 0, vx: 0, vy: 0, energy: 100, tcd: 0, dcd: 0, phase: R() * 6.28, dribT: null, cs: null, slideT: 0, downT: 0, sdx: 0, sdy: 0, num: i + 1 };
      p.mref = m; p.foot = footOf(pl); p.tech = Object.assign({}, techOf(pl)); p.fav = favOf(pl); p.koto = pl.koto; p.read = pl.read; p.age = pl.age; p.learned = pl.learned; p.traits = traitsOf(p); p.apt = aptOf(pl, pl.pos); p.num = pl.num || i + 1; p.cond = pl.cond || 0;   // ポジション適性はなし：誰でもどこでも同じ力
      m.players.push(p); m.side[ti].push(p);
    });
    const lead = m.side[ti].some(q => has(q, '統率'));
    for (const q of m.side[ti]) if (lead) q.lead = true;
  });
  m.bench = [(tA.bench || []).slice(), (tB.bench || []).slice()]; m.subs = [0, 0]; m.outs = [[], []];
  m.plan = [tA.plan || 'balance', tB.plan || 'balance'];
  m.ball = { x: PW / 2, y: PH / 2, z: 0, vz: 0, spinY: 0, vx: 0, vy: 0, owner: null, air: 0, airT: 0, last: 0, shot: null, pass: null, noTouch: null };
  setAce(m, 0); setAce(m, 1); kickoff(m, 0);
  RG = g0; return m;
}

// 選手交代：1試合3人まで。入った選手は下がった選手の持ち場をそのまま引き継ぐ
const MAX_SUBS = 3;
function subIn(m, side, outP, d) {
  if (!m.subs || m.subs[side] >= MAX_SUBS || !outP || outP.off || !d || !m.bench[side].includes(d)) return false;
  const b = m.ball, i = outP.i;
  const p = { name: d.name, ep: d.ep, pos: outP.pos, role: outP.role, s: d.s, team: side, i, home: outP.home,
    x: outP.x, y: outP.y, vx: 0, vy: 0, energy: 100, tcd: 0, dcd: 0, phase: R() * 6.28, dribT: null, cs: null, slideT: 0, downT: 0, sdx: 0, sdy: 0, num: d.num || 12, learned: d.learned, subT: m.t, duty: dutyOf({ ...d, pos: outP.pos }) };
  p.mref = m; p.foot = footOf(d); p.tech = Object.assign({}, techOf(d)); p.fav = favOf(d); p.koto = d.koto; p.read = d.read; p.age = d.age; p.traits = traitsOf(p); p.apt = aptOf(d, outP.pos); p.cond = d.cond || 0; p.lead = outP.lead;
  m.players[m.players.indexOf(outP)] = p; m.side[side][i] = p;
  m.outs[side].push(outP); m.bench[side] = m.bench[side].filter(x => x !== d); m.subs[side]++; if (outP.ace) setAce(m, side, outP.fan ? '' : null); if (m.fanN && m.fanN[side] === d.name) setFan(m, side, d.name);
  if (b.owner === outP) b.owner = null;
  if (b.lastP === outP) b.lastP = p;
  if (m.setPlay && m.setPlay.taker === outP) m.setPlay.taker = p;
  if (m.restart && m.restart.taker === outP) m.restart.taker = p;
  log(m, 'sub', side, `選手交代　${outP.name} → ${p.name}`); m.fx.push({ t: 'sub', o: outP, p, team: side });
  return true;
}
// 人が操作していないチームは、後半に疲れた選手を同じ役割の控えと替える
function autoSubs(m, sd) {
  if (m.subQ && m.subQ.some(q => q[0] === sd)) return;   // 観戦中は、プレーが止まってから替える
  if (m.half !== 2 || m.subs[sd] >= MAX_SUBS || !m.bench[sd].length || m.restart) return;
  m.subCheck = m.subCheck || [0, 0]; if (m.subCheck[sd] > m.t) return; m.subCheck[sd] = m.t + 6;
  const prog = (m.t - m.h2) / (MATCH_T / 2); if (prog < 0.15) return;
  const tired = m.side[sd].filter(p => !p.off && p.role !== 'GK' && p !== m.ball.owner && p.subT === undefined && !p.fan).sort((a, b) => a.energy - b.energy)[0];
  if (!tired || tired.energy > 55 + prog * 20) return;
  const cand = m.bench[sd].filter(d => roleOf(d.pos) !== 'GK').sort((a, b) => (roleOf(b.pos) === tired.role) - (roleOf(a.pos) === tired.role) || overall(b) - overall(a));
  if (cand.length) { if (m.subQ) m.subQ.push([sd, tired, cand[0]]); else subIn(m, sd, tired, cand[0]); }
}
function kickoff(m, team) {
  for (const p of m.players) {
    p.fool = p.skill = p.duel = p.duelD = p.run12 = p.ret = p.face = null; p.holdEv = null; if (p.off) continue;
    let ax = Math.min(p.home[0] * 0.9, p.team === team ? 0.48 : 0.4);
    p.x = toX(p.team, ax); p.y = toY(p.team, p.home[1]); p.vx = p.vy = 0; p.cs = null; p.dribT = null; p.downT = p.stagT = p.beatT = p.slideT = 0; p.diveS = null;
  }
  const s = m.side[team];
  const k = s.filter(p => p.role === 'FW' && !p.off).sort((a, b) => b.home[0] - a.home[0])[0] || s.filter(p => !p.off)[s.filter(p => !p.off).length - 1];
  k.x = PW / 2 + (L0(team) ? -0.6 : 0.6); k.y = PH / 2;
  const b = m.ball; m.setPlay = null; m.restart = null; m.wall = null; m.netBall = null; m.celeb = null; m.trans = null;
  b.owner = null; b.shot = b.pass = null; b.air = 0; b.spinY = 0; b.z = 0; b.vz = 0; b.vx = b.vy = 0; b.x = PW / 2; b.y = PH / 2;
  m.pause = 1.7; m.fx.push({ t: 'lineup', team });
  m.pending = () => { give(m, k); k.dcd = 0.15; k.koPass = true; m.fx.push({ t: 'whistle', k: 'kick' }); };
}

// 試合中のプレーを選手ごとに数える（成長の材料）
const SP_MENUS = [
  ["野人", ["ランニング", "ダッシュ", "エアロビクス"], [0, 20, 20, 0, 0, 0, -2]],
  ["肉体改造", ["ウェイト", "ダッシュ", "ストレッチ"], [5, 10, 0, 0, 8, 10, 0]],
  ["執念のクリア", ["ヘディング", "ストレッチ", "合気道"], [0, 6, 0, 2, 4, 10, 10]],
  ["マルセイユルーレット", ["ストレッチ", "アジリティ", "四国カルチョ"], [0, 12, 4, 4, 8, 0, 4]],
  ["エースキラー", ["マンツーマン", "スライディング", "ダッシュ"], [0, 12, 6, 2, 10, 0, 0]],
  ["タフネスダイナモ", ["プレス", "ランニング", "アジリティ"], [0, 10, 14, 5, 0, 0, 0]],
  ["怒濤の全員攻撃", ["ドリブル", "パス", "サイン会"], [3, 10, 6, 4, 0, 6, 0]],
  ["変幻ドリブラー", ["ドリブル", "リフティング", "エアロビクス"], [0, 14, 6, 7, 0, 0, 0]],
  ["ボンバーヘッド", ["マンツーマン", "ヘディング", "ミニキャンプ"], [5, 0, 4, 0, 0, 12, 6]],
  ["ウルトラリラックス", ["ストレッチ", "アロマテラピー", "温泉"], [0, 0, 6, 2, 10, 0, 8]],
  ["空中戦のスペシャリスト", ["セットプレー", "ヘディング", "キック"], [2, 0, 0, 2, 6, 16, 0]],
  ["最後の切り札", ["セットプレー", "パス", "温泉"], [8, 8, 0, 0, 6, 4, 0]],
  ["サイドアタック", ["ドリブル", "ランニング"], [0, 10, 10, 0, 2, 0, 4]],
  ["卓越キープ力", ["リフティング", "ランニング", "座禅"], [0, 6, 6, 8, 0, 0, 6]],
  ["中盤のマエストロ", ["プレースキック", "パス", "アジリティ"], [5, 8, 0, 5, 0, 0, 8]],
  ["ロングスロー", ["ウェイト", "エアロビクス", "温泉"], [0, 0, 6, 4, 12, 0, 4]],
  ["アグレッシブボランチ", ["プレス", "ドリブル", "スライディング"], [3, 6, 6, 4, 6, 0, 0]],
  ["鬼プレス", ["プレス", "ウェイト", "ミニキャンプ"], [0, 6, 8, 2, 0, 0, 8]],
  ["ホーミングクロス", ["プレースキック", "キック", "ミニキャンプ"], [6, 4, 4, 2, 4, 0, 4]],
  ["ロスタイムの奇跡", ["カウンター", "セットプレー", "合気道"], [2, 4, 0, 2, 0, 0, 16]],
  ["スライディングヘッド", ["ヘディング", "スライディング", "温泉"], [3, 0, 0, 2, 6, 6, 6]],
  ["鉄拳制裁", ["マンツーマン", "ウェイト", "合気道"], [5, 0, 0, 0, 12, 0, 6]],
  ["鋼のボディ", ["ビデオ研究", "ウェイト", "キック"], [4, 0, 0, 3, 16, 0, 0]],
  ["ヘディングシュート", ["ヘディング", "アジリティ"], [3, 0, 0, 0, 6, 14, 0]],
  ["鬼神のセーブ", ["エアロビクス", "座禅", "PK練習"], [0, 0, 4, 8, 0, 0, 10]],
  ["究極リフレッシュ", ["エアロビクス", "アロマテラピー", "カラオケ"], [0, 0, 12, 2, 0, 0, 8]],
  ["シュートコースカット", ["スライディング", "ストレッチ"], [0, 6, 0, 2, 8, 0, 6]],
  ["すっぽんマーク", ["マンツーマン", "ランニング"], [0, 4, 10, 0, 4, 0, 4]],
  ["ターゲットマン", ["カウンター", "ヘディング", "ウェイト"], [5, 5, 5, 2, 0, 5, 0]],
  ["大激怒", ["マンツーマン", "キック", "アジリティ"], [2, 0, 0, 6, 8, 6, 0]],
  ["魂のラストパス", ["カウンター", "パス", "座禅"], [0, 6, 4, 4, 0, 0, 8]],
  ["ベルベットパス", ["パス", "ストレッチ"], [0, 10, 0, 4, 4, 0, 4]],
  ["マグネットトラップ", ["リフティング", "ストレッチ", "イメージトレーニング"], [0, 6, 0, 8, 4, 0, 4]],
  ["友情のホットライン", ["パス", "エアロビクス", "ミニキャンプ"], [0, 6, 8, 4, 2, 0, 2]],
  ["アクロバット", ["カウンター", "エアロビクス", "ストレッチ"], [0, 6, 5, 2, 6, 2, 0]],
  ["ダイアゴナルラン", ["ランニング", "イメージトレーニング"], [0, 6, 8, 1, 0, 0, 6]],
  ["伝説のフリーキック", ["プレースキック", "ミニキャンプ", "イメージトレーニング"], [11, 0, 0, 0, 0, 0, 10]],
  ["トータルフットボール", ["ラインコントロール", "ドリブル", "ミニキャンプ"], [3, 3, 3, 3, 3, 3, 3]],
  ["稲妻ドリブル", ["ミニゲーム", "ドリブル", "キック"], [2, 6, 0, 6, 6, 0, 0]],
  ["イリュージョンステップ", ["ダッシュ", "アジリティ", "アロマテラピー"], [0, 10, 0, 6, 0, 0, 4]],
  ["掟破りの攻撃参加", ["セットプレー", "ランニング", "カラオケ"], [12, 0, 8, 0, 0, 0, 0]],
  ["カテナチオ", ["ビデオ研究", "マンツーマン", "ラインコントロール"], [2, 4, 6, 2, 6, 0, 0]],
  ["キャプテンシー", ["ランニング", "ミーティング"], [0, 0, 10, 0, 0, 0, 10]],
  ["キラーパス", ["パス", "キック", "アロマテラピー"], [2, 5, 0, 5, 5, 0, 3]],
  ["決起集会", ["マンツーマン", "ミーティング", "カラオケ"], [0, 4, 4, 0, 0, 4, 8]],
  ["高速ドリブル", ["ドリブル", "ダッシュ"], [0, 12, 4, 4, 0, 0, 0]],
  ["スーパーセーブ", ["ヘディング", "座禅"], [0, 0, 4, 0, 0, 8, 8]],
  ["チーム愛", ["サイン会", "アロマテラピー", "ミーティング"], [0, 0, 0, 0, 0, 0, 20]],
  ["チェイシング", ["プレス", "エアロビクス"], [0, 6, 8, 0, 6, 0, 0]],
  ["熱血コーチング", ["ミニゲーム", "ラインコントロール", "合気道"], [0, 0, 6, 4, 0, 0, 10]],
  ["ノールックパス", ["パス", "ダッシュ", "イメージトレーニング"], [0, 6, 0, 6, 0, 0, 8]],
  ["バイシクルシュート", ["シュート", "エアロビクス", "合気道"], [4, 0, 6, 4, 6, 0, 0]],
  ["必殺スライディング", ["スライディング", "キック", "合気道"], [3, 0, 0, 7, 10, 0, 0]],
  ["ファンタジスタ", ["プレースキック", "エアロビクス", "サイン会"], [10, 0, 0, 4, 6, 0, 0]],
  ["FKマイスター", ["セットプレー", "プレースキック", "PK練習"], [12, 0, 0, 0, 0, 0, 8]],
  ["シャンパンサッカー", ["ミニゲーム", "パス", "アジリティ"], [3, 10, 0, 6, 0, 0, 0]],
  ["ドライブシュート", ["カウンター", "シュート", "ダッシュ"], [9, 10, 0, 0, 0, 0, 0]],
  ["ハイハイトレイン", ["ラインコントロール", "ストレッチ", "温泉"], [0, 4, 2, 0, 7, 2, 4]],
  ["オーバーラップ", ["カウンター", "ランニング"], [0, 6, 12, 0, 0, 0, 0]],
  ["カバーリング", ["ラインコントロール", "ダッシュ"], [2, 6, 4, 0, 0, 6, 0]],
  ["強烈ミドル", ["シュート", "ウェイト", "サイン会"], [14, 0, 0, 0, 4, 0, 0]],
  ["蹴球プロフェッサー", ["ビデオ研究", "セットプレー", "四国カルチョ"], [4, 4, 0, 2, 0, 0, 8]],
  ["数的優位", ["ラインコントロール", "アジリティ"], [0, 5, 5, 0, 0, 4, 4]],
  ["仁王立ち", ["キック", "座禅"], [0, 0, 0, 4, 10, 0, 4]],
  ["ロケットシュート", ["シュート", "ランニング"], [5, 6, 6, 1, 0, 0, 0]],
  ["ロングフィード", ["プレースキック", "ウェイト"], [8, 0, 0, 0, 6, 0, 4]],
  ["オーバートレーニング", ["スライディング", "ランニング", "ウェイト"], [-1, 0, -4, 0, 24, 0, -2]],
  ["決死のブロック", ["スライディング", "座禅"], [0, 0, 0, 3, 6, 0, 8]],
  ["ゴールの嗅覚", ["座禅", "アロマテラピー", "イメージトレーニング"], [3, 4, 0, 3, 0, 3, 4]],
  ["スーパーサブ", ["ダッシュ", "PK練習"], [3, 8, 0, 0, 0, 6, 0]],
  ["超ロングシュート", ["シュート", "キック", "四国カルチョ"], [8, 0, 0, 1, 4, 0, 4]],
  ["闘将", ["ダッシュ", "合気道"], [2, 4, 0, 3, 4, 0, 4]],
  ["ピッチの監督", ["ビデオ研究", "PK練習", "ミーティング"], [5, 0, 0, 2, 0, 0, 10]],
  ["ミラクルループ", ["ミニゲーム", "シュート", "座禅"], [7, 0, 0, 2, 0, 0, 8]],
  ["カミソリドリブル", ["ドリブル", "イメージトレーニング"], [0, 6, 0, 6, 0, 0, 4]],
  ["ゴールの守護神", ["セットプレー", "アジリティ"], [0, 0, 0, 2, 0, 10, 4]],
  ["サイドチェンジ", ["ビデオ研究", "プレースキック"], [4, 0, 6, 0, 0, 0, 6]],
  ["サンバステップ", ["ビデオ研究", "スライディング", "アジリティ"], [2, 3, 0, 3, 3, 4, 1]],
  ["シミュレーション", ["シュート", "アジリティ", "イメージトレーニング"], [0, 24, -4, 0, 0, 0, -4]],
  ["シャドーストライカー", ["ビデオ研究", "シュート", "温泉"], [7, 5, 0, 2, 0, 0, 2]],
  ["スティールハート", ["PK練習", "合気道"], [3, 0, 0, 1, 0, 0, 12]],
  ["波状攻撃", ["ミニゲーム", "ランニング"], [2, 4, 4, 2, 0, 0, 4]],
  ["ピンポイントパス", ["パス", "合気道"], [0, 6, 0, 4, 0, 0, 6]],
  ["遅延行為", ["プレースキック", "ランニング", "温泉"], [0, -4, 24, 0, 0, -2, -2]],
  ["ラッキーボーイ", ["カウンター", "サイン会", "PK練習"], [5, 10, 0, 1, 0, 0, 0]],
  ["黄金の足", ["プレス", "キック", "ミーティング"], [2, 2, 1, 2, 4, 0, 4]],
  ["ゲームメーカー", ["パス", "四国カルチョ"], [0, 6, 0, 3, 0, 0, 6]],
  ["ドリブルシュート", ["シュート", "ドリブル"], [6, 6, 0, 3, 0, 0, 0]],
  ["ナックルシュート", ["シュート", "アロマテラピー", "ミニキャンプ"], [6, 0, 0, 3, 0, 0, 6]],
  ["バナナシュート", ["シュート", "プレースキック"], [11, 0, 0, 0, 0, 0, 4]],
  ["ハングリー精神", ["ウェイト", "座禅"], [2, 0, 6, 3, 4, 0, 0]],
  ["ボールのマジシャン", ["プレースキック", "リフティング", "ヘディング"], [7, 0, 0, 8, 0, 0, 0]],
  ["ムードメーカー", ["ビデオ研究", "ミニゲーム", "カラオケ"], [2, 0, 4, 3, 0, 0, 6]],
  ["インターセプト", ["スライディング", "イメージトレーニング"], [0, 0, 0, 4, 6, 0, 4]],
  ["攻撃の要", ["ドリブル", "PK練習"], [4, 6, 2, 2, 0, 0, 0]],
  ["司令塔", ["ミニゲーム", "ミニキャンプ"], [2, 0, 4, 2, 0, 0, 6]],
  ["スペースのケア", ["ミニゲーム", "エアロビクス"], [0, 0, 6, 4, 4, 0, 0]],
  ["二次攻撃", ["プレス", "ダッシュ"], [4, 4, 0, 2, 0, 4, 0]],
  ["ファンサービス", ["ビデオ研究", "サイン会"], [0, 0, 4, 0, 0, 0, 10]],
  ["ブラインドプレーン", ["セットプレー", "リフティング", "ウェイト"], [3, 0, 0, 5, 4, 0, 2]],
  ["ポストプレー", ["ヘディング", "パス"], [0, 0, 0, 6, 8, 0, 0]],
  ["ボディバランス", ["リフティング", "キック"], [0, 0, 0, 7, 7, 0, 0]],
  ["マリーシア", ["セットプレー", "サイン会"], [2, 8, -2, 0, 0, 0, 6]],
  ["ユーティリティ", ["ビデオ研究", "ストレッチ"], [2, 4, 0, 0, 4, 0, 4]],
  ["オフサイドトラップ", ["ラインコントロール", "ミーティング"], [0, 0, 4, 1, 0, 0, 8]],
  ["声の連携", ["ラインコントロール", "カラオケ"], [0, 0, 4, 1, 0, 0, 8]],
  ["シザーズフェイント", ["アジリティ", "サイン会"], [0, 4, 0, 3, 0, 0, 6]],
  ["ダイレクトパス", ["リフティング", "パス"], [0, 7, 0, 6, 0, 0, 0]],
  ["不屈の闘志", ["プレス", "座禅"], [0, 0, 0, 3, 0, 0, 10]],
  ["ワンダーボーイ", ["カウンター", "アロマテラピー", "四国カルチョ"], [3, 6, 0, 4, 0, 0, 0]],
  ["拠点のくさび", ["マンツーマン", "カウンター"], [0, 2, 4, 2, 4, 0, 0]],
  ["クライフターン", ["アジリティ", "エアロビクス"], [0, 6, 0, 6, 0, 0, 0]],
  ["コンパクトフィールド", ["ラインコントロール", "プレス"], [0, 4, 4, 0, 0, 0, 4]],
  ["鉄壁ディフェンス", ["プレス", "マンツーマン"], [0, 0, 5, 2, 5, 0, 0]],
  ["反転速攻", ["カウンター", "スライディング"], [0, 6, 0, 3, 3, 0, 0]],
  ["マークの受け渡し", ["マンツーマン", "四国カルチョ"], [0, 0, 4, 2, 2, 0, 4]],
  ["アイコンタクト", ["ミニゲーム", "ミーティング"], [1, 2, 2, 2, 0, 0, 4]],
  ["オプションプレー", ["セットプレー", "イメージトレーニング"], [3, 0, 0, 2, 0, 4, 2]],
  ["ボレーシュート", ["シュート", "ストレッチ"], [9, 0, 0, 2, 0, 0, 0]],
  ["ワイドスペース", ["ミニゲーム", "カウンター"], [2, 4, 4, 1, 0, 0, 0]],
  ["ワンサイドカット", ["プレス", "イメージトレーニング"], [0, 3, 0, 3, 0, 0, 5]],
  ["ワントラップシュート", ["リフティング", "シュート"], [6, 0, 0, 5, 0, 0, 0]],
  ["トライアングル", ["ビデオ研究", "パス"], [1, 6, 0, 3, 0, 0, 0]],
  ["トリッキーフェイント", ["ビデオ研究", "リフティング"], [2, 4, 0, 4, 0, 0, 0]],
  ["トリックプレイ", ["セットプレー", "ミーティング"], [2, 0, 0, 0, 0, 0, 8]],
  ["マジックトラップ", ["リフティング", "合気道"], [0, 0, 0, 6, 0, 0, 4]],
  ["ゆりかごダンス", ["マンツーマン", "ミニゲーム", "アロマテラピー"], [1, 0, 2, 1, 2, 2, 2]],
  ["アフターチャージ", ["プレス", "キック", "カラオケ"], [12, 0, 0, -2, 0, 0, -2]],
  ["ブラインドシュート", ["マンツーマン", "シュート"], [5, 0, 0, 3, 0, 0, 0]],
  ["神の手", ["プレス", "シュート", "ヘディング"], [12, 0, 0, -2, 0, 0, -4]],
  ["キーパーチャージ", ["ラインコントロール", "シュート", "スライディング"], [-2, 0, 0, 8, 0, -2, -2]],
  ["現実逃避", ["カラオケ", "四国カルチョ", "温泉"], [0, 0, 0, 8, -4, 0, -2]],
];
const SP_GK = ["鬼神のセーブ", "掟破りの攻撃参加", "スーパーセーブ", "ゴールの守護神"];
const spKey = cs => cs.slice().sort().join('+');
const SP_BY = Object.fromEntries(SP_MENUS.map(([n, cs, g]) => [spKey(cs), { n, cs, g }]));
// カルチョビットの数値は内部の大きな値なので、このゲームでは1/10にして使う（端数は貯まっていく）
const SP_SCALE = 0.1;
// テクニック・キックが上がるメニューは、名前から内訳を決める
function spSub(name, par) {
  if (par === 'te') return /トラップ/.test(name) ? 'tr' : /スライディング|プレス|マーク|ディフェンス|ボランチ|カット|インターセプト|ブロック|キラー|カテナチオ|制裁|チャージ/.test(name) ? 'tkl' : /ドリブル|キープ|フェイント|ステップ|ターン|ルーレット|マジシャン|バランス|アクロバット/.test(name) ? 'kp' : null;
  return /シュート|FK|フリーキック|クロス|ループ|嗅覚|ストライカー|パス/.test(name) ? 'kac' : /ロング|強烈|ドライブ|フィード|スロー|足|チャージ|手/.test(name) ? 'kpw' : null;
}
function spEff(d) { return ageGrow(d.age || 25) * clamp(potLeft(d) / 6, 0.15, 1.2); }
function applyMenu(d, mn) {
  const f = spEff(d), out = {}; d.frac = d.frac || {};
  STAT_KEYS.forEach((k, i) => {
    const v = mn.g[i] * SP_SCALE * (mn.g[i] > 0 ? f : 1); if (!v) return;
    d.frac[k] = (d.frac[k] || 0) + v;
    while (d.frac[k] >= 1 || d.frac[k] <= -1) {
      const dir = d.frac[k] > 0 ? 1 : -1; d.frac[k] -= dir;
      let key = k; if (SUBS[k]) key = spSub(mn.n, k) || pickSub(d, k);
      d.s[key] = clamp(d.s[key] + dir, 20, 99); out[key] = (out[key] || 0) + dir; if (SUB_OF[key]) syncParent(d);
    }
  });
  return out;
}
function canUse(own, cs) { const need = {}; for (const c of cs) need[c] = (need[c] || 0) + 1; return Object.entries(need).every(([c, n]) => (own[c] || 0) >= n); }
// CPUのチームも持っているカードで特訓する
function cpuMenus(ti) {
  const own = S.kcards[ti], t = S.teams[ti];
  for (let guard = 0; guard < 6; guard++) {
    const ok = SP_MENUS.filter(([n, cs]) => canUse(own, cs)); if (!ok.length) return;
    const [n, cs, g] = ok.sort((a, b) => b[2].reduce((x, y) => x + y, 0) - a[2].reduce((x, y) => x + y, 0))[0];
    const cand = t.players.filter(d => SP_GK.includes(n) ? d.pos === 'GK' : d.pos !== 'GK').sort((a, b) => potLeft(b) - potLeft(a));
    if (!cand.length) return;
    applyMenu(cand[Math.floor(R() * Math.min(4, cand.length))], { n, g });
    for (const c of cs) { own[c]--; if (!own[c]) delete own[c]; }
  }
}
function tally(p, k, n) { if (!p) return; p.act = p.act || {}; p.act[k] = (p.act[k] || 0) + (n || 1); if (KCARD_BY[k]) kcardCheck(p, k); }
// 課題カード：ミスが重なった瞬間にひらめき、チームのカードになる（誰が獲得しても誰でも使える）
// 課題カード（32種類。名前と組み合わせはカルチョビット3DS／Aのスペシャルメニュー一覧に準拠。どの場面で出るかはこのゲーム独自）
const KCARDS = {
  'リフティング': { why: 'トラップが大きくなる', c: '技' }, 'ドリブル': { why: 'ボールを奪われる', c: '技' }, 'シュート': { why: 'シュートが枠に飛ばない', c: '技' },
  'パス': { why: 'パスをカットされる', c: '技' }, 'ヘディング': { why: '空中戦で競り負ける', c: '技' }, 'スライディング': { why: 'ドリブルで抜かれる', c: '技' },
  'キック': { why: 'ロングボールを奪われる', c: '技' }, 'プレースキック': { why: 'クロス・セットプレーが合わない', c: '技' }, 'PK練習': { why: 'PKを外した', c: '技' },
  'ランニング': { why: '終盤に足が止まる', c: '体' }, 'ダッシュ': { why: '裏へのパスに追いつけない', c: '体' }, 'ウェイト': { why: '当たり負けする', c: '体' },
  'ストレッチ': { why: '倒される', c: '体' }, 'アジリティ': { why: '切り返し・ターンに振り切られる', c: '体' }, 'エアロビクス': { why: '前半で疲れている', c: '体' },
  'ビデオ研究': { why: '失点が続く', c: '戦' }, 'マンツーマン': { why: 'ヘディングで決められた', c: '戦' }, 'プレス': { why: 'ボールを持たれ続ける', c: '戦' },
  'カウンター': { why: 'カウンターで失点した', c: '戦' }, 'ラインコントロール': { why: '裏を取られて失点した', c: '戦' }, 'セットプレー': { why: 'セットプレーから失点した', c: '戦' },
  'ミニゲーム': { why: 'パスがつながらない', c: '戦' }, 'ミーティング': { why: '前半を負けて折り返した', c: '戦' }, 'ミニキャンプ': { why: '大差で負けた', c: '戦' },
  'イメージトレーニング': { why: 'オフサイドにかかる', c: '心' }, '座禅': { why: '決定機を外した', c: '心' }, '合気道': { why: 'イエローカードをもらった', c: '心' },
  '温泉': { why: '激しい試合で疲れ果てた', c: '心' }, 'アロマテラピー': { why: '負けて落ち込んでいる', c: '心' }, 'カラオケ': { why: '引き分けでモヤモヤ', c: '心' },
  'サイン会': { why: '勝ってファンが増えた', c: '心' }, '四国カルチョ': { why: '会心の試合をした', c: '心' },
};
// 試合中のミスの回数がこの数に達した瞬間にカードが出る
const KCARD_BY = { bt: ['リフティング', 2], lost: ['ドリブル', 2], off: ['シュート', 3], pl: ['パス', 2], airL: ['ヘディング', 3], beaten: ['スライディング', 2], beatenA: ['アジリティ', 2],
  runCut: ['ダッシュ', 3], bumped: ['ウェイト', 1], fall: ['ストレッチ', 2], bigMiss: ['座禅', 1], crossBad: ['プレースキック', 3], longCut: ['キック', 4], offs: ['イメージトレーニング', 2] };
function shotFailed(m, s) { if (s.pk) giveKcard(m, s.shooter, 'PK練習'); else if (s.big) tally(s.shooter, 'bigMiss'); }
function halfCards(m) {
  const pt = m.poss[0] + m.poss[1] || 1;
  for (const t of [0, 1]) {
    const side = m.side[t].filter(q => !q.off), pick = () => side[Math.floor(R() * side.length)];
    if (m.poss[t] / pt < 0.4) giveKcard(m, pick(), 'プレス', true);
    if (m.score[t] < m.score[1 - t]) giveKcard(m, side[0], 'ミーティング', true);
    const tired = side.filter(q => q.energy < 28).sort((a, b) => a.energy - b.energy)[0]; if (tired) giveKcard(m, tired, 'エアロビクス', true);
    if ((m.cutL || [0, 0])[t] >= 5) giveKcard(m, pick(), 'ミニゲーム', true);
  }
  m.cutL = [0, 0];
}
function fullCards(m) {
  const mvp = typeof matchMvp === 'function' ? matchMvp(m) : null;
  for (const t of [0, 1]) {
    const side = m.side[t].filter(q => !q.off), d = m.score[t] - m.score[1 - t], best = side.slice().sort((a, b) => matchScore(b, d > 0) - matchScore(a, d > 0))[0];
    giveKcard(m, best, d > 0 ? 'サイン会' : d === 0 ? 'カラオケ' : 'アロマテラピー', true);
    if (d <= -2) giveKcard(m, side[0], 'ミニキャンプ', true);
    if (side.filter(q => q.energy < 30).length >= 3) giveKcard(m, side.slice().sort((a, b) => a.energy - b.energy)[0], '温泉', true);
    if ((m.cutL || [0, 0])[t] >= 5) giveKcard(m, best, 'ミニゲーム', true);
    if (mvp && mvp.team === t && matchScore(mvp, d > 0) >= 5) giveKcard(m, mvp, '四国カルチョ', true);
  }
}
function kcardCheck(p, k) {
  const m = p.mref, [card, n] = KCARD_BY[k]; if (!m || p.act[k] !== n) return;
  giveKcard(m, p, card);
}
function giveKcard(m, p, card, force) {
  if (!p) return;
  m.kcards = m.kcards || [[], []]; if (!force && m.kcards[p.team].filter(c => !c.post).length >= 4) return;   // 試合中のカードは1試合4枚まで
  if (m.kcards[p.team].some(c => c.card === card && c.post)) return;
  m.kcards[p.team].push({ card, name: p.name, post: !!force }); if (!force) m.fx.push({ t: 'kcard', team: p.team, card, p });
}
function give(m, p) {
  const b = m.ball, lp = b.lastP, passed = !!(b.pass && lp && lp !== p && lp.team === p.team);
  if (passed) { tally(lp, 'ps'); tally(p, 'rc'); if (p.wasRun && attA(p.team, p.x) > 0.55) tally(p, 'run'); } p.astFrom = passed ? lp : null;
  if (b.last !== p.team && p.role !== 'GK' && attA(p.team, p.x) < 0.6) m.trans = { team: p.team, t: 4 };
  p.post = null;
  const postMan = p.duty === 'post';
  if ((p.role === 'FW' || postMan || p.s.ph >= 88 && p.role === 'MF') && attA(p.team, p.x) > (postMan ? 0.5 : 0.58)) {
    const gx = goalX(p.team); let near = null, nd = postMan ? 3.4 : 2.6;
    for (const q of m.side[1 - p.team]) { if (q.off || q.role === 'GK' || q.downT > 0) continue; const d = hyp(q.x - p.x, q.y - p.y); if (d < nd && Math.abs(q.x - gx) < Math.abs(p.x - gx)) { nd = d; near = q; } }
    if (near && (postMan || R() < 0.7)) { p.post = { t: 0, hold: (0.7 + R() * 1.1 * (p.s.ph / 100)) * (postMan ? 1.25 : 1), d: near }; mv(m, p, 'gest', { ty: 'post', dur: p.post.hold + .5 }); mv(m, near, 'gest', { ty: 'push', dt: .15, dur: p.post.hold + .3 }); }
  }
  const setp = m.setPlay && m.setPlay.taker === p;
  // キーパー：味方が足で戻したボールは手で持てないので、足で受けてさばく
  if (p.role === 'GK') { p.feet = !!setp || (passed && !b.headed) || attA(p.team, p.x) > 0.155 || Math.abs(p.y - PH / 2) > 20; p.punt = null; p.lie = 0; if (!p.feet && !p.holdEv) p.holdEv = mv(m, p, 'hold', { low: b.z < .5, t1: 1e9 }); }
  b.owner = p; b.pass = null; b.shot = null; b.air = 0; b.last = p.team; b.lastP = p; b.noTouch = null; b.headed = false; b.lob = false;
  p.dcd = p.role === 'GK' ? (p.feet ? .45 + R() * .4 : 1.3 + R() * .9) : 0.15 + R() * 0.25; p.dribT = null;
  if (m.setPlay && m.setPlay.taker !== p) { m.setPlay = null; m.wall = null; for (const q of m.players) q.cs = null; }
}

function step(m, dt) { if (m.over) return; const g = RG; RG = m.rg; step1(m, dt); RG = g; }
function step1(m, dt) {
  m.T += dt;
  RAIN = !!m.rain; FLIP = !!m.flip; CHT = m.t;
  if (m.pause > 0) {
    m.pause -= dt; if (m.celeb) m.celeb.t += dt;
    for (const p of m.players) {
      if (p.off) { walkOff(p, dt); continue; }
      if (p.downT > 0 || p.diveS) { p.downT = Math.max(0, (p.downT || 0) - dt); if (p.diveS) { p.diveS = null; p.downT = 1; } const f = dexp(-5 * dt); p.vx *= f; p.vy *= f; p.x += p.vx * dt; p.y += p.vy * dt; continue; }
      const g = celebGoal(m, p, dt); p.face = null;
      if (g) { const dx = g[0] - p.x, dy = g[1] - p.y, d = hyp(dx, dy), vv = Math.min(g[2], d * 2), k = Math.min(1, dt * 4); p.vx += ((d ? dx / d * vv : 0) - p.vx) * k; p.vy += ((d ? dy / d * vv : 0) - p.vy) * k; }
      else { const f = dexp(-3.2 * dt); p.vx *= f; p.vy *= f; }
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    if (m.celeb) for (let i = 0; i < 22; i++) for (let j = i + 1; j < 22; j++) { const a = m.players[i], c = m.players[j]; if (a.off || c.off) continue; const dx = c.x - a.x, dy = c.y - a.y, d = hyp(dx, dy); if (d < .62 && d > .001) { const o = (.62 - d) / 2; a.x -= dx / d * o; a.y -= dy / d * o; c.x += dx / d * o; c.y += dy / d * o; } }
    if (m.netBall) netBallStep(m, dt);
    if (m.pause <= 0 && m.pending) { const f = m.pending; m.pending = null; f(); }
    return;
  }
  m.t += dt;
  const H = MATCH_T / 2;
  if (m.half === 1 && m.add1 === undefined && m.t >= H * 0.96) { m.add1 = 1 + Math.min(3, Math.floor(((m.fouls || [0, 0])[0] + (m.fouls || [0, 0])[1]) / 3 + R() * 1.5)); m.fx.push({ t: 'addtime', n: m.add1 }); log(m, 'add', -1, `アディショナルタイムは${m.add1}分`); }
  if (m.half === 2 && m.add2 === undefined && m.t - m.h2 >= H * 0.96) { m.add2 = 2 + Math.min(4, Math.floor(m.goals.length / 2 + ((m.fouls || [0, 0])[0] + (m.fouls || [0, 0])[1]) / 4 + R() * 1.5)); m.fx.push({ t: 'addtime', n: m.add2 }); log(m, 'add', -1, `アディショナルタイムは${m.add2}分`); }
  if (m.half === 1 && m.t >= H + (m.add1 || 0) * MATCH_T / 90 && canEnd(m)) {
    halfCards(m); m.half = 2; log(m, 'half', -1, '前半終了'); m.fx.push({ t: 'whistle', k: 'half' });
    for (const p of m.players) p.energy = Math.min(100, p.energy + 10);
    m.pause = 2.6; m.pending = () => { m.h2 = m.t; m.flip = true; FLIP = true; kickoff(m, 1); log(m, 'half', -1, '後半開始'); };
    return;
  }
  if (m.half === 2 && m.h2 !== undefined && m.t >= m.h2 + H + (m.add2 || 0) * MATCH_T / 90 && canEnd(m)) { m.over = true; fullCards(m); log(m, 'end', -1, '試合終了'); m.fx.push({ t: 'whistle', k: 'end' }); return; }
  cpuTactics(m);
  if (m.half === 2) for (const p of m.players) if (!p.off && p.energy < 5 && !(m.runCard && m.runCard[p.team])) { (m.runCard = m.runCard || [0, 0])[p.team] = 1; giveKcard(m, p, 'ランニング'); }   // 足が止まった選手が出たら（1試合1枚）
  for (const sd of [0, 1]) if (m.cpu[sd] || m.asub) autoSubs(m, sd);
  tickPlay(m, dt);
  if (m.trans) { m.trans.t -= dt; if (m.trans.t <= 0 || (b0 => b0.owner && b0.owner.team !== m.trans.team)(m.ball)) m.trans = null; }
  const b = m.ball;
  if (b.owner) { m.poss[b.owner.team] += dt; const o = b.owner, P = m.setPlay; o.dcd -= dt;
    if (P && P.taker === o && P.type !== 'ti') { if (o.dcd <= 0) { P.go = (P.go || 0) + dt; if (hyp(b.x - o.x, b.y - o.y) < .56 && P.go > .2 || P.go > 2.4) decide(m, o); } }
    else if (o.dcd <= 0 && !o.punt && !(o.downT > 0)) decide(m, o); }
  aiMove(m, dt);
  tackles(m, dt);
  ballStep(m, dt);
  if (m.restart && m.restart.placed && !m.restart.taker) m.restart = null;
}

// 終わりの笛：フリーキックやコーナーは蹴らせ、ゴール前の攻めは見届けてから吹く
function canEnd(m) {
  const b = m.ball, k = 'late' + m.half; if (m[k] === undefined) m[k] = m.t; if (m.restart || b.shot) return false;
  const u = m.t - m[k], tm = b.owner ? b.owner.team : b.last; if (m.setPlay && u < 16) return false; return !(u < 7 && tm >= 0 && attA(tm, b.x) > .72);
}

// 得点のあと：決めた選手はコーナーへ走って喜び、仲間が集まり、相手はうなだれて戻る
const CELEB = ['knee', 'plane', 'fist', 'sky', 'flex', 'thumb'];
function celebGoal(m, p, dt) {
  const C = m.celeb; if (!C) return null; const S = C.scorer, out = datan2(C.cy < PH / 2 ? -1 : 1, C.cx > PW / 2 ? .5 : -.5);   // out：いちばん近いスタンドの方
  if (p === S) {
    p.lookF = C.on ? out : null;
    if (!C.on && (C.t > 1.5 || hyp(C.cx - p.x, C.cy - p.y) < 5)) { C.on = C.t; mv(m, p, 'gest', { ty: C.ty, dur: 3.4, jump: 1 }); }
    if (C.on) { const q = C.t - C.on; if (C.ty === 'knee') return q < 1.1 ? [C.cx, C.cy, Math.max(.05, 6.5 * (1 - q / 1.1))] : [p.x, p.y, .01]; if (C.ty === 'plane') return [C.cx + dsin(C.t * 1.1) * 5, C.cy + (C.cy < PH / 2 ? 3 : -3), 4.4]; return [C.cx, C.cy, q < .8 ? 3 : .6]; }
    return [C.cx, C.cy, 6.8];
  }
  if (p.team === C.team && S && p.role !== 'GK') {
    const d = hyp(p.x - S.x, p.y - S.y); if (d > 48) return null; p.lookF = d > 4 ? null : C.t > 4.6 ? out + (p.i % 5 - 2) * .12 : datan2(S.y - p.y, S.x - p.x);   // まず輪になって、そのあと、そろってスタンドへ
    const k = d > .1 ? 1.05 / d : 0; if (!p.hugT && d < 1.9 && C.on && C.t - C.on > .7) { p.hugT = 1; mv(m, p, 'gest', { ty: 'hug', dur: 2.6, jump: 1 }); }
    return [S.x + (p.x - S.x) * k, S.y + (p.y - S.y) * k, d < 6 ? 4.5 : 6.4];
  }
  if (p.team === C.team) { if (!p.hugT && C.t > 1) { p.hugT = 1; mv(m, p, 'gest', { ty: 'fist', dur: 2.4, jump: 1, s: 1 }); } return null; }
  if (!p.hugT && C.t > .5 + (p.i * .37) % 1.1) { p.hugT = 1; const r = (p.i * 7 + m.goals.length * 3) % 5; if (p.role === 'GK' || r < 3) mv(m, p, 'gest', { ty: p.role === 'GK' || r === 0 ? 'bend' : r === 1 ? 'hips' : 'lament', dur: 2.6 }); }
  return p.role === 'GK' ? null : C.t > 2.2 ? [toX(p.team, 0.35), p.y, 1.5] : null;
}
// 退場した選手は、歩いてピッチを出る
function walkOff(p, dt) { const tx = PW / 2 + (L0(p.team) ? -7 : 7), dx = tx - p.x, dy = -6 - p.y, d = hyp(dx, dy); if (d < .3) { p.vx = p.vy = 0; return; } const v = Math.min(3.4, d * 2); p.vx += (dx / d * v - p.vx) * Math.min(1, dt * 3); p.vy += (dy / d * v - p.vy) * Math.min(1, dt * 3); p.x += p.vx * dt; p.y += p.vy * dt; }

function cpuTactics(m) {
  const mn = minute(m);
  for (let t = 0; t < 2; t++) {
    if (!m.cpu[t]) continue;
    const d = m.score[t] - m.score[1 - t];
    if (d < 0 && mn >= 65 && (!m.sign || !m.sign[t] || m.t - m.sign[t].at > MATCH_T / 6) && R() < 0.01) giveSign(m, t, R() < 0.4 ? 'press' : R() < 0.5 ? 'wide' : 'attack1');   // CPUも負けていれば指示を出す
    m.tactic[t] = (d < 0 && mn >= 60) ? 1 : (d > 0 && mn >= 75) ? -1 : 0;
  }
}

const TRAITS = [
  ['神速', p => p.s.sp >= 90], ['天空', p => p.s.ju >= 90], ['鉄人', p => p.s.st >= 90], ['剛力', p => p.s.ph >= 90],
  ['軽業', p => p.s.ph <= 64 && p.s.sp >= 74], ['剛脚', p => p.s.k >= 90], ['技巧', p => p.s.te >= 90], ['冷静', p => p.s.me >= 90],
  // A級の特性
  ['守護神', p => p.pos === 'GK' && (p.s.ju >= 78 || p.s.me >= 92)],
  ['司令塔', p => ['CM', 'DM', 'AM'].includes(p.pos) && p.s.te >= 84 && p.s.me >= 84],
  ['統率', p => ['CB', 'GK', 'DM'].includes(p.pos) && p.s.me >= 84 && p.s.me < 99],
  ['俊足', p => p.s.sp >= 82 && p.s.sp < 90], ['跳躍', p => p.s.ju >= 84 && p.s.ju < 90], ['献身', p => p.s.st >= 85 && p.s.st < 90],
  ['強靭', p => p.s.ph >= 84 && p.s.ph < 90], ['狙撃', p => p.s.k >= 84 && p.s.k < 90], ['精密', p => p.s.te >= 84 && p.s.te < 90],
  ['闘志', p => p.s.me <= 62 && p.s.ph >= 78],
];
const FALLBACK = { k: '狙撃', sp: '俊足', st: '献身', te: '精密', ph: '強靭', ju: '跳躍', me: '統率' };
function traitsOf(p) {
  let t = TRAITS.filter(x => x[1](p)).map(x => x[0]);
  if (p.learned && p.learned.length) t = [...new Set([...t, ...p.learned])];   // 実績で覚えた特性を足す
  if (!t.length) { let bk = 'k'; for (const k of STAT_KEYS) if (p.s[k] > p.s[bk]) bk = k; t = [FALLBACK[bk]]; }   // 誰でも最低1つ
  return t.slice(0, 5);
}
function has(p, t) { return p.traits && p.traits.includes(t); }
function traitFx(m, p, t, cd) {
  p.traitCd = p.traitCd || {};
  if ((p.traitCd[t] || -99) > m.t - (cd || 20)) return;
  p.traitCd[t] = m.t; m.fx.push({ t: 'trait', p, name: t });
}
function maxSp(p) { return (3.9 + (p.s.sp + upOf(p) * 0.5) * 0.06) * Math.max(0.75, fat(p)) * (has(p, '俊足') ? 1.03 : 1) * (p.apt || 1) * (m_rainSlow(p)); }
let RAIN = false; const m_rainSlow = p => RAIN ? 0.97 : 1;   // スピード40→6.3m/s、98→9.8m/s
const massOf = p => 42 + p.s.ph * 0.55 + (has(p, '強靭') ? 5 : 0);            // フィジカル40→64kg、99→96kg相当
// 慣性つきの移動：前への加速・ブレーキ・旋回それぞれに上限（全力疾走中は急に曲がれない）
function moveBody(p, nvx, nvy, dt) {
  const f = fat(p), mr = 78 / massOf(p);
  const aF = (2.4 + p.s.sp * 0.05) * f * dpow(mr, 0.45);
  const aB = 8.5 * f, aL = (4.5 + p.s.te * 0.025 + p.s.sp * 0.03) * f * dpow(mr, 0.5);   // 軽い選手ほど小回りが利く
  const s0 = hyp(p.vx, p.vy);
  if (s0 < 0.6) { let dvx = nvx - p.vx, dvy = nvy - p.vy; const dv = hyp(dvx, dvy), mx = aF * 1.3 * dt; if (dv > mx) { dvx *= mx / dv; dvy *= mx / dv; } p.vx += dvx; p.vy += dvy; return; }
  const ux = p.vx / s0, uy = p.vy / s0, along = nvx * ux + nvy * uy;
  let lx = nvx - along * ux, ly = nvy - along * uy; const lm = hyp(lx, ly), ml = aL * dt;
  if (lm > ml) { lx *= ml / lm; ly *= ml / lm; }
  const ns = Math.max(0, s0 + clamp(along - s0, -aB * dt, aF * dt));
  p.vx = ux * ns + lx; p.vy = uy * ns + ly;
}
// ボールに追いつける地点：浮き球なら落下点、転がるボールなら芝の摩擦で減速する先を読む
function ballAt(b, t) {
  if (b.air > 0) { if (t <= b.air) return { x: b.x + b.vx * t, y: b.y + b.vy * t }; const lx = b.x + b.vx * b.air, ly = b.y + b.vy * b.air; return ballRoll(lx + b.vx * .2, ly + b.vy * .2, b.vx * 0.6, b.vy * 0.6, Math.max(0, t - b.air - .2)); }
  return ballRoll(b.x, b.y, b.vx, b.vy, t);
}
function ballRoll(x, y, vx, vy, t) {
  const v = hyp(vx, vy); if (v < 0.05) return { x, y };
  const k = Math.sqrt(FRIC * LFRIC), stopT = datan(v * Math.sqrt(FRIC / LFRIC)) / k, tt = Math.min(t, stopT);
  const d = dlog(dcos(k * (stopT - tt)) / dcos(k * stopT)) / FRIC;   // dv/dt=-(FRIC v^2+LFRIC) の解析解
  return { x: x + vx / v * d, y: y + vy / v * d };
}
function interceptPoint(b, p, sp) {
  let t = 0.3, pt = ballAt(b, t);
  for (let i = 0; i < 6; i++) { t = Math.max(0.1, hyp(pt.x - p.x, pt.y - p.y) / Math.max(3, sp) + 0.15); pt = ballAt(b, t); }
  return pt;
}
// 最終ライン：守備側のフィールドプレーヤーで一番ゴールに近い選手（2番目）の位置
function defLine(m, team) {
  const xs = m.side[team].filter(q => q.role !== 'GK').map(q => attA(team, q.x)).sort((a, c) => a - c);
  return xs[0];
}
function think(m, p, att, axX, axY) {
  const b = m.ball, opp = m.side[1 - p.team], mates = m.side[p.team];
  p.urgent = false; p.markP = null; p.goalX = axX; p.goalY = axY;
  const me = p.s.me / 100, disc = 0.12 + (1 - p.s.te / 100) * 0.15;       // 規律：技術の高い選手ほど自由に動く
  if (att) {
    const carrier = b.owner && b.owner.team === p.team ? b.owner : null;
    const bx = carrier ? carrier.x : b.x, by = carrier ? carrier.y : b.y;
    const lineA = 1 - defLine(m, 1 - p.team);           // 相手最終ライン（自分の攻撃方向の座標）
    let best = null, bs = -1e9;
    const cands = [];
    for (let i = 0; i < 9; i++) { const a = R() * Math.PI * 2, r = 3 + R() * 11; cands.push([axX + dcos(a) * r, axY + dsin(a) * r, 0]); }
    cands.push([axX, axY, 0]);
    if (carrier && carrier.post && hyp(p.x - carrier.x, p.y - carrier.y) < 25 && p.role !== 'DF') {
      const back = L0(carrier.team) ? -1 : 1;
      for (const sd of [-1, 1]) cands.push([carrier.x + back * 7, carrier.y + sd * 5, 2]);
    }
    // 裏への抜け出し（FW・WG・スピードのある選手）
    if (p.role !== 'DF' || (p.pos !== 'CB' && attA(p.team, b.x) > 0.55)) {
      const runA = Math.min(0.95, lineA + 0.07 + R() * 0.05);
      cands.push([toX(p.team, runA), clamp(p.y + (R() - 0.5) * 12, 4, PH - 4), 1]);
    }
    // ポストプレーヤー：最終ラインの手前でDFを背負って縦パスを受ける
    if (p.duty === 'post') cands.push([toX(p.team, Math.min(lineA - 0.025, 0.86)), clamp(PH / 2 + (axY - PH / 2) * 0.5, 8, PH - 8), 3]);
    // サイドバックの追い越し
    if ((p.pos === 'LB' || p.pos === 'RB' || p.duty === 'over') && attA(p.team, b.x) > (p.duty === 'over' ? 0.4 : 0.5) && Math.abs(b.y - p.y) < (p.duty === 'over' ? 40 : 25)) cands.push([toX(p.team, attA(p.team, b.x) + 0.08), p.y < PH / 2 ? 5 : PH - 5, 1]);
    for (const [cx0, cy0, run] of cands) {
      const cx = clamp(cx0, 2, PW - 2), cy = clamp(cy0, 2, PH - 2);
      let open = 10, lane = 5, near = 10;
      for (const o of opp) { open = Math.min(open, hyp(o.x - cx, o.y - cy)); lane = Math.min(lane, segDist(o.x, o.y, bx, by, cx, cy)); }
      for (const q of mates) if (q !== p) near = Math.min(near, hyp(q.x - cx, q.y - cy));
      const ca = attA(p.team, cx), prog = ca - attA(p.team, bx), dBall = hyp(cx - bx, cy - by);
      const plan = planOf(m, p.team), sup = plan === 'possess' ? 11 : 16;   // ポゼッションは近い距離で三角形を作る
      let sc = open * 0.9 + lane * 1.3 + prog * (p.role === 'FW' ? 22 : p.role === 'MF' ? 12 : 6)
        - hyp(cx - axX, cy - axY) * disc - Math.abs(dBall - sup) * (plan === 'possess' ? 0.25 : 0.12) - Math.max(0, 7 - near) * 1.2;
      if (run === 3) sc += 8;
      if (run === 1 && (p.duty === 'run' || p.duty === 'over')) sc += 9;
      if (run === 1 && p.duty === 'post') sc -= 4;
      if (run === 1 && plan === 'counter' && p.role !== 'DF') sc += 3;
      if (ca > lineA + 0.004 && (!run || run === 3)) sc -= 12;
      if (run && carrier && pressureOn(m, carrier) > 0) sc -= 4;                           // ライン裏で待ち構えるのは無意味
      if (run === 2) sc += 7;
      if (run === 1 && m.trans && m.trans.team === p.team) sc += 6 * (p.s.sp / 100);
      if (run === 1) { const free = carrier && pressureOn(m, carrier) === 0; sc += (free ? 5 : 1) * (p.s.sp / 100) * (0.6 + p.s.st / 250); }
      sc += (R() - 0.5) * 3 * (1.2 - me);                               // 判断のぶれ（メンタルが低いほど大きい）
      if (sc > bs) { bs = sc; best = [cx, cy, run]; }
    }
    p.goalX = best[0]; p.goalY = best[1]; p.urgent = !!best[2] || !!(m.trans && m.trans.team === p.team && p.role !== 'DF') || p.duty === 'b2b';
    p.wasRun = best[2] === 1;
  } else {
    // 守備：持ち場の近くにいる相手を担当してマーク（ボール保持者は寄せ役に任せる）
    const carrier = b.owner && b.owner.team !== p.team ? b.owner : null;
    let mk = null, md = 1e9;
    for (const o of opp) {
      if (o === carrier || o.role === 'GK' || o.off) continue;
      const dz = hyp(o.x - axX, o.y - axY); if (dz > 16) continue;
      let taken = false;
      for (const q of mates) if (q !== p && q.markP === o && hyp(q.x - o.x, q.y - o.y) < hyp(p.x - o.x, p.y - o.y)) taken = true;
      if (!taken && dz < md) { md = dz; mk = o; }
    }
    if (mk && (p.role !== 'FW' || attA(p.team, mk.x) > 0.45)) p.markP = mk;
    // カバー：寄せている味方の背後
    if (carrier && !mk) {
      const og = toX(p.team, 0); let gx = og - carrier.x, gy = PH / 2 - carrier.y; const gl = hyp(gx, gy) || 1;
      p.goalX = carrier.x + gx / gl * 7; p.goalY = carrier.y + gy / gl * 7;
    }
    p.urgent = attA(p.team, b.x) < 0.3;
  }
}
function atFeet(m, p) { const b = m.ball; return hyp(b.x - p.x, b.y - p.y) < 1.25 && b.z < 0.9; }

function aiMove(m, dt) {
  const b = m.ball, owner = b.owner;
  const possTeam = owner ? owner.team : b.pass ? b.pass.team : b.shot ? b.shot.team : -1;
  const chasers = new Set(); let sp1 = 0;
  // 浮き球：落ちる場所へ、両チームの近い2人ずつが入る
  for (const p of m.players) p.airGo = null;
  if (b.air > .12 && !b.shot && !m.setPlay && !m.restart) { const lx = b.x + b.vx * b.air, ly = b.y + b.vy * b.air; for (const ti of [0, 1]) { const L = m.side[ti].filter(p => !p.off && p.role !== 'GK' && p.downT <= 0).map(p => [p, hyp(p.x - lx, p.y - ly) - (b.pass && b.pass.to === p ? 3 : 0)]).sort((a, c) => a[1] - c[1]).slice(0, 2); for (const [p, d] of L) if (d < b.air * 8 + 2.5) p.airGo = { x: lx + (L0(ti) ? -.35 : .35), y: ly + (L[0][0] === p ? 0 : .7 * Math.sign(p.y - ly || 1)) }; } }
  if (!m.setPlay && !m.restart) {
    const px = b.x + b.vx * 0.35, py = b.y + b.vy * 0.35;
    for (let ti = 0; ti < 2; ti++) {
      if (owner && owner.team === ti) continue;
      if (b.shot) continue;
      if (b.pass && b.pass.team === ti) { chasers.add(b.pass.to); continue; }
      let n0 = null, n1 = null, d0 = 1e9, d1 = 1e9;
      for (const p of m.side[ti]) { if (p.role === 'GK' || p.off) continue; const d = p.cdist = hyp(p.x - px, p.y - py); if (d < d0) { n1 = n0; d1 = d0; n0 = p; d0 = d; } else if (d < d1) { n1 = p; d1 = d; } }
      if (!n0) continue; chasers.add(n0); if (!n1) continue;
      if (owner && m.tactic[ti] > 0 && d1 < 15) chasers.add(n1);
      else if (owner && !owner.duel && d1 < 18 && planOf(m, ti) === 'press' && attA(ti, owner.x) > 0.35) chasers.add(n1);
      if (owner) { for (const q of m.side[ti]) if (q.duty === 'win' && q !== n0 && q.cdist < 14 && !q.off && q.role !== 'GK') chasers.add(q); if (d1 < 12 && has(n1, '献身')) chasers.add(n1); }   // 献身：もう一人が挟みに行く
      if (!owner && d1 < 6) chasers.add(n1);
    }
  }
  for (const p of m.players) {
    if (p.off) { walkOff(p, dt); continue; }
    let tx, ty, sp = maxSp(p); p.lookF = null;
    if (p.downT > 0) { p.downT -= dt; const f = dexp(-5 * dt); p.vx *= f; p.vy *= f; p.x += p.vx * dt; p.y += p.vy * dt; p.tcd -= dt; continue; }
    if (p === owner && p.skill) { skillBody(m, p, dt); p.tcd -= dt; p.energy = Math.max(0, p.energy - dt * .12); continue; }
    if (p.fool && foolBody(m, p, dt)) { p.tcd -= dt; continue; }
    if (p.diveS) {
      const D = p.diveS; D.t += dt;
      if (D.t < D.react) { const f = dexp(-11 * dt); p.vx *= f; p.vy *= f; }
      else if (D.t < D.react + D.dur) { const dy = D.ty - p.y; p.vy += (clamp(dy / 0.10, -D.spd, D.spd) - p.vy) * Math.min(1, dt * 16); p.vx *= dexp(-5 * dt); }
      else { p.diveS = null; if (D.big) p.downT = 1.05; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.tcd -= dt; continue;
    }
    if (p.slideT > 0) {
      p.slideT -= dt; const v = 9.5 * Math.min(1, p.slideT / 0.25 + 0.3);
      p.vx = p.sdx * v; p.vy = p.sdy * v; p.x = clamp(p.x + p.vx * dt, -1.5, PW + 1.5); p.y = clamp(p.y + p.vy * dt, -1.5, PH + 1.5);
      slideHit(m, p); if (p.slideT <= 0 && p.downT <= 0) p.downT = 0.5; continue;
    }
    p.jockey = false;
    if (p.stagT > 0) { p.stagT -= dt; sp *= 0.45; }
    if (p.beatT > 0) { p.beatT -= dt; sp *= 0.4; }
    if (m.restart && p === m.restart.taker) {
      tx = m.restart.sx; ty = m.restart.sy; sp *= m.restart.placed ? 0.55 : 0.75;
    } else if (p === owner) {
      if (m.setPlay && m.setPlay.taker === p) { [tx, ty, sp] = runUp(m, p); }
      else if (p.role === 'GK') { const dir = L0(p.team) ? 1 : -1; p.lookF = dir > 0 ? 0 : Math.PI; if (p.feet) { tx = b.x - dir * .4; ty = b.y; sp = Math.min(sp, 3); } else { tx = attA(p.team, p.x) < .11 && !(p.lie > 0) ? p.x + dir * 2 : p.x; ty = p.y; sp = p.punt ? 3.2 : 1.7; } }
      else if (p.post) {
        const d = p.post.d; p.post.t += dt;
        let ux = p.x - d.x, uy = p.y - d.y; const ul = hyp(ux, uy) || 1;
        tx = d.x + ux / ul * 0.75; ty = d.y + uy / ul * 0.75; sp = 1.6; p.lookF = datan2(uy, ux);
      }
      else {
        const t = p.dribT || { x: goalX(p.team), y: PH / 2 }, dd = hyp(t.x - p.x, t.y - p.y) || 1;
        p.dribX = (t.x - p.x) / dd; p.dribY = (t.y - p.y) / dd;
        const db = hyp(b.x - p.x, b.y - p.y);
        tx = b.x + b.vx * 0.15 + p.dribX * 0.3; ty = b.y + b.vy * 0.15 + p.dribY * 0.3;
        sp *= db > 1.3 ? 1 : 0.82; if (p.burst > 0) sp *= 1.2;
        if (p.duel) { duelStep(m, p, dt); if (p.skill) { p.tcd -= dt; continue; } if (p.duel) { const q = p.duel.d, S = SKILLS[p.duel.n], qx = q.x - p.x, qy = q.y - p.y, ql = hyp(qx, qy) || 1; p.dribX = qx / ql; p.dribY = qy / ql; tx = b.x + b.vx * .12 + p.dribX * .25; ty = b.y + b.vy * .12 + p.dribY * .25; sp = Math.min(sp, S.vm * (ql > 4 ? 1.12 : .98)); } }
      }
    } else if (p.role === 'GK') {
      const dir = L0(p.team) ? 1 : -1, gx = toX(p.team, 0.0) + dir * 1.2;
      const inBox = attA(p.team, b.x) < 0.155 && Math.abs(b.y - PH / 2) < 19;
      let closest = 1e9;
      for (const q of m.side[1 - p.team]) closest = Math.min(closest, hyp(q.x - b.x, q.y - b.y));
      const dG = hyp(p.x - b.x, p.y - b.y);
      p.claim = false;
      const gx0 = toX(p.team, 0), opp = owner && owner.team !== p.team ? owner : null;
      const land = b.air > 0 && !b.shot ? { x: b.x + b.vx * b.air, y: b.y + b.vy * b.air } : null;
      const reachT = land ? hyp(land.x - p.x, land.y - p.y) / Math.max(1, sp) : 9;
      if (m.setPlay && m.setPlay.type === 'pk' && m.setPlay.taker.team !== p.team && !b.shot) { tx = gx0 + dir * .3; ty = PH / 2 + dsin(m.T * 2.3) * .5; sp = 1.5; }   // PK：ゴールラインの上で、左右に小さく動いて待つ
      else if (!owner && !b.shot && b.air <= 0 && inBox && dG < closest + 1) { const ip = interceptPoint(b, p, sp); tx = ip.x; ty = ip.y; }
      else if (land && attA(p.team, land.x) < 0.12 && Math.abs(land.y - PH / 2) < 10 && reachT < b.air + 0.25 + st(p, 'me') / 400) { tx = land.x; ty = land.y; p.claim = true; }   // クロスに飛び出してキャッチ
      else if (b.shot && b.shot.team !== p.team) {   // シュートの前：コースに小刻みに合わせて構える
        const tP = Math.abs(p.x - b.x) / Math.max(1, Math.abs(b.vx)), yAt = b.y + b.vy * tP;
        tx = p.x; ty = clamp(yAt, GY0 - 0.3, GY1 + 0.3); sp = Math.min(sp, 2.4);
      } else if (opp && !m.setPlay && oneOnOne(m, p, opp)) {   // 1対1：前に出て角度を消し、足元に飛び込む
        const d = hyp(gx0 - opp.x, PH / 2 - opp.y) || 1, ux = (gx0 - opp.x) / d, uy = (PH / 2 - opp.y) / d;
        const dO = hyp(opp.x - p.x, opp.y - p.y);
        const k = clamp(1.3 + dO * 0.15, 1.3, 4);
        tx = opp.x + opp.vx * 0.25 + ux * k; ty = opp.y + opp.vy * 0.25 + uy * k; sp *= 1.05;
        if (dO < 1.4 && p.tcd <= 0 && opp.dcd > -1) smother(m, p, opp);
      } else {   // ふだんの位置取り：ボールとゴール中央を結ぶ線上。ボールが近いほど前に出て角度を狭める
        const vx0 = b.x - gx0, vy0 = b.y - PH / 2, dl = hyp(vx0, vy0) || 1;
        let r = dl < 25 ? clamp(2.2 + (25 - dl) * 0.12, 1.2, 4.2) : clamp(dl * 0.06, 1.2, 6.5);
        r *= p.duty === 'sweep' ? 1.35 : p.duty === 'shot' ? 0.85 : 1;
        tx = gx0 + vx0 / dl * r; ty = clamp(PH / 2 + vy0 / dl * r, GY0 + 0.2, GY1 - 0.2);
        if ((tx - gx0) * dir < 0.6) tx = gx0 + dir * 0.6;
        sp = Math.min(sp, 5.2);
      }
    } else if (p.airGo) {
      tx = p.airGo.x; ty = p.airGo.y; const da = hyp(tx - p.x, ty - p.y); sp = Math.min(sp, Math.max(2, da / Math.max(.15, b.air) * 1.25));
    } else if (p.run12) { tx = p.run12.x; ty = p.run12.y; sp *= 1.04; if (hyp(tx - p.x, ty - p.y) < 1) p.run12 = null;
    } else if (chasers.has(p) || p.duelD) {
      if (owner) {
        const gx0 = goalX(owner.team), gy0 = PH / 2; let gdx = gx0 - owner.x, gdy = gy0 - owner.y; const gl = hyp(gdx, gdy) || 1; gdx /= gl; gdy /= gl;
        const dO = hyp(owner.x - p.x, owner.y - p.y), osp = hyp(owner.vx, owner.vy);
        if (dO < 6 && owner.role !== 'GK') {
          // 間合いをとって下がりながら待つ（一対一の時は、相手の正面で少し広めに）
          const mine = p.duelD === owner, gap = mine ? 2.0 : 1.15 + 0.6 * clamp(osp / 8, 0, 1); let ex = gdx, ey = gdy; if (mine) { ex = p.x - owner.x; ey = p.y - owner.y; const el = hyp(ex, ey) || 1; ex = ex / el * .75 + gdx * .25; ey = ey / el * .75 + gdy * .25; }
          tx = owner.x + owner.vx * 0.3 + ex * gap; ty = owner.y + owner.vy * 0.3 + ey * gap;
          sp = Math.min(sp, mine ? 3.6 : osp + 2.2); p.jockey = true;
        } else { tx = owner.x + owner.vx * 0.6 + gdx * 1.5; ty = owner.y + owner.vy * 0.6 + gdy * 1.5; }
      }
      else { const ip = interceptPoint(b, p, sp); tx = ip.x; ty = ip.y; }
    } else if ((m.setPlay || m.restart) && p.cs) {
      tx = p.cs.x; ty = p.cs.y;
    } else {
      const ba = attA(p.team, b.x), att = possTeam === p.team;
      const plan = planOf(m, p.team);
      let ax = p.home[0] + (ba - 0.5) * 0.45 + (att ? 0.07 : -0.03) + m.tactic[p.team] * 0.06;
      if (plan === 'press' && !att) ax += 0.08;                      // ハイプレス：ラインを上げる
      if (plan === 'counter') ax += att ? (p.role === 'FW' ? 0.04 : 0) : -0.07;   // カウンター：低く構える
      if (plan === 'possess' && att) ax += 0.02;
      if (p.duty === 'b2b') ax += att ? 0.07 : -0.03;
      if (p.duty === 'over' && att) ax += 0.06;
      if (p.duty === 'sweep') ax += 0.01;
      if (att && p.role === 'FW') ax += 0.04 * dsin(m.t * 0.5 + p.phase);
      if (att && p.role === 'MF') ax += 0.025 * dsin(m.t * 0.4 + p.phase);
      if (p.role === 'DF') { ax = clamp(ax, 0.07, 0.6); if (!att) ax = Math.min(ax, Math.max(0.07, ba - 0.03)); }
      else if (p.role === 'MF') ax = clamp(ax, 0.14, 0.82);
      else ax = clamp(ax, 0.28, 0.9);
      const by = L0(p.team) ? b.y / PH : 1 - b.y / PH;
      let ay = p.home[1] + (by - 0.5) * 0.35;
      if (att && p.role === 'FW' && ba > 0.5) ay += (0.5 - p.home[1]) * 0.4;
      if (att && plan === 'wide' && ba > 0.68 && Math.abs(b.y - PH / 2) > 14 && p.role !== 'DF') { ax = Math.max(ax, 0.86); ay = 0.5 + (ay - 0.5) * 0.4; }   // クロスが上がる時はゴール前へ
      if (!att) ay = 0.5 + (ay - 0.5) * (plan === 'press' ? 0.75 : 0.82);
      if (att && plan === 'wide' && p.role !== 'DF') ay = 0.5 + (ay - 0.5) * 1.3;   // サイド攻撃：幅を取る
      if (att && plan === 'possess') ay = 0.5 + (ay - 0.5) * 1.1;
      const axX = toX(p.team, ax), axY = toY(p.team, clamp(ay, 0.04, 0.96));
      p.thinkT = (p.thinkT || 0) - dt;
      if (p.thinkT <= 0 || p.thinkAtt !== att) { think(m, p, att, axX, axY); p.thinkAtt = att; p.thinkT = 0.3 + R() * 0.3 + (1 - p.s.me / 100) * 0.5; }
      tx = p.goalX !== undefined ? p.goalX : axX; ty = p.goalY !== undefined ? p.goalY : axY;
      if (att && p.ace && owner && owner !== p && ba > .3 && !p.urgent && !isOffside(m, { ...p, x: tx, y: ty }, b.x)) {   // エースは、ボールを受けに顔を出す
        const gd = L0(p.team) ? 1 : -1, sy = p.y > b.y ? 1 : -1, wx = b.x + gd * 11, wy = clamp(b.y + sy * 9, 4, PH - 4), dB = hyp(b.x - p.x, b.y - p.y), q = dB > 34 ? .22 : dB > 13 ? .46 : 0; tx += (clamp(wx, 4, PW - 4) - tx) * q; ty += (wy - ty) * q;
      }
      if (p.markP) { const q = p.markP, og = toX(p.team, 0); let gx = og - q.x, gy = PH / 2 - q.y; const gl = hyp(gx, gy) || 1; const tight = hyp(q.x - b.x, q.y - b.y) < 22 ? (p.duty === 'stop' ? 0.9 : 1.3) : (p.duty === 'stop' ? 2.4 : 3.5); tx = q.x + gx / gl * tight; ty = q.y + gy / gl * tight; }
      const dd = hyp(tx - p.x, ty - p.y);
      sp *= p.urgent ? 1 : dd > 12 ? 0.95 : dd > 5 ? 0.82 : 0.65;
    }
    if (p.cs && p.cs.wall && (m.setPlay || m.restart)) p.lookF = datan2(b.y - p.y, b.x - p.x);
    const dx = tx - p.x, dy = ty - p.y, d = hyp(dx, dy);
    const v = Math.min(sp, d * 2.5);
    const nvx = d > 0.01 ? dx / d * v : 0, nvy = d > 0.01 ? dy / d * v : 0;
    moveBody(p, nvx, nvy, dt);
    p.x = clamp(p.x + p.vx * dt, -1.5, PW + 1.5); p.y = clamp(p.y + p.vy * dt, -1.5, PH + 1.5);
    const spd = hyp(p.vx, p.vy);
    if (spd > 9.2 && has(p, '神速') && (p === owner || (chasers.has(p) && !owner))) traitFx(m, p, '神速', 75);
    if (has(p, '鉄人') && m.t > MATCH_T * 0.75 && p.energy > 75 && spd > 7) traitFx(m, p, '鉄人', 60);
    p.energy = Math.max(0, p.energy - dt * (0.035 + 0.022 * spd) * (planOf(m, p.team) === 'press' ? 1.12 : 1) * Math.max(0.25, 2.35 - 2.05 * p.s.st / 100) * (has(p, '献身') ? 0.85 : 1));   // スタミナ40で1.5倍、95で0.4倍
    p.tcd -= dt;
  }
  // ぶつかり合い：体重で押し合い、速くぶつかった軽い方はよろける
  const P = m.players, RR = 0.85;
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const a = P[i], c = P[j], dx = c.x - a.x; if (dx > RR || dx < -RR) continue; const dy = c.y - a.y; if (dy > RR || dy < -RR) continue; const d = hyp(dx, dy);
    if (d >= RR || d < 0.001 || a.off || c.off || a.downT > 0 || c.downT > 0 || (a.skill && a.skill.d === c) || (c.skill && c.skill.d === a) || (a.fool && a.fool.o === c) || (c.fool && c.fool.o === a)) continue;
    const nx = dx / d, ny = dy / d;
    let ma = massOf(a) * (owner === a ? 1.12 : 1), mc = massOf(c) * (owner === c ? 1.12 : 1);
    const ov = RR - d; a.x -= nx * ov * mc / (ma + mc); a.y -= ny * ov * mc / (ma + mc); c.x += nx * ov * ma / (ma + mc); c.y += ny * ov * ma / (ma + mc);
    const vn = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
    if (vn < 0) {
      const jI = -vn * 1.1 / (1 / ma + 1 / mc);
      a.vx -= jI / ma * nx; a.vy -= jI / ma * ny; c.vx += jI / mc * nx; c.vy += jI / mc * ny;
      if (a.team !== c.team && -vn > 2) {
        m.fx.push({ t: 'bump', a, c, v: -vn });
        { const cr = dcos(datan2(a.vy, a.vx)) * ny - dsin(datan2(a.vy, a.vx)) * nx; if (-vn > 2.6 && hyp(a.vx, a.vy) > 3 && Math.abs(cr) > .5 && (a.bumpT || 0) < m.T && (c.bumpT || 0) < m.T) { a.bumpT = c.bumpT = m.T + 2.5; mv(m, a, 'gest', { ty: 'shoulder', dt: -.12, dur: .55, s: cr > 0 ? 1 : -1 }); mv(m, c, 'gest', { ty: 'shoulder', dt: -.12, dur: .55, s: cr > 0 ? -1 : 1 }); } }
        const lo = ma < mc ? a : c, dvLo = jI / Math.min(ma, mc);
        if (owner && (owner === a || owner === c) && owner.role !== 'GK') {
          const hit = owner === a ? c : a, ov = hyp(owner.vx, owner.vy) || 1, rx = hit.x - owner.x, ry = hit.y - owner.y;
          const behind = (rx * owner.vx + ry * owner.vy) / ((hyp(rx, ry) || 1) * ov) < -0.4;
          if (behind && -vn > 3 && R() < 0.45) { fallP(m, owner); tally(owner, 'fall'); callFoul(m, hit, owner, 0.45); continue; }
        }
        if (dvLo > 2.2 && R() < 0.5) {
          lo.stagT = 0.45; m.fx.push({ t: 'stagger', p: lo }); if (dvLo > 2.9 || owner === lo) mv(m, lo, 'gest', { ty: 'stagger', dur: .6, s: R() < .5 ? 1 : -1 });
          { const hi = lo === a ? c : a; if (has(hi, '剛力') && dvLo > 3) { traitFx(m, hi, '剛力', 90); if (has(lo, '軽業') || lo.s.ph < 60) { fallP(m, lo); tally(lo, 'fall'); } } }
          if (owner === lo && lo.role !== 'GK') { tally(lo, 'bumped'); b.owner = null; b.last = lo.team; b.noTouch = { p: lo, t: 0.3 }; tally(lo === a ? c : a, 'tk'); log(m, 'tackle', (lo === a ? c : a).team, `${(lo === a ? c : a).name}が体をぶつけてボールを奪った`); }
        }
      }
    }
  }
}

// 倒れる：起き上がるまでの時間は、画面の動きとそろえる
function fallP(m, p, hurt) { const D = hurt ? 2.6 : 1.95; p.downT = D - .45; p.skill = null; p.fool = null; endDuel(p); mv(m, p, 'fall', { dur: D, s: R() < .5 ? 1 : -1, hurt }); m.fx.push({ t: 'fall', p }); }
// セットプレーの助走：後ろに下がって待ち、蹴る時刻に合わせて走りこむ
function runUp(m, p) {
  const P = m.setPlay, b = m.ball, T = P.type, gx = T === 'gk' ? PW / 2 : goalX(p.team);
  if (T === 'ti') { p.lookF = datan2(PH / 2 - p.y, (gx - p.x) * .35); return [p.x, p.y, 1]; }
  const gy = T === 'corner' || T === 'pk' || T === 'fkd' || T === 'gk' ? PH / 2 : p.y + (gx - b.x) * 0, dx = gx - b.x, dy = gy - b.y, dl = hyp(dx, dy) || 1, big = T === 'pk' ? 3.2 : T === 'fkd' ? 3.0 : T === 'fk' || T === 'ifk' ? 1.5 : 2.4, sd = -(p.foot || 1);
  const fx = dx / dl, fy = dy / dl, lx = -fy * sd, ly = fx * sd; p.lookF = P.go ? null : datan2(b.y - p.y, b.x - p.x);
  if (!P.go) return [clamp(b.x - fx * big + lx * big * .5, -1.4, PW + 1.4), clamp(b.y - fy * big + ly * big * .5, -1.4, PH + 1.4), 2.8];
  return [b.x + fx * .7 + lx * .30, b.y + fy * .7 + ly * .30, T === 'pk' ? 4.8 : T === 'fk' || T === 'ifk' ? 4.2 : 5.6];
}

function tackles(m, dt) {
  const b = m.ball, o = b.owner; if (!o || m.restart) return;
  if (m.setPlay && m.setPlay.taker === o) return;
  if (o.skill) return;
  const os = hyp(o.vx, o.vy), ox = os > 0.3 ? o.vx / os : (L0(o.team) ? 1 : -1), oy = os > 0.3 ? o.vy / os : 0;
  const exposure = o.role === 'GK' ? 0 : clamp((hyp(b.x - o.x, b.y - o.y) - 0.85) / 1.0, 0, 1);
  for (const p of m.side[1 - o.team]) {
    if (p.off || p.tcd > 0 || p.downT > 0 || p.slideT > 0 || p.stagT > 0) continue;
    if (o.role === 'GK') continue;
    if (p.duelD || p.fool) continue;
    if (hyp(p.x - b.x, p.y - b.y) < 2.6 && hyp(p.x - b.x, p.y - b.y) > 1.3 && os > 4.2 && R() < dt * (0.9 + (1 - p.s.me / 100) * 1.6) * (p.role === 'DF' ? 1.3 : 1)) {
      const ux = b.x - p.x, uy = b.y - p.y, ul = hyp(ux, uy); p.slideT = 0.5; p.sdx = ux / ul; p.sdy = uy / ul; p.slideDone = false; m.fx.push({ t: 'slide', p }); mv(m, p, 'slide', { dur: .5, ft: p.foot }); p.tcd = 1.9; continue;
    }
    if (hyp(p.x - b.x, p.y - b.y) > 1.25) continue;
    if (!(exposure > 0.22 || R() < dt * 1.3 || p.forceTackle)) continue;       // 足から離れた瞬間を待つ（我慢）
    p.tcd = 0.55;
    const rx = p.x - o.x, ry = p.y - o.y, rl = hyp(rx, ry) || 1, front = (rx * ox + ry * oy) / rl;
    const angK = front > 0.3 ? 1 : front > -0.3 ? 0.85 : 0.5;
    const dp = st(p, 'ph') * 0.35 + st(p, 'tkl') * 0.3 + st(p, 'sp') * 0.15 + st(p, 'me') * 0.2;   // 奪う側はタックル
    const ap = st(o, 'kp') * 0.45 + st(o, 'ph') * 0.35 + st(o, 'me') * 0.2;                        // 守る側はキープ
    let pr = clamp((has(p, '闘志') ? 0.2 : 0.14) + exposure * 0.5 + (dp - ap) / 90 + (massOf(p) - massOf(o)) / 120 + (p.forceTackle ? 0.12 : 0), 0.04, 0.88) * angK;
    if (o.post || o.shield) pr *= clamp(0.4 + (massOf(p) - massOf(o)) / 50 + (p.s.ph - o.s.ph) / 140, 0.12, 0.85);
    p.forceTackle = false; const won = R() < pr, td = datan2(b.y - p.y, b.x - p.x);
    m.fx.push({ t: 'tackleTry', p, o }); mv(m, p, 'tackle', { ft: R() < .5 ? 1 : -1, hit: won ? 1 : 0, dir: td });
    if (won) {
      m.fx.push({ t: 'steal', p, o }); tally(o, 'lost'); endDuel(o);
      o.stagT = 0.3; mv(m, o, 'gest', { ty: 'stagger', dur: .5, s: R() < .5 ? 1 : -1 });
      if (R() < 0.45 + (dp - ap) / 120) { give(m, p); b.vx = p.vx * 0.6; b.vy = p.vy * 0.6; p.touchCd = 0.1; tally(p, 'tk'); if (R() < 0.3) log(m, 'tackle', p.team, `${p.name}がボールを奪った`); }
      else { b.owner = null; b.last = p.team; let ax = b.x - p.x, ay = b.y - p.y; const al = hyp(ax, ay) || 1; const v = 4 + R() * 4; b.vx = ax / al * v + (R() - 0.5) * 3; b.vy = ay / al * v + (R() - 0.5) * 3; b.noTouch = { p: o, t: 0.3 }; }
      return;
    } else {
      p.tcd = 1.2; p.beatT = 0.55; m.fx.push({ t: 'beat', p, o });
      const risk = foulRisk(p, o, front < -0.3, hyp(p.vx, p.vy), false);
      if (R() < risk * .85) { fallP(m, o, R() < .3); tally(o, 'fall'); callFoul(m, p, o, front < -0.3 ? 0.7 : 0.3); return; }
    }
  }
}

function pressureOn(m, p) { let n = 0; for (const q of m.side[1 - p.team]) if (hyp(q.x - p.x, q.y - p.y) < 4) n++; return n; }

function decide(m, p) {
  if (p.role !== 'GK' && !(m.setPlay && m.setPlay.taker === p) && (!atFeet(m, p) || hyp(m.ball.x - p.x, m.ball.y - p.y) > 0.95 && R() < .8)) { p.dcd = 0.04; return; }
  if (p.skill || p.duel) { p.dcd = 0.08; return; }
  p.dcd = 0.25 + R() * 0.3;
  if (m.setPlay && m.setPlay.taker === p) {
    const k = m.setPlay.type;
    if (k === 'ti') { throwOut(m, p); return; }
    if (k === 'gk') { const bp = bestPass(m, p); if (bp && hyp(bp.q.x - p.x, bp.q.y - p.y) < 26 && planOf(m, p.team) !== 'counter' && R() < .6) passTo(m, p, bp.q, false); else { const T = m.side[p.team].filter(q => !q.off && q.role !== 'GK' && attA(p.team, q.x) > .45 && attA(p.team, q.x) < .68).sort((a, c) => (c.s.ju + c.s.ph) - (a.s.ju + a.s.ph))[(R() * 3) | 0] || (bp && bp.q); if (T) passTo(m, p, T, true); else p.dcd = .2; } return; }
    if (k === 'pk') { pkShot(m, p, R() < 0.5 ? -1 : 1, 0.75 + R() * 0.2); return; }
    if (k === 'fkd') { if (hyp(goalX(p.team) - p.x, PH / 2 - p.y) < 28 && R() < 0.7) shoot(m, p, false, { aim: (R() < 0.5 ? -1 : 1) * (0.6 + R() * 0.35), power: 0.82, fk: true }); else cross(m, p); return; }
    if (k === 'corner') { cross(m, p); return; }
    m.setPlay = null;   // 普通のフリーキック：通常のパス判断へ
  }
  const gx = goalX(p.team), gy = PH / 2;
  const d = hyp(gx - p.x, gy - p.y), pres = pressureOn(m, p), tac = m.tactic[p.team];
  if (p.koPass) { p.koPass = false; let q = null, bd = 1e9; for (const c of m.side[p.team]) { if (c === p || c.role === 'GK' || c.off) continue; const dd = hyp(c.x - p.x, c.y - p.y); if (dd > 4 && dd < bd) { bd = dd; q = c; } } if (q) { passTo(m, p, q, false); return; } }
  if (p.ret) { const q = p.ret.p; p.ret = null; if (!q.off && q.run12 && !isOffside(m, q, p.x)) { p.ret2 = true; passTo(m, p, q, false); q.run12 = null; q.wasRun = true; return; } }
  if (p.role === 'GK') {
    const bp = bestPass(m, p); if (!bp) { p.dcd = 0.2; return; }
    const d0 = hyp(bp.q.x - p.x, bp.q.y - p.y);
    if (!p.feet && d0 > 36) { p.punt = { q: bp.q, t: .33 }; return; }
    passTo(m, p, bp.q, d0 > 30); return;
  }
  if (d < 30 || (d < 34 && p.s.k >= 88)) {
    const ang = Math.abs(p.y - gy) / Math.max(1, Math.abs(gx - p.x));
    let sc = (d < 11 ? 0.5 : d < 17 ? 0.26 : d < 23 ? 0.11 : 0.04 * (p.s.k >= 88 ? 2 : 1)) * 3.9; if (m.t - (p.beatAt || -9) < 2) sc *= 1.6;   // 抜いた直後は打ちにいく
    if (m.trans && m.trans.team === p.team && m.trans.t > 0) sc *= 1.3;
    sc *= (0.45 + st(p, 'k') / 100 * 0.75) * (ang > 1.3 ? 0.25 : 1) * (1 + tac * 0.3) * (p.duty === 'striker' ? 1.35 : 1) * (planOf(m, p.team) === 'possess' && d > 17 ? 0.65 : 1);
    if (R() < sc) { shoot(m, p, false); return; }
  }
  const pa = attA(p.team, p.x);
  const plan = planOf(m, p.team);
  if (pa > 0.74 && Math.abs(p.y - gy) > 13 && R() < (plan === 'wide' ? 0.66 : plan === 'possess' ? 0.32 : 0.46) + (m.t - (p.beatAt || -9) < 2 ? .25 : 0)) { cross(m, p); return; }
  if (p.post) {
    if (p.post.t < p.post.hold) { p.dcd = 0.12; return; }
    const d = p.post.d; p.post = null;
    // 落とし：後ろから上がってくる味方へ短いパス
    let lay = null, ls = -1e9;
    for (const q of m.side[p.team]) {
      if (q === p || q.off || q.role === 'GK') continue;
      const dd = hyp(q.x - p.x, q.y - p.y); if (dd < 4 || dd > 16) continue;
      let open = 9; for (const o of m.side[1 - p.team]) if (!o.off) open = Math.min(open, hyp(o.x - q.x, o.y - q.y));
      const sc = open - dd * 0.15 + (attA(q.team, q.vx * 0.5 + q.x) - attA(q.team, q.x)) * 30;
      if (sc > ls) { ls = sc; lay = q; }
    }
    const turnOdds = clamp(0.25 + (p.s.ph - d.s.ph) / 80 + (p.s.kp - d.s.tkl) / 120, 0.05, 0.75);
    if (R() < turnOdds) { if (startSkill(m, p, techLv(p.tech && p.tech['反転ターン']) ? '反転ターン' : techLv(p.tech && p.tech['ルーレット']) > 1 ? 'ルーレット' : '反転ターン', 0, d)) { tally(p, 'post'); log(m, 'postplay', p.team, `${p.name}が背負って反転！`); return; } }
    if (lay) { tally(p, 'post'); passTo(m, p, lay, false); log(m, 'postplay', p.team, `${p.name}のポストプレー、${lay.name}へ落とす`); m.fx.push({ t: 'layoff', p }); return; }
  }
  if (tryDuel(m, p)) { p.dcd = 0.08; return; }
  if (pres > 0 && R() < (plan === 'possess' ? .30 : .20) * clamp((p.s.te - 40) / 35, .3, 1.4) && oneTwo(m, p)) return;
  const best = bestPass(m, p);
  let pp = pres > 0 ? 0.55 : 0.2;
  pp += (1 - st(p, 'sp') / 100) * 0.25;           // 足が遅いほどパスを選ぶ
  pp += (st(p, 'te') / 100 - 0.75) * 0.3;          // 技術があるほど配球
  if (best && best.score > 18) pp += 0.2;
  pp += (p.duty === 'play' ? 0.2 : 0) + (p.duty === 'build' ? 0.15 : 0) - (p.duty === 'drib' ? 0.3 : 0) + (plan === 'possess' ? 0.18 : 0) + (plan === 'counter' && m.trans && m.trans.team === p.team ? 0.2 : 0);
  if (best && R() < pp) { passTo(m, p, best.q, best.lofted); return; }
  let ty = gy + (p.y - gy) * (pa > 0.6 ? 0.3 : 0.85), tx = gx;
  let near = null, nd = 1e9;
  for (const q of m.side[1 - p.team]) {
    const ahead = attA(p.team, q.x) > pa;
    const dd = hyp(q.x - p.x, q.y - p.y);
    if (ahead && dd < nd) { nd = dd; near = q; }
  }
  if (near && nd < 7) ty += (p.y >= near.y ? 1 : -1) * 7;
  p.dribT = { x: tx, y: clamp(ty, 3, PH - 3) };
}

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  let t = L ? ((px - ax) * dx + (py - ay) * dy) / L : 0; t = clamp(t, 0, 1);
  return hyp(px - (ax + dx * t), py - (ay + dy * t));
}

function bestPass(m, p) {
  let best = null;
  const opp = m.side[1 - p.team], pa = attA(p.team, p.x), vb = hyp(p.vx, p.vy), hb = datan2(p.vy, p.vx);
  for (const q of m.side[p.team]) {
    if (q === p) continue;
    const pd = hyp(q.x - p.x, q.y - p.y);
    if (pd < 5 || pd > 50) continue;
    if (q.role === 'GK' && pa > 0.3) continue;
    if (q.off || isOffside(m, q, p.x) && R() > 0.06 + (1 - p.s.me / 100) * 0.15) continue;   // オフサイドの味方には（たいてい）出さない
    if (pa < 0.25 && attA(p.team, q.x) < pa - 0.03 && q.role !== 'GK') continue;
    const qa = attA(p.team, q.x), prog = qa - pa;
    let open = 8, lane = 6;
    for (const o of opp) { open = Math.min(open, hyp(o.x - q.x, o.y - q.y)); lane = Math.min(lane, segDist(o.x, o.y, p.x, p.y, q.x, q.y)); }
    const lofted = pd > 38 || (lane < 1.1 && pd > 22);
    let score = prog * 36 + open * 1.3 + (lofted ? -2 : lane * 2.2) - pd * 0.15 - Math.max(0, pd - 18) * 0.55;
    if (q.role === 'FW' && qa > 0.75) score += 4;
    if (q.ace && qa > .28 && open > 1.7) score += 5;   // 困ったら、エースに預ける
    if (prog < -0.15) score -= 6;
    if (p.role === 'GK' && q.role === 'DF') score += 3;
    const plan = planOf(m, p.team);
    if (plan === 'possess') score += open * 0.5 - Math.max(0, pd - 22) * 0.6 + (lofted ? -4 : 0);
    if (plan === 'counter' && m.trans && m.trans.team === p.team) score += prog * 30;
    if (plan === 'wide' && Math.abs(q.y - PH / 2) > 20 && qa > 0.5) score += 3;
    if (p.duty === 'play' || p.duty === 'build' || p.duty === 'sweep') score += prog * 12 + (lofted ? 2 : 0);
    if (q.duty === 'post' && qa > 0.6) score += 3;
    if (q.wasRun && qa > pa && !isOffside(m, q, p.x)) score += q.duty === 'run' ? 6 : 3;   // 裏へ走り込んだ味方にスルーパス
    if (vb > 1) { const r = Math.abs(angd(datan2(q.y - p.y, q.x - p.x), hb)); if (r > 2.2) score -= 7 * (1.15 - p.s.te / 130); }   // 走っている向きと逆へは出しにくい（うまい選手はかかとで）
    score += R() * 4;
    if (!best || score > best.score) best = { q, score, lofted };
  }
  return best;
}

// セットプレーはキッカーが蹴った瞬間に終わり。こぼれ球はふだんどおり全員で追う（壁はボールが越えるまで残す）
function endSetPlay(m, p) { if (m.setPlay && m.setPlay.taker === p) { m.setPlay = null; for (const q of m.players) q.cs = null; } }
function kickBall(m, p, tx, ty, lofted, pass, how) {
  const b = m.ball, tp = m.setPlay && m.setPlay.taker === p ? m.setPlay.type : null, hands = p.role === 'GK' && tp !== 'gk';
  const dx = tx - b.x, dy = ty - b.y, D = Math.max(0.5, hyp(dx, dy)); how = how || {};
  b.owner = null; b.last = p.team; b.lastP = p; b.pass = pass; b.shot = null; b.noTouch = { p, t: 0.3 }; endDuel(p);
  if (pass && pass.to && !m.setPlay) pass.off = isOffside(m, pass.to, b.x);
  endSetPlay(m, p);
  b.endH = 0; b.loftH = 0; b.spinY = 0; b.z = Math.max(0.05, b.z || 0); b.cutTried = null;
  const kfx = { t: 'kick', p, dx, dy, power: Math.min(1, D / 40), lofted, to: pass && pass.to }; m.fx.push(kfx);
  if (hands && p.holdEv) { p.holdEv.t1 = m.T; p.holdEv = null; }
  const punt = hands && lofted && D > 36;
  if (lofted) {
    // 落ちる所に相手がいれば頭の高さ、いなければ胸やももで受けやすい高さへ
    let near = 9; if (pass) for (const q of m.side[1 - p.team]) if (!q.off) near = Math.min(near, hyp(q.x - tx, q.y - ty));
    const T = how.T || 0.6 + D * 0.035; b.vx = dx / T; b.vy = dy / T; b.air = T; b.airT = T; b.endH = how.endH != null ? how.endH : pass && pass.cross ? 2.25 : near < 5 || R() < .3 ? 2.0 + R() * .3 : 0.9; b.vz = (b.endH - b.z) / T + 0.5 * GRAV * T;
  }
  else { const v0 = Math.min(30, rollSpeed(D, how.vEnd || 5.5) * (how.k || 1)); b.vx = dx / D * v0; b.vy = dy / D * v0; b.air = 0; b.vz = D > 22 ? 1.4 : 0; if (hands) b.z = .25; }
  kfx.v = dhypot(b.vx, b.vy, b.vz);   // 音の大きさはボールの速さで決める
  if (hands && !punt) mv(m, p, 'toss', { ty: lofted ? 'throw' : 'roll', dir: datan2(dy, dx) });
  else kickMv(m, p, dx, dy, { pw: how.pw != null ? how.pw : lofted ? clamp(.45 + D / 70, .5, .95) : clamp(D / 42, .16, .8), ty: how.ty || (lofted ? (pass && pass.cross ? 'in' : 'lob') : null), z: punt ? .55 : null });
  return kfx;
}

function passTo(m, p, q, lofted, how) {
  // 受け手が走り込む先へ出す（飛んでいる時間ぶん先を読む）
  const b0 = m.ball; let d0 = hyp(q.x - b0.x, q.y - b0.y);
  let T = lofted ? 0.6 + d0 * 0.035 : 0.25 + d0 / 14;
  let tx = q.x + q.vx * T * 0.85, ty = q.y + q.vy * T * 0.85;
  d0 = hyp(tx - b0.x, ty - b0.y); T = lofted ? 0.6 + d0 * 0.035 : 0.25 + d0 / 14;
  tx = clamp(q.x + q.vx * T * 0.85, 1, PW - 1); ty = clamp(q.y + q.vy * T * 0.85, 1, PH - 1);
  const acc = (st(p, 'kac') * 0.35 + st(p, 'tr') * 0.25 + st(p, 'kp') * 0.2 + st(p, lofted ? 'kpw' : 'te') * 0.2) / 100;
  const dist = hyp(tx - p.x, ty - p.y), pres = pressureOn(m, p);
  const err = (1.08 - acc) * (0.5 + dist * 0.07) * (1 + pres * 0.3) * (1.15 - p.s.me / 100 * 0.3) * (has(p, '司令塔') ? 0.7 : has(p, '精密') ? 0.78 : 1);
  tx += gauss() * err; ty += gauss() * err;
  // 受け手が手を挙げて呼ぶ・裏への抜け出しやサイドチェンジには名前をつける
  if (dist > 9 && R() < .3) mv(m, q, 'gest', { ty: 'call', dt: -.75, dur: 1.1, s: (q.foot || 1) });
  const run = q.wasRun && attA(p.team, tx) > attA(p.team, p.x) && !m.setPlay, sw = lofted && Math.abs(ty - p.y) > 26, over = run && /B$/.test(q.pos) && q.pos !== 'CB', nm = p.ret2 ? 'ワンツー' : sw ? 'サイドチェンジ' : over ? 'オーバーラップ' : run && dist > 9 && 1 - defLine(m, 1 - p.team) < attA(p.team, tx) + .01 ? 'スルーパス' : lofted && dist > 26 ? 'ロングパス' : null;
  const kf = kickBall(m, p, tx, ty, lofted, { team: p.team, to: q, name: nm }, how); if (nm) { m.fx.push({ t: 'play', name: nm, p, q }); if (nm === 'ワンツー') log(m, 'play', p.team, `${p.name}と${q.name}のワンツー`); } p.ret2 = false; return kf;
}

function cross(m, p) {
  const c = m.side[p.team].filter(q => q !== p && !q.off && q.role !== 'GK' && attA(p.team, q.x) > 0.72), sp = !!(m.setPlay && m.setPlay.taker === p), gy = PH / 2, a = attA(p.team, p.x), edge = Math.abs(p.y - gy);
  const acc = (st(p, 'kac') * 0.45 + st(p, 'kpw') * 0.25 + st(p, 'te') * 0.3) / 100, fine = has(p, '精密') || has(p, '司令塔') ? 0.8 : 1;   // クロス
  // マイナスの折り返し（カットバック）：深くえぐって、下がった味方の足元へ
  if (!sp && a > .9 && edge < 27) {
    let q = null, bs = -1e9; for (const x of c) { const xa = attA(p.team, x.x), dd = hyp(x.x - p.x, x.y - p.y); if (xa > a - .015 || Math.abs(x.y - gy) > 12 || dd > 26) continue; let lane = 5, open = 6; for (const o of m.side[1 - p.team]) { if (o.off) continue; lane = Math.min(lane, segDist(o.x, o.y, p.x, p.y, x.x, x.y)); open = Math.min(open, hyp(o.x - x.x, o.y - x.y)); } const s = lane * 2 + open + R() * 2; if (s > bs) { bs = s; q = x; } }
    if (q && R() < .55) { const e = (1.2 - acc) * 1.3 * fine, k = kickBall(m, p, q.x + q.vx * .45 + gauss() * e, q.y + q.vy * .45 + gauss() * e, false, { team: p.team, to: q, cross: true, first: true, name: 'カットバック' }, { vEnd: 8, pw: .5 }); m.fx.push({ t: 'play', name: 'カットバック', p, q }); return k; }
  }
  // グラウンダーの速いクロス
  if (!sp && a > .8 && R() < .2) { let q = null, bw = -1; for (const x of c) { const w = attA(p.team, x.x + x.vx * .4) + R() * .1 - Math.abs(x.y - gy) / 200; if (w > bw) { bw = w; q = x; } } if (q) { const tx = toX(p.team, clamp(attA(p.team, q.x + q.vx * .6), .88, .955)), ty = q.y + (gy - q.y) * .4 + q.vy * .4, e = (1.2 - acc) * 1.8 * fine, k = kickBall(m, p, tx + gauss() * e, ty + gauss() * e, false, { team: p.team, to: q, cross: true, first: true, name: '低いクロス' }, { vEnd: 11, pw: .7 }); m.fx.push({ t: 'play', name: '低いクロス', p, q }); return k; } }
  let q = null, bw = -1; for (const x of c) { const w = (x.s.ju + x.s.ph * 0.5) * (0.6 + R() * 0.8); if (w > bw) { bw = w; q = x; } }
  let tx, ty; if (q) { tx = q.x + q.vx * 0.6; ty = q.y + q.vy * 0.6; } else { tx = toX(p.team, 0.9); ty = PH / 2; tally(p, 'crossBad'); }
  const err = (1.15 - acc) * 3.4 * fine; tx += gauss() * err; ty += gauss() * err; tx = toX(p.team, Math.min(attA(p.team, tx), .962));
  const mid = !sp && R() < .30; const k = kickBall(m, p, tx, ty, true, q ? { team: p.team, to: q, cross: true } : { team: p.team, to: null, cross: true }, { endH: mid ? .75 + R() * .45 : 2.05 + R() * .4, pw: .8, ty: 'in' }); m.fx.push({ t: 'play', name: sp ? null : 'クロス', cross: 1, p, q }); return k;
}
// スローイン：頭の後ろから両手で
function throwOut(m, p) {
  let q = null, bs = -1e9; for (const c of m.side[p.team]) { if (c === p || c.off || c.role === 'GK') continue; const d = hyp(c.x - p.x, c.y - p.y); if (d < 3.5 || d > 21) continue; const s = spaceAt(m, p, c.x, c.y) * 1.2 - Math.abs(d - 10) * .25 + (attA(p.team, c.x) - attA(p.team, p.x)) * 14 + R() * 3; if (s > bs) { bs = s; q = c; } }
  if (!q) { let bd = 1e9; for (const c of m.side[p.team]) if (c !== p && !c.off && c.role !== 'GK') { const d = hyp(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; q = c; } } }
  const b = m.ball, D0 = hyp(q.x - b.x, q.y - b.y), T = .42 + D0 * .042, tx = clamp(q.x + q.vx * T * .8, 1, PW - 1), ty = clamp(q.y + q.vy * T * .8, 1, PH - 1), dx = tx - b.x, dy = ty - b.y, D = Math.max(1, hyp(dx, dy)), k = Math.min(1, 24 / D);
  b.owner = null; b.last = p.team; b.lastP = p; b.pass = { team: p.team, to: q }; b.noTouch = { p, t: .5 }; m.setPlay = null; for (const x of m.players) x.cs = null; b.air = T; b.airT = T; b.endH = .55; b.vx = dx * k / T; b.vy = dy * k / T; b.vz = (b.endH - b.z) / T + .5 * GRAV * T; m.fx.push({ t: 'throw', p }); mv(m, p, 'toss', { ty: 'ti', pre: 1.15, dir: datan2(dy, dx) });
}

function shoot(m, p, header, opt) {
  const b = m.ball;
  m.shots[p.team]++; tally(p, 'sh');
  const gk = m.side[1 - p.team][0];
  const gx = goalX(p.team), d = hyp(gx - p.x, PH / 2 - p.y); let pres = pressureOn(m, p); endDuel(p);
  // 蹴り方：場面で決まる。キーパーが前に出ていればループ、角度があれば巻くシュート、混戦ならつま先
  let style = header ? (opt && opt.dive ? 'dive' : 'head') : (opt && opt.style) || null; const fk = opt && opt.fk;
  if (!style) { const out = Math.abs(gk.x - gx); style = opt && opt.pk ? (R() < .55 ? 'in' : 'lace') : fk ? 'curl' : out > 5 && d > 8 && d < 32 && p.s.te > 58 && R() < .5 ? 'lob' : d < 10 && pres && R() < .25 ? 'toe' : d > 10 && d < 27 && p.s.te > 64 && R() < .36 ? 'curl' : d < 9 && R() < .5 ? 'in' : 'lace'; }
  const pow = header ? st(p, 'ju') * 0.6 + st(p, 'ph') * 0.4 : st(p, 'kpw') * 0.75 + st(p, 'ph') * 0.25;   // キック力
  const acc = header ? st(p, 'ju') * 0.4 + st(p, 'te') * 0.2 + st(p, 'me') * 0.4 : st(p, 'kac') * 0.6 + st(p, 'tr') * 0.15 + st(p, 'me') * 0.25;   // シュート精度
  const late = m.t > MATCH_T * 0.8 ? 1 : 0;
  const mental = (1 - p.s.me / 100) * (pres * 0.45 + late * 0.35) + (p.energy < 40 ? 0.25 : 0);
  const side = R() < 0.5 ? -1 : 1;
  let aimY = PH / 2 + side * (GW / 2 - 0.6 - R() * 1.5), powK = 1, errK = 1, over = false; const free = !header && !(opt && (opt.pk || opt.fk)) && m.t - (p.beatAt || -9) < 2.6 ? 1 : 0; if (free) errK = .86;   // 抜いた直後は、落ち着いて狙える
  if (opt && (opt.pk || opt.fk)) pres = 0; if (opt && opt.pk) errK = .8;
  if (opt && opt.first) errK = opt.style === 'bike' ? 1.7 : opt.style === 'volley' ? 1.4 : 1.12;   // 止めずに打つのは難しい
  if (opt && opt.power != null) {
    const ay = Math.abs(opt.aim) > 0.2 ? clamp(opt.aim, -1, 1) : side * (0.55 + R() * 0.35);
    aimY = PH / 2 + ay * (GW / 2 - 0.45);
    powK = 0.65 + 0.5 * opt.power; errK = opt.pk ? .85 : opt.power > 0.85 ? 1 + (opt.power - 0.85) * 4 : 1.1 - opt.power * 0.15;
    if (opt.power > 0.93 && R() < (opt.power - 0.93) * 8) over = true;
    if (opt.force) over = false;
  }
  const err = (1.45 - acc / 100) * (0.9 + d * 0.15) * (1 + pres * 0.25 + mental) * errK * (has(p, '狙撃') && d > 18 ? 0.85 : 1);
  let ty = aimY + gauss() * err;
  if (opt && opt.force) ty = clamp(ty, GY0 + 0.6, GY1 - 0.6);
  const on = !over && ty > GY0 + 0.1 && ty < GY1 - 0.1;
  if (!on && !header) tally(p, 'off');
  let goal = false, save = false;
  if (on) {
    m.ont[p.team]++;
    const gq = (st(gk, 'ju') * 0.35 + st(gk, 'tr') * 0.2 + st(gk, 'me') * 0.2 + st(gk, 'ph') * 0.1 + st(gk, 'sp') * 0.15) / 100;
    const corner = Math.abs(ty - PH / 2) / (GW / 2);
    const sq = pow * powK / 100 * clamp(1.15 - d / 30, 0.2, 1.1);
    const pg = clamp(0.43 + sq * 0.5 + corner * 0.18 - gq * 0.45 - readLv(gk.read && gk.read['シュート']) * .035 + free * .06 + (opt && opt.pk ? .38 : 0), 0.06, opt && opt.pk ? .9 : 0.82);   // 特訓した「シュートの読み」も効く
    goal = opt && opt.force ? opt.force === 'goal' : R() < pg; save = !goal;
  }
  const v = style === 'lob' ? clamp(d * .62 + 4.5, 9, 17) : (15 + pow * 0.21) * (0.75 + 0.25 * powK) * ({ curl: .86, in: .84, toe: .8, head: .72, dive: .85 }[style] || 1);   // キック力でシュートの球速が大きく変わる
  const nearPost = !on && !over && Math.min(Math.abs(ty - GY0), Math.abs(ty - GY1)) < 0.4;
  if (nearPost) ty = (Math.abs(ty - GY0) < Math.abs(ty - GY1) ? GY0 : GY1) + (R() - 0.5) * 0.12;
  // 弾道：ゴールラインで狙った高さになる放物線。技術の高い選手はカーブをかける
  const lineD = Math.abs(gx - b.x) + 0.01, tLine = Math.max(0.15, hyp(lineD, ty - b.y) / v);
  const z0 = header ? Math.max(.4, b.z || 0) : Math.max(0.1, b.z || 0);
  let spinY = 0;
  const kf = p.foot || 1; if (style === 'curl') spinY = -kf * (L0(p.team) ? 1 : -1) * (4 + R() * 4) * (.55 + p.s.te / 180);   // 右足の内側で蹴れば左へ曲がる
  else if (style === 'lace' && p.s.te > 78 && R() < .3 && d > 14) spinY = kf * (L0(p.team) ? 1 : -1) * (2 + R() * 3);   // 甲の外側にかかると逆へ逃げる
  const aimY0 = ty - 0.5 * spinY * tLine * tLine;
  const tx = gx + (L0(p.team) ? 3 : -3), dx = tx - b.x, dy = aimY0 - b.y, D = hyp(dx, dy);
  b.owner = null; b.pass = null; b.air = 0; b.last = p.team; b.noTouch = null;
  b.z = z0; b.vx = dx / D * v; b.vy = dy / D * v; b.spinY = spinY;
  const bar = over && R() < 0.3;
  const h1 = bar ? BAR_H + (R() - 0.5) * 0.1 : over ? 3.2 + R() * 2 : style === 'lob' ? (on ? 1.3 + R() * .8 : 2.8 + R()) : on ? 0.25 + R() * (style === 'curl' ? 2.0 : 1.9) : 0.3 + R() * 2.4;
  if (!header && has(p, '剛脚') && d > 20) traitFx(m, p, '剛脚', 12);
  b.shot = { team: p.team, shooter: p, goal, save, ty, on, header, h1, post: nearPost, bar, pk: !!(opt && opt.pk), big: !header && d < 12 && !(opt && opt.pk), style, d };
  endSetPlay(m, p);
  b.endH = 0; b.loftH = 0; b.air = 0;
  const tReach = Math.abs(gx - b.x) / Math.max(1, Math.abs(b.vx));
  b.vz = (h1 - z0) / tReach + 0.5 * GRAV * tReach;
  if (opt && opt.fk && m.wall) {   // 壁を越える弾道：壁の位置で2.2m以上
    const tw = 9.15 / Math.max(1, hyp(b.vx, b.vy)), zw = z0 + b.vz * tw - 0.5 * GRAV * tw * tw;
    if (zw < 2.25) { b.vz += (2.25 - zw) / tw; b.shot.h1 = z0 + b.vz * tReach - 0.5 * GRAV * tReach * tReach; if (b.shot.h1 > BAR_H) { b.shot.on = false; } }
    b.shot.fk = true;
  }
  if (opt && opt.fk && m.wall) { const tw = 9.15 / Math.max(1, hyp(b.vx, b.vy)); for (const q of m.wall.ps) mv(m, q, 'gest', { ty: 'wall', dt: -1.5, dur: 1.5 + tw + .55, jdt: tw * .9 + (R() - .5) * .08 }); }
  m.fx.push({ t: header ? 'header' : 'kick', p, dx, dy, power: 1, shot: true, v: dhypot(b.vx, b.vy, b.vz) });
  { const sdir = datan2(dy, dx), nm = style === 'dive' ? 'ダイビングヘッド' : style === 'bike' ? 'オーバーヘッドキック' : style === 'volley' ? 'ボレーシュート' : style === 'lob' ? 'ループシュート' : fk ? '直接フリーキック' : style === 'curl' ? 'コントロールカーブ' : style === 'lace' && d > 23 ? 'ロングシュート' : style === 'lace' && d > 16 ? 'ミドルシュート' : style === 'toe' ? 'トーキック' : opt && opt.first ? 'ダイレクトシュート' : null; b.shot.name = nm;
    if (style === 'head' || style === 'dive') mv(m, p, 'head', { z: b.z, ty: style === 'dive' ? 'dive' : 'jump', dir: sdir });
    else if (style === 'bike') { mv(m, p, 'acro', { ty: 'bike', ft: kf, z: b.z }); p.downT = 1.35; }
    else { mv(m, p, 'kick', { ft: opt && opt.ft || kf, ty: style === 'curl' ? 'in' : style === 'volley' ? 'volley' : style, dir: sdir, pw: style === 'lob' ? .45 : style === 'toe' ? .6 : style === 'in' ? .72 : style === 'curl' ? .8 : 1, z: b.z }); if (style === 'volley') mv(m, p, 'acro', { ty: 'side', big: 1, ft: kf, z: b.z }); }
    m.fx.push({ t: 'shot', p, gk, name: nm, d, style, big: b.shot.big, pk: b.shot.pk, fk: b.shot.fk }); }
  {
    const tPlane = Math.abs(gk.x - b.x) / Math.max(1, Math.abs(b.vx));
    const yAt = b.y + b.vy * tPlane + 0.5 * spinY * tPlane * tPlane;
    const side = Math.sign(yAt - gk.y) || 1, need = Math.abs(yAt - gk.y);
    let tyG = clamp(yAt, GY0 - 0.8, GY1 + 0.8);
    if (!save) tyG = yAt - side * (1.9 + R() * 0.6);                 // 決まるシュート：伸ばしても届かない
    const big = Math.abs(tyG - gk.y) > 0.7;
    // 反応：ジャンプ・メンタルが高いほど速い。遠いシュートは、ボールが届く瞬間に合わせて飛ぶ
    const react = Math.max(clamp(0.3 - (st(gk, 'ju') + st(gk, 'me')) / 1000, 0.12, 0.3) + (save ? 0 : 0.08), tPlane - (big ? 0.45 : 0.25) - 0.05);
    gk.diveS = { t: 0, react, dur: big ? 0.45 : 0.25, ty: tyG, spd: (big ? 5.5 + st(gk, 'ju') * 0.035 : 3.5) * (gk.duty === 'shot' ? 1.06 : 1), big, h: b.shot.h1 };
    if (gk.downT <= 0 && (on || need < 4) && !b.shot.pk) {
      const zP = Math.max(0, z0 + b.vz * tPlane - .5 * GRAV * tPlane * tPlane), t0 = Math.min(react, Math.max(.05, tPlane - .12)), hard = hyp(b.vx, b.vy) > 24 || zP > 1.8 || need > 1.1; b.shot.hard = hard || R() < .25;
      b.shot.dv = mv(m, gk, 'dive', { dt: t0, dtc: tPlane, x: gk.x, y: save ? yAt : gk.y + side * Math.min(need - .25, 2.6), z: save ? zP : Math.min(zP, 2.3), res: save ? (b.shot.hard ? 'parry' : 'catch') : 'miss' });
      m.fx.push({ t: 'dive', gk, side: Math.sign(tyG - gk.y) || side, save, react, big, h: b.shot.h1 });
    }
  }
}

// 頭上を越えるボールに、守備側が跳び上がって触る（ジャンプ力が高いほど高く・よく届く）
function airCut(m, dt) {
  const b = m.ball; if (b.air < 0.2 || b.shot || m.setPlay) return;
  const atk = b.pass ? b.pass.team : b.last;
  b.cutTried = b.cutTried || new Set();
  for (const p of m.side[1 - atk]) {
    if (p.off || p.role === 'GK' || p.downT > 0 || p.fool || b.cutTried.has(p)) continue;
    if (hyp(p.x - b.x, p.y - b.y) > 0.9) continue;
    const reach = 1.95 + st(p, 'ju') / 100 * .75;   // 頭が届く高さ：ふつうの選手で2.4m、跳躍の名手で2.7m
    if (b.z > reach || b.z < 1.4) continue; b.cutTried.add(p);
    if (R() > 0.75 * dpow(st(p, 'ju') / 100, 2) * (has(p, '跳躍') ? 1.3 : 1)) continue;
    m.fx.push({ t: 'jump', p }); m.fx.push({ t: 'header', p }); mv(m, p, 'head', { z: b.z, ty: 'jump' });
    if (has(p, '天空')) traitFx(m, p, '天空', 20);
    const out = L0(p.team) ? 1 : -1;
    b.air = 0; b.pass = null; b.last = p.team; b.lastP = p; b.headed = true; b.noTouch = { p, t: 0.3 };
    b.vx = out * (6 + R() * 6) + (R() - 0.5) * 6; b.vy = (R() - 0.5) * 10; b.vz = 2.5 + R() * 3;
    log(m, 'cut', p.team, `${p.name}が跳び上がってカット`);
    return;
  }
}
function landing(m) {
  const b = m.ball, z = b.z, atk = b.pass ? b.pass.team : b.last, cross = !!(b.pass && b.pass.cross);
  const gkHands = p => p.role === 'GK' && attA(p.team, p.x) < 0.16 && Math.abs(p.y - PH / 2) < 20;
  const c = m.players.filter(p => !p.off && !(p.downT > 0) && !p.fool && !(p.slideT > 0) && hyp(p.x - b.x, p.y - b.y) < (gkHands(p) ? 2.3 : 1.2 + p.s.ju / 100 * .45) && !(b.noTouch && b.noTouch.p === p));
  if (!c.length) return;
  let tot = 0;
  const w = c.map(p => {
    const d = hyp(p.x - b.x, p.y - b.y);
    let x = z > 1.4 ? dpow((st(p, 'ju') * 0.65 + st(p, 'ph') * 0.35) / 100, 5) * (1.2 - d / 2.6) : dpow((st(p, 'sp') * .4 + st(p, 'me') * .3 + st(p, 'tr') * .3) / 100, 3) * (1.2 - d / 2.2) * (p.team === atk ? 1.5 : 1);
    if (gkHands(p)) x *= p.claim ? 3.4 : 2.0;
    if (p.duty === 'stop') x *= 1.25;
    if (planOf(m, p.team) === 'wide' && p.team === atk && p.role !== 'GK') x *= 1.35;
    if (has(p, '跳躍') && z > 1.4) x *= 1.35;
    x = Math.max(0.01, x); tot += x; return x;
  });
  let r = R() * tot, win = c[0];
  for (let i = 0; i < c.length; i++) { r -= w[i]; if (r <= 0) { win = c[i]; break; } }
  const foes = c.filter(q => q.team !== win.team && q.role !== 'GK'), rival = foes.length > 0;
  if (z > 1.4) for (const q of foes) { tally(q, 'airL'); mv(m, q, 'head', { z, ty: 'jump', lose: 1 }); }   // 競り負けた選手も跳んでいる
  const wa = attA(win.team, win.x), away = L0(win.team) ? 1 : -1;
  b.headed = false; b.lob = false;
  if (win.role === 'GK') {
    mv(m, win, 'dive', { dt: -.42, dtc: 0, x: b.x, y: b.y, z, res: rival && R() < .4 ? 'parry' : 'catch' });
    if (rival && R() < .38) {   // 混みあった中では、こぶしで弾く
      const a = (R() - .5) * 1.5, v = 10 + R() * 4; b.owner = null; b.pass = null; b.last = win.team; b.lastP = win; b.noTouch = { p: win, t: .4 }; b.vx = away * dcos(a) * v; b.vy = dsin(a) * v; b.vz = 3.5 + R() * 2; m.fx.push({ t: 'punch', p: win }); log(m, 'save', win.team, `${win.name}がパンチングで逃れた`); return;
    }
    give(m, win); m.fx.push({ t: 'catch', p: win }); if (c.length > 1) tally(win, 'air'); if (cross) log(m, 'save', win.team, `${win.name}がクロスをつかんだ`); return;
  }
  if (z > 1.4 && has(win, '天空')) traitFx(m, win, '天空', 20);
  // 攻撃側：ゴール前なら、頭・ボレー・ダイビングヘッド・オーバーヘッドで合わせる
  if (win.team === atk && wa > 0.8 && Math.abs(win.y - PH / 2) < 14) {
    const dG = hyp(goalX(win.team) - win.x, PH / 2 - win.y), back = (goalX(win.team) - win.x) * (win.vx || .01) < 0 || R() < .3;
    const te = st(win, 'te');
    if (z > 1.4) { if (z < 2.2 && dG < 15 && te > 55 && R() < (back ? .3 : .1) + Math.max(0, te - 62) / 260) { shoot(m, win, false, { style: 'bike', first: 1 }); return; } if (R() < 0.84) { m.fx.push({ t: 'jump', p: win }); shoot(m, win, true); return; } }
    else if (dG < 17 && R() < .86) { if (z > .5 && dG < 14 && R() < .52) shoot(m, win, true, { dive: 1 }); else shoot(m, win, false, { style: 'volley', first: 1 }); return; }
  }
  if (z > 1.4 && win.team !== atk) {          // 守備側のヘディング：ゴールから遠ざけるクリア
    const ang = (R() - 0.5) * 1.4, v = 9 + st(win, 'ju') * 0.06;
    b.owner = null; b.pass = null; b.last = win.team; b.lastP = win; b.headed = true; b.noTouch = { p: win, t: 0.25 };
    b.vx = away * dcos(ang) * v; b.vy = dsin(ang) * v; b.vz = 3 + R() * 3;
    m.fx.push({ t: 'jump', p: win }); m.fx.push({ t: 'header', p: win, dx: b.vx, dy: b.vy, power: .5 }); mv(m, win, 'head', { z, ty: 'jump', dir: datan2(b.vy, b.vx) });
    if (rival) tally(win, 'air'); if (cross && R() < .5) log(m, 'cut', win.team, `${win.name}が頭でクリア`); return;
  }
  if (z > 1.4 && (rival || wa > .45) && R() < 0.5 + win.s.ju / 400) {
    let q = null, qs = 1e9;
    for (const x of m.side[win.team]) { if (x === win || x.off || x.role === 'GK') continue; const d = hyp(x.x - win.x, x.y - win.y); if (d > 4 && d < 18 && d < qs) { qs = d; q = x; } }
    if (q) {
      const tx = q.x + q.vx * 0.8, ty = q.y + q.vy * 0.8, dx = tx - b.x, dy = ty - b.y, D = hyp(dx, dy) || 1, T = 0.35 + D * 0.045;
      b.owner = null; b.last = win.team; b.lastP = win; b.headed = true; b.noTouch = { p: win, t: 0.25 }; b.pass = { team: win.team, to: q };
      b.vx = dx / T; b.vy = dy / T; b.vz = (0.3 - b.z) / T + 0.5 * GRAV * T; b.air = T; b.airT = T; b.endH = 0.3;
      m.fx.push({ t: 'jump', p: win }); m.fx.push({ t: 'header', p: win, dx, dy, power: .4 }); mv(m, win, 'head', { z, ty: rival || z > 1.8 ? 'jump' : 'stand', dir: datan2(dy, dx) }); if (rival) tally(win, 'air');
      log(m, 'postplay', win.team, `${win.name}が頭で${q.name}へ落とす`); return;
    }
  }
  const vin = hyp(b.vx, b.vy, b.vz);
  if (z > 1.4) mv(m, win, 'head', { z, ty: rival || z > 1.8 ? 'jump' : 'stand' }); else trapMv(m, win, vin);
  give(m, win); b.vx = win.vx * 0.4 + b.vx * .08; b.vy = win.vy * 0.4 + b.vy * .08; b.vz = Math.min(0, b.vz); win.touchCd = .2; m.fx.push({ t: 'touch', p: win, trap: true, v: vin });
  if (c.length > 1) tally(win, 'air');
  if (rival && z > 1.4 && R() < 0.25) log(m, 'air', win.team, `${win.name}が空中戦を制した`);
}

function cornerTaker(m, team) { return m.side[team].filter(p => p.role === 'MF' || p.role === 'FW').sort((a, b) => (b.s.k + b.s.te) - (a.s.k + a.s.te))[0]; }
const inBox = (team, x, y) => attA(team, x) > 1 - 16.5 / PW && Math.abs(y - PH / 2) < 20.16;   // teamが攻める側のペナルティエリア
function lastDefA(m, team) {   // teamが守る時の、後ろから2人目（GK含む）の位置（攻撃側の座標）
  const xs = m.side[team].filter(q => !q.off).map(q => 1 - attA(team, q.x)).sort((a, c) => c - a);
  return xs[1] !== undefined ? xs[1] : 1;
}
function isOffside(m, q, bx) {
  if (q.role === 'GK') return false;
  const a = attA(q.team, q.x);
  return a > 0.5 && a > attA(q.team, bx) + 0.003 && a > lastDefA(m, 1 - q.team) + 0.003;
}
// 決定機阻止：ファールを受けた選手とゴールの間に、守備側のフィールドプレーヤーがいない
// 1対1：ドリブルの選手とゴールの間に、守備側のフィールドの選手がいない
function oneOnOne(m, gk, o) {
  const a = attA(o.team, o.x); if (a < (gk.duty === 'sweep' ? 0.64 : 0.72) || Math.abs(o.y - PH / 2) > 22) return false;
  for (const q of m.side[gk.team]) { if (q === gk || q.off || q.role === 'GK') continue; if (attA(o.team, q.x) > a - 0.01 && Math.abs(q.y - o.y) < 7) return false; }
  return true;
}
// キーパーが足元に飛び込む：ジャンプ・メンタルが高いほど奪える。ペナルティエリアの外では手を使えないので弾き出すだけ
function gkDown(g, b) { g.lie = 1.5; g.downT = 1; g.dcd = Math.max(g.dcd || 0, 2.2 + R() * .6); g.hx = b.x - g.x; g.hy = b.y - g.y; }
function smother(m, gk, o) {
  gk.tcd = 1.6;
  const b = m.ball, ok = R() < clamp(0.3 + (st(gk, 'ju') + st(gk, 'me')) / 420 - st(o, 'kp') / 380 + (has(gk, '守護神') ? 0.1 : 0), 0.15, 0.85), sd = Math.sign(o.y - gk.y) || 1;
  m.fx.push({ t: 'dive', gk, side: sd, save: ok, react: 0, big: false, h: 0.2, one: 1 }); endDuel(o);
  if (!ok) {
    // 横へ持ち出してかわす
    mv(m, gk, 'dive', { dt: -.12, dtc: .2, x: gk.x + (b.x - gk.x) * .8, y: gk.y + (b.y - gk.y) * .8, z: .15, res: 'miss' }); gk.downT = 1.3; o.skill = null;
    if (startSkill(m, o, o.tech && techLv(o.tech['切り返し']) > 1 ? '切り返し' : 'アウトサイドカット', 0, null)) { o.skill.ok = true; o.skill.how = 'ok'; }
    log(m, 'tackle', o.team, `${o.name}がキーパーをかわした`); m.fx.push({ t: 'roundgk', p: o, gk }); return;
  }
  const inbox = attA(gk.team, gk.x) < 0.157 && Math.abs(gk.y - PH / 2) < 20;
  mv(m, gk, 'dive', { dt: -.24, dtc: 0, x: b.x, y: b.y, z: Math.max(.15, b.z), res: inbox ? 'catch' : 'parry' }); tally(gk, 'sv');
  if (inbox) { give(m, gk); gk.feet = false; gkDown(gk, b); log(m, 'save', gk.team, `${gk.name}が飛び出して${o.name}の足元を止めた`); }
  else { const away = L0(gk.team) ? 1 : -1; gk.downT = 1.1; b.owner = null; b.pass = null; b.last = gk.team; b.lastP = gk; b.noTouch = { p: gk, t: 0.3 }; b.vx = away * (8 + R() * 6); b.vy = (R() - 0.5) * 12; b.vz = 2 + R() * 2; log(m, 'save', gk.team, `${gk.name}が飛び出してクリア`); }
  if (R() < .45) fallP(m, o); else { o.stagT = 0.5; mv(m, o, 'gest', { ty: 'hop', dt: -.1, dur: .55 }); }
}
function denying(m, f, v) {
  if (attA(v.team, v.x) < 0.62) return false;
  for (const q of m.side[f.team]) { if (q === f || q.role === 'GK' || q.off) continue; if (attA(v.team, q.x) > attA(v.team, v.x)) return false; }
  return true;
}
function callFoul(m, f, v, sev) {
  const b = m.ball;
  if (m.restart || m.pause > 0 || f.off || v.off) return;
  m.fouls = (m.fouls || [0, 0]); m.fouls[f.team]++;
  const box = inBox(v.team, v.x, v.y) && f.role !== 'GK' || inBox(v.team, v.x, v.y) && f.role === 'GK';
  let card = null;
  const hot = clamp(1 + (65 - f.s.me) * 0.045, 0.45, 2.2);   // メンタルが低いほどカードをもらいやすい（メンタル50で約1.7倍、80で約0.45倍）
  if (f.role !== 'GK' && denying(m, f, v) && !box && R() < 0.75) card = 'red';
  else if (sev > 0.8 && f.s.me < 55 && R() < 0.06 * hot) card = 'red';   // カッとなって一発退場
  else if (sev > 0.4 && R() < clamp((sev - 0.22) * hot, 0, 0.95)) card = 'yellow';
  if (card === 'yellow' && f.yellow) card = 'red2';   // 2枚目のイエローで退場
  if (card === 'yellow') f.yellow = true;
  if (card) giveKcard(m, f, '合気道');
  if (card) {   // カードは選手個人に記録する
    m.cards = m.cards || [[], []]; const L = m.cards[f.team]; let c = L.find(x => x.p === f);
    if (!c) L.push(c = { p: f, name: f.name, y: 0, r: false });
    if (card === 'yellow') c.y = 1; else if (card === 'red2') { c.y = 2; c.r = true; } else c.r = true;
  }
  log(m, 'foul', f.team, `${f.name}のファール${card === 'yellow' ? '　イエローカード' : card === 'red2' ? '　2枚目のイエローで退場' : card ? '　レッドカード！ 一発退場' : ''}`);
  m.fx.push({ t: 'foul', f, v, card });
  // アドバンテージ：ファールを受けた側がボールを保ち、攻撃が続くなら流す
  const keep = b.owner && b.owner.team === v.team && b.owner !== v || (b.owner === v && v.stagT <= 0 && v.downT <= 0);
  if (!box && keep && attA(v.team, b.x) > 0.5 && R() < 0.75) {
    log(m, 'adv', v.team, 'アドバンテージ'); m.fx.push({ t: 'advantage', team: v.team, card, f });
    if (card && card !== 'yellow') sendOff(m, f);
    return;
  }
  if (card && card !== 'yellow') sendOff(m, f);
  setRestart(m, box ? 'pk' : 'fk', v.team, clamp(v.x, 1, PW - 1), clamp(v.y, 1, PH - 1));
  if (box) m.fx.push({ t: 'pkcall', team: v.team });
}
function sendOff(m, p) {
  if (p.role === 'GK') {   // キーパーが退場：一番背の高いフィールドの選手がゴールに入り、控えのGKがいれば交代で入れる
    const side = m.side[p.team], q = side.filter(x => !x.off && x !== p).sort((a, c) => (c.s.ju + c.s.ph) - (a.s.ju + a.s.ph))[0];
    if (q) {
      const qi = q.i; [side[0], side[qi]] = [q, p]; [p.i, q.i] = [qi, 0]; [p.home, q.home] = [q.home, p.home]; [p.pos, q.pos] = [q.pos, 'GK']; [p.role, q.role] = [q.role, 'GK'];
      p.off = true; p.x = PW / 2 + (L0(p.team) ? -8 : 8); p.y = -6; p.vx = p.vy = 0;
      if (m.ball.owner === p) m.ball.owner = null;
      const g = m.bench && m.bench[p.team].find(d => d.pos === 'GK');
      if (g) subIn(m, p.team, q, g); else log(m, 'sub', p.team, `${q.name}がゴールマウスに入る`);
      return;
    }
  }
  p.off = true; p.x = PW / 2 + (L0(p.team) ? -8 : 8); p.y = -6; p.vx = p.vy = 0;
  if (m.ball.owner === p) m.ball.owner = null;
}
// ファールになりやすさ：後ろから・勢いがある・スライディング・技術が低いと危ない
function foulRisk(f, v, behind, speed, slide) {
  return clamp((has(f, '闘志') ? 0.12 : 0.06) + (behind ? 0.32 : 0) + (slide ? 0.2 : 0) + Math.max(0, speed - 5) * 0.04 + (1 - f.s.tkl / 100) * 0.25 + clamp((68 - f.s.me) * 0.006, -0.08, 0.15), 0.02, 0.85);
}
function pkShot(m, p, side, power) {
  const gk = m.side[1 - p.team][0];
  shoot(m, p, false, { aim: side * (0.55 + R() * 0.4), power, pk: true });
  // キーパーは蹴る前に山を張る（メンタルが高いと読みが当たりやすい）
  const b = m.ball, S = b.shot, guessRight = R() < 0.32 + gk.s.me / 600, gside = guessRight ? side : -side;
  if (gk.diveS) { gk.diveS.react = 0.04; gk.diveS.ty = PH / 2 + gside * (2.2 + R() * 1.0); gk.diveS.big = true; gk.diveS.dur = 0.45; gk.diveS.spd = 7.5; }
  const tp = Math.abs(gk.x - b.x) / Math.max(1, Math.abs(b.vx)), hit = guessRight && Math.abs((b.y + b.vy * tp) - (gk.diveS ? gk.diveS.ty : gk.y)) < 1.55;
  if (S) S.dv = mv(m, gk, 'dive', { dt: Math.max(.02, tp - .42), dtc: tp, x: gk.x, y: hit ? b.y + b.vy * tp : PH / 2 + gside * 2.7, z: hit ? Math.min(2.2, S.h1) : .5 + R() * .9, res: hit ? 'parry' : 'miss' });
  m.fx.push({ t: 'dive', gk, side: gside, react: 0.04, big: true, h: S ? S.h1 : 1 });
  if (m.setPlay) m.setPlay = null;
}
function setRestart(m, kind, team, x, y, top) {
  const b = m.ball;
  if (kind === 'ck' || kind === 'fk' || kind === 'ifk' || kind === 'fkd') m.lastSP = { team, t: m.t };
  b.owner = null; b.shot = null; b.pass = null; b.spinY = 0; b.air = 0;
  let sx, sy, taker;
  if (kind === 'gk') { taker = m.side[team][0]; sx = toX(team, 0.05); sy = PH / 2; }
  else if (kind === 'ck') { taker = cornerTaker(m, team); sx = goalX(team) + (L0(team) ? -0.5 : 0.5); sy = top ? 0.5 : PH - 0.5; }
  else if (kind === 'pk') { taker = m.side[team].filter(q => !q.off && q.role !== 'GK').sort((a, c) => (c.s.k + c.s.me) - (a.s.k + a.s.me))[0]; sx = toX(team, 1 - 11 / PW); sy = PH / 2; }
  else if (kind === 'fk' || kind === 'ifk') {
    sx = x; sy = y;
    const dGoal = hyp(goalX(team) - x, PH / 2 - y);
    const direct = kind === 'fk' && dGoal < 32 && attA(team, x) > 0.6;
    taker = direct ? m.side[team].filter(q => !q.off && q.role !== 'GK').sort((a, c) => (c.s.k * 0.6 + c.s.te * 0.4) - (a.s.k * 0.6 + a.s.te * 0.4))[0] : nearestOut(m, team, x, y);
    if (direct) kind = 'fkd';
  }
  else { taker = nearestOut(m, team, x, y); sx = x; sy = y; }
  const stop = kind === 'fk' || kind === 'fkd' || kind === 'ifk' || kind === 'pk', near = hyp(b.x - sx, b.y - sy) < 2.5;
  m.restart = { kind, team, top, sx, sy, taker, t: 0, placed: stop && near };
  if (stop) { if (near) { b.x = sx; b.y = sy; b.z = 0; b.vx = b.vy = b.vz = 0; } else { b.vx *= .4; b.vy *= .4; b.vz = 0; } m.fx.push({ t: 'whistle', k: 'foul' }); }
  m.fx.push({ t: 'out', k: kind, team, p: taker, far: near ? 0 : 1 });
  placeSetPiece(m);
}
function placeSetPiece(m) {
  const r = m.restart; m.wall = null;
  for (const p of m.players) p.cs = null;
  if (r.kind === 'fkd') {
    // 壁：ボールとゴール中央を結ぶ線上、9.15m の位置に横並び
    const gx = goalX(r.team), dx = gx - r.sx, dy = PH / 2 - r.sy, d = hyp(dx, dy), ux = dx / d, uy = dy / d;
    const wx = r.sx + ux * 9.15, wy = r.sy + uy * 9.15, n = d < 22 ? 4 : 3;
    const def = m.side[1 - r.team].filter(q => !q.off && q.role !== 'GK').sort((a, c) => hyp(a.x - wx, a.y - wy) - hyp(c.x - wx, c.y - wy)).slice(0, n);
    def.forEach((q, i) => { const o = (i - (n - 1) / 2) * 0.75 + 0.35; q.cs = { x: wx - uy * o, y: wy + ux * o, wall: true }; });
    m.wall = { x1: wx - uy * (-(n - 1) / 2 * 0.75 + 0.35 - 0.45), y1: wy + ux * (-(n - 1) / 2 * 0.75 + 0.35 - 0.45), x2: wx - uy * ((n - 1) / 2 * 0.75 + 0.35 + 0.45), y2: wy + ux * ((n - 1) / 2 * 0.75 + 0.35 + 0.45), team: 1 - r.team, ps: def };
    for (const q of m.side[r.team]) if (q !== r.taker && !q.off && q.role !== 'GK' && (q.role === 'FW' || q.pos === 'CB' || q.role === 'MF' && R() < 0.5)) q.cs = { x: toX(r.team, 0.86 + R() * 0.08), y: PH / 2 + (R() - 0.5) * 22 };
    for (const q of m.side[1 - r.team]) if (!q.cs && !q.off && q.role !== 'GK') q.cs = { x: toX(q.team, 0.05 + R() * 0.1), y: PH / 2 + (R() - 0.5) * 24 };
  } else if (r.kind === 'ck') {
    for (const p of m.players) { if (p === r.taker || p.role === 'GK' || p.off) continue;
      if (p.team === r.team) { if (p.role === 'FW' || (p.role === 'MF' && p.home[0] > 0.4) || p.pos === 'CB' && R() < 0.6) p.cs = { x: toX(r.team, 0.86 + R() * 0.085), y: PH / 2 + (R() - 0.5) * 17 }; }
      else p.cs = { x: toX(p.team, 0.035 + R() * 0.10), y: PH / 2 + (R() - 0.5) * 18 }; }
  } else if (r.kind === 'pk') {
    // PK：キッカーとGK以外はペナルティエリアの外
    for (const q of m.players) {
      if (q === r.taker || q.role === 'GK' || q.off) continue;
      q.cs = { x: toX(r.team, 1 - 19 / PW - R() * 0.05), y: PH / 2 + (R() - 0.5) * 34 };
    }
  }
}
function setPieceStart(m, r, tk) {
  const b = m.ball;
  b.x = r.sx; b.y = r.sy; b.z = 0; b.vx = b.vy = b.vz = 0; seat(tk, r.sx - (L0(r.team) ? 0.6 : -0.6), r.sy);
  for (const q of m.players) if (q.cs && q.cs.wall) seat(q, q.cs.x, q.cs.y);
  give(m, tk); tk.dcd = r.kind === 'pk' ? 1.9 : r.kind === 'fkd' ? 1.5 : 0.7;
  m.setPlay = { type: r.kind, taker: tk, team: r.team };
  if (r.kind === 'pk') { const gk = m.side[1 - r.team][0]; seat(gk, toX(1 - r.team, 0) + (L0(r.team) ? -0.3 : 0.3), PH / 2); log(m, 'pk', r.team, `PK！ キッカーは${tk.name}`); m.fx.push({ t: 'pkready', p: tk, gk }); }
  if (r.kind === 'fkd') { log(m, 'fk', r.team, `直接狙える位置でのフリーキック（${tk.name}）`); m.fx.push({ t: 'fkready', p: tk }); }
}
// 遠くにいる時だけ、その場所へ移す（画面はそこで切りかわる）
function seat(p, x, y) { if (hyp(p.x - x, p.y - y) > 3.2) { p.x = x; p.y = y; p.vx = p.vy = 0; p.face = null; } }
function restartBall(m, dt) {
  const r = m.restart, b = m.ball;
  r.t += dt;
  if (!r.placed) {   // 外へ転がっていくボール
    b.x += b.vx * dt; b.y += b.vy * dt; const f = dexp(-2.5 * dt); b.vx *= f; b.vy *= f;
    if (b.z > 0 || b.vz > 0) { b.vz -= GRAV * dt; b.z = Math.max(0, b.z + b.vz * dt); if (b.z === 0) b.vz = Math.abs(b.vz) > 2 ? -b.vz * 0.4 : 0; }
    if (r.t > 0.9) { r.placed = true; b.x = r.sx; b.y = r.sy; b.z = 0; b.vx = b.vy = b.vz = 0; }
    return;
  }
  const tk = r.taker;
  const minWait = r.kind === 'pk' ? 3.4 : r.kind === 'fkd' ? 3.2 : r.kind === 'fk' || r.kind === 'ifk' ? 1.4 : r.kind === 'ck' ? 2.6 : r.kind === 'gk' ? 1.9 : 1.2;
  if ((hyp(tk.x - r.sx, tk.y - r.sy) < (r.kind === 'ti' ? .3 : 1.6) && r.t > minWait) || r.t > (r.kind === 'ck' ? 5.2 : 6)) {
    m.restart = null;
    if (r.kind === 'gk') goalKick(m, r.team); else if (r.kind === 'ck') corner(m, r.team, r.top, tk);
    else if (r.kind === 'ti') throwIn(m, r.team, r.sx, r.sy, tk);
    else setPieceStart(m, r, tk);
  }
}
function corner(m, team, top, tk) {
  const s = m.side[team], b = m.ball, taker = tk || cornerTaker(m, team);
  b.x = goalX(team) + (L0(team) ? -0.5 : 0.5); b.y = top ? 0.5 : PH - 0.5; b.z = 0; b.vx = b.vy = b.vz = 0; seat(taker, b.x, b.y);
  give(m, taker); taker.dcd = 1.5;
  m.setPlay = { type: 'corner', taker, team }; m.fx.push({ t: 'ckready', p: taker });
  for (const p of m.players) {
    if (p.cs && !p.cs.wall) continue; p.cs = null;
    if (p === taker || p.role === 'GK') continue;
    if (p.team === team && (p.role === 'FW' || (p.role === 'MF' && p.home[0] > 0.4) || p.pos === 'CB' && R() < 0.5))
      p.cs = { x: toX(team, 0.86 + R() * 0.09), y: PH / 2 + (R() - 0.5) * 20 };
    else if (p.team !== team)
      p.cs = { x: toX(p.team, 0.04 + R() * 0.11), y: PH / 2 + (R() - 0.5) * 24 };
  }
  mv(m, taker, 'gest', { ty: 'call', dt: .35, dur: 1.0, s: -taker.foot });
  log(m, 'corner', team, `コーナーキック（${taker.name}）`);
}

function goalKick(m, team) {
  const gk = m.side[team][0], b = m.ball;
  b.x = toX(team, 0.05); b.y = PH / 2; b.z = 0; b.vx = b.vy = b.vz = 0; seat(gk, b.x - (L0(team) ? 1.5 : -1.5), b.y);
  m.setPlay = { type: 'gk', taker: gk, team }; give(m, gk); gk.dcd = 0.9;
}

function throwIn(m, team, x, y, tk) {
  let best = tk || null, bd = 1e9;
  if (!best) for (const p of m.side[team]) { if (p.role === 'GK' || p.off) continue; const d = hyp(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } }
  const b = m.ball; if (hyp(best.x - x, best.y - y) > 1.2) { best.x = x; best.y = y; best.vx = best.vy = 0; }
  m.setPlay = { type: 'ti', taker: best, team }; give(m, best); best.dcd = 1.05; best.post = null; best.face = datan2(b.y - best.y, b.x - best.x);
}

// ネット：奥（上0.6m〜下2.2mの斜め）・横・天井。網が勢いを吸収し、ボールは落ちて転がる
function netBallStep(m, dt) {
  const b = m.ball, dir = m.netBall.side === 1 ? 1 : -1, line = dir > 0 ? PW : 0, r = 0.11;
  b.vz -= GRAV * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  if (b.z < 0) { b.z = 0; b.vz = b.vz < -1.2 ? -b.vz * 0.45 : 0; }
  if (b.z < 0.02) { const sp0 = hyp(b.vx, b.vy); if (sp0 > 0) { const ns = Math.max(0, sp0 - (FRIC * sp0 * sp0 + LFRIC) * dt * 1.6); b.vx *= ns / sp0; b.vy *= ns / sp0; } }
  const depth = 0.6 + 1.6 * (1 - clamp(b.z / BAR_H, 0, 1)), backX = line + dir * (depth - r);
  if ((b.x - backX) * dir > 0) { b.x = backX; if (b.vx * dir > 0) { const imp = Math.abs(b.vx); b.vx = -b.vx * 0.12; b.vy *= 0.5; b.vz = b.vz * 0.4 - 0.3; m.fx.push({ t: 'net', v: imp, y: b.y, z: b.z }); } }
  if (b.y < GY0 + r) { b.y = GY0 + r; if (b.vy < 0) { m.fx.push({ t: 'net', v: Math.abs(b.vy) * 0.5, y: b.y, z: b.z, side: true }); b.vy = -b.vy * 0.15; b.vx *= 0.6; } }
  if (b.y > GY1 - r) { b.y = GY1 - r; if (b.vy > 0) { m.fx.push({ t: 'net', v: Math.abs(b.vy) * 0.5, y: b.y, z: b.z, side: true }); b.vy = -b.vy * 0.15; b.vx *= 0.6; } }
  if (b.z > BAR_H - r) { b.z = BAR_H - r; if (b.vz > 0) b.vz = -b.vz * 0.2; }
  if ((b.x - line) * dir < 0.15) { b.x = line + dir * 0.15; if (b.vx * dir < 0) b.vx = -b.vx * 0.3; }
}
function goalScored(m, s) {
  const b = m.ball, p = s.shooter;
  m.score[s.team]++; { const g0 = m.side[1 - s.team][0]; if (g0) { g0.conceded = (g0.conceded || 0) + 1; if (g0.conceded === 3) giveKcard(m, g0, 'ビデオ研究'); } }
  if (s.on === undefined) m.shots[s.team]++;
  if (s.og) {
    m.ont[s.team]++;
    m.goals.push({ team: s.team, name: `${p.name}（OG）`, min: minute(m), og: true });
    log(m, 'goal', s.team, `${p.name}のオウンゴール… ${m.score[0]}-${m.score[1]}`);
    m.fx.push({ t: 'goal', team: s.team, p, og: true });
    m.netBall = { side: b.x > PW / 2 ? 1 : 0 };
    b.spinY = 0; b.shot = null; b.owner = null; b.pass = null;
    m.pause = 5; m.pending = () => kickoff(m, 1 - s.team);
    m.celeb = { team: s.team, scorer: null, cx: goalX(s.team) + (L0(s.team) ? -4 : 4), cy: PH / 2, t: 0 }; for (const q of m.players) q.hugT = 0;
    return;
  }
  if (p.traits && has(p, '冷静') && (m.t > MATCH_T * 0.75 || (m.setPlay && m.setPlay.type === 'pk'))) traitFx(m, p, '冷静', 5);
  else if (p.traits && has(p, '冷静') && m.score[s.team] === m.score[1 - s.team] + 1 && m.t > MATCH_T * 0.5) traitFx(m, p, '冷静', 5);          // こぼれ球などシュート以外で入ったゴール
  if (!s.on) m.ont[s.team]++;                          // ゴールは必ず枠内シュートに数える
  { const ct = 1 - s.team, g0 = m.side[ct][0];   // 失点の形で守備側にカード
    if (m.lastSP && m.lastSP.team === s.team && m.t - m.lastSP.t < 10) giveKcard(m, g0, 'セットプレー');
    else if (s.header) giveKcard(m, m.side[ct].filter(q => !q.off && q.role !== 'GK').sort((a, c) => hyp(a.x - p.x, a.y - p.y) - hyp(c.x - p.x, c.y - p.y))[0], 'マンツーマン');
    else if (m.trans && m.trans.team === s.team) giveKcard(m, g0, 'カウンター');
    else if (p.wasRun) giveKcard(m, g0, 'ラインコントロール'); }
  m.goals.push({ team: s.team, name: p.name, min: minute(m) }); tally(p, 'g'); if (p.astFrom && p.astFrom !== p) tally(p.astFrom, 'a');
  log(m, 'goal', s.team, `${p.name}${s.header ? 'のヘディング' : ''}がゴール！ ${m.score[0]}-${m.score[1]}`);
  m.fx.push({ t: 'goal', team: s.team, p, name: s.name, d: s.d, style: s.style, ast: p.astFrom && p.astFrom !== p ? p.astFrom : null, n: m.goals.filter(g => g.name === p.name && g.team === s.team).length, pk: s.pk, fk: s.fk, header: s.header });
  m.netBall = { side: b.x > PW / 2 ? 1 : 0 };
  b.spinY = 0; b.shot = null; b.owner = null; b.pass = null;
  m.pause = 7.4; m.pending = () => kickoff(m, 1 - s.team);
  const cy = p.y < PH / 2 ? 4 : PH - 4, cx = goalX(s.team) + (L0(s.team) ? -5 : 5), own = m.goals.filter(g => g.name === p.name && g.team === s.team).length;
  m.celeb = { team: s.team, scorer: !p.off && p.team === s.team ? p : null, cx, cy, t: 0, on: 0, ty: CELEB[(nameHash(p.name) + own * 2) % CELEB.length] }; for (const q of m.players) q.hugT = 0;
}

function ballStep(m, dt) {
  const b = m.ball;
  if (b.noTouch) { b.noTouch.t -= dt; if (b.noTouch.t <= 0) b.noTouch = null; }
  if (m.restart) { restartBall(m, dt); return; }
  const P0 = m.setPlay;
  if (P0 && b.owner === P0.taker) {
    if (P0.type === 'ti') {   // スローイン：頭の上に構え、後ろへ引いて投げる
      const o = b.owner, d = -o.dcd, q = v => v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v), bk = q((d + .42) / .26) * (1 - q((d + .14) / .14)), g = q((d + .14) / .16), f = (.16 + (-.36) * bk) * (1 - g) + .62 * g, h = (1.85 + .06 * bk) * (1 - g) + 1.61 * g;
      o.face = (o.face == null ? o.lookF || 0 : o.face); if (o.lookF != null) o.face += clamp(angd(o.lookF, o.face), -6 * dt, 6 * dt); const k = 1 - dexp(-(d < -.75 ? 9 : 40) * dt), tx = o.x + dcos(o.face) * f, ty = o.y + dsin(o.face) * f;
      b.vx = b.vy = b.vz = 0; b.x += (tx - b.x) * k; b.y += (ty - b.y) * k; b.z += (h - .11 - b.z) * k; return;
    }
    b.vx = b.vy = b.vz = 0; b.z = 0; return;
  }
  if (b.owner && b.owner.role === 'GK' && !b.owner.feet) {   // キーパーは手で持つ：手の位置へなめらかに
    if (b.owner.lie > 0) { const o = b.owner; o.lie -= dt; if (o.lie > .42) { b.vx = b.vy = b.vz = 0; b.x = o.x + o.hx; b.y = o.y + o.hy; b.z += (.16 - b.z) * Math.min(1, dt * 9); return; } }
    if (b.owner.punt) { const o = b.owner, P = o.punt, f = L0(o.team) ? 1 : -1; P.t -= dt; const q = .33 - P.t; b.vx = b.vy = 0; b.x += (o.x + f * .62 - b.x) * Math.min(1, dt * 16); b.y += (o.y + (o.foot || 1) * f * .12 - b.y) * Math.min(1, dt * 10); b.z = Math.max(.2, 1.0 - 4.9 * q * q); if (o.holdEv) { o.holdEv.t1 = m.T; o.holdEv = null; } if (P.t <= 0) { o.punt = null; passTo(m, o, P.q, true); } return; }
    const o = b.owner, sp = hyp(o.vx, o.vy); let fx = L0(o.team) ? 1 : -1, fy = 0; if (sp > 0.3) { fx = o.vx / sp; fy = o.vy / sp; }
    const k = 1 - dexp(-14 * dt), hx = o.x + fx * 0.35, hy = o.y + fy * 0.35;
    b.vx = (hx - b.x) * k / dt; b.vy = (hy - b.y) * k / dt; b.x += (hx - b.x) * k; b.y += (hy - b.y) * k; b.z += (1.0 - b.z) * k; b.vz = 0;
    return;
  }
  if (b.owner && b.owner.skill) { skillStep(m, b.owner, dt); return; }
  if (b.owner) dribbleTouch(m, b.owner, dt);
  b.x += b.vx * dt; b.y += b.vy * dt;
  // 高さ：重力・バウンド
  if (b.z > 0 || b.vz > 0) {
    b.vz -= GRAV * dt; b.z += b.vz * dt;
    if (!b.shot && b.air <= 0) { const v = hyp(b.vx, b.vy, b.vz); if (v > 0) { const k = Math.max(0, v - DRAG * v * v * dt) / v; b.vx *= k; b.vy *= k; b.vz *= k; } }
    if (b.z <= 0) {
      b.z = 0;
      if (b.vz < 0 && !b.shot) {
        const imp = -b.vz, ff = 1 - 0.25 * clamp((imp - 0.5) / 12, 0, 1);
        b.vz = Math.max(imp * BOUNCE - LBOUNCE, 0); if (b.vz < 0.5) b.vz = 0;
        if (b.lob) { b.lob = false; b.vx *= .62; b.vy *= .62; }   // 高く上がったボールは、最初に落ちた所で勢いが落ちる
        b.vx *= ff; b.vy *= ff; if (imp > 2) m.fx.push({ t: 'bounce', v: imp });
      } else b.vz = 0;
    }
  }
  if (b.shot && b.spinY) b.vy += b.spinY * dt;
  if (b.air > 0) airCut(m, dt);
  if (b.air > 0) { b.air -= dt; if (b.air <= 0) { b.air = 0; b.lob = true; landing(m); if (b.owner || b.shot) return; } }
  else if (!b.shot) {
    if (b.z < 0.03) { const sp0 = hyp(b.vx, b.vy), rk = RAIN ? 0.72 : 1; if (sp0 > 0) { const ns = Math.max(0, sp0 - (FRIC * sp0 * sp0 + LFRIC) * rk * dt); b.vx *= ns / sp0; b.vy *= ns / sp0; } }
  }
  if (b.shot && !b.shot.passedGK) {
    const s = b.shot, gk = m.side[1 - s.team][0];
    if (attA(s.team, b.x) >= attA(s.team, gk.x) - 0.005) {
      s.passedGK = true; if (s.dv) s.dv.t = m.T;
      const diving = gk.diveS && gk.diveS.big, gd = has(gk, '守護神') ? 0.25 : 0, reachY = (diving ? 1.55 : 0.85) + gd, reachZ = diving ? 2.3 : 2.5;
      if (!(Math.abs(b.y - gk.y) < reachY && b.z < reachZ && gk.downT <= 0)) { if (s.dv) s.dv.res = 'miss'; return; }     // 届かない
      m.fx.push({ t: 'save', gk }); tally(gk, 'sv');
      if (has(gk, '守護神')) traitFx(m, gk, '守護神', 25);
      const hard = s.hard !== undefined ? s.hard : hyp(b.vx, b.vy) > 24 || b.z > 1.8 || Math.abs(b.y - gk.y) > 1.1 || R() < .25;
      if (!s.dv) s.dv = mv(m, gk, 'dive', { dt: -.2, dtc: 0 }); Object.assign(s.dv, { x: b.x, y: b.y, z: b.z, res: hard ? 'parry' : 'catch' });
      m.fx.push({ t: 'saved', gk, p: s.shooter, hard, big: s.big || diving && Math.abs(b.y - gk.y) > .9, name: s.name, v: hyp(b.vx, b.vy) });
      if (hard) {
        log(m, 'save', gk.team, `${s.shooter.name}のシュート、${gk.name}が弾き出す`); shotFailed(m, s);
        const out = L0(s.team) ? 1 : -1, sp0 = hyp(b.vx, b.vy) * 0.35; b.shot = null; b.spinY = 0; b.last = gk.team;
        if (R() < 0.66) { b.vx = b.vx * 0.3; b.vy = (b.y < PH / 2 ? -1 : 1) * (4 + sp0 * 0.6); b.vz = 2 + R() * 3; }   // ゴールの外へ弾き出す
        else { b.vx = -b.vx * 0.25; b.vy = (b.y < gk.y ? -1 : 1) * (3 + sp0 * 0.5) + b.vy * 0.2; b.vz = 2 + R() * 3; }   // 前へ弾く
      }
      else { log(m, 'save', gk.team, `${s.shooter.name}のシュート、${gk.name}ががっちりキャッチ`); shotFailed(m, s); give(m, gk); gk.feet = false; gk.dcd = (diving ? 2.4 : 1.5) + R() * 0.8; if (diving) { gk.lie = 1.75; gk.hx = b.x - gk.x; gk.hy = b.y - gk.y; } }
      return;
    }
  }
  // シュートブロック：コースに入った守備者が体で止める（こぼれてコーナーになることも）
  if (b.shot && b.z < 1.7) {
    for (const q of m.side[1 - b.shot.team]) {
      if (q.off || q.role === 'GK' || (b.shot.tested || (b.shot.tested = new Set())).has(q)) continue;
      if (hyp(q.x - b.x, q.y - b.y) < 0.75) {
        b.shot.tested.add(q);
        if (R() < 0.5 + q.s.ph / 400) {
          const sp0 = hyp(b.vx, b.vy), keep = 0.25 + R() * 0.35, ang = (R() - 0.5) * 2.4;
          const nvx = b.vx * keep, nvy = b.vy * keep; b.vx = nvx * dcos(ang) - nvy * dsin(ang); b.vy = nvx * dsin(ang) + nvy * dcos(ang); b.vz = 1 + R() * 4;
          mv(m, q, 'react', { ty: 'block', dt: -.2, dur: .8, s: R() < .5 ? 1 : -1 }); tally(q, 'tk'); log(m, 'block', q.team, `${q.name}がシュートをブロック`); m.fx.push({ t: 'bump', a: q, c: q, v: sp0 / 5 }); m.fx.push({ t: 'block', p: q });
          b.shot = null; b.spinY = 0; b.last = q.team; b.lastP = q; return;
        }
      }
    }
  }
  if (m.wall && b.shot && !b.shot.wallDone) {
    const W = m.wall, px = b.x - b.vx * dt, py = b.y - b.vy * dt;
    const crossed = segX(px, py, b.x, b.y, W.x1, W.y1, W.x2, W.y2);
    if (crossed) {
      b.shot.wallDone = true;
      if (b.z < 2.15) {   // 壁に当たった
        log(m, 'wall', W.team, `${b.shot.shooter.name}のフリーキックは壁に当たった`);
        b.vx = -b.vx * 0.35 + (R() - 0.5) * 5; b.vy = -b.vy * 0.35 + (R() - 0.5) * 5; b.vz = 2 + R() * 3; b.shot = null; b.spinY = 0; b.last = W.team;
        m.fx.push({ t: 'bump', a: W.ps[0], c: W.ps[0], v: 4 }); m.fx.push({ t: 'wallhit', p: W.ps[0] }); m.wall = null; return;
      }
      m.wall = null;
    }
  }
  woodwork(m);
  if (b.x < 0 || b.x > PW) {
    const atk = (b.x > PW) === L0(0) ? 0 : 1;   // 後半はサイドが入れ替わる
    if (b.y > GY0 + 0.11 && b.y < GY1 - 0.11 && b.z < BAR_H - 0.05) {
      if (b.shot) { goalScored(m, b.shot); return; }
      if (b.lastP && b.lastP.team === atk) { goalScored(m, { team: atk, shooter: b.lastP, header: false }); return; }
      // オウンゴール：最後に触った守備側の選手（不明ならゴールに一番近い守備者）
      const og = b.lastP || m.side[1 - atk].filter(q => !q.off).sort((a, c) => hyp(a.x - b.x, a.y - b.y) - hyp(c.x - b.x, c.y - b.y))[0];
      goalScored(m, { team: atk, shooter: og, header: false, og: true }); return;
    }
    if (b.shot && (b.shot.post || b.shot.bar)) {
      const s = b.shot, lx = b.x > PW ? PW : 0;
      b.x = lx + (lx ? -0.3 : 0.3); b.vx = -b.vx * 0.42; b.vy += (R() - 0.5) * 7; b.vz = s.bar ? -1 : 1.5 + R() * 2; b.z = Math.min(b.z, 2.3);
      b.shot = null; b.spinY = 0; b.last = s.team;
      log(m, 'post', s.team, `${s.shooter.name}のシュートは${s.bar ? 'クロスバー' : 'ポスト'}に当たった！`);
      m.fx.push({ t: 'post', bar: s.bar, p: s.shooter });
      return;
    }
    if (b.shot) { shotFailed(m, b.shot); log(m, 'miss', b.shot.team, `${b.shot.shooter.name}のシュートは枠の外`); m.fx.push({ t: 'miss', p: b.shot.shooter, close: Math.min(Math.abs(b.y - GY0), Math.abs(b.y - GY1)) < 1.5 && b.z < 3.2 }); }
    if (b.last === atk) setRestart(m, 'gk', 1 - atk); else setRestart(m, 'ck', atk, 0, 0, b.y < PH / 2);
    return;
  }
  if (b.y < 0 || b.y > PH) { setRestart(m, 'ti', 1 - b.last, clamp(b.x, 1, PW - 1), b.y < 0 ? 0.3 : PH - 0.3); return; }
  if (b.owner) {   // ボールが流れすぎたら保持を失う
    const o = b.owner; if (hyp(b.x - o.x, b.y - o.y) > 3.2) { b.owner = null; b.last = o.team; }
    return;
  }
  if (b.shot && hyp(b.vx, b.vy) < 4.5 && b.z < 0.5) { b.shot = null; b.spinY = 0; }   // 勢いの死んだシュートはこぼれ球
  if (b.shot || b.air > 0) return;
  const spd = hyp(b.vx, b.vy);
  if (b.pass && spd < 2) b.pass = null;
  let win = null, wd = 1e9;
  for (const p of m.players) {
    if (p.off || b.noTouch && b.noTouch.p === p) continue;
    const d = hyp(p.x - b.x, p.y - b.y);
    const gkBox = p.role === 'GK' && attA(p.team, p.x) < 0.16;
    const reach = gkBox ? 1.6 : b.pass && p === b.pass.to ? .95 : 1.1; if (p.downT > 0 || p.fool) continue;
    if (d > reach || b.z > (gkBox ? 2.5 : 1.3)) continue;
    let rate;
    if (b.pass) {
      if (p === b.pass.to) rate = 40;
      else if (p.team === b.pass.team) rate = 8;
      else rate = 1.2 + st(p, 'tkl') / 40 + st(p, 'sp') / 80;   // パスカットはタックル
    } else rate = spd < 7 ? 40 : 4 + st(p, 'tr') / 20;          // 速いボールを止めるのはトラップ
    if (R() < 1 - dexp(-rate * dt) && d < wd) { wd = d; win = p; }
  }
  if (win && b.pass && b.pass.off && win === b.pass.to) {
    tally(win, 'offs');
    log(m, 'offside', win.team, `${win.name}がオフサイド`); m.fx.push({ t: 'offside', p: win });
    setRestart(m, 'ifk', 1 - win.team, clamp(win.x, 1, PW - 1), clamp(win.y, 1, PH - 1)); return;
  }
  if (win) {
    const cut = b.pass && win.team !== b.pass.team;
    const q = st(win, 'tr') / 100;   // トラップ
    if (cut && b.lastP && b.lastP.team !== win.team) {   // パスを奪われた
      m.cutL = m.cutL || [0, 0]; m.cutL[b.lastP.team]++;
      if (b.pass && b.pass.cross) tally(b.lastP, 'crossBad'); else if (b.airT > 0) tally(b.lastP, 'longCut'); else tally(b.lastP, 'pl');
      if (b.pass && b.pass.to && b.pass.to.wasRun) tally(b.pass.to, 'runCut');
    }
    const P = b.pass, vin = dhypot(b.vx, b.vy, b.vz || 0), dist = hyp(b.x - win.x, b.y - win.y), first = P && P.first && win.team === P.team && attA(win.team, win.x) > .8 && Math.abs(win.y - PH / 2) < 15;
    if (win.role === 'GK') { if (dist > .75 || b.z > 1.6) mv(m, win, 'dive', { dt: -.24, dtc: 0, x: b.x, y: b.y, z: Math.max(.15, b.z), res: 'catch' }); give(m, win); if (!win.feet && dist > .75 && b.z < 1.3) gkDown(win, b); if (win.feet) { b.vx *= .15; b.vy *= .15; trapMv(m, win, vin); } if (cut) tally(win, 'tk'); return; }
    if (first && R() < .88) { win.astFrom = b.lastP; tally(b.lastP, 'ps'); b.owner = null; b.lastP = win; shoot(m, win, false, { first: 1, style: vin > 12 ? 'in' : R() < .6 ? 'lace' : 'in' }); return; }
    if (cut && dist > .8) mv(m, win, 'tackle', { ft: win.foot, hit: 1, dir: datan2(b.y - win.y, b.x - win.x) });
    give(m, win);
    if (!cut && b.z < .5) {
      if (win.ret && win.ret.p.run12 && R() < .9) { const q = win.ret.p; win.ret = null; if (!isOffside(m, q, win.x)) { win.ret2 = true; passTo(m, win, q, false); q.run12 = null; q.wasRun = true; m.fx.push({ t: 'onetouch', p: win }); return; } }
      if (st(win, 'te') > 72 && pressureOn(m, win) > 0 && !win.post && R() < 0.22) { const bp = bestPass(m, win); if (bp && bp.score > 12) { passTo(m, win, bp.q, bp.lofted); m.fx.push({ t: 'onetouch', p: win }); return; } }
    }
    {
      const keep = clamp(0.42 - 0.34 * q, 0.06, 0.4); if (!(cut && dist > .8)) trapMv(m, win, vin);
      b.vx = win.vx * 0.55 + b.vx * keep + gauss() * (1 - q) * 1.6; b.vy = win.vy * 0.55 + b.vy * keep + gauss() * (1 - q) * 1.6;
      if (b.z > 0.3) b.vz = Math.min(b.vz, 0);
      win.touchCd = 0.12; m.fx.push({ t: 'touch', p: win, trap: true, v: vin });
      if (vin * keep + (1 - q) * 1.6 > 3.8) tally(win, 'bt');   // トラップが大きくなった
    }
    if (cut) tally(win, 'tk');
    if (cut && R() < 0.25) log(m, 'cut', win.team, `${win.name}がパスカット`);
  }
}


function nearestOut(m, team, x, y, except) {
  let best = null, bd = 1e9;
  for (const q of m.side[team]) { if (q.role === 'GK' || q === except || q.off) continue; const d = hyp(q.x - x, q.y - y); if (d < bd) { bd = d; best = q; } }
  return best;
}







function slideHit(m, p) {
  const b = m.ball, o = b.owner;
  if (m.restart) return;
  if (o && o.team !== p.team && hyp(o.x - p.x, o.y - p.y) < 1.9 && !p.slideDone) {
    p.slideDone = true;
    const dp = st(p, 'ph') * 0.35 + st(p, 'tkl') * 0.25 + st(p, 'sp') * 0.25 + st(p, 'me') * 0.15;
    const ap = st(o, 'kp') * 0.45 + st(o, 'ph') * 0.3 + st(o, 'sp') * 0.15 + st(o, 'me') * 0.1;
    if (R() < clamp(0.55 + (dp - ap) / 80, 0.2, 0.88)) {
      b.owner = null; b.last = p.team; b.pass = null; b.vx = p.sdx * 9 + (R() - 0.5) * 3; b.vy = p.sdy * 9 + (R() - 0.5) * 3; b.noTouch = { p: o, t: 0.4 };
      o.tcd = 1; if (R() < .6) { fallP(m, o); tally(o, 'fall'); } else { o.stagT = .6; mv(m, o, 'gest', { ty: 'hop', dt: -.1, dur: .55 }); } m.fx.push({ t: 'steal', p, o, slide: 1 });
      log(m, 'tackle', p.team, `${p.name}のスライディング！`);
    } else {
      p.downT = 0.8;
      const rx = p.x - o.x, ry = p.y - o.y, os = hyp(o.vx, o.vy) || 1, behind = (rx * o.vx + ry * o.vy) / ((hyp(rx, ry) || 1) * os) < -0.3;
      if (R() < foulRisk(p, o, behind, 6, true) * .8) { fallP(m, o, R() < .5); tally(o, 'fall'); callFoul(m, p, o, behind ? 0.85 : 0.5); }
      else { mv(m, o, 'gest', { ty: 'hop', dt: -.1, dur: .55 }); m.fx.push({ t: 'jump', p: o }); m.fx.push({ t: 'beat', p, o, slide: 1 }); }
    }
  } else if (!o && b.air <= 0 && !b.shot && hyp(b.x - p.x, b.y - p.y) < 1.4) {
    b.vx = p.sdx * 7; b.vy = p.sdy * 7; b.last = p.team; b.pass = null;
  }
}








// 体を相手との間に入れる：一番近い相手と反対側にボールを置く
function shieldFrom(m, o) {
  let near = null, nd = 2.4;
  for (const q of m.side[1 - o.team]) { if (q.off) continue; const d = hyp(q.x - o.x, q.y - o.y); if (d < nd) { nd = d; near = q; } }
  return near;
}
function dribbleTouch(m, o, dt) {
  const b = m.ball;
  o.touchCd = (o.touchCd || 0) - dt;
  if (m.setPlay && m.setPlay.taker === o) return;
  if (o.post || o.shield) {
    const d = (o.post && o.post.d) || shieldFrom(m, o);
    if (d && b.z < 0.5) {
      let ux = o.x - d.x, uy = o.y - d.y; const ul = hyp(ux, uy) || 1; ux /= ul; uy /= ul;
      const tx = o.x + ux * 0.55, ty = o.y + uy * 0.55, k = 6;
      b.vx = (tx - b.x) * k + o.vx * 0.5; b.vy = (ty - b.y) * k + o.vy * 0.5;
      if (R() < dt * 2) m.fx.push({ t: 'touch', p: o, soft: true });
      return;
    }
  }
  const sp = hyp(o.vx, o.vy);
  let dx = o.dribX, dy = o.dribY;
  if (dx === undefined || hyp(dx, dy) < 0.1) { if (sp > 0.4) { dx = o.vx / sp; dy = o.vy / sp; } else { dx = 0; dy = 0; } }
  const fx = sp > 0.3 ? o.vx / sp : dx, fy = sp > 0.3 ? o.vy / sp : dy;
  const footX = o.x + fx * 0.42, footY = o.y + fy * 0.42;
  const dFoot = hyp(b.x - footX, b.y - footY);
  if (o.touchCd > 0 || dFoot > 0.6 || b.z > 0.5) return;
  const bv = b.vx * dx + b.vy * dy, bs = hyp(b.vx, b.vy);
  const ahead = (b.x - o.x) * dx + (b.y - o.y) * dy;
  const needTouch = hyp(dx, dy) < 0.1 ? bs > 0.6 : ((bv < sp * 0.9 && ahead < 0.7) || (bs > 0.5 && (b.vx * dx + b.vy * dy) / bs < 0.85) || ahead < 0.3);
  if (!needTouch) return;
  const te = st(o, 'kp') / 100, pres = pressureOn(m, o);   // ドリブルのタッチはキープ
  if (has(o, '軽業') && sp > 5 && bs > 1 && (b.vx * dx + b.vy * dy) / bs < 0.2 && pres > 0) traitFx(m, o, '軽業', 25);
  let push;
  if (hyp(dx, dy) < 0.1) { b.vx *= 0.3; b.vy *= 0.3; o.touchCd = 0.25; mv(m, o, 'touch', { ft: o.foot, r: 0, dir: datan2(fy, fx) }); return; }   // 足の裏で止める
  push = sp < 1.5 ? sp + 0.5 : sp * 1.02 + 0.25 + (1 - te) * 1.5;
  const err = gauss() * (1.05 - te) * 0.2 * (1 + pres * 0.35);
  const ang = datan2(dy, dx) + err;
  b.vx = dcos(ang) * push; b.vy = dsin(ang) * push; b.vz = 0; b.z = 0;
  o.touchCd = 0.2 + (1 - te) * 0.12; mv(m, o, 'touch', { ft: o.foot, r: angd(ang, datan2(fy, fx)), dir: ang });
  if (sp > 1.2) m.fx.push({ t: 'touch', p: o, soft: true });   // ドリブルのタッチ（音はごく小さく）
}
function segX(ax, ay, bx, by, cx, cy, dx, dy) {
  const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (Math.abs(d) < 1e-9) return false;
  const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d, u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}
function woodwork(m) {
  const b = m.ball;
  if (b.z > BAR_H + POST_R) return;
  for (const x0 of [0, PW]) {
    if (Math.abs(b.x - x0) > 1) continue;
    for (const y0 of [GY0, GY1]) {
      const dx = b.x - x0, dy = b.y - y0, d = hyp(dx, dy);
      if (d < POST_R && b.z < BAR_H) { const nx = d ? dx / d : (x0 ? -1 : 1), ny = d ? dy / d : 0; bounceOff(m, nx, ny, 0); b.x = x0 + nx * POST_R; b.y = y0 + ny * POST_R; return; }
    }
    if (Math.abs(b.y - PH / 2) < GW / 2 + POST_R) {
      const dx = b.x - x0, dz = b.z - BAR_H, d = hyp(dx, dz);
      if (d < POST_R) { const nx = d ? dx / d : (x0 ? -1 : 1), nz = d ? dz / d : 1; bounceOff(m, nx, 0, nz); b.x = x0 + nx * POST_R; b.z = BAR_H + nz * POST_R; return; }
    }
  }
}
function bounceOff(m, nx, ny, nz) {
  const b = m.ball, v = hyp(b.vx, b.vy, b.vz);
  let ux = b.vx / v + nx * 1.1, uy = b.vy / v + ny * 1.1, uz = b.vz / v + nz * 1.1; const L = hyp(ux, uy, uz) || 1;
  b.vx = ux / L * v * 0.8; b.vy = uy / L * v * 0.8; b.vz = uz / L * v * 0.8;
  const s = b.shot;
  if (s) { log(m, 'post', s.team, `${s.shooter.name}のシュートは${nz ? 'クロスバー' : 'ポスト'}に当たった！`); m.fx.push({ t: 'post', bar: !!nz, p: s.shooter }); b.last = s.team; }
  b.shot = null; b.spinY = 0; b.pass = null; b.air = 0;
}

function simulateFull(m) { let n = 0; m.mv = null; while (!m.over && n < 200000) { step(m, 1 / 30); m.fx.length = 0; n++; } return m; }


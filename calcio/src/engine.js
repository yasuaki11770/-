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
function rollSpeed(D, vf) { const k = 2 * FRIC; return Math.min(30, Math.sqrt(Math.max(0, ((FRIC * vf * vf + LFRIC) * Math.exp(k * D) - LFRIC) / FRIC))); }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const R = Math.random;
const hyp = Math.hypot;
function gauss() { let u = 0, v = 0; while (!u) u = R(); while (!v) v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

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
const st = (p, k) => (p.s[k] + (p.boost || 0) + (p.cond || 0) * 3 + (k === 'me' && p.lead ? 5 : 0))   // 調子：絶好調+6〜絶不調-6
  * fat(p) * (p.apt || 1);
function minute(m) {
  if (m.half === 1) return Math.min(45, Math.floor(m.t / MATCH_T * 90) + 1);
  return Math.min(90, 45 + Math.floor((m.t - (m.h2 || MATCH_T / 2)) / MATCH_T * 90) + 1);
}
// 表示用の時計（アディショナルタイムは 45+2' のように）
function clockText(m) {
  const H = MATCH_T / 2, raw = m.half === 1 ? m.t / MATCH_T * 90 : 45 + (m.t - (m.h2 || H)) / MATCH_T * 90;
  const cap = m.half === 1 ? 45 : 90;
  return raw >= cap ? `${cap}+${Math.floor(raw - cap) + 1}'` : `${Math.floor(raw) + 1}'`;
}
function log(m, type, team, text) { m.events.push({ min: minute(m), type, team, text }); }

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
const SIGNS = { possess: 'パスをつなげ！', counter: '裏を狙え！', wide: 'サイドから崩せ！', press: '前から行け！', balance: '落ち着いていこう' };
// 試合中の指示は数分間だけ効く。メンタルが高いチームほど指示を守る
const planOf = (m, ti) => (m.sign && m.sign[ti] && m.t < m.sign[ti].until) ? m.sign[ti].plan : (m.plan && m.plan[ti]) || 'balance';
function giveSign(m, ti, plan) {
  m.sign = m.sign || [null, null]; const me = m.side[ti].reduce((a, q) => a + q.s.me, 0) / 11;
  m.sign[ti] = { plan, until: m.t + MATCH_T * (6 + me / 20) / 90, at: m.t };
  log(m, 'sign', ti, `監督の指示：${SIGNS[plan]}`); m.fx.push({ t: 'sign', team: ti, plan });
}
function makeMatch(tA, tB) {
  const m = { t: 0, score: [0, 0], events: [], goals: [], over: false, pause: 0, pending: null, half: 1, setPlay: null,
    shots: [0, 0], ont: [0, 0], poss: [0, 0], teams: [tA, tB], tactic: [0, 0], cpu: [true, true], players: [], side: [[], []], fx: [], hum: null };
  [tA, tB].forEach((T, ti) => {
    const F = FORMS[T.form];
    T.players.forEach((pl, i) => {
      const p = { name: pl.name, ep: pl.ep, pos: pl.pos, role: roleOf(pl.pos), s: pl.s, team: ti, i, home: F[i], duty: dutyOf(pl),
        x: 0, y: 0, vx: 0, vy: 0, energy: 100, tcd: 0, dcd: 0, phase: R() * 6.28, dribT: null, cs: null, slideT: 0, downT: 0, sdx: 0, sdy: 0, num: i + 1 };
      p.mref = m; p.learned = pl.learned; p.traits = traitsOf(p); p.apt = aptOf(pl, pl.pos); p.num = pl.num || i + 1; p.cond = pl.cond || 0;   // ポジション適性はなし：誰でもどこでも同じ力
      m.players.push(p); m.side[ti].push(p);
    });
    const lead = m.side[ti].some(q => has(q, '統率'));
    for (const q of m.side[ti]) if (lead) q.lead = true;
  });
  m.bench = [(tA.bench || []).slice(), (tB.bench || []).slice()]; m.subs = [0, 0]; m.outs = [[], []];
  m.plan = [tA.plan || 'balance', tB.plan || 'balance'];
  m.ball = { x: PW / 2, y: PH / 2, z: 0, vz: 0, spinY: 0, vx: 0, vy: 0, owner: null, air: 0, airT: 0, last: 0, shot: null, pass: null, noTouch: null };
  kickoff(m, 0);
  return m;
}

// 選手交代：1試合3人まで。入った選手は下がった選手の持ち場をそのまま引き継ぐ
const MAX_SUBS = 3;
function subIn(m, side, outP, d) {
  if (!m.subs || m.subs[side] >= MAX_SUBS || !outP || outP.off || !d || !m.bench[side].includes(d)) return false;
  const b = m.ball, i = outP.i;
  const p = { name: d.name, ep: d.ep, pos: outP.pos, role: outP.role, s: d.s, team: side, i, home: outP.home,
    x: outP.x, y: outP.y, vx: 0, vy: 0, energy: 100, tcd: 0, dcd: 0, phase: R() * 6.28, dribT: null, cs: null, slideT: 0, downT: 0, sdx: 0, sdy: 0, num: d.num || 12, learned: d.learned, subT: m.t, duty: dutyOf({ ...d, pos: outP.pos }) };
  p.mref = m; p.traits = traitsOf(p); p.apt = aptOf(d, outP.pos); p.cond = d.cond || 0; p.lead = outP.lead;
  m.players[m.players.indexOf(outP)] = p; m.side[side][i] = p;
  m.outs[side].push(outP); m.bench[side] = m.bench[side].filter(x => x !== d); m.subs[side]++;
  if (b.owner === outP) b.owner = null;
  if (b.lastP === outP) b.lastP = p;
  if (m.setPlay && m.setPlay.taker === outP) m.setPlay.taker = p;
  if (m.restart && m.restart.taker === outP) m.restart.taker = p;
  if (m.hum && m.hum.p === outP) m.hum.p = null;
  log(m, 'sub', side, `選手交代　${outP.name} → ${p.name}`); m.fx.push({ t: 'sub', o: outP, p, team: side });
  return true;
}
// 人が操作していないチームは、後半に疲れた選手を同じ役割の控えと替える
function autoSubs(m, sd) {
  if (m.half !== 2 || m.subs[sd] >= MAX_SUBS || !m.bench[sd].length || m.restart) return;
  m.subCheck = m.subCheck || [0, 0]; if (m.subCheck[sd] > m.t) return; m.subCheck[sd] = m.t + 6;
  const prog = (m.t - m.h2) / (MATCH_T / 2); if (prog < 0.15) return;
  const tired = m.side[sd].filter(p => !p.off && p.role !== 'GK' && p !== m.ball.owner && p.subT === undefined).sort((a, b) => a.energy - b.energy)[0];
  if (!tired || tired.energy > 55 + prog * 20) return;
  const cand = m.bench[sd].filter(d => roleOf(d.pos) !== 'GK').sort((a, b) => (roleOf(b.pos) === tired.role) - (roleOf(a.pos) === tired.role) || overall(b) - overall(a));
  if (cand.length) subIn(m, sd, tired, cand[0]);
}
function kickoff(m, team) {
  for (const p of m.players) {
    if (p.off) continue;
    let ax = Math.min(p.home[0] * 0.9, p.team === team ? 0.48 : 0.4);
    p.x = toX(p.team, ax); p.y = toY(p.team, p.home[1]); p.vx = p.vy = 0; p.cs = null; p.dribT = null;
  }
  const s = m.side[team];
  const k = s.filter(p => p.role === 'FW').sort((a, b) => b.home[0] - a.home[0])[0] || s[10];
  k.x = PW / 2 + (L0(team) ? -0.8 : 0.8); k.y = PH / 2;
  const b = m.ball; b.x = PW / 2; b.y = PH / 2;
  m.setPlay = null; m.restart = null; m.wall = null; m.netBall = null; m.celeb = null; m.trans = null; for (const q of m.players) q.cs = null; b.z = 0; b.vz = 0; b.vx = b.vy = 0; b.x = PW / 2 + (L0(team) ? 0.3 : -0.3);
  give(m, k); k.dcd = 0.6;
  m.fx.push({ t: 'whistle', k: 'kick' });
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
  const b = m.ball;
  { const lp = b.lastP, passed = b.pass && lp && lp !== p && lp.team === p.team; if (passed) tally(lp, 'ps'); if (passed) tally(p, 'rc'); if (passed && p.wasRun && attA(p.team, p.x) > 0.55) tally(p, 'run'); p.astFrom = passed ? lp : null; }
  if (b.last !== p.team && p.role !== 'GK' && attA(p.team, p.x) < 0.6) m.trans = { team: p.team, t: 4 };
  p.post = null;
  const postMan = p.duty === 'post';
  if ((p.role === 'FW' || postMan || p.s.ph >= 88 && p.role === 'MF') && attA(p.team, p.x) > (postMan ? 0.5 : 0.58) && !isHuman(m, p)) {
    const gx = goalX(p.team); let near = null, nd = postMan ? 3.4 : 2.6;
    for (const q of m.side[1 - p.team]) { if (q.off || q.role === 'GK') continue; const d = hyp(q.x - p.x, q.y - p.y); if (d < nd && Math.abs(q.x - gx) < Math.abs(p.x - gx)) { nd = d; near = q; } }
    if (near && (postMan || R() < 0.7)) p.post = { t: 0, hold: (0.7 + R() * 1.1 * (p.s.ph / 100)) * (postMan ? 1.25 : 1), d: near };
  }
  b.owner = p; b.pass = null; b.shot = null; b.air = 0; b.last = p.team; b.lastP = p; b.noTouch = null;
  p.dcd = 0.15 + R() * 0.25; p.dribT = null;
  if (m.hum && p.team === m.hum.team && p.role !== 'GK') m.hum.p = p;
  if (m.setPlay && m.setPlay.taker !== p) { m.setPlay = null; m.wall = null; for (const q of m.players) q.cs = null; }
}

function step(m, dt) {
  if (m.over) return;
  RAIN = !!m.rain; FLIP = !!m.flip;
  if (m.pause > 0) {
    m.pause -= dt;
    const C = m.celeb;
    for (const p of m.players) {
      if (p.off) continue;
      let tx = null, ty = null, v = 0;
      if (C) {
        if (p === C.scorer) { tx = C.cx; ty = C.cy; v = 6.5; }                                  // 得点者はコーナーへ
        else if (p.team === C.team && C.scorer && p.role !== 'GK' && hyp(p.x - C.scorer.x, p.y - C.scorer.y) < 35) { tx = C.scorer.x - (C.scorer.x - p.x) * 0.15; ty = C.scorer.y - (C.scorer.y - p.y) * 0.15; v = 6; }   // 味方は駆け寄る
        else if (p.team !== C.team && p.role !== 'GK') { tx = toX(p.team, 0.35); ty = p.y; v = 1.3; }   // 相手はうなだれて戻る
      }
      if (tx !== null) { const dx = tx - p.x, dy = ty - p.y, d = hyp(dx, dy); const vv = Math.min(v, d * 2); const k = Math.min(1, dt * 4); p.vx += ((d ? dx / d * vv : 0) - p.vx) * k; p.vy += ((d ? dy / d * vv : 0) - p.vy) * k; }
      else { p.vx *= 0.9; p.vy *= 0.9; }
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    if (m.netBall) netBallStep(m, dt);
    if (m.pause <= 0 && m.pending) { const f = m.pending; m.pending = null; f(); }
    return;
  }
  m.t += dt;
  const H = MATCH_T / 2;
  if (m.half === 1 && m.add1 === undefined && m.t >= H * 0.96) { m.add1 = 1 + Math.min(3, Math.floor(((m.fouls || [0, 0])[0] + (m.fouls || [0, 0])[1]) / 3 + R() * 1.5)); m.fx.push({ t: 'addtime', n: m.add1 }); log(m, 'add', -1, `アディショナルタイムは${m.add1}分`); }
  if (m.half === 2 && m.add2 === undefined && m.t - m.h2 >= H * 0.96) { m.add2 = 2 + Math.min(4, Math.floor(m.goals.length / 2 + ((m.fouls || [0, 0])[0] + (m.fouls || [0, 0])[1]) / 4 + R() * 1.5)); m.fx.push({ t: 'addtime', n: m.add2 }); log(m, 'add', -1, `アディショナルタイムは${m.add2}分`); }
  if (m.half === 1 && m.t >= H + (m.add1 || 0) * MATCH_T / 90 && !m.restart && !(m.ball.shot)) {
    halfCards(m); m.half = 2; log(m, 'half', -1, '前半終了'); m.fx.push({ t: 'whistle', k: 'half' });
    for (const p of m.players) p.energy = Math.min(100, p.energy + 10);
    m.pause = 1.5; m.pending = () => { m.h2 = m.t; m.flip = true; FLIP = true; kickoff(m, 1); log(m, 'half', -1, '後半開始'); };
    return;
  }
  if (m.half === 2 && m.h2 !== undefined && m.t >= m.h2 + H + (m.add2 || 0) * MATCH_T / 90 && !m.restart && !(m.ball.shot)) { m.over = true; fullCards(m); log(m, 'end', -1, '試合終了'); m.fx.push({ t: 'whistle', k: 'end' }); return; }
  cpuTactics(m);
  if (m.half === 2) for (const p of m.players) if (!p.off && p.energy < 5 && !(m.runCard && m.runCard[p.team])) { (m.runCard = m.runCard || [0, 0])[p.team] = 1; giveKcard(m, p, 'ランニング'); }   // 足が止まった選手が出たら（1試合1枚）
  for (const sd of [0, 1]) if (!m.hum || m.hum.team !== sd) autoSubs(m, sd);
  if (m.trans) { m.trans.t -= dt; if (m.trans.t <= 0 || (b0 => b0.owner && b0.owner.team !== m.trans.team)(m.ball)) m.trans = null; }
  const b = m.ball;
  if (b.owner) { m.poss[b.owner.team] += dt; b.owner.dcd -= dt; if (b.owner.dcd <= 0 && (!isHuman(m, b.owner) || (m.setPlay && m.setPlay.type === 'pk' && m.setPlay.taker === b.owner && m.pkAuto))) decide(m, b.owner); }
  if (m.hum) humanTick(m, dt);
  aiMove(m, dt);
  tackles(m, dt);
  ballStep(m, dt);
  if (m.restart && m.restart.placed && !m.restart.taker) m.restart = null;
}

function cpuTactics(m) {
  const mn = minute(m);
  for (let t = 0; t < 2; t++) {
    if (!m.cpu[t]) continue;
    const d = m.score[t] - m.score[1 - t];
    if (d < 0 && mn >= 65 && (!m.sign || !m.sign[t] || m.t - m.sign[t].at > MATCH_T / 6) && R() < 0.01) giveSign(m, t, R() < 0.5 ? 'press' : 'wide');   // CPUも負けていれば指示を出す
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
function maxSp(p) { return (3.9 + (p.s.sp + ((p.boost || 0) + (p.cond || 0) * 3) * 0.5) * 0.06) * Math.max(0.75, fat(p)) * (has(p, '俊足') ? 1.03 : 1) * (p.apt || 1) * (m_rainSlow(p)); }
let RAIN = false; const m_rainSlow = p => RAIN ? 0.97 : 1;   // スピード40→6.3m/s、98→9.8m/s
const massOf = p => 42 + p.s.ph * 0.55 + (has(p, '強靭') ? 5 : 0);            // フィジカル40→64kg、99→96kg相当
// 慣性つきの移動：前への加速・ブレーキ・旋回それぞれに上限（全力疾走中は急に曲がれない）
function moveBody(p, nvx, nvy, dt) {
  const f = fat(p), mr = 78 / massOf(p);
  const aF = (2.4 + p.s.sp * 0.05) * f * Math.pow(mr, 0.45);
  const aB = 8.5 * f, aL = (4.5 + p.s.te * 0.025 + p.s.sp * 0.03) * f * Math.pow(mr, 0.5);   // 軽い選手ほど小回りが利く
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
  if (b.air > 0) { if (t <= b.air) return { x: b.x + b.vx * t, y: b.y + b.vy * t }; const lx = b.x + b.vx * b.air, ly = b.y + b.vy * b.air; return ballRoll(lx, ly, b.vx * 0.5, b.vy * 0.5, t - b.air); }
  return ballRoll(b.x, b.y, b.vx, b.vy, t);
}
function ballRoll(x, y, vx, vy, t) {
  const v = hyp(vx, vy); if (v < 0.05) return { x, y };
  const k = Math.sqrt(FRIC * LFRIC), stopT = Math.atan(v * Math.sqrt(FRIC / LFRIC)) / k, tt = Math.min(t, stopT);
  const d = Math.log(Math.cos(k * (stopT - tt)) / Math.cos(k * stopT)) / FRIC;   // dv/dt=-(FRIC v^2+LFRIC) の解析解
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
    for (let i = 0; i < 9; i++) { const a = R() * Math.PI * 2, r = 3 + R() * 11; cands.push([axX + Math.cos(a) * r, axY + Math.sin(a) * r, 0]); }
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
  const chasers = new Set();
  m.lineX = [0, 1].map(t => { const ds = m.side[t].filter(q => q.role === 'DF'); return ds.reduce((a, q) => a + toX(t, q.home[0] + (attA(t, b.x) - 0.5) * 0.45 - 0.03), 0) / Math.max(1, ds.length); });
  if (!m.setPlay && !m.restart) {
    const px = b.x + b.vx * 0.35, py = b.y + b.vy * 0.35;
    for (let ti = 0; ti < 2; ti++) {
      if (owner && owner.team === ti) continue;
      if (b.shot) continue;
      if (b.pass && b.pass.team === ti) { chasers.add(b.pass.to); continue; }
      const list = m.side[ti].filter(p => p.role !== 'GK' && !p.off).map(p => [p, hyp(p.x - px, p.y - py)]).sort((a, c) => a[1] - c[1]);
      chasers.add(list[0][0]);
      if (owner && m.tactic[ti] > 0 && list[1][1] < 15) chasers.add(list[1][0]);
      else if (owner && list[1] && planOf(m, ti) === 'press' && list[1][1] < 18 && attA(ti, owner.x) > 0.35) chasers.add(list[1][0]);
      if (owner) for (const [q, dq] of list.slice(1, 5)) if (q.duty === 'win' && dq < 14) chasers.add(q);
      else if (owner && list[1] && has(list[1][0], '献身') && list[1][1] < 12) chasers.add(list[1][0]);   // 献身：もう一人が挟みに行く
      if (!owner && list[1][1] < 6) chasers.add(list[1][0]);
      // 操作中の選手がスティックを離している間は、近くのAIの味方が代わりに寄せる
      const H = m.hum;
      if (H && H.team === ti && H.p === list[0][0] && list[1] && (!owner || hyp(H.ix, H.iy) < 0.15)) chasers.add(list[1][0]);   // こぼれ球は操作中の選手に任せきりにしない
    }
  }
  for (const p of m.players) {
    if (p.off) { p.vx = p.vy = 0; continue; }
    let tx, ty, sp = maxSp(p);
    if (p.downT > 0) { p.downT -= dt; p.vx *= 0.85; p.vy *= 0.85; p.x += p.vx * dt; p.y += p.vy * dt; p.tcd -= dt; continue; }
    if (p.diveS) {
      const D = p.diveS; D.t += dt;
      if (D.t < D.react) { p.vx *= 0.7; p.vy *= 0.7; }
      else if (D.t < D.react + D.dur) { const dy = D.ty - p.y; p.vy = clamp(dy / 0.06, -D.spd, D.spd); p.vx *= 0.85; }
      else { p.diveS = null; if (D.big) p.downT = 0.75; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.tcd -= dt; continue;
    }
    if (p.slideT > 0) {
      p.slideT -= dt; const v = 9.5 * Math.min(1, p.slideT / 0.25 + 0.3);
      p.vx = p.sdx * v; p.vy = p.sdy * v; p.x = clamp(p.x + p.vx * dt, -1.5, PW + 1.5); p.y = clamp(p.y + p.vy * dt, -1.5, PH + 1.5);
      slideHit(m, p); if (p.slideT <= 0 && p.downT <= 0) p.downT = 0.35; continue;
    }
    p.jockey = false;
    if (p.stagT > 0) { p.stagT -= dt; sp *= 0.45; }
    if (p.beatT > 0) { p.beatT -= dt; sp *= 0.4; }
    const hm = m.hum && m.hum.p === p && p.role !== 'GK';
    if (m.restart && p === m.restart.taker) {
      tx = m.restart.sx; ty = m.restart.sy; sp *= 0.85;
    } else if (p === owner && p.skill) {
      const k = p.skill, u = Math.min(1, k.t / k.dur), fx = k.dx, fy = k.dy, lx = -fy * k.s, ly = fx * k.s;
      let a = k.ang * Math.PI / 180 * k.s * Math.min(1, u * 1.4), vs = k.sp0 * (u < 0.35 ? 0.65 : 1.12);
      if (k.k === 'nutmeg' || k.k === 'heel') { const side = u < 0.5 ? 0.9 : -0.5; a = side * k.s; vs = Math.max(4.5, k.sp0); }
      if (k.k === 'cut' && u < 0.5) vs = 1.5;
      const ex = fx * Math.cos(a) - fy * Math.sin(a), ey = fx * Math.sin(a) + fy * Math.cos(a);
      tx = p.x + ex * 4; ty = p.y + ey * 4; sp = Math.min(maxSp(p) * 1.05, vs + 0.5);
    } else if (hm) {
      const H = m.hum; let ix = H.ix, iy = H.iy, mag = hyp(ix, iy);
      if (H.press && !(owner && owner.team === p.team)) {
        const tgx = owner ? owner.x : b.x + b.vx * 0.3, tgy = owner ? owner.y : b.y + b.vy * 0.3;
        ix = tgx - p.x; iy = tgy - p.y; mag = hyp(ix, iy); if (mag > 0) { ix /= mag; iy /= mag; mag = 1; }
      }
      if (p === owner) {
        let dx0 = ix, dy0 = iy; if (mag < 0.15) { const vv = hyp(p.vx, p.vy); dx0 = vv > 0.5 ? p.vx / vv : 0; dy0 = vv > 0.5 ? p.vy / vv : 0; }
        else { dx0 /= mag; dy0 /= mag; }
        p.dribX = dx0; p.dribY = dy0;
        p.shield = mag < 0.15 && !!shieldFrom(m, p);
        const lead = mag > 0.15 ? 0.35 : -0.45;
        tx = b.x + b.vx * 0.12 + (mag > 0.15 ? dx0 : (p.x - b.x) / (hyp(p.x - b.x, p.y - b.y) || 1)) * Math.abs(lead);
        ty = b.y + b.vy * 0.12 + (mag > 0.15 ? dy0 : (p.y - b.y) / (hyp(p.x - b.x, p.y - b.y) || 1)) * Math.abs(lead);
        if (mag < 0.15) { tx = b.x + (p.x - b.x) * 0.45 / (hyp(p.x - b.x, p.y - b.y) || 1); ty = b.y + (p.y - b.y) * 0.45 / (hyp(p.x - b.x, p.y - b.y) || 1); }
        sp *= (H.dash ? 1.0 : 0.82) * (hyp(b.x - p.x, b.y - p.y) > 1.3 ? 1.15 : 1);
      } else if (mag < 0.15 && !owner && !b.shot && (chasers.has(p) || (b.pass && b.pass.to === p))) {
        // 入力がないときはこぼれ球・パスに自動で寄る
        const ip = interceptPoint(b, p, sp); tx = ip.x; ty = ip.y; sp *= 0.95;
      } else if (mag > 0.15) { const k = Math.min(1, mag); tx = p.x + ix / mag * 6; ty = p.y + iy / mag * 6; sp *= (H.dash ? 1.04 : 0.8) * (0.4 + 0.6 * k); }
      else { tx = p.x; ty = p.y; }
      if (H.dash && mag > 0.15) p.energy = Math.max(0, p.energy - dt * 0.06 * (1.75 - p.s.st / 100));
    } else if (p === owner) {
      if (m.setPlay && m.setPlay.taker === p) { tx = p.x; ty = p.y; }
      else if (p.role === 'GK') { tx = p.x; ty = p.y; }
      else if (p.post) {
        const d = p.post.d; p.post.t += dt;
        let ux = p.x - d.x, uy = p.y - d.y; const ul = hyp(ux, uy) || 1;
        tx = d.x + ux / ul * 0.75; ty = d.y + uy / ul * 0.75; sp = 1.6;
      }
      else {
        const t = p.dribT || { x: goalX(p.team), y: PH / 2 }, dd = hyp(t.x - p.x, t.y - p.y) || 1;
        p.dribX = (t.x - p.x) / dd; p.dribY = (t.y - p.y) / dd;
        const db = hyp(b.x - p.x, b.y - p.y);
        tx = b.x + b.vx * 0.15 + p.dribX * 0.3; ty = b.y + b.vy * 0.15 + p.dribY * 0.3;
        sp *= db > 1.3 ? 1 : 0.82;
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
      if (!owner && !b.shot && b.air <= 0 && inBox && dG < closest + 1) { const ip = interceptPoint(b, p, sp); tx = ip.x; ty = ip.y; }
      else if (land && attA(p.team, land.x) < 0.12 && Math.abs(land.y - PH / 2) < 10 && reachT < b.air + 0.25 + st(p, 'me') / 400) { tx = land.x; ty = land.y; p.claim = true; }   // クロスに飛び出してキャッチ
      else if (b.shot && b.shot.team !== p.team) {   // シュートの前：コースに小刻みに合わせて構える
        const tP = Math.abs(p.x - b.x) / Math.max(1, Math.abs(b.vx)), yAt = b.y + b.vy * tP;
        tx = p.x; ty = clamp(yAt, GY0 - 0.3, GY1 + 0.3); sp = Math.min(sp, 2.4);
      } else if (opp && oneOnOne(m, p, opp)) {   // 1対1：前に出て角度を消し、足元に飛び込む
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
    } else if (chasers.has(p)) {
      if (owner) {
        const gx0 = goalX(owner.team), gy0 = PH / 2; let gdx = gx0 - owner.x, gdy = gy0 - owner.y; const gl = hyp(gdx, gdy) || 1; gdx /= gl; gdy /= gl;
        const dO = hyp(owner.x - p.x, owner.y - p.y), osp = hyp(owner.vx, owner.vy);
        if (dO < 6 && owner.role !== 'GK') {
          const gap = 1.0 + 0.5 * clamp(osp / 8, 0, 1);
          tx = owner.x + owner.vx * 0.3 + gdx * gap; ty = owner.y + owner.vy * 0.3 + gdy * gap;
          sp = Math.min(sp, osp + 2.2); p.jockey = true;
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
      if (att && p.role === 'FW') ax += 0.04 * Math.sin(m.t * 0.5 + p.phase);
      if (att && p.role === 'MF') ax += 0.025 * Math.sin(m.t * 0.4 + p.phase);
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
      if (p.markP) { const q = p.markP, og = toX(p.team, 0); let gx = og - q.x, gy = PH / 2 - q.y; const gl = hyp(gx, gy) || 1; const tight = hyp(q.x - b.x, q.y - b.y) < 22 ? (p.duty === 'stop' ? 0.9 : 1.3) : (p.duty === 'stop' ? 2.4 : 3.5); tx = q.x + gx / gl * tight; ty = q.y + gy / gl * tight; }
      const dd = hyp(tx - p.x, ty - p.y);
      sp *= p.urgent ? 1 : dd > 12 ? 0.95 : dd > 5 ? 0.82 : 0.65;
    }
    const dx = tx - p.x, dy = ty - p.y, d = hyp(dx, dy);
    const v = Math.min(sp, d * 2.5);
    const nvx = d > 0.01 ? dx / d * v : 0, nvy = d > 0.01 ? dy / d * v : 0;
    moveBody(p, nvx, nvy, dt);
    p.x = clamp(p.x + p.vx * dt, -1.5, PW + 1.5); p.y = clamp(p.y + p.vy * dt, -1.5, PH + 1.5);
    const spd = hyp(p.vx, p.vy);
    if (spd > 9.2 && has(p, '神速') && (p === owner || (chasers.has(p) && !owner))) traitFx(m, p, '神速', 75);
    if (has(p, '鉄人') && m.t > MATCH_T * 0.75 && p.energy > 75 && spd > 7) traitFx(m, p, '鉄人', 60);
    p.energy = Math.max(0, p.energy - dt * (0.035 + 0.022 * spd) * (planOf(m, p.team) === 'press' ? 1.12 : 1) * Math.max(0.25, 2.35 - 2.05 * p.s.st / 100)) * (has(p, '献身') ? 0.85 : 1);   // スタミナ40で1.5倍、95で0.4倍
    p.tcd -= dt;
  }
  // ぶつかり合い：体重で押し合い、速くぶつかった軽い方はよろける
  const P = m.players, RR = 0.85;
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const a = P[i], c = P[j], dx = c.x - a.x, dy = c.y - a.y, d = hyp(dx, dy);
    if (d >= RR || d < 0.001 || a.off || c.off) continue;
    const nx = dx / d, ny = dy / d;
    let ma = massOf(a) * (owner === a ? 1.12 : 1), mc = massOf(c) * (owner === c ? 1.12 : 1);
    const ov = RR - d; a.x -= nx * ov * mc / (ma + mc); a.y -= ny * ov * mc / (ma + mc); c.x += nx * ov * ma / (ma + mc); c.y += ny * ov * ma / (ma + mc);
    const vn = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
    if (vn < 0) {
      const jI = -vn * 1.1 / (1 / ma + 1 / mc);
      a.vx -= jI / ma * nx; a.vy -= jI / ma * ny; c.vx += jI / mc * nx; c.vy += jI / mc * ny;
      if (a.team !== c.team && -vn > 2) {
        m.fx.push({ t: 'bump', a, c, v: -vn });
        const lo = ma < mc ? a : c, dvLo = jI / Math.min(ma, mc);
        if (owner && (owner === a || owner === c) && owner.role !== 'GK') {
          const hit = owner === a ? c : a, ov = hyp(owner.vx, owner.vy) || 1, rx = hit.x - owner.x, ry = hit.y - owner.y;
          const behind = (rx * owner.vx + ry * owner.vy) / ((hyp(rx, ry) || 1) * ov) < -0.4;
          if (behind && -vn > 3 && R() < 0.45) { owner.downT = 0.6; m.fx.push({ t: 'fall', p: owner }); tally(owner, 'fall'); callFoul(m, hit, owner, 0.45); continue; }
        }
        if (dvLo > 2.2 && R() < 0.5) {
          lo.stagT = 0.45; m.fx.push({ t: 'stagger', p: lo });
          { const hi = lo === a ? c : a; if (has(hi, '剛力') && dvLo > 3) { traitFx(m, hi, '剛力', 90); if (has(lo, '軽業') || lo.s.ph < 60) { lo.downT = 0.6; m.fx.push({ t: 'fall', p: lo }); tally(lo, 'fall'); } } }
          if (owner === lo && lo.role !== 'GK') { tally(lo, 'bumped'); b.owner = null; b.last = lo.team; b.noTouch = { p: lo, t: 0.3 }; tally(lo === a ? c : a, 'tk'); log(m, 'tackle', (lo === a ? c : a).team, `${(lo === a ? c : a).name}が体をぶつけてボールを奪った`); }
        }
      }
    }
  }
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
    if (!(m.hum && m.hum.p === p) && hyp(p.x - b.x, p.y - b.y) < 2.6 && hyp(p.x - b.x, p.y - b.y) > 1.3 && os > 5 && R() < dt * (0.25 + (1 - p.s.me / 100) * 0.6)) {
      const ux = b.x - p.x, uy = b.y - p.y, ul = hyp(ux, uy); p.slideT = 0.5; p.sdx = ux / ul; p.sdy = uy / ul; p.slideDone = false; m.fx.push({ t: 'slide', p }); p.tcd = 1.5; continue;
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
    p.forceTackle = false;
    m.fx.push({ t: 'tackleTry', p, o });
    if (R() < pr) {
      m.fx.push({ t: 'steal', p, o }); tally(o, 'lost');
      o.stagT = 0.3;
      if (R() < 0.45 + (dp - ap) / 120) { give(m, p); b.vx = p.vx * 0.6; b.vy = p.vy * 0.6; p.touchCd = 0.1; tally(p, 'tk'); if (R() < 0.3) log(m, 'tackle', p.team, `${p.name}がボールを奪った`); }
      else { b.owner = null; b.last = p.team; let ax = b.x - p.x, ay = b.y - p.y; const al = hyp(ax, ay) || 1; const v = 4 + R() * 4; b.vx = ax / al * v + (R() - 0.5) * 3; b.vy = ay / al * v + (R() - 0.5) * 3; b.noTouch = { p: o, t: 0.3 }; }
      return;
    } else {
      p.tcd = 1.2; p.beatT = 0.55; m.fx.push({ t: 'beat', p, o });
      const risk = foulRisk(p, o, front < -0.3, hyp(p.vx, p.vy), false);
      if (R() < risk) { o.downT = 0.6; m.fx.push({ t: 'fall', p: o }); tally(o, 'fall'); callFoul(m, p, o, front < -0.3 ? 0.7 : 0.3); return; }
    }
  }
}

function pressureOn(m, p) { let n = 0; for (const q of m.side[1 - p.team]) if (hyp(q.x - p.x, q.y - p.y) < 4) n++; return n; }

function decide(m, p) {
  if (p.role !== 'GK' && !(m.setPlay && m.setPlay.taker === p) && !atFeet(m, p)) { p.dcd = 0.06; return; }
  p.dcd = 0.25 + R() * 0.3;
  if (m.setPlay && m.setPlay.taker === p) {
    const k = m.setPlay.type;
    if (k === 'pk') { m.pkAuto = false; pkShot(m, p, R() < 0.5 ? -1 : 1, 0.75 + R() * 0.2); return; }
    if (k === 'fkd') { if (hyp(goalX(p.team) - p.x, PH / 2 - p.y) < 28 && R() < 0.7) shoot(m, p, false, { aim: (R() < 0.5 ? -1 : 1) * (0.6 + R() * 0.35), power: 0.82, fk: true }); else cross(m, p); return; }
    if (k === 'corner') { cross(m, p); return; }
    m.setPlay = null;   // 普通のフリーキック：通常のパス判断へ
  }
  const gx = goalX(p.team), gy = PH / 2;
  const d = hyp(gx - p.x, gy - p.y), pres = pressureOn(m, p), tac = m.tactic[p.team];
  if (p.role === 'GK') {
    const bp = bestPass(m, p); if (!bp) { p.dcd = 0.2; return; }
    const d0 = hyp(bp.q.x - p.x, bp.q.y - p.y);
    passTo(m, p, bp.q, d0 > 30); return;
  }
  if (d < 30 || (d < 34 && p.s.k >= 88)) {
    const ang = Math.abs(p.y - gy) / Math.max(1, Math.abs(gx - p.x));
    let sc = (d < 11 ? 0.5 : d < 17 ? 0.24 : d < 23 ? 0.09 : 0.035 * (p.s.k >= 88 ? 2 : 1)) * 3.1;
    if (m.trans && m.trans.team === p.team && m.trans.t > 0) sc *= 1.3;
    sc *= (0.45 + st(p, 'k') / 100 * 0.75) * (ang > 1.3 ? 0.25 : 1) * (1 + tac * 0.3) * (p.duty === 'striker' ? 1.35 : 1) * (planOf(m, p.team) === 'possess' && d > 17 ? 0.65 : 1);
    if (R() < sc) { shoot(m, p, false); return; }
  }
  const pa = attA(p.team, p.x);
  const plan = planOf(m, p.team);
  if (pa > 0.76 && Math.abs(p.y - gy) > 13 && R() < (plan === 'wide' ? 0.62 : plan === 'possess' ? 0.28 : 0.42)) { cross(m, p); return; }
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
    if (R() < turnOdds) { if (startSkill(m, p, p.s.te >= 85 ? 'マルセイユルーレット' : '切り返し')) { tally(p, 'post'); log(m, 'postplay', p.team, `${p.name}が背負って反転！`); return; } }
    if (lay) { tally(p, 'post'); passTo(m, p, lay, false); log(m, 'postplay', p.team, `${p.name}のポストプレー、${lay.name}へ落とす`); m.fx.push({ t: 'layoff', p }); return; }
  }
  if ((pres > 0 || p.duty === 'drib') && aiSkill(m, p)) return;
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
  const opp = m.side[1 - p.team], pa = attA(p.team, p.x);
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
    if (prog < -0.15) score -= 6;
    if (p.role === 'GK' && q.role === 'DF') score += 3;
    const plan = planOf(m, p.team);
    if (plan === 'possess') score += open * 0.5 - Math.max(0, pd - 22) * 0.6 + (lofted ? -4 : 0);
    if (plan === 'counter' && m.trans && m.trans.team === p.team) score += prog * 30;
    if (plan === 'wide' && Math.abs(q.y - PH / 2) > 20 && qa > 0.5) score += 3;
    if (p.duty === 'play' || p.duty === 'build' || p.duty === 'sweep') score += prog * 12 + (lofted ? 2 : 0);
    if (q.duty === 'post' && qa > 0.6) score += 3;
    if (q.wasRun && qa > pa && !isOffside(m, q, p.x)) score += q.duty === 'run' ? 6 : 3;   // 裏へ走り込んだ味方にスルーパス
    score += R() * 4;
    if (!best || score > best.score) best = { q, score, lofted };
  }
  return best;
}

// セットプレーはキッカーが蹴った瞬間に終わり。こぼれ球はふだんどおり全員で追う（壁はボールが越えるまで残す）
function endSetPlay(m, p) { if (m.setPlay && m.setPlay.taker === p) { m.setPlay = null; for (const q of m.players) q.cs = null; } }
function kickBall(m, p, tx, ty, lofted, pass) {
  const b = m.ball;
  if (b.owner !== p) { b.x = p.x; b.y = p.y; }
  const dx = tx - b.x, dy = ty - b.y, D = Math.max(0.5, hyp(dx, dy));
  b.owner = null; b.last = p.team; b.lastP = p; b.pass = pass; b.shot = null; b.noTouch = { p, t: 0.3 };
  if (pass && pass.to && !m.setPlay) pass.off = isOffside(m, pass.to, b.x);
  endSetPlay(m, p);
  b.endH = 0; b.loftH = 0; b.spinY = 0; b.z = Math.max(0.05, b.z || 0); b.cutTried = null;
  const kfx = { t: 'kick', p, dx, dy, power: Math.min(1, D / 40) }; m.fx.push(kfx);
  if (lofted) { const T = 0.6 + D * 0.035; b.vx = dx / T; b.vy = dy / T; b.air = T; b.airT = T; b.endH = pass && pass.cross ? 3.2 : 1.1; b.vz = b.endH / T + 0.5 * GRAV * T; }
  else { const v0 = rollSpeed(D, 5.5); b.vx = dx / D * v0; b.vy = dy / D * v0; b.air = 0; b.vz = D > 22 ? 1.4 : 0; }
  kfx.v = Math.hypot(b.vx, b.vy, b.vz);   // 音の大きさはボールの速さで決める
}

function passTo(m, p, q, lofted) {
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
  kickBall(m, p, tx, ty, lofted, { team: p.team, to: q });
}

function cross(m, p) {
  const c = m.side[p.team].filter(q => q !== p && q.role !== 'GK' && attA(p.team, q.x) > 0.72);
  let q = null, bw = -1;
  for (const x of c) { const w = (x.s.ju + x.s.ph * 0.5) * (0.6 + R() * 0.8); if (w > bw) { bw = w; q = x; } }
  let tx, ty;
  if (q) { tx = q.x + q.vx * 0.5; ty = q.y + q.vy * 0.5; }
  else { tx = toX(p.team, 0.9); ty = PH / 2; tally(p, 'crossBad'); }
  const acc = (st(p, 'kac') * 0.45 + st(p, 'kpw') * 0.25 + st(p, 'te') * 0.3) / 100;   // クロス
  const err = (1.15 - acc) * 4 * (has(p, '精密') || has(p, '司令塔') ? 0.8 : 1);
  tx += gauss() * err; ty += gauss() * err;
  kickBall(m, p, tx, ty, true, q ? { team: p.team, to: q, cross: true } : { team: p.team, to: null, cross: true });
}

function shoot(m, p, header, opt) {
  const b = m.ball;
  m.shots[p.team]++; tally(p, 'sh');
  const gk = m.side[1 - p.team][0];
  const gx = goalX(p.team), d = hyp(gx - p.x, PH / 2 - p.y); let pres = pressureOn(m, p);
  const pow = header ? st(p, 'ju') * 0.6 + st(p, 'ph') * 0.4 : st(p, 'kpw') * 0.75 + st(p, 'ph') * 0.25;   // キック力
  const acc = header ? st(p, 'ju') * 0.4 + st(p, 'te') * 0.2 + st(p, 'me') * 0.4 : st(p, 'kac') * 0.6 + st(p, 'tr') * 0.15 + st(p, 'me') * 0.25;   // シュート精度
  const late = m.t > MATCH_T * 0.8 ? 1 : 0;
  const mental = (1 - p.s.me / 100) * (pres * 0.45 + late * 0.35) + (p.energy < 40 ? 0.25 : 0);
  const side = R() < 0.5 ? -1 : 1;
  let aimY = PH / 2 + side * (GW / 2 - 0.6 - R() * 1.5), powK = 1, errK = 1, over = false;
  if (opt && (opt.pk || opt.fk)) pres = 0;
  if (opt) {
    const ay = Math.abs(opt.aim) > 0.2 ? clamp(opt.aim, -1, 1) : side * (0.55 + R() * 0.35);
    aimY = PH / 2 + ay * (GW / 2 - 0.45);
    powK = 0.65 + 0.5 * opt.power; errK = opt.power > 0.85 ? 1 + (opt.power - 0.85) * 4 : 1.1 - opt.power * 0.15;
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
    const pg = clamp(0.43 + sq * 0.5 + corner * 0.18 - gq * 0.45, 0.06, 0.8);
    goal = opt && opt.force ? opt.force === 'goal' : R() < pg; save = !goal;
  }
  const v = (15 + pow * 0.21) * (0.75 + 0.25 * powK);   // キック力でシュートの球速が大きく変わる
  if (b.owner !== p) { b.x = p.x; b.y = p.y; }
  const nearPost = !on && !over && Math.min(Math.abs(ty - GY0), Math.abs(ty - GY1)) < 0.4;
  if (nearPost) ty = (Math.abs(ty - GY0) < Math.abs(ty - GY1) ? GY0 : GY1) + (R() - 0.5) * 0.12;
  // 弾道：ゴールラインで狙った高さになる放物線。技術の高い選手はカーブをかける
  const lineD = Math.abs(gx - b.x) + 0.01, tLine = Math.max(0.15, hyp(lineD, ty - b.y) / v);
  const z0 = header ? Math.max(1.6, b.z || 0) : 0.1;
  let spinY = 0;
  if (!header && st(p, 'te') > 80 && R() < 0.55 && d > 12) spinY = (R() < 0.5 ? -1 : 1) * (2.5 + R() * 4) * (st(p, 'te') / 100);
  const aimY0 = ty - 0.5 * spinY * tLine * tLine;
  const tx = gx + (L0(p.team) ? 3 : -3), dx = tx - b.x, dy = aimY0 - b.y, D = hyp(dx, dy);
  b.owner = null; b.pass = null; b.air = 0; b.last = p.team; b.noTouch = null;
  b.z = z0; b.vx = dx / D * v; b.vy = dy / D * v; b.spinY = spinY;
  const bar = over && R() < 0.3;
  const h1 = bar ? BAR_H + (R() - 0.5) * 0.1 : over ? 3.2 + R() * 2 : on ? 0.25 + R() * 1.9 : 0.3 + R() * 2.4;
  if (!header && has(p, '剛脚') && d > 20) traitFx(m, p, '剛脚', 12);
  b.shot = { team: p.team, shooter: p, goal, save, ty, on, header, h1, post: nearPost, bar, pk: !!(opt && opt.pk), big: !header && d < 12 && !(opt && opt.pk) };
  endSetPlay(m, p);
  b.endH = 0; b.loftH = 0; b.air = 0;
  const tReach = Math.abs(gx - b.x) / Math.max(1, Math.abs(b.vx));
  b.vz = (h1 - z0) / tReach + 0.5 * GRAV * tReach;
  if (opt && opt.fk && m.wall) {   // 壁を越える弾道：壁の位置で2.2m以上
    const tw = 9.15 / Math.max(1, hyp(b.vx, b.vy)), zw = z0 + b.vz * tw - 0.5 * GRAV * tw * tw;
    if (zw < 2.25) { b.vz += (2.25 - zw) / tw; b.shot.h1 = z0 + b.vz * tReach - 0.5 * GRAV * tReach * tReach; if (b.shot.h1 > BAR_H) { b.shot.on = false; } }
    b.shot.fk = true;
  }
  m.fx.push({ t: header ? 'header' : 'kick', p, dx, dy, power: 1, shot: true, v: Math.hypot(b.vx, b.vy, b.vz) });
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
    if (on || need < 4) m.fx.push({ t: 'dive', gk, side: Math.sign(tyG - gk.y) || side, save, react, big, h: b.shot.h1 });
  }
}

// 頭上を越えるボールに、守備側が跳び上がって触る（ジャンプ力が高いほど高く・よく届く）
function airCut(m, dt) {
  const b = m.ball; if (b.air < 0.2 || b.shot || m.setPlay) return;
  const atk = b.pass ? b.pass.team : b.last;
  b.cutTried = b.cutTried || new Set();
  for (const p of m.side[1 - atk]) {
    if (p.off || p.role === 'GK' || p.downT > 0 || b.cutTried.has(p)) continue;
    if (hyp(p.x - b.x, p.y - b.y) > 0.9) continue;
    const reach = 2.1 + st(p, 'ju') / 100 * 2.9;   // ジャンプ80で約4.4m、100で5m
    b.cutTried.add(p);
    if (b.z > reach || b.z < 1.4) continue;
    if (R() > 0.3 * Math.pow(st(p, 'ju') / 100, 3) * (has(p, '跳躍') ? 1.4 : 1)) continue;
    m.fx.push({ t: 'jump', p }); m.fx.push({ t: 'header', p });
    if (has(p, '天空')) traitFx(m, p, '天空', 20);
    const out = L0(p.team) ? 1 : -1;
    b.air = 0; b.pass = null; b.last = p.team; b.lastP = p; b.noTouch = { p, t: 0.3 };
    b.vx = out * (6 + R() * 6) + (R() - 0.5) * 6; b.vy = (R() - 0.5) * 10; b.vz = 2.5 + R() * 3;
    log(m, 'cut', p.team, `${p.name}が跳び上がってカット`);
    return;
  }
}
function landing(m) {
  const b = m.ball;
  const gkHands = p => p.role === 'GK' && attA(p.team, p.x) < 0.16 && Math.abs(p.y - PH / 2) < 20;
  const c = m.players.filter(p => !p.off && hyp(p.x - b.x, p.y - b.y) < 2.6 + p.s.ju / 100 * 2.6 + (gkHands(p) ? 1.2 : 0) && !(b.noTouch && b.noTouch.p === p));   // 超人的な跳躍：ジャンプ力で届く範囲が大きく広がる
  if (!c.length) return;
  let tot = 0;
  const w = c.map(p => {
    const d = hyp(p.x - b.x, p.y - b.y);
    let x = Math.pow((st(p, 'ju') * 0.65 + st(p, 'ph') * 0.35) / 100, 5) * (1.2 - d / 4.2);
    if (gkHands(p)) x *= p.claim ? 3.4 : 2.6;
    if (p.duty === 'stop') x *= 1.25;
    if (planOf(m, p.team) === 'wide' && p.team === (b.pass ? b.pass.team : b.last) && p.role !== 'GK') x *= 1.35;
    if (has(p, '跳躍')) x *= 1.35;
    x = Math.max(0.01, x); tot += x; return x;
  });
  let r = R() * tot, win = c[0];
  for (let i = 0; i < c.length; i++) { r -= w[i]; if (r <= 0) { win = c[i]; break; } }
  for (const q of c) if (q !== win && q.team !== win.team && q.role !== 'GK') tally(q, 'airL');   // 空中戦で負けた
  const atk = b.pass ? b.pass.team : b.last;
  const wa = attA(win.team, win.x);
  if (has(win, '天空')) traitFx(m, win, '天空', 20);
  if (win.team === atk && win.role !== 'GK' && wa > 0.82 && Math.abs(win.y - PH / 2) < 13 && R() < 0.78) {
    m.fx.push({ t: 'jump', p: win });
    shoot(m, win, true);
    return;
  }
  if (win.role !== 'GK' && win.team !== atk) {          // 守備側のヘディング：ゴールから遠ざけるクリア
    const away = L0(win.team) ? 1 : -1, ang = (R() - 0.5) * 1.4, v = 9 + st(win, 'ju') * 0.06;
    b.owner = null; b.pass = null; b.last = win.team; b.lastP = win; b.noTouch = { p: win, t: 0.25 };
    b.vx = away * Math.cos(ang) * v; b.vy = Math.sin(ang) * v; b.vz = 3 + R() * 3;
    m.fx.push({ t: 'jump', p: win }); m.fx.push({ t: 'header', p: win, dx: b.vx, dy: b.vy, power: .5 });
    return;
  }
  if (win.role !== 'GK' && attA(win.team, win.x) > 0.45 && R() < 0.45 + win.s.ju / 400) {
    let q = null, qs = 1e9;
    for (const c of m.side[win.team]) { if (c === win || c.off || c.role === 'GK') continue; const d = hyp(c.x - win.x, c.y - win.y); if (d > 4 && d < 18 && d < qs) { qs = d; q = c; } }
    if (q) {
      const tx = q.x + q.vx * 0.8, ty = q.y + q.vy * 0.8, dx = tx - b.x, dy = ty - b.y, D = hyp(dx, dy) || 1, T = 0.35 + D * 0.045;
      b.owner = null; b.last = win.team; b.lastP = win; b.noTouch = { p: win, t: 0.25 }; b.pass = { team: win.team, to: q };
      b.vx = dx / T; b.vy = dy / T; b.vz = (0.3 - b.z) / T + 0.5 * GRAV * T; b.air = T; b.airT = T; b.endH = 0.3;
      m.fx.push({ t: 'jump', p: win }); m.fx.push({ t: 'header', p: win, dx, dy, power: .4 });
      log(m, 'postplay', win.team, `${win.name}が頭で${q.name}へ落とす`); return;
    }
  }
  give(m, win);
  if (win.role !== 'GK') { b.vx = win.vx * 0.3; b.vy = win.vy * 0.3; b.vz = Math.min(0, b.vz); m.fx.push({ t: 'jump', p: win }); }
  else m.fx.push({ t: 'catch', p: win });
  if (c.length > 1) tally(win, 'air');
  if (c.length > 1 && R() < 0.25) log(m, 'air', win.team, `${win.name}が空中戦を制した`);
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
function smother(m, gk, o) {
  gk.tcd = 1.0;
  const ok = R() < clamp(0.3 + (st(gk, 'ju') + st(gk, 'me')) / 420 - st(o, 'kp') / 380 + (has(gk, '守護神') ? 0.1 : 0), 0.15, 0.85);
  m.fx.push({ t: 'dive', gk, side: Math.sign(o.y - gk.y) || 1, save: ok, react: 0, big: false, h: 0.2 });
  if (!ok) { gk.downT = 0.7; log(m, 'tackle', o.team, `${o.name}がキーパーをかわした`); return; }
  const b = m.ball, inbox = attA(gk.team, gk.x) < 0.157 && Math.abs(gk.y - PH / 2) < 20;
  tally(gk, 'sv');
  if (inbox) { give(m, gk); gk.dcd = 1.0 + R() * 0.6; log(m, 'save', gk.team, `${gk.name}が飛び出して${o.name}の足元を止めた`); }
  else { const away = L0(gk.team) ? 1 : -1; b.owner = null; b.pass = null; b.last = gk.team; b.lastP = gk; b.noTouch = { p: gk, t: 0.3 }; b.vx = away * (8 + R() * 6); b.vy = (R() - 0.5) * 12; b.vz = 2 + R() * 2; log(m, 'save', gk.team, `${gk.name}が飛び出してクリア`); }
  o.stagT = 0.5;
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
      if (m.hum && (m.hum.p === p || m.hum.p === q)) m.hum.p = null;
      const g = m.bench && m.bench[p.team].find(d => d.pos === 'GK');
      if (g) subIn(m, p.team, q, g); else log(m, 'sub', p.team, `${q.name}がゴールマウスに入る`);
      return;
    }
  }
  p.off = true; p.x = PW / 2 + (L0(p.team) ? -8 : 8); p.y = -6; p.vx = p.vy = 0;
  if (m.ball.owner === p) m.ball.owner = null;
  if (m.hum && m.hum.p === p) m.hum.p = null;
}
// ファールになりやすさ：後ろから・勢いがある・スライディング・技術が低いと危ない
function foulRisk(f, v, behind, speed, slide) {
  return clamp((has(f, '闘志') ? 0.12 : 0.06) + (behind ? 0.32 : 0) + (slide ? 0.2 : 0) + Math.max(0, speed - 5) * 0.04 + (1 - f.s.tkl / 100) * 0.25 + clamp((68 - f.s.me) * 0.006, -0.08, 0.15), 0.02, 0.85);
}
function pkShot(m, p, side, power) {
  const gk = m.side[1 - p.team][0];
  const force = m.pkForce || null; m.pkForce = null;
  shoot(m, p, false, { aim: side * (0.55 + R() * 0.4), power: force ? Math.min(power, 0.85) : power, pk: true, force });
  // キーパーは蹴る前に山を張る（メンタルが高いと読みが当たりやすい）
  const guessRight = force ? force === 'save' : R() < 0.32 + gk.s.me / 600;
  const gside = guessRight ? side : -side;
  if (gk.diveS) { gk.diveS.react = 0.04; gk.diveS.ty = PH / 2 + gside * (2.2 + R() * 1.0); gk.diveS.big = true; gk.diveS.dur = 0.45; gk.diveS.spd = 7.5; }
  m.fx.push({ t: 'dive', gk, side: gside, react: 0.04, big: true, h: m.ball.shot ? m.ball.shot.h1 : 1 });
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
  m.restart = { kind, team, top, sx, sy, taker, t: 0, placed: kind === 'fk' || kind === 'fkd' || kind === 'ifk' || kind === 'pk' };
  if (m.restart.placed) { b.x = sx; b.y = sy; b.z = 0; b.vx = b.vy = b.vz = 0; m.fx.push({ t: 'whistle', k: 'foul' }); }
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
  tk.x = r.sx - (L0(r.team) ? 0.6 : -0.6); tk.y = r.sy; tk.vx = tk.vy = 0;
  b.x = r.sx; b.y = r.sy; b.z = 0;
  for (const q of m.players) if (q.cs && q.cs.wall) { q.x = q.cs.x; q.y = q.cs.y; q.vx = q.vy = 0; }
  give(m, tk); tk.dcd = r.kind === 'pk' ? 0.5 : 0.6;
  m.setPlay = { type: r.kind, taker: tk, team: r.team };
  if (r.kind === 'pk') { const gk = m.side[1 - r.team][0]; gk.x = toX(1 - r.team, 0) + (L0(r.team) ? -0.3 : 0.3); gk.y = PH / 2; gk.vx = gk.vy = 0; log(m, 'pk', r.team, `PK！ キッカーは${tk.name}`); }
  if (r.kind === 'fkd') log(m, 'fk', r.team, `直接狙える位置でのフリーキック（${tk.name}）`);
}
function restartBall(m, dt) {
  const r = m.restart, b = m.ball;
  r.t += dt;
  if (!r.placed) {   // 外へ転がっていくボール
    b.x += b.vx * dt; b.y += b.vy * dt; const f = Math.exp(-2.5 * dt); b.vx *= f; b.vy *= f;
    if (b.z > 0 || b.vz > 0) { b.vz -= GRAV * dt; b.z = Math.max(0, b.z + b.vz * dt); if (b.z === 0) b.vz = Math.abs(b.vz) > 2 ? -b.vz * 0.4 : 0; }
    if (r.t > 0.9) { r.placed = true; b.x = r.sx; b.y = r.sy; b.z = 0; b.vx = b.vy = b.vz = 0; }
    return;
  }
  const tk = r.taker;
  const minWait = r.kind === 'pk' ? 2.6 : r.kind === 'fkd' ? 2.4 : r.kind === 'fk' || r.kind === 'ifk' ? 1.2 : 0;
  if ((hyp(tk.x - r.sx, tk.y - r.sy) < 1.0 && r.t > minWait) || r.t > 7) {
    m.restart = null;
    if (r.kind === 'gk') goalKick(m, r.team); else if (r.kind === 'ck') corner(m, r.team, r.top, tk);
    else if (r.kind === 'ti') throwIn(m, r.team, r.sx, r.sy, tk);
    else setPieceStart(m, r, tk);
  }
}
function corner(m, team, top, tk) {
  const s = m.side[team];
  const taker = tk || cornerTaker(m, team);
  taker.x = goalX(team) + (L0(team) ? -0.5 : 0.5); taker.y = top ? 0.5 : PH - 0.5; taker.vx = taker.vy = 0;
  m.ball.x = taker.x; m.ball.y = taker.y;
  give(m, taker); taker.dcd = 1.6;
  m.setPlay = { type: 'corner', taker, team };
  for (const p of m.players) {
    p.cs = null;
    if (p === taker || p.role === 'GK') continue;
    if (p.team === team && (p.role === 'FW' || (p.role === 'MF' && p.home[0] > 0.4) || p.pos === 'CB' && R() < 0.5))
      p.cs = { x: toX(team, 0.86 + R() * 0.09), y: PH / 2 + (R() - 0.5) * 20 };
    else if (p.team !== team)
      p.cs = { x: toX(p.team, 0.04 + R() * 0.11), y: PH / 2 + (R() - 0.5) * 24 };
  }
  log(m, 'corner', team, `コーナーキック（${taker.name}）`);
}

function goalKick(m, team) {
  const gk = m.side[team][0];
  gk.x = toX(team, 0.05); gk.y = PH / 2; gk.vx = gk.vy = 0;
  m.ball.x = gk.x; m.ball.y = gk.y; m.ball.vx = m.ball.vy = 0;
  give(m, gk); gk.dcd = 0.9;
}

function throwIn(m, team, x, y, tk) {
  let best = tk || null, bd = 1e9;
  if (!best) for (const p of m.side[team]) { if (p.role === 'GK') continue; const d = hyp(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } }
  best.x = x; best.y = y; best.vx = best.vy = 0;
  m.ball.x = x; m.ball.y = y; m.ball.vx = m.ball.vy = 0;
  give(m, best); best.dcd = 0.5;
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
    m.pause = 3.4; m.pending = () => kickoff(m, 1 - s.team);
    m.celeb = { team: s.team, scorer: null, cx: goalX(s.team) + (L0(s.team) ? -4 : 4), cy: PH / 2 };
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
  m.fx.push({ t: 'goal', team: s.team, p });
  m.netBall = { side: b.x > PW / 2 ? 1 : 0 };
  b.spinY = 0; b.shot = null; b.owner = null; b.pass = null;
  m.pause = 3.4; m.pending = () => kickoff(m, 1 - s.team);
  const cy = p.y < PH / 2 ? 3 : PH - 3, cx = goalX(s.team) + (L0(s.team) ? -4 : 4);
  m.celeb = { team: s.team, scorer: p.off === undefined && p.team === s.team ? p : null, cx, cy };
}

function ballStep(m, dt) {
  const b = m.ball;
  if (b.noTouch) { b.noTouch.t -= dt; if (b.noTouch.t <= 0) b.noTouch = null; }
  if (m.restart) { restartBall(m, dt); return; }
  if (b.owner && b.owner.role === 'GK') {   // キーパーは手で持つ：手の位置へなめらかに
    const o = b.owner, sp = hyp(o.vx, o.vy); let fx = L0(o.team) ? 1 : -1, fy = 0; if (sp > 0.3) { fx = o.vx / sp; fy = o.vy / sp; }
    const k = 1 - Math.exp(-14 * dt), hx = o.x + fx * 0.35, hy = o.y + fy * 0.35;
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
        b.vx *= ff; b.vy *= ff; if (imp > 2) m.fx.push({ t: 'bounce', v: imp });
      } else b.vz = 0;
    }
  }
  if (b.shot && b.spinY) b.vy += b.spinY * dt;
  if (b.air > 0) airCut(m, dt);
  if (b.air > 0) { b.air -= dt; if (b.air <= 0) { b.air = 0; b.vx *= 0.5; b.vy *= 0.5; landing(m); if (b.owner || b.shot) return; } }
  else if (!b.shot) {
    if (b.z < 0.03) { const sp0 = hyp(b.vx, b.vy), rk = RAIN ? 0.72 : 1; if (sp0 > 0) { const ns = Math.max(0, sp0 - (FRIC * sp0 * sp0 + LFRIC) * rk * dt); b.vx *= ns / sp0; b.vy *= ns / sp0; } }
  }
  if (b.shot && !b.shot.passedGK) {
    const s = b.shot, gk = m.side[1 - s.team][0];
    if (attA(s.team, b.x) >= attA(s.team, gk.x) - 0.005) {
      s.passedGK = true;
      const diving = gk.diveS && gk.diveS.big, gd = has(gk, '守護神') ? 0.25 : 0, reachY = (diving ? 1.55 : 0.85) + gd, reachZ = diving ? 2.3 : 2.5;
      if (!(Math.abs(b.y - gk.y) < reachY && b.z < reachZ && gk.downT <= 0)) return;     // 届かない
      m.fx.push({ t: 'save', gk }); tally(gk, 'sv');
      if (has(gk, '守護神')) traitFx(m, gk, '守護神', 25);
      const hard = hyp(b.vx, b.vy) > 24 || b.z > 1.8 || Math.abs(b.y - gk.y) > 1.1;
      if (hard || R() < 0.25) {
        log(m, 'save', gk.team, `${s.shooter.name}のシュート、${gk.name}が弾き出す`); shotFailed(m, s);
        const out = L0(s.team) ? 1 : -1, sp0 = hyp(b.vx, b.vy) * 0.35; b.shot = null; b.spinY = 0; b.last = gk.team;
        if (R() < 0.55) { b.vx = b.vx * 0.3; b.vy = (b.y < PH / 2 ? -1 : 1) * (4 + sp0 * 0.6); b.vz = 2 + R() * 3; }   // ゴールの外へ弾き出す
        else { b.vx = -b.vx * 0.25; b.vy = (b.y < gk.y ? -1 : 1) * (3 + sp0 * 0.5) + b.vy * 0.2; b.vz = 2 + R() * 3; }   // 前へ弾く
      }
      else { log(m, 'save', gk.team, `${s.shooter.name}のシュート、${gk.name}ががっちりキャッチ`); shotFailed(m, s); give(m, gk); gk.dcd = 1.2 + R() * 0.8; }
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
          const nvx = b.vx * keep, nvy = b.vy * keep; b.vx = nvx * Math.cos(ang) - nvy * Math.sin(ang); b.vy = nvx * Math.sin(ang) + nvy * Math.cos(ang); b.vz = 1 + R() * 4;
          tally(q, 'tk'); log(m, 'block', q.team, `${q.name}がシュートをブロック`); m.fx.push({ t: 'bump', a: q, c: q, v: sp0 / 5 }); m.fx.push({ t: 'block', p: q });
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
        m.fx.push({ t: 'bump', a: W.ps[0], c: W.ps[0], v: 4 }); m.wall = null; return;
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
    const reach = gkBox ? 1.9 : 1.15;
    if (d > reach || b.z > (gkBox ? 2.5 : 1.3)) continue;
    let rate;
    if (b.pass) {
      if (p === b.pass.to) rate = 40;
      else if (p.team === b.pass.team) rate = 8;
      else rate = 1.2 + st(p, 'tkl') / 40 + st(p, 'sp') / 80;   // パスカットはタックル
    } else rate = spd < 7 ? 40 : 4 + st(p, 'tr') / 20;          // 速いボールを止めるのはトラップ
    if (R() < 1 - Math.exp(-rate * dt) && d < wd) { wd = d; win = p; }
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
    give(m, win);
    if (m.hum && m.hum.p === win && m.hum.queue && m.hum.queue.oneTouch) { const qq = m.hum.queue; m.hum.queue = null; humanPass(m, qq.kind); return; }
    if (win.role !== 'GK' && !isHuman(m, win) && st(win, 'te') > 80 && pressureOn(m, win) > 0 && R() < 0.3) { const bp = bestPass(m, win); if (bp && bp.score > 12) { passTo(m, win, bp.q, bp.lofted); m.fx.push({ t: 'onetouch', p: win }); return; } }
    if (win.role !== 'GK') {
      const vin = Math.hypot(b.vx, b.vy, b.vz || 0);   // トラップ音用：受ける前のボールの速さ
      const keep = clamp(0.42 - 0.34 * q, 0.06, 0.4);
      b.vx = win.vx * 0.55 + b.vx * keep + gauss() * (1 - q) * 1.6; b.vy = win.vy * 0.55 + b.vy * keep + gauss() * (1 - q) * 1.6;
      if (b.z > 0.3) b.vz = Math.min(b.vz, 0);
      win.touchCd = 0.12; m.fx.push({ t: 'touch', p: win, trap: true, v: vin });
      if (vin * keep + (1 - q) * 1.6 > 3.8) tally(win, 'bt');   // トラップが大きくなった
    }
    if (cut) tally(win, 'tk');
    if (cut && R() < 0.25) log(m, 'cut', win.team, `${win.name}がパスカット`);
  }
}

// ===== 人間の操作 =====
function isHuman(m, p) { return !!(m.hum && m.hum.p === p && p.team === m.hum.team && p.role !== 'GK'); }
function nearestOut(m, team, x, y, except) {
  let best = null, bd = 1e9;
  for (const q of m.side[team]) { if (q.role === 'GK' || q === except || q.off) continue; const d = hyp(q.x - x, q.y - y); if (d < bd) { bd = d; best = q; } }
  return best;
}
function humanTick(m, dt) {
  const H = m.hum, b = m.ball;
  if (H.queue) {
    H.queue.t -= dt;
    if (H.queue.t <= 0 || !H.p || (b.owner !== H.p && !(H.queue.oneTouch && b.pass && b.pass.to === H.p))) H.queue = null;
    else if (atFeet(m, H.p)) { const q = H.queue; H.queue = null; if (q.k === 'pass') humanPass(m, q.kind); else humanShoot(m, q.power); }
  }
  H.swCd = (H.swCd || 0) - dt;
  if (b.owner && b.owner.team === H.team && b.owner.role !== 'GK') { H.p = b.owner; return; }
  const mine = (b.owner && b.owner.team === H.team) || (b.pass && b.pass.team === H.team) || (b.shot && b.shot.team === H.team);
  if (mine && H.p) return;
  if (H.swCd > 0 && H.p) return;
  H.swCd = 0.3;
  const eta = q => { const ip = interceptPoint(b, q, maxSp(q)); return hyp(ip.x - q.x, ip.y - q.y) / maxSp(q); };
  let n = null, ne = 1e9;
  for (const q of m.side[H.team]) { if (q.role === 'GK' || q.off) continue; const e = eta(q); if (e < ne) { ne = e; n = q; } }
  if (!n) return;
  const steering = hyp(H.ix, H.iy) > 0.3;
  if (!H.p || H.p.off || H.p.role === 'GK' || eta(H.p) > ne * (steering ? 1.8 : 1.3) + (steering ? 0.6 : 0.25)) H.p = n;
}
function humanSwitch(m) {
  const H = m.hum, b = m.ball; if (!H) return;
  if (b.owner && b.owner === H.p) return;
  const px = b.x + b.vx * 0.3, py = b.y + b.vy * 0.3;
  // スティックを向けた方向にいる味方を優先（いなければボールに一番早く届く選手）
  let best = null, bs = 1e9; const mg = hyp(H.ix, H.iy);
  for (const q of m.side[H.team]) {
    if (q === H.p || q.role === 'GK' || q.off) continue;
    let sc = hyp(q.x - px, q.y - py);
    if (mg > 0.3 && H.p) { const vx = q.x - H.p.x, vy = q.y - H.p.y, vl = hyp(vx, vy) || 1; sc -= ((vx * H.ix + vy * H.iy) / (vl * mg)) * 12; }
    if (sc < bs) { bs = sc; best = q; }
  }
  H.p = best || H.p; H.swCd = 1.2;
}
function humanDir(m, p) {
  const H = m.hum; let dx = H.ix, dy = H.iy, mg = hyp(dx, dy);
  if (mg < 0.2) { dx = p.vx; dy = p.vy; mg = hyp(dx, dy); if (mg < 0.5) { dx = L0(p.team) ? 1 : -1; dy = 0; mg = 1; } }
  return [dx / mg, dy / mg];
}
function humanPass(m, kind) {
  const H = m.hum, p = H && H.p, b = m.ball;
  if (p && b.pass && b.pass.to === p && !b.owner) { H.queue = { k: 'pass', kind, t: 1.2, oneTouch: true }; return true; }
  if (!p || b.owner !== p) return false;
  if (!atFeet(m, p) && !(m.setPlay && m.setPlay.taker === p)) { H.queue = { k: 'pass', kind, t: 0.5 }; return true; }
  if (m.setPlay && m.setPlay.taker === p) { cross(m, p); H.p = null; return true; }
  const [dx, dy] = humanDir(m, p);
  let best = null, bs = -1e9;
  for (const q of m.side[p.team]) {
    if (q === p) continue;
    const vx = q.x - p.x, vy = q.y - p.y, d = hyp(vx, vy); if (d < 2) continue;
    const cs = (vx * dx + vy * dy) / d; if (cs < 0.35) continue;
    if (q.role === 'GK' && attA(p.team, p.x) > 0.35) continue;
    let open = 8; for (const o of m.side[1 - p.team]) open = Math.min(open, hyp(o.x - q.x, o.y - q.y));
    const sc = cs * 3 - d / (kind === 'short' ? 22 : 45) + open * 0.06;
    if (sc > bs) { bs = sc; best = q; }
  }
  if (!best) { const bp = bestPass(m, p); if (!bp) return false; best = bp.q; }
  const d = hyp(best.x - p.x, best.y - p.y);
  if (kind === 'through') {
    const ax = L0(p.team) ? 1 : -1, lead = clamp(d * 0.25, 5, 11);
    let tx = best.x + (ax * 0.75 + dx * 0.5) * lead, ty = best.y + dy * 0.5 * lead;
    tx = clamp(tx, 2, PW - 2); ty = clamp(ty, 2, PH - 2);
    const acc = (st(p, 'kac') * 0.4 + st(p, 'te') * 0.6) / 100, er = (1.1 - acc) * (0.5 + d * 0.06);
    kickBall(m, p, tx + gauss() * er, ty + gauss() * er, d > 30, { team: p.team, to: best });
  } else passTo(m, p, best, kind === 'lob' || d > 30);
  H.p = null; return true;
}
function humanShoot(m, power) {
  const H = m.hum, p = H && H.p, b = m.ball;
  if (!p || b.owner !== p) return false;
  if (m.setPlay && m.setPlay.taker === p && m.setPlay.type === 'pk') { pkShot(m, p, Math.abs(H.iy) > 0.2 ? Math.sign(H.iy) : (R() < 0.5 ? -1 : 1), clamp(power, 0, 1)); H.p = null; return true; }
  if (m.setPlay && m.setPlay.taker === p && m.setPlay.type === 'fkd') { shoot(m, p, false, { aim: H.iy, power: clamp(power, 0, 1), fk: true }); H.p = null; return true; }
  if (!atFeet(m, p)) { H.queue = { k: 'shoot', power, t: 0.5 }; return true; }
  shoot(m, p, false, { aim: H.iy, power: clamp(power, 0, 1) });
  H.p = null; return true;
}
function humanTackle(m) {
  const H = m.hum, p = H && H.p, b = m.ball;
  if (!p || b.owner === p || p.slideT > 0 || p.downT > 0 || p.tcd > 0.3) return false;
  const tgx = b.x - p.x, tgy = b.y - p.y, d = hyp(tgx, tgy) || 1;
  if (d > 2.4) return false;
  p.vx += tgx / d * 3.5; p.vy += tgy / d * 3.5; p.tcd = 0; p.forceTackle = true;
  m.fx.push({ t: 'lunge', p });
  return true;
}
function humanSlide(m) {
  const H = m.hum, p = H && H.p, b = m.ball;
  if (!p || b.owner === p || p.slideT > 0 || p.downT > 0) return false;
  let [dx, dy] = humanDir(m, p);
  if (hyp(H.ix, H.iy) < 0.2) { const tx = (b.owner ? b.owner.x : b.x) - p.x, ty = (b.owner ? b.owner.y : b.y) - p.y, d = hyp(tx, ty) || 1; dx = tx / d; dy = ty / d; }
  p.slideT = 0.5; p.sdx = dx; p.sdy = dy; p.slideDone = false;
  m.fx.push({ t: 'slide', p });
  return true;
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
      o.downT = 0.7; o.tcd = 1; m.fx.push({ t: 'fall', p: o }); tally(o, 'fall');
      log(m, 'tackle', p.team, `${p.name}のスライディング！`);
    } else {
      p.downT = 0.8;
      const rx = p.x - o.x, ry = p.y - o.y, os = hyp(o.vx, o.vy) || 1, behind = (rx * o.vx + ry * o.vy) / ((hyp(rx, ry) || 1) * os) < -0.3;
      if (R() < foulRisk(p, o, behind, 9, true)) { o.downT = 0.8; m.fx.push({ t: 'fall', p: o }); tally(o, 'fall'); callFoul(m, p, o, behind ? 0.85 : 0.5); }
      else { m.fx.push({ t: 'jump', p: o }); m.fx.push({ t: 'beat', p, o }); }
    }
  } else if (!o && b.air <= 0 && !b.shot && hyp(b.x - p.x, b.y - p.y) < 1.4) {
    b.vx = p.sdx * 7; b.vy = p.sdy * 7; b.last = p.team; b.pass = null;
  }
}

const SKILLS = {
  'ダブルタッチ': { dur: .45, diff: 0, ang: 35, k: 'lat', need: 70 },
  'エラシコ': { dur: .5, diff: .1, ang: -40, k: 'elastico', need: 85 },
  'シザース': { dur: .55, diff: .03, ang: 45, k: 'scissors', need: 75 },
  'マルセイユルーレット': { dur: .7, diff: .1, ang: 55, k: 'roulette', need: 85 },
  '股抜き': { dur: .55, diff: .14, ang: 0, k: 'nutmeg', need: 80 },
  'ヒールリフト': { dur: .75, diff: .2, ang: 0, k: 'heel', need: 90 },
  '切り返し': { dur: .35, diff: -.05, ang: 110, k: 'cut', need: 0 },
  'ボディフェイント': { dur: .3, diff: -.08, ang: 30, k: 'feint', need: 0 },
};
function frontDefender(m, o, dx, dy, range) {
  let best = null, bd = range;
  for (const q of m.side[1 - o.team]) { if (q.off) continue; const rx = q.x - o.x, ry = q.y - o.y, d = hyp(rx, ry); if (d < bd && (rx * dx + ry * dy) / (d || 1) > 0.15) { bd = d; best = q; } }
  return best;
}
function oDir(o) { let dx = o.dribX, dy = o.dribY; if (dx === undefined || hyp(dx, dy) < 0.1) { const v = hyp(o.vx, o.vy); if (v > 0.4) { dx = o.vx / v; dy = o.vy / v; } else { dx = L0(o.team) ? 1 : -1; dy = 0; } } return [dx, dy]; }
function startSkill(m, o, name, side) {
  const b = m.ball, S = SKILLS[name]; if (!S || o.skill || o.role === 'GK') return false;
  if (!atFeet(m, o)) return false;
  const [dx, dy] = oDir(o), d = frontDefender(m, o, dx, dy, 3.6);
  if ((S.k === 'nutmeg' || S.k === 'heel') && (!d || hyp(d.x - o.x, d.y - o.y) > 2.6)) return false;
  const sd = side || (R() < 0.5 ? -1 : 1);
  const att = st(o, 'te') * 0.75 + st(o, 'sp') * 0.25 + Math.max(0, st(o, 'te') - S.need) * 0.4;
  const def = d ? st(d, 'te') * 0.3 + st(d, 'sp') * 0.3 + st(d, 'me') * 0.4 : 40;
  const ok = R() < clamp(0.45 + (att - def) / 55 - S.diff - (st(o, 'te') < S.need ? 0.25 : 0), 0.1, 0.92);
  o.skill = { name, k: S.k, t: 0, dur: S.dur, ang: S.ang, s: sd, dx, dy, ok, d, bsx: b.x, bsy: b.y, sp0: Math.max(3, hyp(o.vx, o.vy)) };
  if (d) d.tcd = Math.max(d.tcd, S.dur + 0.15);
  m.fx.push({ t: 'skill', p: o, name, ok });
  return true;
}
function skillStep(m, o, dt) {
  const b = m.ball, k = o.skill; k.t += dt; const u = Math.min(1, k.t / k.dur);
  const fx = k.dx, fy = k.dy, lx = -fy * k.s, ly = fx * k.s;
  let f = 0.5, l = 0, z = 0, ax = null, ay = null;
  if (k.k === 'lat') { l = u < 0.45 ? -0.25 * u / 0.45 : -0.25 + 1.45 * (u - 0.45) / 0.55; f = 0.4 + 0.25 * u; }
  else if (k.k === 'elastico') { l = u < 0.4 ? 0.55 * u / 0.4 : 0.55 - 1.7 * (u - 0.4) / 0.6; f = 0.45; }
  else if (k.k === 'scissors') { l = 0.12 * Math.sin(u * Math.PI * 2); f = 0.45 + 0.15 * u; }
  else if (k.k === 'roulette') { l = 1.05 * u; f = 0.45 - 0.3 * Math.sin(u * Math.PI); }
  else if (k.k === 'nutmeg') { ax = k.bsx + fx * u * 4.2; ay = k.bsy + fy * u * 4.2; }
  else if (k.k === 'heel') { ax = k.bsx + fx * u * 3.4; ay = k.bsy + fy * u * 3.4; z = 1.5 * Math.sin(Math.PI * u); }
  else if (k.k === 'cut') { f = 0.45 * (1 - u) + 0.2; }
  const nx = ax !== null ? ax : o.x + fx * f + lx * l, ny = ay !== null ? ay : o.y + fy * f + ly * l;
  b.vx = (nx - b.x) / dt; b.vy = (ny - b.y) / dt; b.x = nx; b.y = ny; b.z = z; b.vz = 0;
  if (!k.ok && u >= 0.5 && k.d && hyp(k.d.x - b.x, k.d.y - b.y) < 2.6) {          // 読まれた
    o.skill = null; const d = k.d; d.tcd = 0;
    if (R() < 0.55) { give(m, d); b.vx = d.vx * 0.5; b.vy = d.vy * 0.5; } else { b.owner = null; b.last = d.team; b.vx = (d.x - o.x) * 2 + (R() - 0.5) * 4; b.vy = (d.y - o.y) * 2 + (R() - 0.5) * 4; b.noTouch = { p: o, t: 0.3 }; }
    tally(d, 'tk'); log(m, 'tackle', d.team, `${d.name}が${k.name}を読んで止めた`); m.fx.push({ t: 'steal', p: d, o });
    return;
  }
  if (u >= 1) {
    const a = k.ang * Math.PI / 180 * k.s, ex = fx * Math.cos(a) - fy * Math.sin(a), ey = fx * Math.sin(a) + fy * Math.cos(a);
    const v = k.sp0 + 1.3; b.vx = ex * v; b.vy = ey * v; b.z = 0;
    o.dribX = ex; o.dribY = ey; o.dribT = { x: o.x + ex * 8, y: o.y + ey * 8 }; o.skill = null; o.touchCd = 0.2; o.dcd = 0.35;
    if (k.ok && k.d) { tally(o, 'dr'); tally(k.d, k.k === 'roulette' || k.k === 'cut' || k.k === 'lat' ? 'beatenA' : 'beaten'); const d = k.d; d.beatT = 0.95; d.vx += (-lx) * 3; d.vy += (-ly) * 3; if (k.k === 'nutmeg' || k.k === 'heel' || k.k === 'roulette') d.stagT = 0.5; log(m, 'skill', o.team, `${o.name}の${k.name}！${d.name}を抜き去った`); }
    m.fx.push({ t: 'skillEnd', p: o, ok: k.ok });
    if (k.ok && has(o, '技巧')) traitFx(m, o, '技巧', 30);
  }
}
// 人間：スティックの向きで技を選ぶ
function humanSkill(m) {
  const H = m.hum, o = H && H.p; if (!o || m.ball.owner !== o) return false;
  const [dx, dy] = oDir(o), mg = hyp(H.ix, H.iy), te = o.s.te;
  let name, side = 0;
  if (mg > 0.3) {
    const fw = (H.ix * dx + H.iy * dy) / mg, lat = (dx * H.iy - dy * H.ix) / mg; side = lat >= 0 ? 1 : -1;
    if (fw < -0.4) name = te >= 85 && R() < 0.6 ? 'マルセイユルーレット' : '切り返し';
    else if (Math.abs(lat) > 0.5) name = te >= 85 && R() < 0.5 ? 'エラシコ' : te >= 75 && R() < 0.5 ? 'シザース' : 'ダブルタッチ';
  }
  if (!name) { const d = frontDefender(m, o, dx, dy, 2.6); name = d ? (te >= 90 && R() < 0.4 ? 'ヒールリフト' : te >= 80 ? '股抜き' : 'ボディフェイント') : 'ボディフェイント'; }
  return startSkill(m, o, name, side || undefined);
}
// AI：目の前に相手がいて、技術があれば仕掛ける
function aiSkill(m, o) {
  if (o.role === 'GK' || o.role === 'DF' && R() < 0.7) return false;
  const [dx, dy] = oDir(o), d = frontDefender(m, o, dx, dy, 3.2); if (!d) return false;
  const te = o.s.te; if (R() > (te - 55) / 100 * 0.9 * (o.duty === 'drib' ? 2.2 : 1) + (o.duty === 'drib' ? 0.1 : 0)) return false;
  const pool = Object.keys(SKILLS).filter(n => te >= SKILLS[n].need);
  const close = hyp(d.x - o.x, d.y - o.y) < 2.4;
  const pick = pool.filter(n => close || (SKILLS[n].k !== 'nutmeg' && SKILLS[n].k !== 'heel'));
  return startSkill(m, o, pick[(R() * pick.length) | 0]);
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
  const dash = m.hum && m.hum.p === o && m.hum.dash;
  let push;
  if (hyp(dx, dy) < 0.1) { b.vx *= 0.3; b.vy *= 0.3; o.touchCd = 0.25; return; }   // 足の裏で止める
  push = sp < 1.5 ? sp + 0.5 : sp * 1.02 + 0.25 + (1 - te) * 1.5 + (dash ? 1.2 : 0);
  const err = gauss() * (1.05 - te) * 0.2 * (1 + pres * 0.35);
  const ang = Math.atan2(dy, dx) + err;
  b.vx = Math.cos(ang) * push; b.vy = Math.sin(ang) * push; b.vz = 0; b.z = 0;
  o.touchCd = 0.16 + (1 - te) * 0.12;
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

function simulateFull(m) { let n = 0; while (!m.over && n < 200000) { step(m, 1 / 30); n++; } return m; }


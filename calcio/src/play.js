// ===== 一対一と、実際にある動き =====
/* mv(試合, 選手, 動き, 中身)：「この選手が今こう動いた」という合図。時間の帯に書きとめられ、その時刻の姿勢になる。
   dt は今から何秒後（マイナスなら前）に始まるか。画面は少し後から追うので、さかのぼって足すこともできる */
const mv = (m, p, k, o) => { const a = Object.assign({ p, k, dt: 0 }, o); if (m.mv) m.mv.push(a); return a; };
const nameHash = s => { let x = 7; for (const ch of String(s)) x = (x * 131 + ch.charCodeAt(0)) >>> 0; return x; };
// 利き足：4人に3人は右。左サイドの選手は左利きが多い
const footOf = d => (nameHash(d.name + '足') % 100) < (/^L/.test(d.pos) ? 62 : /^R/.test(d.pos) ? 10 : 24) ? -1 : 1;
const angd = (a, b) => { let d = (a - b) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };
const DEG = Math.PI / 180;

/* ---------- 選手が知っている技 ---------- */
const TECH_PREF = {   // ポジションごとに、覚えやすい順
  WG: ['シザース', 'スピード突破', 'アウトサイドカット', 'ダブルタッチ', 'マシューズ', 'ストップ&ゴー', '裏街道', 'チョップ', 'ダブルシザース', 'エラシコ', '股抜き', 'クライフターン', '足裏ロール', 'ルーレット', 'ヒールリフト'],
  AM: ['足裏ロール', 'ダブルタッチ', 'キックフェイント', 'シザース', 'クライフターン', '股抜き', 'ルーレット', 'Vターン', 'エラシコ', 'マシューズ', 'シャペウ', 'チョップ', 'ダブルシザース'],
  CF: ['キックフェイント', '反転ターン', 'シザース', 'スピード突破', 'ダブルタッチ', 'ストップ&ゴー', '股抜き', 'チョップ', 'クライフターン', 'シャペウ', '裏街道', 'エラシコ'],
  CM: ['ドラッグバック', 'Vターン', '足裏ロール', 'ダブルタッチ', 'アウトサイドカット', 'クライフターン', 'ルーレット', '股抜き', 'シザース'],
  FB: ['アウトサイドカット', 'スピード突破', 'ストップ&ゴー', 'シザース', '裏街道', 'Vターン', 'マシューズ'], DM: ['ドラッグバック', 'Vターン', '反転ターン', '足裏ロール', 'クライフターン'], CB: ['ドラッグバック', 'クライフターン', 'Vターン'], GK: ['クライフターン'],
};
const TECH_GIFT = { WG: 14, AM: 13, CF: 9, CM: 5, FB: 2, DM: -1, CB: -9, GK: -30 };
// 十八番（おはこ）：はじめから得意技を持っている選手
const TECH_STAR = {
  中村: ['エラシコ', 62], 窪川: ['ダブルシザース', 44], 越知: ['マシューズ', 48], 赤岡: ['反転ターン', 64], 伊野: ['クライフターン', 40], 日高: ['裏街道', 30],
  引田: ['チョップ', 46], 津田: ['エラシコ', 40], 栗林: ['股抜き', 46], 琴平: ['ルーレット', 38], 白鳥: ['シャペウ', 34], 宇多津: ['クライフターン', 36],
  松山: ['ルーレット', 84], 今治: ['ダブルシザース', 50], 宇和島: ['裏街道', 48], 三島: ['キックフェイント', 62], 松前: ['股抜き', 34], 吉田: ['チョップ', 36],
  池田: ['シャペウ', 46], 勝浦: ['ルーレット', 34], 鴨島: ['クライフターン', 44], 板野: ['マシューズ', 40], 日和佐: ['スピード突破', 62], 牟岐: ['ヒールリフト', 30], 吉野: ['ダブルタッチ', 60],
};
// 名前と能力から、はじめに知っている技を決める（同じ選手ならいつも同じ）
function techInit(d) {
  const g = POS_GRP(d.pos), s = d.s, h = nameHash(d.name), rn = i => ((h >>> (i % 13)) * (i * 2654435 + 97) >>> 0) % 1000 / 1000, T = {};
  const gift = (s.te - 55) * .9 + ((s.kp || s.te) - 55) * .3 + (s.sp - 60) * .3 + TECH_GIFT[g];
  T['ボディフェイント'] = Math.round(clamp(16 + gift * 1.1 + rn(1) * 22, 4, 90)); T['切り返し'] = Math.round(clamp(18 + gift * 1.2 + rn(2) * 24, 4, 100));
  if (g !== 'GK') T['アウトサイドカット'] = Math.round(clamp(6 + gift * .8 + rn(3) * 22, 3, 70));
  const n = Math.round(clamp(gift / 7.5 + rn(4) * 1.6, g === 'GK' ? 0 : 1, 9)), L = TECH_PREF[g].slice(); let k = 0;
  while (k < n && L.length) { const i = Math.min(L.length - 1, (rn(5 + k) * rn(9 + k) * 5) | 0), nm = L.splice(i, 1)[0]; if (T[nm]) continue; T[nm] = Math.round(clamp(gift * 1.5 - k * 9 - SKILLS[nm].lv * 5 + rn(20 + k) * 26, 2, 120)); k++; }
  const sg = TECH_STAR[d.name]; if (sg) T[sg[0]] = Math.max(T[sg[0]] || 0, sg[1]); return T;
}
const techOf = d => d.tech || techInit(d);
// つながり：この技がここまで身につくと、次の技が見えてくる（どれか1つでよい）
const TECH_PRE = {
  'ボディフェイント': [], '切り返し': [], 'アウトサイドカット': [],
  '足裏ロール': [['切り返し', 2]], 'ドラッグバック': [['切り返し', 2], ['足裏ロール', 1]], 'ストップ&ゴー': [['アウトサイドカット', 2], ['ボディフェイント', 3]], 'スピード突破': [['アウトサイドカット', 2]],
  'シザース': [['ボディフェイント', 2]], 'ダブルタッチ': [['足裏ロール', 2], ['切り返し', 3]], 'キックフェイント': [['ボディフェイント', 2], ['切り返し', 2]], 'Vターン': [['足裏ロール', 2], ['ドラッグバック', 2]], '反転ターン': [['ボディフェイント', 2], ['ドラッグバック', 2]],
  'マシューズ': [['アウトサイドカット', 3], ['ストップ&ゴー', 3]], 'クライフターン': [['キックフェイント', 2], ['Vターン', 3]], 'ダブルシザース': [['シザース', 3]], '股抜き': [['ダブルタッチ', 3], ['ストップ&ゴー', 3]], 'チョップ': [['切り返し', 4], ['スピード突破', 3]],
  '裏街道': [['スピード突破', 3], ['股抜き', 3]], 'エラシコ': [['マシューズ', 3], ['ダブルシザース', 4]], 'ルーレット': [['ドラッグバック', 3], ['Vターン', 3], ['ダブルタッチ', 4]],
  'シャペウ': [['股抜き', 4], ['ルーレット', 4]], 'ヒールリフト': [['シャペウ', 3], ['エラシコ', 4]],
};
const canLearn = (T, n) => !techLv(T[n]) && (!TECH_PRE[n].length || TECH_PRE[n].some(([q, l]) => techLv(T[q]) >= l));
// 見切り：同じ技を何度も受けたり特訓したりすると、その技に引っかからなくなる（3段階）
const readLv = x => !x ? 0 : x >= 4 ? 3 : x >= 2 ? 2 : x >= 1 ? 1 : 0;
const favOf = d => d.fav || (TECH_STAR[d.name] || [null])[0];

/* ---------- 一対一 ---------- */
function frontDefender(m, o, dx, dy, range, wide) {
  let best = null, bd = range;
  for (const q of m.side[1 - o.team]) { if (q.off || q.role === 'GK' || q.downT > 0) continue; const rx = q.x - o.x, ry = q.y - o.y, d = hyp(rx, ry); if (d < bd && (rx * dx + ry * dy) / (d || 1) > (wide || .5)) { bd = d; best = q; } }
  return best;
}
function oDir(o) { const v = hyp(o.vx, o.vy); if (v > .8) return [o.vx / v, o.vy / v]; if (o.dribX !== undefined && hyp(o.dribX, o.dribY) > .1) return [o.dribX, o.dribY]; return [L0(o.team) ? 1 : -1, 0]; }
// 抜いた先の広さ
function spaceAt(m, o, x, y, not) { let s = 14; for (const q of m.side[1 - o.team]) { if (q.off || q === not || q.role === 'GK') continue; s = Math.min(s, hyp(q.x - x, q.y - y)); } return s; }
// その場面に合う技を、知っている技の中から選ぶ
function pickSkill(m, o, d, dist) {
  const T = o.tech || {}, used = o.used || (o.used = {}), hx = d.x - o.x, hy = d.y - o.y, hl = hyp(hx, hy) || 1, ux = hx / hl, uy = hy / hl;
  const close = -(d.vx * ux + d.vy * uy) , gx = goalX(o.team), dG = hyp(gx - o.x, PH / 2 - o.y), edge = Math.min(o.y, PH - o.y) < 15, box = dG < 24, room = spaceAt(m, o, d.x + ux * 9, d.y + uy * 9, d), fast = hyp(o.vx, o.vy) > 4.6, forward = (gx - o.x) * ux > 0;
  let best = null, bw = 0;
  for (const n in T) {
    const S = SKILLS[n]; if (!S || S.k === 'pivot') continue; const L = techLv(T[n]); if (!L) continue;
    let w = [0, .7, 1, 1.05, .95, .8][S.lv] * (.45 + .4 * L);
    if (dist < (S.near || 2.2) - .9 && (dist < 1 || !/^(double|roulette|cut|drag|vturn|feint|outcut|sole)$/.test(S.k))) continue;   // 近すぎる時は、その場でできる技だけ
    if (S.near ? dist < S.near - .7 : dist > 5.5 && !fast) w *= .3;
    switch (S.k) {
      case 'around': case 'burst': w *= room > 8 ? (fast ? 2.1 : 1.2) : .12; if (o.s.sp < d.s.sp - 4) w *= .4; break;
      case 'rainbow': w *= room > 7 ? .9 : .15; break;
      case 'chapeu': w *= close > .8 ? 1.5 : .7; break;
      case 'nutmeg': w *= close > .5 ? 1.7 : .8; break;
      case 'double': case 'roulette': w *= close > .8 ? 2 : .9; break;
      case 'fake': w *= box ? 2.6 : .25; break;
      case 'cruyff': w *= edge || box ? 1.8 : .7; break;
      case 'cut': case 'chop': w *= edge ? 1.7 : fast ? 1.2 : .8; if (S.k === 'chop' && !fast) w *= .4; break;
      case 'drag': case 'vturn': w *= dist < 2 || !forward ? 1.8 : .35; break;
      case 'stopgo': w *= edge && room > 6 ? 1.7 : .7; break;
      case 'matthews': case 'outcut': w *= edge ? 1.5 : 1; break;
      case 'scissors': case 'scissors2': case 'elastico': w *= close < .8 ? 1.4 : .8; break;
    }
    w *= Math.pow(.58, used[n] || 0); if (o.fav === n) w *= 2.2;
    w *= .35 + R() * R() * 2.2; if (w > bw) { bw = w; best = n; }
  }
  return best;
}
function pickSide(m, o, S, hd, d) {
  let b = 1, bs = -1e9; const gx = goalX(o.team), gy = PH / 2;
  for (const s of [1, -1]) {
    const a = hd + s * Math.max(S.ang, 14) * DEG, ex = o.x + Math.cos(a) * 6, ey = o.y + Math.sin(a) * 6; let sc = spaceAt(m, o, ex, ey, d) * .8 - hyp(gx - ex, gy - ey) * .55 + R() * 2.2;
    if (ex < 1.5 || ex > PW - 1.5 || ey < 1.5 || ey > PH - 1.5) sc -= 30; if (S.near && (o.y + Math.sin(hd + s * Math.PI / 2) * 2 < 1 || o.y + Math.sin(hd + s * Math.PI / 2) * 2 > PH - 1)) sc -= 30;
    if (sc > bs) { bs = sc; b = s; }
  }
  return b;
}
// ひらめき：まだ知らない技が、試合の中でふと出る。特訓中の技・若い選手・応援されている選手ほど出やすい
function sparkPick(m, o, d, dist) {
  m.sparks = m.sparks || [0, 0]; if (o.sparkN || m.sparks[o.team] >= 2 || !o.tech) return null;
  const te = o.s.te, q = o.koto || {}, a = o.age || 25, C = {}; let p = .052 * clamp(.5 + (te - 48) / 40, .3, 1.8) * (a <= 21 ? 1.5 : a <= 25 ? 1.2 : a <= 30 ? 1 : .7) * (o.fan ? 1.35 : 1) * (m.t < o.cheer ? 1.9 : 1), n = 0, hot = 0;
  for (const k of SK_NAMES) if (canLearn(o.tech, k) && SKILLS[k].lv <= 1.4 + te / 22) { C[k] = q[k] ? 62 : 6; if (q[k]) hot = 1; n++; }
  if (!n || R() > p * (hot ? 2.4 : 1)) return null; return pickSkill(m, Object.assign(Object.create(o), { tech: C, fav: null, used: {} }), d, dist);
}
// 仕掛けるかどうか。仕掛けると決めたら、相手に向かっていく（この間にカメラが寄る）
function tryDuel(m, o) {
  if (o.role === 'GK' || o.duel || m.setPlay || (o.duelCd || 0) > 0) return false;
  const [dx, dy] = oDir(o), d = frontDefender(m, o, dx, dy, 9, .5); if (!d || d.fool) return false;
  const dist = hyp(d.x - o.x, d.y - o.y), a = attA(o.team, o.x), g = POS_GRP(o.pos), sign = m.sign && m.sign[o.team] && m.t < m.sign[o.team].until && m.sign[o.team].plan === 'attack1';
  let p = { WG: .62, AM: .50, CF: .46, CM: .30, FB: .26, DM: .13, CB: .03 }[g] || .1;
  p *= a < .22 ? .12 : a < .42 ? .55 : a < .66 ? .95 : 1.2; if (a > .85 && Math.abs(o.y - PH / 2) > 12) p *= 1.2;
  p *= o.duty === 'drib' ? 1.8 : 1; if (o.ace) p *= o.fan ? 2.2 : 1.5; if (sign) p = p * 1.7 + .12; if (m.t < o.cheer) p = p * 1.4 + .05;
  p *= clamp(.55 + (o.s.te - 55) / 60 + (o.s.me - 60) / 200, .35, 1.5);
  let second = 0; for (const q of m.side[1 - o.team]) if (q !== d && !q.off && q.role !== 'GK' && hyp(q.x - o.x, q.y - o.y) < 4) second++; p *= second ? .55 / second : 1;
  p = 1 - Math.pow(1 - Math.min(.9, p), 3); if (dist < 1.6) p *= .8;
  if (R() > p) { o.duelCd = .3 + R() * .4; return false; }
  const sp = sparkPick(m, o, d, dist), n = sp || pickSkill(m, o, d, dist); if (!n) return false;
  o.duel = { d, n, t: 0, sp: !!sp }; d.duelD = o; m.fx.push({ t: 'duel', o, d, n }); return true;
}
function endDuel(o) { if (o.duel) { if (o.duel.d.duelD === o) o.duel.d.duelD = null; o.duel = null; } }
// 一対一の間のドリブル：速さを落として、間合いに入ったら技を出す
function duelStep(m, o, dt) {
  const D = o.duel, d = D.d, b = m.ball, S = SKILLS[D.n]; D.t += dt; const dist = hyp(d.x - o.x, d.y - o.y), near = S.near || 2.15, [vx, vy] = oDir(o), cs = ((d.x - o.x) * vx + (d.y - o.y) * vy) / (dist || 1);
  if (D.t > 2.4 || d.off || d.downT > 0 || d.fool || cs < .2 || dist > 10.5) { endDuel(o); o.duelCd = .6; o.dcd = Math.min(o.dcd, .05); return; }
  if (dist < near + .25 && cs > .6 && hyp(b.x - o.x, b.y - o.y) < .85 && b.z < .3) { const n = dist < near - .75 && S.near ? pickClose(m, o) : D.n; endDuel(o); if (!startSkill(m, o, n, 0, d, D.sp && n === D.n)) o.duelCd = .4; }
}
const pickClose = (m, o) => ['ダブルタッチ', 'ルーレット', '切り返し', 'ドラッグバック'].filter(n => o.tech && o.tech[n])[0] || 'ボディフェイント';
function skillOdds(m, o, d, n) {
  const S = SKILLS[n], L = techLv((o.tech && o.tech[n]) || 1); let att = 0, wt = 0; for (const k in S.w) { att += st(o, k) * S.w[k]; wt += S.w[k]; } att /= wt;
  const def = d ? st(d, 'tkl') * .4 + st(d, 'sp') * .2 + st(d, 'me') * .3 + st(d, 'te') * .1 : 40, seen = d && d.saw ? d.saw[n] || 0 : 0;   // 同じ相手に同じ技は読まれる
  return clamp(.545 + (att - def) / 88 + (L - 2) * .06 - (S.lv - 2) * .045 - seen * .10 - (d ? readLv(d.read && d.read[n]) * .075 : 0) - (d && d.duty === 'stop' ? .05 : 0) + (d && d.yellow ? .04 : 0) + (o.beatN ? .03 : 0) + (o.mref && o.mref.t < o.cheer ? .05 : 0), .1, .93);
}
function startSkill(m, o, name, side, d, sp) {
  const b = m.ball, S = SKILLS[name]; if (!S || o.skill || o.role === 'GK' || hyp(b.x - o.x, b.y - o.y) > 1.05) return false;
  const [vx, vy] = oDir(o); let hd = Math.atan2(vy, vx); if (d && S.k !== 'pivot') hd += clamp(angd(Math.atan2(d.y - o.y, d.x - o.x), hd), -.55, .55);
  const s = side || pickSide(m, o, S, hd, d), ok = R() < (sp ? .88 : skillOdds(m, o, d, name)), v0 = clamp(hyp(o.vx, o.vy), S.vm * .62, S.vm), r = R(), how = ok ? 'ok' : r < .64 ? 'read' : r < .91 ? 'heavy' : 'foul';
  const L = techLv((o.tech && o.tech[name]) || 1), dur = S.dur * (1.115 - .045 * L);   // みがいた技ほど、速くて鋭い
  o.skill = { n: name, k: S.k, s, t: 0, dur, hd, v0, ok, how, d, bx: 0, by: 0, bz: 0, x0: b.x - o.x, y0: b.y - o.y }; o.post = null; o.used = o.used || {}; o.used[name] = (o.used[name] || 0) + 1; if (d) { d.saw = d.saw || {}; d.saw[name] = (d.saw[name] || 0) + 1; d.tcd = Math.max(d.tcd, dur + .1); d.duelD = null; }
  o.skill.ev = mv(m, o, 'skill', { n: name, s, dur, hd }); m.fx.push({ t: 'skill', p: o, d, name, ok, dur, lv: S.lv, tl: L, spark: sp ? 1 : 0 });
  if (sp) { o.tech[name] = 1; o.sparkN = name; m.sparks[o.team]++; o.skill.sp = 1; } if (d) { const U = (d.readUse = d.readUse || {}); (U[name] = U[name] || [0, 0])[0]++; }
  tally(o, 'tr0'); o.techUse = o.techUse || {}; const U = o.techUse[name] = o.techUse[name] || [0, 0]; U[0]++; return true;
}
// 技の途中の体（aiMove から）
function skillBody(m, o, dt) {
  const k = o.skill, u0 = k.t / k.dur, end = skillMove(k, dt); o.vx = k.vx; o.vy = k.vy; o.x = clamp(o.x + o.vx * dt, -1, PW + 1); o.y = clamp(o.y + o.vy * dt, -1, PH + 1); o.face = k.face; k.u = Math.min(1, k.t / k.dur); k.end = end;
  const S = SKILLS[k.n], d = k.d, df = S.df; if (!d || k.done) return;
  if (u0 < df[1] && k.u >= df[1]) {
    const back = S.k === 'pivot', fs = back ? k.s : df[0] === 'poke' ? (k.s > 0 ? -1 : 1) : df[0] === 'lean' ? k.s : -k.s;
    if (k.how === 'ok' || k.how === 'heavy') { d.fool = { ty: df[0], t: 0, dur: df[2], s: fs, f: Math.atan2(o.y - d.y, o.x - d.x), o }; mv(m, d, 'react', { ty: df[0], s: fs, dur: df[2] }); d.stagT = 0; }
  }
}
function skillStep(m, o, dt) {
  const b = m.ball, k = o.skill, q = Math.min(1, k.t / .09), S = SKILLS[k.n];   // 始めの一瞬だけ、いまのボールの位置からなめらかにつなぐ
  const nx = o.x + k.bx * q + k.x0 * (1 - q), ny = o.y + k.by * q + k.y0 * (1 - q); b.vx = (nx - b.x) / dt; b.vy = (ny - b.y) / dt; b.x = nx; b.y = ny; b.z = k.bz; b.vz = 0;
  const d = k.d, u = k.u || 0;
  if ((k.how === 'read' || k.how === 'foul') && d && u >= (S.lv > 3 ? .62 : .55) && !k.done) {
    if (hyp(d.x - b.x, d.y - b.y) < 2.7 && !(d.downT > 0)) {
      k.done = 1; o.skill = null; k.ev.t1cut = u; const bd = Math.atan2(b.y - d.y, b.x - d.x); d.tcd = .4;
      if (k.how === 'foul') { o.downT = 1.5; mv(m, d, 'tackle', { ft: footOf(d), dir: bd }); mv(m, o, 'fall', { dt: .05, dur: 2.05, s: k.s }); m.fx.push({ t: 'fall', p: o }); tally(o, 'fall'); log(m, 'tackle', o.team, `${o.name}の${k.n}に、${d.name}の足がかかった`); callFoul(m, d, o, .42); return; }
      mv(m, d, 'tackle', { ft: k.s > 0 ? -1 : 1, hit: 1, dir: bd }); const ex = b.x - d.x, ey = b.y - d.y, el = hyp(ex, ey) || 1;
      if (R() < .48) { give(m, d); b.vx = d.vx * .5 - ex / el * 1.2; b.vy = d.vy * .5 - ey / el * 1.2; b.z = 0; d.touchCd = .15; } else { b.owner = null; b.last = d.team; b.lastP = d; b.vx = ex / el * 2 + (R() - .5) * 6; b.vy = ey / el * 2 + (R() - .5) * 6; b.vz = b.z > .3 ? 0 : 1; b.noTouch = { p: o, t: .35 }; }
      o.stagT = .5; mv(m, o, 'gest', { ty: 'stagger', dur: .55, s: k.s }); o.beatN = 0; if (d.readUse && d.readUse[k.n]) d.readUse[k.n][1]++; tally(d, 'tk'); tally(o, 'lost'); log(m, 'tackle', d.team, `${d.name}が${o.name}の${k.n}を読んで止めた`); m.fx.push({ t: 'steal', p: d, o, name: k.n, lv: S.lv, rl: readLv(d.read && d.read[k.n]) }); return;
    }
    k.how = 'ok2';
  }
  if (k.end) {
    const a = k.hd + k.s * S.ang * DEG, ex = Math.cos(a), ey = Math.sin(a), v = Math.max(3.4, hyp(k.vx, k.vy)); o.skill = null; o.face = null; o.vx = ex * v; o.vy = ey * v; b.z = Math.max(0, b.z);
    const heavy = k.how === 'heavy', pv = heavy ? v + 4.2 : v + .9; b.vx = ex * pv; b.vy = ey * pv; if (S.fly) b.vz = -1;
    o.dribX = ex; o.dribY = ey; o.dribT = { x: clamp(o.x + ex * 12, 2, PW - 2), y: clamp(o.y + ey * 12, 2, PH - 2) }; o.touchCd = .18; o.dcd = .42; o.burst = 1.2; o.duelCd = .7;
    if (d && k.how !== 'heavy' && k.how !== 'ok2') {
      tally(o, 'dr'); tally(d, /double|roulette|cut|chop|drag/.test(S.k) ? 'beatenA' : 'beaten'); d.beatT = .8; o.beatN = (o.beatN || 0) + 1; o.techUse[k.n][1]++; const c = (m.t - (o.beatAt || -9)) < 8 ? (o.combo || 1) + 1 : 1; o.combo = c; o.beatAt = m.t;
      log(m, 'skill', o.team, `${o.name}の${k.n}！${d.name}を抜き去った` + (c > 1 ? `（${c}人抜き）` : '')); m.fx.push({ t: 'skillEnd', p: o, d, ok: true, name: k.n, combo: c, lv: S.lv, spark: k.sp || 0 });
      if (has(o, '技巧')) traitFx(m, o, '技巧', 30);
      if (S.lv >= 4 && R() < .22 && d.fool) { d.downT = 1.1; mv(m, d, 'fall', { dur: 1.75, s: -k.s, ty: 'butt' }); d.fool = null; m.fx.push({ t: 'ankle', p: o, d }); }
    } else { if (heavy) { b.owner = null; b.last = o.team; b.lastP = o; b.noTouch = { p: o, t: .25 }; } m.fx.push({ t: 'skillEnd', p: o, ok: false, name: k.n, spark: k.sp || 0 }); }
  }
}
// だまされた守備者の動き
function foolBody(m, d, dt) {
  const F = d.fool; F.t += dt; if (F.t >= F.dur) { d.fool = null; d.face = null; return false; }
  const [vf, vl] = foolV(F.ty, F.t, F.dur), c = Math.cos(F.f), s = Math.sin(F.f); d.vx = c * vf - s * vl * F.s; d.vy = s * vf + c * vl * F.s; d.x += d.vx * dt; d.y += d.vy * dt; const b = m.ball, q = F.t / F.dur;
  d.face = /spin|legs|over/.test(F.ty) && q > .4 ? F.f + angd(Math.atan2(b.y - d.y, b.x - d.x), F.f) * Math.min(1, (q - .4) / .55) : F.f; return true;
}

/* ---------- 蹴り方・止め方 ---------- */
function kickMv(m, p, dx, dy, o) {
  const b = m.ball, dir = Math.atan2(dy, dx), sp = hyp(p.vx, p.vy), a = sp > .6 ? Math.atan2(p.vy, p.vx) : dir, r = angd(dir, a), bl = -(b.x - p.x) * Math.sin(a) + (b.y - p.y) * Math.cos(a), sf = p.foot || 1; o = o || {};
  let ft = o.ft || (Math.abs(r) < .55 ? (Math.abs(bl) > .25 ? Math.sign(bl) : sf) : r > 0 ? -1 : 1), ty = o.ty || 'in';
  if (!o.ty) { if (Math.abs(r) > 2.35 && (o.pw || 0) < .5) { ty = 'heel'; ft = sf; } else if (Math.abs(r) > .5 && Math.abs(r) < 1.5 && p.s.te > 74 && R() < .3) { ty = 'out'; ft = r > 0 ? 1 : -1; } else if ((o.pw || 0) > .62 && Math.abs(r) < 1.2) ty = 'lace'; }
  return mv(m, p, 'kick', { ft, ty, dir, pw: o.pw == null ? .4 : o.pw, z: Math.max(0, (o.z != null ? o.z : b.z) || 0), air: o.air });
}
function trapMv(m, p, v) {
  const b = m.ball, z = b.z, a = hyp(p.vx, p.vy) > .8 ? Math.atan2(p.vy, p.vx) : Math.atan2(b.y - p.y, b.x - p.x), bl = -(b.x - p.x) * Math.sin(a) + (b.y - p.y) * Math.cos(a), ft = Math.abs(bl) > .15 ? Math.sign(bl) : p.foot || 1;
  mv(m, p, 'trap', { ft, ty: z > .85 ? 'chest' : z > .38 ? 'thigh' : v > 9 ? 'in' : R() < .25 ? 'sole' : R() < .3 ? 'out' : 'in', z });
}
// ワンツー：壁になってくれる味方をさがす
function oneTwo(m, p) {
  if (p.role === 'GK' || attA(p.team, p.x) < .34) return false; const [dx, dy] = oDir(p), d = frontDefender(m, p, dx, dy, 5.5, .3); if (!d) return false;
  const gd = L0(p.team) ? 1 : -1, tx = clamp(d.x + gd * 7, 3, PW - 3), ty = clamp(p.y + (p.y - d.y) * .8, 3, PH - 3); if (isOffside(m, { ...p, x: tx - gd * 3, y: ty }, p.x) || spaceAt(m, p, tx, ty, d) < 3.2) return false;
  let w = null, bs = -1e9; for (const q of m.side[p.team]) { if (q === p || q.off || q.role === 'GK') continue; const dd = hyp(q.x - p.x, q.y - p.y); if (dd < 5 || dd > 14 || isOffside(m, q, p.x)) continue; let lane = 5, open = 6; for (const o of m.side[1 - p.team]) { if (o.off) continue; lane = Math.min(lane, segDist(o.x, o.y, p.x, p.y, q.x, q.y)); open = Math.min(open, hyp(o.x - q.x, o.y - q.y)); } if (lane < 1.2 || open < 1.6) continue; const sc = lane + open - Math.abs(dd - 9) * .3 + (attA(q.team, q.x) - attA(p.team, p.x)) * 12; if (sc > bs) { bs = sc; w = q; } }
  if (!w) return false; p.run12 = { x: tx, y: ty, t: 2.3 }; w.ret = { p, t: 2.0 }; passTo(m, p, w, false); mv(m, p, 'gest', { ty: 'point', dt: .15, dur: .8, s: R() < .5 ? 1 : -1 }); return true;
}
// 一度きりの動きの後始末（毎回の計算の頭で）
function tickPlay(m, dt) {
  for (const p of m.players) {
    if (p.duelCd > 0) p.duelCd -= dt; if (p.burst > 0) p.burst -= dt; if (p.run12) { p.run12.t -= dt; if (p.run12.t <= 0 || (m.ball.owner && m.ball.owner.team !== p.team) || m.restart) p.run12 = null; } if (p.ret) { p.ret.t -= dt; if (p.ret.t <= 0 || m.restart) p.ret = null; }
    if (p.duel && (m.ball.owner !== p || m.restart)) endDuel(p); if (p.duelD && p.duelD.duel == null) p.duelD = null; if (p.skill && m.ball.owner !== p) { p.skill = null; p.face = null; } if (!p.skill && !p.fool) p.face = null; if (m.restart) { p.fool = null; }
    if (m.ball.owner !== p) p.beatN = 0;
  }
}

// チームのエース：味方がボールを預け、一対一を多くまかされる選手。観ている人の推しが攻撃の選手なら、その選手がなる
const ACE_AT = { WG: 1, AM: 1, CF: .96, CM: .78, FB: .5, DM: .4 };
function setAce(m, sd, name) {
  const P = m.side[sd].filter(p => !p.off && p.role !== 'GK'), at = p => ACE_AT[POS_GRP(p.pos)] || .2; let a = name && P.find(p => p.name === name && at(p) > .7);
  if (!a) a = P.map(p => [at(p) * (p.s.te + p.s.sp * .35 + p.s.k * .35 + Math.max(0, ...Object.values(p.tech || {}).map(techLv)) * 7), p]).sort((x, y) => y[0] - x[0])[0][1];
  m.side[sd].forEach(p => { p.ace = p === a ? 1 : 0; }); return a;
}
function setFan(m, sd, name) { const p = m.side[sd].find(q => q.name === name); if (p) p.fan = 1; setAce(m, sd, name); return p || null; }
// スタンドからの声援：名前を呼ばれた選手は、しばらく思いきってプレーできる
function cheerFor(m, p) { if (!p || p.off || m.over) return false; p.cheer = m.t + 15; p.energy = Math.min(100, p.energy + 4); return true; }
// ハーフタイムの声かけ：後半の入りに、チーム全体の気持ちがそろう
const TALKS = [
  { k: 'attack1', n: 'どんどん仕掛けろ', d: '一対一が増える。抜けるかは、本人しだい。', q: '取られてもいい。後ろは、みんなで守る。' },
  { k: 'possess', n: '落ち着いてつなごう', d: 'パスを増やして、息をととのえる。', q: 'ボールを動かせば、相手のほうが先に疲れる。', en: 5 },
  { k: 'press', n: '点を取りに行こう', d: '前の人数を増やす。後ろは手うすになる。', q: '次の一点は、うちが取る。', tac: 1 },
  { k: 'counter', n: 'しっかり守ろう', d: '引いて守り、奪ったら速く攻める。', q: 'あわてるな。必ず、チャンスは来る。', tac: -1, en: 3 },
];
function halfTalk(m, ti, k) { const q = TALKS[k]; if (!q) return; m.sign = m.sign || [null, null]; m.sign[ti] = { plan: q.k, until: m.t + MATCH_T * 24 / 90, at: m.t }; if (q.tac != null) m.tactic[ti] = q.tac; for (const p of m.side[ti]) p.energy = Math.min(100, p.energy + (q.en || 2)); log(m, 'sign', ti, `ハーフタイムの声かけ：「${q.q}」`); }

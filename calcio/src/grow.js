// ===== 育成：技をおぼえる・みがく・見切る =====
/* 画面には触らない。1節に3人まで特訓できる。
   使わなかった分は、キックオフの時に「おまかせ」で済ませるので、やらなくても損はしない */
const TRAIN_N = 3;
const KOTO_NEED = [0, 8, 14, 20, 28, 36];        // 新しい技を覚えるまでに要る「コツ」（★の数ごと）
const TECH_HARD = [1, 1.15, 1.05, .92, .8, .68];  // むずかしい技ほど、みがくのに時間がかかる
const TECH_MAX = 240, SHOT_READ = 'シュート';
const READ_RANK = ['', 'くせに気づく', '読める', '見切った'];
const techName = l => TECH_RANK[l] || '';

function ensureTech(d) { if (!d.tech) d.tech = techInit(d); d.koto = d.koto || {}; d.read = d.read || {}; return d; }
// のみこみの早さ：テクニックが高いほど、若いほど早い
function techEff(d) { const a = d.age || 25; return clamp(.62 + (d.s.te - 50) / 62 + ((d.s.kp || d.s.te) - d.s.te) / 120, .45, 1.45) * (a <= 20 ? 1.35 : a <= 23 ? 1.2 : a <= 27 ? 1.05 : a <= 31 ? .9 : .72); }
const techGain = (d, n) => Math.max(4, Math.round(19 * techEff(d) * TECH_HARD[SKILLS[n].lv] * (techLv(d.tech[n]) >= 4 ? .8 : 1)));
const kotoGain = (d, n) => Math.max(3, Math.round(12.5 * techEff(d)));
// 次の段階まであと何点か（バーの表示にも使う）
function techBar(x) { const l = techLv(x); if (l >= 5) return { l, k: 1, left: 0 }; const a = TECH_LV[l], b = TECH_LV[l + 1]; return { l, k: clamp(((x || 0) - a) / (b - a), 0, 1), left: Math.ceil(b - (x || 0)) }; }
const bestTechs = (d, n) => Object.entries(techOf(d)).filter(([k, x]) => SKILLS[k] && techLv(x)).sort((a, b) => (techLv(b[1]) * 10 + SKILLS[b[0]].lv * 4 + b[1] / 40) - (techLv(a[1]) * 10 + SKILLS[a[0]].lv * 4 + a[1] / 40)).slice(0, n || 3).map(([k, x]) => ({ n: k, x, l: techLv(x) }));
// その選手の看板の技（十八番を選んでいればそれ）
const signTech = d => { const f = favOf(d), T = techOf(d); return f && techLv(T[f]) ? { n: f, x: T[f], l: techLv(T[f]) } : bestTechs(d, 1)[0] || null; };

/* ---------- 特訓でできること ---------- */
// 相手チームで気をつけたい技（ドリブルの名手の、いちばんの技）
function dangerTechs(ti, n) {
  if (ti == null) return []; const L = [];
  for (const d of S.teams[ti].players) { const g = POS_GRP(d.pos), w = { WG: 3, AM: 2.8, CF: 2.4, CM: 1.4, FB: .8 }[g] || 0; if (!w) continue; const t = signTech(d); if (t && SKILLS[t.n].k !== 'pivot') L.push({ d, n: t.n, l: t.l, v: w * (t.l + SKILLS[t.n].lv * .6) + d.s.te / 50 }); }
  return L.sort((a, b) => b.v - a.v).slice(0, n || 3);
}
// 選手ごとの特訓の候補。kind: up＝みがく / new＝新しくおぼえる / read＝見切る
function trainOptions(d, op) {
  ensureTech(d); const L = [];
  if (d.pos === 'GK') { const x = d.read[SHOT_READ] || 0; L.push({ kind: 'read', n: SHOT_READ, l: readLv(x), x, full: x >= 4 }); return L; }
  for (const n of SK_NAMES) { const x = d.tech[n] || 0, l = techLv(x); if (l) L.push({ kind: 'up', n, l, x, gain: techGain(d, n), full: l >= 5 }); else if (canLearn(d.tech, n)) L.push({ kind: 'new', n, l: 0, koto: d.koto[n] || 0, need: KOTO_NEED[SKILLS[n].lv], gain: kotoGain(d, n) }); }
  for (const n of SK_NAMES) { if (SKILLS[n].k === 'pivot') continue; const x = d.read[n] || 0; L.push({ kind: 'read', n, l: readLv(x), x, full: x >= 4, hot: dangerTechs(op, 4).some(q => q.n === n) }); }
  return L;
}
// 特訓を1回する。返り値は、結果の画面と記録に使う
function doTrain(d, kind, n) {
  ensureTech(d); const r = { p: d.name, kind, n, a: 0, b: 0 };
  if (kind === 'read') { const x = d.read[n] || 0; r.a = readLv(x); d.read[n] = Math.min(4, x + 1); r.b = readLv(d.read[n]); r.x0 = x; r.x1 = d.read[n]; return r; }
  if (techLv(d.tech[n])) { const x = d.tech[n]; r.kind = 'up'; r.a = techLv(x); r.x0 = x; d.tech[n] = Math.min(TECH_MAX, x + techGain(d, n)); r.x1 = d.tech[n]; r.b = techLv(r.x1); return r; }
  r.kind = 'new'; const need = KOTO_NEED[SKILLS[n].lv]; r.x0 = d.koto[n] || 0; r.need = need; d.koto[n] = r.x0 + kotoGain(d, n); r.x1 = Math.min(need, d.koto[n]);
  if (d.koto[n] >= need) { delete d.koto[n]; d.tech[n] = 6; r.got = 1; r.b = 1; diary(d, `特訓で「${n}」をおぼえた`); } return r;
}
function diary(d, t) { d.diary = d.diary || []; d.diary.push({ s: S.season, r: S.round, t }); if (d.diary.length > 14) d.diary.shift(); }
// おまかせ：推し → 伸びざかりの攻撃陣 → 相手のエースの技を見切る守備陣、の順に
function autoTrain(ti, left, op, used, fan) {
  const t = S.teams[ti], out = [], L = []; used = used || [];
  for (const d of t.players) {
    if (used.includes(d.name)) continue; ensureTech(d); const g = POS_GRP(d.pos), at = { WG: 1.25, AM: 1.2, CF: 1.1, CM: .8, FB: .55, DM: .4 }[g] || 0; let best = null;
    if (at) {
      const ks = Object.keys(d.koto).filter(n => canLearn(d.tech, n)), f = favOf(d);
      if (ks.length) best = { kind: 'new', n: ks[0], v: 1.35 };
      else { const nx = (TECH_PREF[g] || []).find(n => canLearn(d.tech, n) && SKILLS[n].lv <= 1.6 + d.s.te / 24), fl = f && techLv(d.tech[f]); if (nx && R() < .5) best = { kind: 'new', n: nx, v: 1.1 }; else if (fl && fl < 5) best = { kind: 'up', n: f, v: 1.2 }; else { const b = bestTechs(d, 4).find(q => q.l < 5); if (b) best = { kind: 'up', n: b.n, v: 1 }; else if (nx) best = { kind: 'new', n: nx, v: 1 }; } }
      if (best) best.v *= at * techEff(d);
    } else if (d.pos === 'GK') { if ((d.read[SHOT_READ] || 0) < 4) best = { kind: 'read', n: SHOT_READ, v: .55 }; }
    else { const q = dangerTechs(op, 4).find(q => (d.read[q.n] || 0) < 4); if (q) best = { kind: 'read', n: q.n, v: .62 + q.l * .07 }; }
    if (best) { best.d = d; if (d.name === fan) best.v += 9; best.v *= .8 + R() * .4; L.push(best); }
  }
  L.sort((a, b) => b.v - a.v); let rd = 0; for (const b of L) { if (out.length >= left) break; if (b.kind === 'read' && rd >= 1) continue; if (b.kind === 'read') rd++; else if (out.length - rd >= 2 && left > 2 && L.some(z => z.kind === 'read') && !rd) continue; out.push(doTrain(b.d, b.kind, b.n)); } return out;
}

/* ---------- 試合で育つ ---------- */
// 使った技は、決まるほど伸びる。受けた技には、少しずつ引っかからなくなる
function growTech(p, d) {
  ensureTech(d); const out = [], e = .75 + .25 * techEff(d);
  for (const n in p.techUse || {}) {
    const [a, b] = p.techUse[n], x0 = d.tech[n] || 0, sp = p.sparkN === n; if (!SKILLS[n] || !x0 && !sp) continue;
    const x1 = Math.min(TECH_MAX, x0 + Math.round((a * 2.4 + b * 5) * e) + (sp ? 5 : 0)); d.tech[n] = x1; delete d.koto[n]; const r = { n, x0, x1, a: techLv(x0), b: techLv(x1), t: a, ok: b, sp: sp ? 1 : 0 }; out.push(r);
    if (sp) diary(d, `試合で「${n}」をひらめいた`); else if (r.b > r.a && r.b >= 4) diary(d, `「${n}」が${techName(r.b)}になった`);
  }
  const rd = []; for (const n in p.readUse || {}) { const [a, b] = p.readUse[n], x0 = d.read[n] || 0; if (!SKILLS[n] || p.role === 'GK') continue; const x1 = Math.min(4, x0 + (a - b) * .12 + b * .3); d.read[n] = Math.round(x1 * 100) / 100; if (readLv(x1) > readLv(x0)) rd.push({ n, b: readLv(x1) }); }
  return { up: out.sort((x, y) => (y.sp * 99 + (y.b - y.a) * 20 + y.x1 - y.x0) - (x.sp * 99 + (x.b - x.a) * 20 + x.x1 - x.x0)), rd };
}

/* ---------- 選手のひとこと ---------- */
const pickR = a => a[(R() * a.length) | 0];
function quote(d, p, o) {
  const a = p.act || {}, up = o.tech.up, sp = up.find(x => x.sp), lv = up.find(x => x.b > x.a), rd = o.tech.rd[0], ok = up.reduce((s, x) => s + x.ok, 0), tr = up.reduce((s, x) => s + x.t, 0), hit = up.filter(x => x.ok).sort((x, y) => y.ok - x.ok)[0];
  if (sp) return pickR([`体が勝手に動いた。あれが「${sp.n}」か。`, `「${sp.n}」、練習でもできたことがなかったのに。`, `気がついたら抜けていた。もう一回やれと言われると、こわい。`, `「${sp.n}」が出た瞬間、時間が止まったみたいだった。`]);
  if ((a.g || 0) >= 3) return pickR(['ハットトリックのボール、家に持って帰ります。', '三点目は、もう足が覚えていた。']);
  if (a.g && hit) return pickR([`「${hit.n}」が決まった時、ゴールまでの道が見えた。`, '決めたのは自分だけど、道を作ってくれたのは仲間です。', `抜いたあとは落ち着いていた。ゴールの隅だけ見ていた。`]);
  if (a.g) return pickR(['いいボールが来た。あとは振りぬくだけだった。', 'スタンドの声が、背中を押してくれた。', 'この一点は、練習に付き合ってくれたみんなのもの。']);
  if ((a.sv || 0) >= 3) return pickR(['止めるのが仕事ですから。', '最後の一本は、指先だけで触った。', '前の守備陣が、コースを消してくれていた。']);
  if (lv) return pickR([`「${lv.n}」、やっと自分のものになってきた。`, `「${lv.n}」を出すのが、こわくなくなった。`, `「${lv.n}」は、もっと速くできる。`]);
  if (rd) return pickR([`「${rd.n}」は、来る前にわかった。`, `何度も抜かれて、「${rd.n}」のくせが見えてきた。`]);
  if (a.a) return pickR(['あそこに走ってくれると信じていた。', 'パスを出した瞬間に、入ると思った。']);
  if (ok >= 3) return pickR(['今日は、相手の足がよく見えた。', '仕掛けるのが楽しかった。それだけです。', '何回でも行く。そう決めていた。']);
  if ((a.tk || 0) >= 5) return pickR(['奪うのが好きなんです。', '球際だけは、負けないと決めていた。']);
  if (tr >= 3 && !ok) return pickR(['今日は全部読まれた。くやしい。', 'かわしたつもりの所に、足があった。もう一度、練習します。']);
  if (p.energy < 14) return pickR(['最後は足が動かなかった。もっと走れるようになります。', '九十分は長い。でも、短かった。']);
  if (o.won) return pickR(['勝った。帰り道が短い。', 'みんなで取った勝ちです。', '次も、同じくらい走る。']);
  if (o.drew) return pickR(['引き分けは、のどに引っかかる。', '負けなかった。でも、勝ちたかった。']);
  return pickR(['くやしい。今日のことは忘れない。', '次は、かならず返す。', 'スタンドに頭を下げるのは、つらかった。']);
}

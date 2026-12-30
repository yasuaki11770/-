// ===== チーム・リーグ・成績・成長（画面には触らない） =====
const STAT_NAME = { k: 'キック', sp: 'スピード', st: 'スタミナ', te: 'テクニック', ph: 'フィジカル', ju: 'ジャンプ', me: 'メンタル' };
const statLabel = k => STAT_NAME[k] || SUB_NAME[k] || k;
const STAT_SHORT = { k: 'キック', sp: 'スピ', st: 'スタ', te: 'テク', ph: 'フィジ', ju: 'ジャン', me: 'メン' };
const WEIGHTS = {
  FW: { k: .3, sp: .2, te: .15, ph: .15, ju: .1, me: .05, st: .05 },
  MF: { te: .3, st: .2, k: .15, me: .15, sp: .1, ph: .05, ju: .05 },
  DF: { ph: .25, ju: .2, sp: .15, me: .15, st: .15, te: .1 },
  GK: { ju: .3, me: .25, ph: .2, te: .15, sp: .1 },
};
// 各節: [ホーム, アウェイ]。6節で全カードがホーム・アウェイ1回ずつ
const ROUNDS = [
  [[2, 0], [1, 3]], [[0, 1], [3, 2]], [[3, 0], [1, 2]],
  [[0, 2], [3, 1]], [[1, 0], [2, 3]], [[0, 3], [2, 1]],
];
const rank = v => v >= 90 ? 'S' : v >= 80 ? 'A' : v >= 70 ? 'B' : v >= 60 ? 'C' : v >= 50 ? 'D' : 'E';
const rk = v => `<span class="rk ${rank(v)}">${rank(v)}</span>`;
const TRAIT_INFO = { 神速: ['#1f8fc8', 'スピードS：最高速が段違い'], 天空: ['#5a86b8', 'ジャンプS：空中戦の王'], 鉄人: ['#3a9a4a', 'スタミナS：最後まで落ちない'], 剛力: ['#c8502a', 'フィジカルS：当たりで相手を吹き飛ばす'], 軽業: ['#b89a1a', '軽くて速い：小回りが利くが当たりに弱い'], 剛脚: ['#d07a10', 'キックS：遠くからでも決める'], 技巧: ['#9a4ac8', 'テクニックS：技が決まりやすい'], 冷静: ['#4a5ab8', 'メンタルS：大事な場面で外さない'],
  守護神: ['#2a6a8a', 'GK：手が届く範囲が広い'], 司令塔: ['#7a5a2a', '中盤：パスが正確、クロスも精度が高い'], 統率: ['#4a4a5a', 'チーム全体のメンタルが上がる'], 俊足: ['#4aa0c8', 'スピードA：少し速い'],
  跳躍: ['#6a8ab0', 'ジャンプA：競り合いに強い'], 献身: ['#5aa05a', 'スタミナA：疲れにくく、もう一人で挟みに行く'], 強靭: ['#b06a4a', 'フィジカルA：体重が重く当たり負けしない'], 狙撃: ['#c08a3a', 'キックA：遠目のシュートが正確'],
  精密: ['#8a6ab0', 'テクニックA：パスとクロスが正確'], 闘志: ['#a03a3a', '激しく奪いに行くが、ファールも多い'] };
const rk2 = r => `<span class="rk ${r}">${r}</span>`;
function traitChips(p, small) { const t = traitsOf(p); if (!t.length) return small ? '' : ''; return `<span class="traits${small ? ' sm' : ''}">${t.map(n => `<span class="trait" style="--tcol:${TRAIT_INFO[n][0]}" title="${TRAIT_INFO[n][1]}">${n}</span>`).join('')}</span>`; }
// 陣形のスロットに合わせてポジション名を付け直す
function relabel(t) { t.players.forEach((p, i) => { p.pos = FPOS[t.form][i]; }); }
const POSJ = { GK: 'GK', LB: '左SB', CB: 'CB', RB: '右SB', LWB: '左WB', RWB: '右WB', DM: '守備的MF', CM: 'CM', AM: 'トップ下', LM: '左MF', RM: '右MF', LW: '左WG', RW: '右WG', CF: 'CF' };
// 布陣から紹介文をつくる
function teamNote(t) {
  const P = t.players, by = r => P.filter(p => roleOf(p.pos) === r);
  const nm = arr => arr.map(p => p.name).join('・');
  const star = P.map(p => ({ p, n: traitsOf(p).filter(x => ['神速', '天空', '鉄人', '剛力', '軽業', '剛脚', '技巧', '冷静'].includes(x)) })).sort((a, b) => b.n.length - a.n.length || overall(b.p) - overall(a.p))[0];
  const fw = by('FW'), mf = by('MF'), df = by('DF'), gk = P[0];
  const fast = P.filter(p => p.s.sp >= 88).map(p => p.name), big = P.filter(p => p.s.ph >= 90).map(p => p.name);
  let txt = `${t.form}。GKは${gk.name}、最終ラインは${nm(df) || 'なし'}。中盤は${nm(mf) || 'なし'}${fw.length ? `、前線は${nm(fw)}` : ''}。`;
  if (star && star.n.length) txt += `鍵を握るのは${star.p.name}（${star.n.join('・')}）。`;
  if (fast.length >= 2) txt += `${fast.slice(0, 3).join('・')}の速さで裏を狙う。`;
  if (big.length >= 2) txt += `${big.slice(0, 3).join('・')}の体の強さで押し込む。`;
  if (roleOf(gk.pos) === 'GK' && gk.s.ju < 70) txt += 'ゴールマウスには不安が残る。';
  return txt;
}
// その位置での役割コメント（適性ではなく、持ち味がどう出るか）
function roleComment(p) {
  const r = roleOf(p.pos), tr = traitsOf(p), pj = POSJ[p.pos] || p.pos;
  const T = {
    FW: { 神速: '最前線から一気に裏へ抜け出す', 天空: 'クロスを高い打点で叩き込む', 剛脚: '遠目からでもゴールを脅かす', 剛力: '相手DFを背負ってボールを収める', 技巧: '狭い場所でも技でこじ開ける', 冷静: '決定機を確実に沈める', 鉄人: '前線から最後まで追い回す', 軽業: '細かいステップで相手をかわす', 俊足: '背後へのランで相手を下げさせる', 跳躍: '空中戦で起点になる', 狙撃: 'ペナルティエリアの外から狙う', 強靭: '当たり負けせずに前を向く', 精密: '正確なラストパスも出せる', 献身: '守備のスイッチを入れる', 闘志: '荒々しく前線で暴れる', 司令塔: '前線から攻撃を組み立てる', 統率: '前線から味方を鼓舞する', 守護神: '最前線でも踏ん張る' },
    MF: { 神速: 'スピードでサイドを駆け上がる', 天空: 'セットプレーでも頼りになる', 剛脚: 'ミドルシュートで均衡を破る', 剛力: '中盤の潰し役として球際で勝つ', 技巧: 'ドリブルとスルーパスで崩す', 冷静: '試合の流れを読み、落ち着かせる', 鉄人: '90分間ピッチを走り回る', 軽業: '身軽にプレスをかいくぐる', 俊足: 'カウンターの先頭に立つ', 跳躍: 'こぼれ球の競り合いに強い', 狙撃: '遠目からのシュートが武器', 強靭: '体を張ってボールを奪う', 精密: '正確なパスでリズムを作る', 献身: '攻守に走って穴を埋める', 闘志: '激しく寄せて相手を潰す', 司令塔: '中盤の底から攻撃のタクトを振る', 統率: '中盤から全体を動かす', 守護神: '中盤で壁になる' },
    DF: { 神速: '俊足で相手FWの裏抜けを封じる', 天空: '空中戦で跳ね返し続ける', 剛脚: 'ロングフィードと攻撃参加で脅威になる', 剛力: '体の強さで相手を弾き飛ばす', 技巧: '最終ラインから組み立てる', 冷静: '落ち着いた読みでピンチを防ぐ', 鉄人: '上下動を最後まで繰り返す', 軽業: '素早い寄せで前を向かせない', 俊足: 'カバーリングで背後を守る', 跳躍: 'ハイボールに強い', 狙撃: 'セットプレーで得点も狙う', 強靭: '当たり負けしない壁になる', 精密: '正確な配球で攻撃の起点になる', 献身: '最後まで体を投げ出す', 闘志: '激しいタックルで相手を止める（反則には注意）', 司令塔: '後ろから試合を組み立てる', 統率: '最終ラインを統率する', 守護神: '最後の砦として立ちはだかる' },
    GK: { 守護神: 'ゴールマウスに立ちはだかる守護神', 統率: '後ろから守備陣を声で動かす', 冷静: 'PKでも動じない', 天空: '高い球はすべて自分のもの', 神速: '飛び出しの速さで裏のボールを処理する', 剛力: '体を張ってシュートを止める', 鉄人: '最後まで集中を切らさない', 剛脚: 'キック一発で攻撃に転じる', 技巧: '足元の技術でつなぐ', 俊足: '飛び出しが速い', 跳躍: '高さのあるセービング', 強靭: '体の強さでこぼれ球に飛び込む', 精密: '正確なスローで攻撃を始める', 献身: 'どんなボールにも飛び込む', 闘志: '気迫でゴールを守る', 狙撃: 'パントキックでチャンスを作る', 軽業: '身軽なセービング', 司令塔: '後方から攻撃を組み立てる' },
  }[r];
  const lines = tr.map(x => T[x]).filter(Boolean).slice(0, 2);
  return `${pj}として、${lines.length ? lines.join('。') : '持ち味を生かす'}。`;
}
function overall(p) { const w = WEIGHTS[roleOf(p.pos)]; let s = 0; for (const k in w) s += p.s[k] * w[k]; return Math.round(s); }
function teamOverall(t) { return Math.round(t.players.reduce((a, p) => a + overall(p), 0) / t.players.length); }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// 選手データの値は「伸びきった姿」の目安。1年目はその7割ほどから始まり、試合で育つ
const startStat = v => Math.round(v * 0.72 + 5);
// 看板選手は最初から頭ひとつ抜けている
const STAR = {
  中村: { start: [80, 78, 70, 74, 68, 70, 70], pot: 96 },   // 19歳の若きエース。伸びしろ最大
  松山: { start: [74, 68, 72, 88, 56, 56, 86], pot: 94 },   // 天才司令塔
  阿南: { start: [60, 70, 76, 68, 86, 84, 85], pot: 91 },   // 際立ったDF
  屋島: { start: [58, 62, 72, 74, 80, 86, 86], pot: 90 },   // 強いGK
};
// 伸びしろ（隠れた到達点）。若手の中には大化けする選手がいる
const POT_BONUS = { 窪川: 8, 本山: 7, 野市: 5, 引田: 7, 白鳥: 9, 高瀬: 5, 川之江: 6, 北条: 9, 松前: 6, 日和佐: 7, 牟岐: 6, 祖谷: 5, 鬼無: 4, 奈半利: 4 };
function hashN(s, n) { let x = 7; for (const ch of String(s)) x = (x * 131 + ch.charCodeAt(0)) >>> 0; return x % n; }
function mkPlayer(name, pos, a, ep, age, num) {
  const raw = Object.fromEntries(STAT_KEYS.map((k, i) => [k, a[i]])), st = STAR[name];
  const s = st ? Object.fromEntries(STAT_KEYS.map((k, i) => [k, st.start[i]])) : Object.fromEntries(STAT_KEYS.map(k => [k, startStat(raw[k])]));
  const pot = st ? st.pot : Math.min(97, overall({ pos, s: raw }) + (POT_BONUS[name] ?? hashN(name, 7) - 3));
  const d = { name, pos, ep, num, s, age: age || 25, pot, rec: {}, learned: [], titles: [] }; makeSub(d); makePexp(d); return d;
}
function freshState() {
  return {
    v: 5, dataRev: 1, my: 0, round: 0, season: 1,
    teams: TEAM_DATA.map(t => ({ key: t.key, name: t.name, full: t.full, form: t.form, style: t.style, note: t.note,
      plan: PLAN_DEF[t.key] || 'balance', players: t.players.map(([name, pos, a, ep, age], i) => mkPlayer(name, pos, a, ep, age, i + 1)),
      bench: (t.bench || []).map(([name, pos, a, ep, age], i) => mkPlayer(name, pos, a, ep, age, 12 + i)) })),
    table: [0, 1, 2, 3].map(() => ({ pl: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 })),
    results: [], scorers: {}, lastResult: null, lastGrow: null, base: null, mvps: {}, rival: [null, null, null, null], history: [], news: null,
  };
}
const SAVE_KEY = 'shikoku-calcio-v3';
const DATA_REV = 2;   // 選手の能力を見直したら上げる
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }
function migrate(j) {
  if (!j || !j.teams || j.v !== 5) return null;
  if (j.dataRev !== DATA_REV) {   // 能力の見直しがあったら、新しい初期値を下回る能力だけ引き上げる（成長分は残す）
    const base = {}; freshState().teams.forEach(t => [...t.players, ...t.bench].forEach(p => { base[p.name] = p.s; }));
    j.teams.forEach(t => [...t.players, ...(t.bench || [])].forEach(p => { const b = base[p.name]; if (b) for (const k in b) if (p.s[k] !== undefined) p.s[k] = Math.max(p.s[k], b[k]); }));
    // 選手設定の見直し（年齢・二つ名）を今のセーブにも反映する
    j.teams.forEach(t => [...t.players, ...(t.bench || [])].forEach(p => {
      if (p.name === '赤岡' && (j.dataRev || 1) < 2) p.age = 28 + (j.season || 1) - 1;
      if (p.name === '中村') p.ep = '小京都の奇跡';
      if (p.name === '伊野' && (j.dataRev || 1) < 2) p.pot = Math.max(p.pot || 0, 84);
    }));
    j.dataRev = DATA_REV;
  }
  return j;
}
function fixNums(j) { if (j && j.teams) j.teams.forEach(t => { [...t.players, ...(t.bench || [])].forEach(d => { if (d.s.kp === undefined) makeSub(d); if (!d.pexp) makePexp(d); d.kadai = null; ensureTech(d); }); t.bench = t.bench || []; t.players.forEach((p, i) => { if (!p.num) p.num = i + 1; }); t.bench.forEach((p, i) => { if (!p.num) p.num = 12 + i; }); }); return j; }

// ---------- 調子（5段階）----------
// 節ごとに少しずつ変わる。絶好調・絶不調はめったにならない（それぞれ4%ほど）
const COND = { 2: ['絶好調', '↑', 'c2'], 1: ['好調', '↗', 'c1'], 0: ['普通', '→', 'c0'], '-1': ['不調', '↘', 'cm1'], '-2': ['絶不調', '↓', 'cm2'] };
const condOf = p => COND[p.cond || 0];
const condIcon = p => { const c = condOf(p); return `<i class="cond ${c[2]}" title="${c[0]}">${c[1]}</i>`; };
function nextCond(c) {
  const r = Math.random();
  if (c >= 2) return r < 0.3 ? 2 : 1;
  if (c <= -2) return r < 0.3 ? -2 : -1;
  if (c === 0) return r < 0.2 ? 1 : r < 0.4 ? -1 : 0;
  if (c === 1) return r < 0.12 ? 2 : r < 0.47 ? 0 : 1;
  return r < 0.12 ? -2 : r < 0.47 ? 0 : -1;
}
const allOf = t => [...t.players, ...(t.bench || [])];
function ensureCond() {
  if (!S) return;
  const key = S.season + '-' + S.round;
  if (S.condKey === key) return;
  const first = !S.condKey;
  S.condKey = key;
  S.teams.forEach(t => allOf(t).forEach(p => { let c = p.cond || 0; c = nextCond(c); if (first) c = nextCond(c); p.cond = c; }));
  // CPUのチーム：普段の先発（reg）に戻してから、不調の先発を調子の良い控えと入れ替える
  S.teams.forEach((t, ti) => {
    if (ti === S.my || !t.bench.length) return;
    const all = allOf(t), byName = n => all.find(p => p.name === n);
    if (!t.reg || t.reg.length !== 11 || !t.reg.every(byName)) t.reg = t.players.map(p => p.name);
    t.players = t.reg.map(byName); t.bench = all.filter(p => !t.reg.includes(p.name));
    t.bench.forEach((b, bi) => {
      const gk = b.pos === 'GK';
      let best = -1;
      t.players.forEach((q, qi) => {
        if ((q.pos === 'GK') !== gk || (q.cond || 0) > -1 || (b.cond || 0) - (q.cond || 0) < 2) return;
        if (overall({ s: b.s, pos: q.pos }) < overall(q) - 8) return;
        if (best < 0 || (q.cond || 0) < (t.players[best].cond || 0)) best = qi;
      });
      if (best >= 0) { const q = t.players[best]; t.players[best] = b; t.bench[bi] = q; }
    });
    relabel(t);
  });
  save();
}
function load() { try { return migrate(JSON.parse(localStorage.getItem(SAVE_KEY))); } catch (e) {} return null; }
let S = null;


// ---------- リーグ ----------
function fixtureOf(round) { const f = ROUNDS[round]; return f.find(x => x.includes(S.my)); }
function otherFixture(round) { const f = ROUNDS[round]; return f.find(x => !x.includes(S.my)); }
function seasonOver() { return S.round >= ROUNDS.length; }
// 全6節のあと、首位が勝点・得失点差とも並んでいたら上位2チームで決勝（引き分けならPK戦）
function finalState() {
  if (!seasonOver()) return null;
  if (S.final === undefined) { const st = standings(); S.final = st[0].pts === st[1].pts && st[0].gd === st[1].gd ? { h: st[0].i, a: st[1].i } : null; save(); }
  return S.final;
}
const finalPending = () => { const f = finalState(); return !!f && f.winner === undefined; };
function leagueFixture() { return finalPending() ? [S.final.h, S.final.a] : fixtureOf(S.round); }
function champion() { const f = finalState(); return f ? f.winner : standings()[0].i; }
// PK戦：5人ずつ、決まらなければサドンデス
function pkShootout(m) {
  const takers = m.side.map(s => s.filter(q => !q.off && q.role !== 'GK').sort((a, b) => (b.s.k + b.s.me) - (a.s.k + a.s.me)));
  const gks = m.side.map(s => s[0]), kicks = [[], []], sc = [0, 0];
  const kick = (t, n) => { const p = takers[t][n % takers[t].length], g = gks[1 - t];
    const ok = Math.random() < clamp(0.74 + (p.s.k + p.s.me - g.s.ju - g.s.me) / 500, 0.55, 0.92); kicks[t].push({ name: p.name, ok }); if (ok) sc[t]++; };
  for (let n = 0; n < 5; n++) for (let t = 0; t < 2; t++) {
    kick(t, n);
    const left = [5 - kicks[0].length, 5 - kicks[1].length];
    if (sc[0] + left[0] < sc[1] || sc[1] + left[1] < sc[0]) return { score: sc, kicks };
  }
  for (let n = 5; sc[0] === sc[1] && n < 40; n++) { kick(0, n); kick(1, n); }
  return { score: sc, kicks };
}
const pkLine = k => k.map(x => x.ok ? '○' : '×').join('');
function finalText(f) { return `${S.teams[f.h].name} ${f.score[0]} - ${f.score[1]} ${S.teams[f.a].name}${f.pk ? `（PK ${f.pk.score[0]} - ${f.pk.score[1]}）` : ''}`; }
function standings() {
  return [0, 1, 2, 3].map(i => ({ i, ...S.table[i], pts: S.table[i].w * 3 + S.table[i].d, gd: S.table[i].gf - S.table[i].ga }))
    .sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || a.i - b.i);
}

// ---------- 記録と成長 ----------
function recordGame(h, a, m) {
  const T = S.table, [x, y] = m.score;
  T[h].pl++; T[a].pl++; T[h].gf += x; T[h].ga += y; T[a].gf += y; T[a].ga += x;
  if (x > y) { T[h].w++; T[a].l++; } else if (x < y) { T[a].w++; T[h].l++; } else { T[h].d++; T[a].d++; }
  for (const g of m.goals) { if (g.og) continue; const ti = g.team === 0 ? h : a, key = ti + ':' + g.name; S.scorers[key] = S.scorers[key] || { t: ti, name: g.name, g: 0 }; S.scorers[key].g++; }
}
// 試合での活躍で伸びる：プレーの中身で伸びる能力が決まる。能力が低いほど伸びやすい
const GROW_BY = { post: [['ph', .55], ['kp', .45]], run: [['sp', .45], ['st', .3]], rc: [['tr', .07]], g: [['kac', 1.6], ['kpw', .9]], a: [['te', 1.2], ['me', .6]], sh: [['kac', .2], ['kpw', .12]], ps: [['te', .12], ['me', .04]], tk: [['tkl', .5], ['ph', .3], ['me', .15]],
  air: [['ju', .6]], sv: [['ju', .6], ['me', .4], ['tr', .2]], dr: [['kp', .5], ['sp', .4]] };
const ACT_NAME = { post: 'ポスト', run: '裏抜け', g: 'ゴール', a: 'アシスト', sv: 'セーブ', tk: '奪取', air: '空中戦', dr: '突破', ps: 'パス' };
function matchScore(p, won) { const a = p.act || {}; return (a.g || 0) * 2.5 + (a.a || 0) * 2 + (a.sv || 0) * 0.9 + (a.tk || 0) * 0.8 + (a.air || 0) * 0.5 + (a.dr || 0) * 0.7 + (a.ps || 0) * 0.1 + (a.post || 0) * 0.5 + (won ? 1 : 0); }
const ageGrow = a => a <= 21 ? 1.35 : a <= 25 ? 1.15 : a <= 29 ? 1 : a <= 32 ? 0.65 : 0.4;
const potLeft = d => (d.pot || 99) - overall(d);
function bump(d, k, out, f) { if (SUBS[k]) k = pickSub(d, k); const v = d.s[k]; if (v === undefined || v >= 99) return; if (Math.random() < clamp((100 - v) / 32, 0.12, 1) * (f ?? 1)) { d.s[k] = v + 1; out[k] = (out[k] || 0) + 1; if (SUB_OF[k]) syncParent(d); } }
// 伸びしろの目安（到達点までの残り）
function potRank(d) { const l = potLeft(d); return l >= 16 ? ['S', '大化けの予感'] : l >= 10 ? ['A', 'まだまだ伸びる'] : l >= 5 ? ['B', '伸びる'] : l >= 2 ? ['C', 'あと少し'] : ['E', '完成形']; }
// 実績で覚える特性
const LEARN = [['g', 6, '冷静'], ['g', 15, '剛脚'], ['a', 6, '精密'], ['ps', 250, '司令塔'], ['tk', 25, '強靭'], ['air', 12, '跳躍'], ['air', 30, '天空'], ['sv', 25, '守護神'], ['dr', 12, '技巧'], ['mvp', 4, '統率'], ['apps', 18, '献身']];
const LEARN_KEY = { g: '通算ゴール', a: '通算アシスト', ps: '通算パス', tk: '通算奪取', air: '通算空中戦', sv: '通算セーブ', dr: '通算突破', mvp: 'MVP', apps: '出場' };
// 称号（節目の記録）
const MILESTONE = [['g', 10, '点取り屋'], ['g', 30, '県の英雄'], ['a', 10, 'アシスト職人'], ['sv', 50, '鉄壁'], ['tk', 60, '潰し屋'], ['mvp', 5, '大黒柱'], ['apps', 30, '不動のレギュラー'], ['apps', 60, 'ミスター']];
function checkAchievements(d, t) {
  const r = d.rec, got = [];
  d.learned = d.learned || []; d.titles = d.titles || [];
  for (const [k, n, tr] of LEARN) if ((r[k] || 0) >= n && !d.learned.includes(tr)) { d.learned.push(tr); got.push('特性「' + tr + '」'); }
  for (const [k, n, ti] of MILESTONE) { const name = ti === '県の英雄' ? t.name + 'の英雄' : ti; if ((r[k] || 0) >= n && !d.titles.includes(name)) { d.titles.push(name); got.push('称号「' + name + '」'); } }
  return got;
}
// 課題：試合で目立ったミスから、伸ばすべき能力がひらめく。課題の能力は伸びやすく、+3伸びるとクリア
const KADAI = [
  ['bt', 3, 'tr', 'トラップが大きくなる'], ['lost', 3, 'kp', 'ボールを奪われやすい'], ['off', 3, 'kac', 'シュートが枠に飛ばない'],
  ['pl', 3, 'kac', 'パスを読まれてカットされる'], ['airL', 3, 'ju', '空中戦で競り負ける'], ['beaten', 2, 'tkl', 'ドリブルで抜かれる'],
];
function findKadai(p) {
  const a = p.act || {}; let best = null, bv = 1;
  for (const [k, n, s, why] of KADAI) { const v = (a[k] || 0) / n; if (v >= bv) { bv = v; best = { k: s, why }; } }
  if (!best && p.energy < 12 && p.subT === undefined) best = { k: 'st', why: '試合の終盤に足が止まる' };
  if (!best && p.role === 'GK' && (p.conceded || 0) >= 3) best = { k: 'ju', why: 'シュートに反応しきれない' };
  return best;
}
// 評価点（5.0〜10.0）
function rating(p, won, drew) { return clamp(Math.round((6 + matchScore(p, won) * 0.32 + (drew ? 0.1 : won ? 0.3 : -0.2) - ((p.act || {}).lost || 0) * 0.08 - ((p.act || {}).bt || 0) * 0.06) * 10) / 10, 4.5, 10); }
// m.side[side] の選手を、リーグのチーム ti の選手データに反映する。返り値は伸びた選手の一覧
function growFromMatch(m, side, ti, mvp, revenge) {
  const t = S.teams[ti], res = [], won = m.score[side] > m.score[1 - side];
  const byName = Object.fromEntries(allOf(t).map(d => [d.name, d]));
  const played = new Set();
  for (const p of [...m.side[side], ...(m.outs ? m.outs[side] : [])]) {
    const d = byName[p.name]; if (!d || played.has(p.name)) continue; played.add(p.name);
    const w = { k: 0, sp: 0, st: 0, te: 0, ph: 0, ju: 0, me: 0 }, a = p.act || {};
    const du = DUTIES[dutyOf(d)], pl = PLANS[t.plan || 'balance'];
    for (const k in a) for (const [s, v] of GROW_BY[k] || []) w[s] += v * a[k] * ((du && du.act[k]) || 1);
    if (du) for (const s of du.st) w[s] += 0.9;        // 役割で使う能力は伸びやすい
    if (pl) for (const s of pl.st) w[s] += 0.35;       // チーム戦術で全員が少し
    const run = clamp((100 - p.energy) / 60, 0, 1.2); w.st += run; w.sp += run * 0.5;   // よく走った選手は体力と速さ
    const rw = ROLE_W[roleOf(d.pos)]; for (const k in rw) w[k] += rw[k] * 0.6;          // 出場するだけでもポジションの役目に応じて少し
    if (won) w.me += 0.5;
    if (won && revenge) w.me += 2.5;   // 因縁の相手に勝つと自信がつく
    if (p === mvp) for (const k in w) w[k] += 0.5;
    const mins = p.subT !== undefined ? 1 - p.subT / MATCH_T : 1;   // 途中出場は出た時間に応じて
    if (d.kadai) w[d.kadai.k] = (w[d.kadai.k] || 0) + 1.5;   // 課題の能力は伸びやすい
    const f = ageGrow(d.age || 25) * clamp(potLeft(d) / 6, 0.06, 1.2);
    const out = {};
    for (const k in w) { const wk = w[k] * (0.4 + 0.6 * mins); let n = Math.min(3, Math.floor(wk) + (Math.random() < wk % 1 ? 1 : 0)); while (n-- > 0) bump(d, k, out, f); }
    d.rec = d.rec || {}; d.rec.apps = (d.rec.apps || 0) + 1; for (const k in a) d.rec[k] = (d.rec[k] || 0) + a[k];
    if (p === mvp) { d.rec.mvp = (d.rec.mvp || 0) + 1; S.mvps = S.mvps || {}; S.mvps[ti + ':' + d.name] = (S.mvps[ti + ':' + d.name] || 0) + 1; }
    const got = checkAchievements(d, t);
    // ポジショニング値：出たポジションに慣れる
    if (!d.pexp) makePexp(d); { const g = POS_GRP(p.pos); d.pexp[g] = Math.min(100, d.pexp[g] + Math.round(3 * mins)); }
    // 評価点
    const rt = rating(p, won, m.score[0] === m.score[1]); d.rec.rt = (d.rec.rt || 0) + rt; d.rec.rn = (d.rec.rn || 0) + 1;
    // 技：使った技はみがかれ、受けた技は見切れるようになる
    const tech = growTech(p, d); if (p === mvp && !m.ex) diary(d, 'この試合のMVPに選ばれた');
    // 課題：クリア判定と新しいひらめき
    if (d.kadai && d.s[d.kadai.k] >= d.kadai.start + 4) { got.push(`課題クリア（${statLabel(d.kadai.k)}）`); d.kadai = null; bump(d, 'me', out, 1); }
    res.push({ name: d.name, pos: d.pos, out, act: a, mvp: p === mvp, got, sub: p.subT !== undefined, duty: dutyOf(d), rt, tech, say: quote(d, p, { won, drew: m.score[0] === m.score[1], tech, mvp: p === mvp }) });
  }
  for (const d of allOf(t)) if (!played.has(d.name) && Math.random() < 0.5) { const out = {}; bump(d, STAT_KEYS[Math.floor(Math.random() * 7)], out, ageGrow(d.age || 25) * clamp(potLeft(d) / 6, 0.06, 1.2)); res.push({ name: d.name, pos: d.pos, out, act: {}, bench: true, got: [] }); }
  return res;
}
function matchMvp(m) { let best = null, bv = -1; for (const p of m.players) { const v = matchScore(p, m.score[p.team] > m.score[1 - p.team]); if (v > bv) { bv = v; best = p; } } return best; }
function growBoth(m, h, a) {
  S.kcards = S.kcards || [{}, {}, {}, {}];
  [h, a].forEach((ti, sd) => { for (const c of (m.kcards || [[], []])[sd]) S.kcards[ti][c.card] = (S.kcards[ti][c.card] || 0) + 1; });
  S.rival = S.rival || [null, null, null, null];
  const rv = (x, y) => !!(S.rival[x] && S.rival[x].t === y);
  const mvp = matchMvp(m), g0 = growFromMatch(m, 0, h, mvp, rv(h, a)), g1 = growFromMatch(m, 1, a, mvp, rv(a, h));
  // 負けたチームは、勝った相手を因縁の相手として覚える
  if (m.score[0] !== m.score[1]) { const w = m.score[0] > m.score[1] ? h : a, l = w === h ? a : h; S.rival[l] = { t: w, score: m.score[0] > m.score[1] ? [m.score[1], m.score[0]] : [m.score[0], m.score[1]], season: S.season };
    if (S.rival[w] && S.rival[w].t === l) S.rival[w] = null; }
  return { mvp: mvp ? { name: mvp.name, t: mvp.team === 0 ? h : a } : null, mine: h === S.my ? g0 : a === S.my ? g1 : null };
}

// ---------- 1年の終わり ----------
function seasonAwards() {
  const sc = Object.values(S.scorers).sort((a, b) => b.g - a.g)[0];
  const mv = Object.entries(S.mvps || {}).sort((a, b) => b[1] - a[1])[0];
  return { scorer: sc ? { name: sc.name, t: sc.t, g: sc.g } : null, mvp: mv ? { t: +mv[0].split(':')[0], name: mv[0].split(':')[1], n: mv[1] } : null };
}
// 新人の名前（各県の地名・駅名）
const ROOKIES = {
  koc: [['香我美', 'かがみ'], ['夜須', 'やす'], ['田野', 'たの'], ['安田', 'やすだ'], ['大方', 'おおがた'], ['久礼', 'くれ'], ['朝倉', 'あさくら'], ['梼原', 'ゆすはら'], ['山田', 'やまだ'], ['物部', 'ものべ'], ['吾川', 'あがわ'], ['仁淀', 'によど'], ['江川崎', 'えかわさき'], ['十和', 'とおわ'], ['大豊', 'おおとよ'], ['野根', 'のね'], ['甲浦', 'かんのうら'], ['和食', 'わじき'], ['横浪', 'よこなみ'], ['春野', 'はるの']],
  kag: [['庵治', 'あじ'], ['牟礼', 'むれ'], ['仁尾', 'にお'], ['豊浜', 'とよはま'], ['観音寺', 'かんおんじ'], ['善通寺', 'ぜんつうじ'], ['綾川', 'あやがわ'], ['滝宮', 'たきのみや'], ['円座', 'えんざ'], ['端岡', 'はしおか'], ['府中', 'ふちゅう'], ['飯山', 'いいやま'], ['本島', 'ほんじま'], ['土庄', 'とのしょう'], ['内海', 'うちのみ'], ['三本松', 'さんぼんまつ'], ['鶴羽', 'つるわ'], ['林', 'はやし'], ['香西', 'こうざい'], ['陶', 'すえ']],
  ehi: [['菊間', 'きくま'], ['大西', 'おおにし'], ['波方', 'なみかた'], ['伯方', 'はかた'], ['宮窪', 'みやくぼ'], ['明浜', 'あけはま'], ['八幡浜', 'やわたはま'], ['保内', 'ほない'], ['伊方', 'いかた'], ['三瓶', 'みかめ'], ['城川', 'しろかわ'], ['野村', 'のむら'], ['長浜', 'ながはま'], ['中山', 'なかやま'], ['重信', 'しげのぶ'], ['川内', 'かわうち'], ['丹原', 'たんばら'], ['小松', 'こまつ'], ['土居', 'どい'], ['別子', 'べっし']],
  tok: [['脇', 'わき'], ['貞光', 'さだみつ'], ['山川', 'やまかわ'], ['川島', 'かわしま'], ['半田', 'はんだ'], ['三加茂', 'みかも'], ['井川', 'いかわ'], ['宍喰', 'ししくい'], ['海部', 'かいふ'], ['由岐', 'ゆき'], ['羽ノ浦', 'はのうら'], ['那賀', 'なか'], ['上勝', 'かみかつ'], ['神山', 'かみやま'], ['撫養', 'むや'], ['応神', 'おうじん'], ['北島', 'きたじま'], ['藍住', 'あいずみ'], ['松茂', 'まつしげ'], ['佐那河内', 'さなごうち']],
};
function makeRookie(t, pos, used) {
  const pool = ROOKIES[t.key].filter(([n]) => !used.has(n)); if (!pool.length) return null;
  const [name, yo] = pool[Math.floor(Math.random() * pool.length)]; used.add(name); YOMI[name] = yo;
  const age = Math.random() < 0.65 ? 18 : 22, rw = ROLE_W[roleOf(pos)], s = {};
  for (const k of STAT_KEYS) s[k] = Math.round(42 + Math.random() * 8 + (rw[k] || 0) * 45 + (age === 22 ? 3 : 0));
  const gem = Math.random() < 0.25;
  const nd = { name, yomi: yo, pos, ep: (gem ? '大器の' : '') + (age === 18 ? '高卒ルーキー' : '大卒ルーキー'), num: 0, s, age, pot: gem ? 86 + Math.floor(Math.random() * 10) : 68 + Math.floor(Math.random() * 16), rec: {}, learned: [], titles: [] }; makeSub(nd); makePexp(nd, true); return nd;
}
// 1年が過ぎる：表彰・年齢・衰え・引退・新人
function passYear() {
  const aw = seasonAwards(), news = { season: S.season + 1, retired: [], rookies: [], awards: aw };
  const champ = champion();
  S.history = S.history || []; S.history.push({ season: S.season, champ, final: S.final ? finalText(S.final) : null, scorer: aw.scorer, mvp: aw.mvp });
  const find = (ti, name) => allOf(S.teams[ti]).find(d => d.name === name);
  if (aw.scorer) { const d = find(aw.scorer.t, aw.scorer.name); if (d) d.titles.push(`第${S.season}期得点王`); }
  if (aw.mvp) { const d = find(aw.mvp.t, aw.mvp.name); if (d) d.titles.push(`第${S.season}期MVP`); }
  const used = new Set(); S.teams.forEach(t => allOf(t).forEach(d => used.add(d.name)));
  S.teams.forEach((t, ti) => {
    for (const d of allOf(t)) {
      d.age = (d.age || 25) + 1;
      if (d.age >= 31) { const n = Math.min(5, d.age - 30 + (Math.random() < 0.5 ? 1 : 0)); for (let i = 0; i < n; i++) { let k = ['sp', 'sp', 'st', 'st', 'ju', 'ph', 'k'][Math.floor(Math.random() * 7)]; if (SUBS[k]) k = pickSub(d, k); d.s[k] = Math.max(30, d.s[k] - 1); syncParent(d); } }
    }
    const retire = allOf(t).filter(d => d.age >= 36 || (d.age >= 33 && Math.random() < 0.22 * (d.age - 32))).sort((a, b) => b.age - a.age).slice(0, 3);
    for (const d of retire) {
      const nd = makeRookie(t, d.pos, used); if (!nd) continue;
      nd.num = d.num;
      const li = t.players.indexOf(d); if (li >= 0) t.players[li] = nd; else t.bench[t.bench.indexOf(d)] = nd;
      if (t.reg) t.reg = t.reg.map(n => n === d.name ? nd.name : n);
      news.retired.push({ t: ti, name: d.name, age: d.age, ovr: overall(d), rec: d.rec || {}, titles: d.titles || [] });
      news.rookies.push({ t: ti, name: nd.name, pos: nd.pos, age: nd.age, ep: nd.ep });
    }
  });
  refreshYomi();
  return news;
}
function snapBase() { S.base = {}; S.teams.forEach(t => allOf(t).forEach(p => { S.base[p.name] = { ...p.s }; })); }

// ---------- 推し・注目の一騎打ち ----------
const teamCode = i => S.teams[i].name;
// 推し選手：選んでいなければ、いちばん技の光る選手
function fanOf(ti) {
  const t = S.teams[ti == null ? S.my : ti], a = allOf(t); S.oshi = S.oshi || {}; const o = a.find(d => d.name === S.oshi[t.key]); if (o) return o;
  const v = d => { const q = signTech(d); return overall(d) + d.s.te * .5 + (q ? q.l * 4 + SKILLS[q.n].lv * 3 : 0) + (STAR[d.name] ? 12 : 0) - (d.age || 25) * .4 + (ACE_AT[POS_GRP(d.pos)] || .2) * 22; }, b = t.players.filter(d => d.pos !== 'GK').sort((x, y) => v(y) - v(x))[0] || t.players[0]; S.oshi[t.key] = b.name; return b;   // えらぶまでは、前で仕掛ける選手を推しにしておく
}
// 注目の一騎打ち：推し（攻撃の選手なら）と、向かい合う守備の選手
function matchup(my, op) {
  const A = S.teams[my], B = S.teams[op], f = fanOf(my), fi = A.players.indexOf(f), at = d => /^(WG|AM|CF|CM)$/.test(POS_GRP(d.pos)), pair = (T, i, U, w) => { const [x, y] = FORMS[T.form][i]; let b = 1, bs = 1e9; U.players.forEach((d, k) => { if (!k) return; const [u, v] = FORMS[U.form][k], g = POS_GRP(d.pos), q = Math.hypot((1 - u - Math.min(.86, x + .12)) * .8, 1 - v - y) + (/CB|FB|DM/.test(g) === w ? 0 : .5); if (q < bs) { bs = q; b = k; } }); return U.players[b]; };
  let i = fi, me = true; if (fi < 0 || f.pos === 'GK') i = A.players.map((d, k) => [at(d) ? overall(d) + d.s.te * .5 : -1, k]).sort((x, y) => y[0] - x[0])[0][1]; else if (!at(f)) me = false;
  if (me) { const a = A.players[i], d = pair(A, i, B, true); return { a, d, at: my, dt: op }; }
  let bi = 9, bs = -1; B.players.forEach((d, k) => { if (!at(d)) return; const v = overall(d) + d.s.te * .5 - (pair(B, k, A, true) === f ? 0 : 14); if (v > bs) { bs = v; bi = k; } }); return { a: B.players[bi], d: f, at: op, dt: my };
}
const vsKey = (a, d) => a + '|' + d, vsOf = (a, d) => (S.vs && S.vs[vsKey(a, d)]) || [0, 0];
function addVs(list) { S.vs = S.vs || {}; for (const k in list) { const v = S.vs[k] = S.vs[k] || [0, 0]; v[0] += list[k][0]; v[1] += list[k][1]; } const K = Object.keys(S.vs); if (K.length > 160) K.sort((a, b) => (S.vs[a][0] + S.vs[a][1]) - (S.vs[b][0] + S.vs[b][1])).slice(0, K.length - 120).forEach(k => delete S.vs[k]); }

// ---------- 今週の特訓 ----------
const weekKey = () => S.season + '-' + (finalPending() ? 'F' : S.round);
function week() { const k = weekKey(); if (!S.tr || S.tr.k !== k) S.tr = { k, left: TRAIN_N, log: [] }; return S.tr; }
function oppOf() { if (seasonOver() && !finalPending()) return null; const f = leagueFixture(); return !f ? null : f[0] === S.my ? f[1] : f[1] === S.my ? f[0] : null; }
function trainOne(d, kind, n) { const w = week(); if (w.left <= 0 || w.log.some(r => r.p === d.name)) return null; const r = doTrain(d, kind, n); w.left--; w.log.push(r); save(); return r; }
function trainAuto() { const w = week(); if (w.left <= 0) return []; const f = fanOf(), R0 = autoTrain(S.my, w.left, oppOf(), w.log.map(r => r.p), f && f.name); R0.forEach(r => r.auto = 1); w.log.push(...R0); w.left -= R0.length; save(); return R0; }

// ---------- 試合の後始末：記録し、選手を育てる ----------
// om：同じ節のもう1試合。観戦している間に少しずつ進めておいたものがあれば、それを使う
const cpuTrain = () => [1, 2, 3][S.diff ?? 1];   // 相手チームが1節にできる特訓の数（相手の強さで変わる）
function settle(m, fix, om) {
  const [h, a] = fix; if (m.ex) return { kind: 'ex', h, a, score: m.score.slice() };
  for (let i = 0; i < 4; i++) if (i !== S.my && (i === h || i === a)) autoTrain(i, cpuTrain(), i === h ? a : h);
  if (m.final) {
    const fn = S.final; fn.score = m.score.slice(); if (fn.score[0] === fn.score[1]) fn.pk = pkShootout(m); const s = fn.pk ? fn.pk.score : fn.score; fn.winner = s[0] > s[1] ? h : a;
    const gr = growBoth(m, h, a); S.lastGrow = { round: 'final', mvp: gr.mvp, list: gr.mine }; save(); return { kind: 'final', h, a, score: m.score.slice(), pk: fn.pk, winner: fn.winner };
  }
  recordGame(h, a, m); const o = otherFixture(S.round); om = om || makeMatch(S.teams[o[0]], S.teams[o[1]]); if (!om.over) simulateFull(om); recordGame(o[0], o[1], om); o.forEach((i, k) => autoTrain(i, cpuTrain(), o[1 - k]));
  S.results.push({ round: S.round, games: [{ h, a, score: m.score.slice() }, { h: o[0], a: o[1], score: om.score.slice() }] });
  const gr = growBoth(m, h, a); growBoth(om, o[0], o[1]); for (let i = 0; i < 4; i++) if (i !== S.my) cpuMenus(i);
  S.lastGrow = { round: S.round, mvp: gr.mvp, list: gr.mine, kc: (m.kcards || [[], []])[h === S.my ? 0 : 1] };
  S.lastResult = { h, a, score: m.score.slice(), other: { h: o[0], a: o[1], score: om.score.slice() } }; S.round++; save(); return { kind: 'league', h, a, score: m.score.slice() };
}

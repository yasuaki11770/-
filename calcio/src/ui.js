const $ = s => document.querySelector(s);
const STAT_NAME = { k: 'キック', sp: 'スピード', st: 'スタミナ', te: 'テクニック', ph: 'フィジカル', ju: 'ジャンプ', me: 'メンタル' };
const statLabel = k => STAT_NAME[k] || SUB_NAME[k] || k;
const STAT_SHORT = { k: 'キック', sp: 'スピ', st: 'スタ', te: 'テク', ph: 'フィジ', ju: 'ジャン', me: 'メン' };
const WEIGHTS = {
  FW: { k: .3, sp: .2, te: .15, ph: .15, ju: .1, me: .05, st: .05 },
  MF: { te: .3, st: .2, k: .15, me: .15, sp: .1, ph: .05, ju: .05 },
  DF: { ph: .25, ju: .2, sp: .15, me: .15, st: .15, te: .1 },
  GK: { ju: .3, me: .25, ph: .2, te: .15, sp: .1 },
};
const KIT = [
  { fill: '#2f5fd0', ring: '#ffffff', text: '#ffffff' },
  { fill: '#d33a2c', ring: '#ffffff', text: '#ffffff' },
  { fill: '#f3f1e6', ring: '#1f6b40', text: '#1f6b40' },
  { fill: '#8a4fd0', ring: '#f0d27a', text: '#ffffff' },
];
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
function fixNums(j) { if (j && j.teams) j.teams.forEach(t => { [...t.players, ...(t.bench || [])].forEach(d => { if (d.s.kp === undefined) makeSub(d); if (!d.pexp) makePexp(d); d.kadai = null; }); t.bench = t.bench || []; t.players.forEach((p, i) => { if (!p.num) p.num = i + 1; }); t.bench.forEach((p, i) => { if (!p.num) p.num = 12 + i; }); }); return j; }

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

let S, G = { tab: 'lineup', view: 2, sel: 10, match: null, preview: null, running: false, speed: 2, logN: 0, fixture: null, manual: true, cam: 'tv', q: 1, kmode: 'league', exMe: 2, exOp: 3, exResult: null };

// ---------- 共通 ----------
function tName(i, opts = {}) { const t = S.teams[i]; return `<span class="tname t-${t.key}"><span class="k">${t.name}</span>${opts.short ? '' : esc(t.full)}</span>`; }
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

function renderSeason() {
  if (!G.match) ensureCond();
  const t = S.teams[S.my];
  $('#seasonInfo').innerHTML = `
    <span class="pill">第${S.season}期</span>
    <span class="pill">${finalPending() ? '決勝' : seasonOver() ? '全日程終了' : `第${S.round + 1}節 / 全${ROUNDS.length}節`}</span>
    <span class="pill t-${t.key}"><span class="dot"></span>自チーム <b>${t.name}・${esc(t.full)}</b></span>`;
}

function setTab(tab) {
  G.tab = tab;
  document.querySelectorAll('nav.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
  for (const v of ['lineup', 'match', 'table', 'train']) $('#v-' + v).hidden = v !== tab;
  autoFS();
  if (tab === 'match') { renderMatchView(); if (V3on) setTimeout(() => V3.resize(), 30); }
  if (tab === 'table') renderTable();
  if (tab === 'train') renderTrain();
  if (tab === 'lineup') renderLineup();
}
document.querySelectorAll('nav.tabs button').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));

// ---------- スタメン ----------
function renderLineup() {
  const t = S.teams[G.view], F = FORMS[t.form];
  t.bench = t.bench || [];
  const getP = i => i < 11 ? t.players[i] : t.bench[i - 11];
  if (!getP(G.sel)) G.sel = 0;
  const sel = getP(G.sel), selBench = G.sel >= 11;
  const canPick = S.round === 0 && !G.match && G.view !== S.my;
  const mineView = G.view === S.my;   // 他のチームは見るだけ
  const editable = mineView && !(G.match && G.fixture && G.fixture.includes(G.view));
  const pitchLines = `
    <div class="ln" style="left:-2px;right:-2px;top:50%;height:0;border-width:2px 0 0"></div>
    <div class="ln" style="left:50%;top:50%;width:27%;aspect-ratio:1;border-radius:50%;transform:translate(-50%,-50%)"></div>
    <div class="ln" style="left:20.3%;right:20.3%;top:-2px;height:17.2%"></div>
    <div class="ln" style="left:36.5%;right:36.5%;top:-2px;height:5.7%"></div>
    <div class="ln" style="left:20.3%;right:20.3%;bottom:-2px;height:17.2%"></div>
    <div class="ln" style="left:36.5%;right:36.5%;bottom:-2px;height:5.7%"></div>`;
  const toks = t.players.map((p, i) => {
    const [ax, ay] = F[i];
    const top = 5 + (1 - ax) * 90 - (i === 0 ? 1 : 0), left = 7 + ay * 86;
    return `<button class="tok" style="left:${left}%;top:${top}%" data-i="${i}" aria-pressed="${i === G.sel}" aria-label="${esc(p.name)} ${p.pos}">
      <span class="disc">${p.pos}${rk(overall(p))}</span><span class="nm">${condIcon(p)}${esc(p.name)}${['△', '×'].includes(posFit(p).mark) ? ' ' + posFit(p).mark : ''}</span></button>`;
  }).join('');
  const benchHTML = t.bench.length ? `<div class="bench"><span class="bl">控え</span>${t.bench.map((p, j) => `<button class="btok" data-i="${11 + j}" aria-pressed="${11 + j === G.sel}" aria-label="控え ${esc(p.name)}">
      <span class="disc">${p.pos}${rk(overall(p))}</span><span class="nm">${condIcon(p)}${esc(p.name)}</span></button>`).join('')}</div>` : '<div class="bench"><span class="bl">控え</span><span class="small muted">なし</span></div>';
  const fitMark = (d, pos) => { const f = posFit(d, pos); return `<span class="fit f${['×', '△', '○', '◎'].indexOf(f.mark)}">${f.mark}</span>`; };
  const subBar = k => `<span class="lb sub">${SUB_NAME[k]}</span><span class="bar sub"><i style="width:${sel.s[k]}%"></i></span><span class="num sub">${sel.s[k]}</span>${rk(sel.s[k])}`;
  const bars = STAT_KEYS.map(k => `<span class="lb">${STAT_NAME[k]}</span><span class="bar"><i style="width:${sel.s[k]}%"></i></span><span class="num">${sel.s[k]}</span>${rk(sel.s[k])}` + (SUBS[k] || []).map(subBar).join('')).join('');
  const order = [...[...t.players.keys()].sort((a, b) => b - a), ...t.bench.map((_, j) => 11 + j)]; // 前線 → GK → 控え
  const rows = order.map(i => {
    const p = getP(i);
    return `<tr data-i="${i}" class="${i === G.sel ? 'sel' : ''}${i >= 11 ? ' sub' : ''}"><td class="pos">${i >= 11 ? '控' : p.pos}</td><td class="l"><b>${esc(p.name)}</b> <span class="small muted">${DUTIES[dutyOf(p)].n}</span></td><td>${condIcon(p)}</td>
      ${STAT_KEYS.map(k => `<td>${rk(p.s[k])}</td>`).join('')}<td class="num">${p.age || '-'}</td><td>${rk2(potRank(p)[0])}</td><td>${i >= 11 ? '' : fitMark(p)}</td><td class="num">${overall(p)}</td><td class="l">${traitChips(p, true)}</td></tr>`;
  }).join('');
  $('#v-lineup').innerHTML = `
    <div class="seg teamseg" role="group" aria-label="チームを選ぶ">
      ${S.teams.map((x, i) => `<button class="t-${x.key}" data-team="${i}" aria-pressed="${i === G.view}">${x.name}</button>`).join('')}
    </div>
    <div class="teamhead t-${t.key}">
      <h2><span class="kanji">${t.name}</span>${esc(t.full)} <small>${t.form}・${esc(t.style)}・総合 <span class="num">${teamOverall(t)}</span></small></h2>
      ${G.view === S.my ? `<span class="pill t-${t.key}"><span class="dot"></span>あなたのチーム</span>` :
        canPick ? `<button class="btn" id="pickTeam">このチームで戦う</button>` : ''}
    </div>
    <p class="teamnote">${esc(t.custom ? teamNote(t) : t.note)}</p>
    <div class="editbar">
      <div class="seg" role="group" aria-label="陣形">${Object.keys(FORMS).map(f => `<button data-form="${f}" aria-pressed="${t.form === f}" ${editable ? '' : 'disabled'}>${f}</button>`).join('')}</div>
      <button class="btn ${G.swapFrom !== null && G.swapFrom !== undefined ? 'gold' : 'ghost'}" id="swapBtn" ${editable ? '' : 'disabled'}>${G.swapFrom !== null && G.swapFrom !== undefined ? `${esc(getP(G.swapFrom).name)}と入れ替える選手をピッチか控えから選ぶ（取り消し）` : `${esc(sel.name)}を${selBench ? '先発と' : ''}入れ替える`}</button>
      ${editable ? '' : `<span class="small muted">${mineView ? '試合中は変更できない' : '他のチームは見るだけ（変更できない）'}</span>`}
    </div>
    <div class="editbar"><span class="small muted">チーム戦術</span>
      <div class="seg" role="group" aria-label="チーム戦術">${Object.entries(PLANS).map(([k, v]) => `<button data-plan="${k}" aria-pressed="${(t.plan || 'balance') === k}" ${editable && G.view === S.my ? '' : 'disabled'}>${v.n}</button>`).join('')}</div>
      <span class="small muted" style="flex-basis:100%">${PLANS[t.plan || 'balance'].d}　全員の${PLANS[t.plan || 'balance'].st.map(k => statLabel(k)).join('・')}が少し伸びやすい。</span>
    </div>
    <div class="lineup t-${t.key}">
      <div><div class="vpitch">${pitchLines}${toks}</div>${benchHTML}</div>
      <div class="stack">
        <div class="card pcard">
          <div class="who">
            <div><div class="ep">${esc(sel.ep)}・<span class="num">${selBench ? '控え' : sel.pos}</span>・<span class="condl ${condOf(sel)[2]}">${condOf(sel)[1]} ${condOf(sel)[0]}</span>・背番号<span class="num">${sel.num || G.sel + 1}</span></div><div class="big"><ruby>${esc(sel.name)}<rt>${YOMI[sel.name] || ''}</rt></ruby></div><div class="ep">${(f => selBench ? `向いているポジション：${f.fits.map(x => GRP_NAME[x]).join('・')}` : `${sel.pos}の適性 ${fitMark(sel)}${['△', '×'].includes(f.mark) ? `（${statLabel(f.weak)}が足りない）` : ''}・向いている：${f.fits.map(x => GRP_NAME[x]).join('・')}`)(posFit(sel))}</div><div class="ep">ポジション経験：${Object.entries(sel.pexp || {}).filter(([k, v]) => v >= 30).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${GRP_NAME[k]} <span class="num">${v}</span>`).join('・') || '—'}${(sel.rec || {}).rn ? `・平均評価 <b class="num">${(sel.rec.rt / sel.rec.rn).toFixed(2)}</b>` : ''}</div>${sel.kadai ? `<div class="ep" style="color:#2b7fb8">課題：${statLabel(sel.kadai.k)}（${esc(sel.kadai.why)}）あと+${Math.max(1, sel.kadai.start + 4 - sel.s[sel.kadai.k])}でクリア</div>` : ''}<div class="ep"><span class="num">${sel.age || '-'}</span>歳・伸びしろ ${rk2(potRank(sel)[0])} ${potRank(sel)[1]}・通算 出場${(sel.rec || {}).apps || 0} 得点${(sel.rec || {}).g || 0} アシスト${(sel.rec || {}).a || 0} MVP${(sel.rec || {}).mvp || 0}</div>${(sel.titles || []).length ? `<div>${sel.titles.map(x => `<span class="chip">${esc(x)}</span>`).join('')}</div>` : ''}${traitChips(sel)}<p class="rolecom">${selBench ? `控えの${esc(sel.pos === 'GK' ? '守護神' : '切り札')}。先発と入れ替えれば、そのポジションの役目を担う。` : esc(roleComment(sel))}</p></div>
            <div class="ov">${rk(overall(sel))}<div>総合 <span class="num">${overall(sel)}</span></div></div>
          </div>
          <div class="duty"><span class="small muted">役割</span>
            ${(() => { const cur = dutyOf(sel), grp = roleOf(sel.pos), mine = editable && G.view === S.my; return `<div class="seg dutyseg" role="group" aria-label="役割">${Object.entries(DUTIES).filter(([k, v]) => v.g === grp).map(([k, v]) => `<button data-duty="${k}" aria-pressed="${cur === k}" ${mine ? '' : 'disabled'}>${v.n}</button>`).join('')}</div>
            <p class="small muted" style="margin:4px 0 0">${DUTIES[cur].d}。<b>${DUTIES[cur].st.map(k => statLabel(k)).join('・')}</b>が伸びやすい。${sel.duty ? '' : '（おまかせ）'}</p>`; })()}
          </div>
          <div class="bars">${bars}</div>
        </div>
        <div class="tablewrap"><table>
          <thead><tr><th>位置</th><th class="l">選手</th><th>調子</th>${STAT_KEYS.map(k => `<th>${STAT_SHORT[k]}</th>`).join('')}<th>年齢</th><th>伸び<br>しろ</th><th>適性</th><th>総合</th><th class="l">特性</th></tr></thead>
          <tbody>${rows}</tbody></table></div>
        <p class="small muted" style="margin:0">ランク S 90以上・A 80〜・B 70〜・C 60〜・D 50〜・E 50未満。総合はポジションごとに重みを変えて算出。伸びしろは到達点までの残りの目安（S 大化けの予感〜E 完成形）。テクニックはキープ・トラップ・タックルの平均、キックはキック力・シュート精度の平均。適性（◎○△×）は、そのポジションに必要な能力が足りているか。誰でもどこでも出られるが、合わない所では力を出しにくい。若いほど伸びやすく、31歳から衰え始める。</p>
      </div>
    </div>`;
  $('#v-lineup').querySelectorAll('[data-team]').forEach(b => b.onclick = () => { G.view = +b.dataset.team; renderLineup(); });
  $('#v-lineup').querySelectorAll('.tok,.btok,tr[data-i]').forEach(b => b.onclick = () => {
    const i = +b.dataset.i;
    if (G.swapFrom !== null && G.swapFrom !== undefined && editable) {
      if (i !== G.swapFrom) {
        const a = getP(i), c = getP(G.swapFrom);
        const put = (k, v) => { if (k < 11) t.players[k] = v; else t.bench[k - 11] = v; };
        put(i, c); put(G.swapFrom, a);
        relabel(t); t.custom = true; t.reg = t.players.map(p => p.name); G.preview = null; save();
      }
      G.swapFrom = null; G.sel = i; renderLineup(); return;
    }
    G.sel = i; renderLineup();
  });
  $('#v-lineup').querySelectorAll('[data-form]').forEach(b => b.onclick = () => { if (!editable) return; t.form = b.dataset.form; relabel(t); t.custom = true; G.preview = null; save(); renderLineup(); });
  const sw = $('#swapBtn'); if (sw) sw.onclick = () => { G.swapFrom = (G.swapFrom !== null && G.swapFrom !== undefined) ? null : G.sel; renderLineup(); };
  $('#v-lineup').querySelectorAll('[data-plan]').forEach(b => b.onclick = () => { if (!editable || G.view !== S.my) return; t.plan = b.dataset.plan; G.preview = null; save(); renderLineup(); });
  $('#v-lineup').querySelectorAll('[data-duty]').forEach(b => b.onclick = () => { if (!editable || G.view !== S.my) return; const s0 = getP(G.sel); s0.duty = b.dataset.duty; G.preview = null; save(); renderLineup(); });
  const pk = $('#pickTeam'); if (pk) pk.onclick = () => { S.my = G.view; G.preview = null; save(); renderSeason(); renderLineup(); };
}

// ---------- 試合 ----------
function ensurePreview() {
  if (G.match || (G.showResult && G.lastMatch)) return;
  if (G.kmode !== 'ex' && seasonOver() && !finalPending()) return;
  const f = G.kmode === 'ex' ? (G.exFix && G.exFix[0] === G.exMe && G.exFix[1] === G.exOp ? G.exFix : (G.exFix = [G.exMe, G.exOp])) : leagueFixture();
  if (!G.preview || G.fixture !== f) { G.fixture = f; G.preview = makeMatch(S.teams[f[0]], S.teams[f[1]]); G.preview.events = []; G.preview.rain = Math.random() < 0.25; }
}
function curMatch() { return G.match || (G.showResult && G.lastMatch) || G.preview || G.lastMatch; }
function curFixture() { return G.match ? G.fixture : (G.showResult && G.lastMatch) ? G.lastFixture : G.preview ? G.fixture : G.lastFixture; }

function renderMatchView() {
  ensurePreview();
  const m = curMatch();
  const f = curFixture();
  if (!f) { $('#board').innerHTML = ''; }
  else {
    const [h, a] = f, th = S.teams[h], ta = S.teams[a];
    $('#board').innerHTML = `
      <div class="side t-${th.key}"><span class="tk">${th.name}</span><div><div><b>${esc(th.full)}</b></div><div class="tf">${th.form}・${PLANS[th.plan || 'balance'].n}${h === myTeam() ? '・自チーム' : ''}</div></div></div>
      <div><div class="sc" id="score">${m.score[0]} - ${m.score[1]}</div><div class="clock" id="clock"></div></div>
      <div class="side r t-${ta.key}"><div><div><b>${esc(ta.full)}</b></div><div class="tf">${ta.form}・${PLANS[ta.plan || 'balance'].n}${a === myTeam() ? '・自チーム' : ''}</div></div><span class="tk">${ta.name}</span></div>`;
  }
  renderOverlay(); renderControls(); G.logN = -1; updateHUD();
}

const cardIcons = c => '<i class="cardi Y"></i>'.repeat(c.y) + (c.r ? '<i class="cardi R"></i>' : '');
const pCard = (m, p) => { const c = m && m.cards && m.cards[p.team].find(x => x.p === p); return c ? cardIcons(c) : ''; };
function statsHTML(m, f) {
  if (!m || !f) return '';
  const pt = m.poss[0] + m.poss[1], p0 = pt ? Math.round(m.poss[0] / pt * 100) : 50, fl = m.fouls || [0, 0], cd = m.cards || [[], []];
  const row = (l, a, b) => `<tr><td class="num">${a}</td><th>${l}</th><td class="num">${b}</td></tr>`;
  const sc = t => m.goals.filter(g => g.team === t).map(g => `${esc(g.name)} ${g.min}'`).join('<br>') || '—';
  return `<table class="ftstats"><thead><tr><th>${S.teams[f[0]].name}</th><th></th><th>${S.teams[f[1]].name}</th></tr></thead><tbody>
    ${row('得点', m.score[0], m.score[1])}${row('シュート', m.shots[0], m.shots[1])}${row('枠内', m.ont[0], m.ont[1])}${row('支配率', p0 + '%', (100 - p0) + '%')}
    ${row('ファール', fl[0], fl[1])}<tr><td class="sc">${cd[0].map(x => cardIcons(x) + esc(x.name)).join('<br>') || '—'}</td><th>カード</th><td class="sc">${cd[1].map(x => cardIcons(x) + esc(x.name)).join('<br>') || '—'}</td></tr>
    <tr><td class="sc">${sc(0)}</td><th>得点者</th><td class="sc">${sc(1)}</td></tr></tbody></table>`;
}
function myTeam() { const ex = G.match ? G.match.ex : (G.showResult && G.exResult) ? true : G.kmode === 'ex'; return ex ? G.exMe : S.my; }
// 試合前：絶好調・絶不調の選手を知らせる
function condNews() {
  const f = G.fixture; if (!f) return '';
  const pick = c => f.flatMap(ti => S.teams[ti].players.filter(p => (p.cond || 0) === c).map(p => `${S.teams[ti].name}・${esc(p.name)}`));
  const up = pick(2), dn = pick(-2);
  if (!up.length && !dn.length) return '';
  return `<p class="small">${up.length ? `<span class="cond c2">↑</span>絶好調：${up.join('、')}　` : ''}${dn.length ? `<span class="cond cm2">↓</span>絶不調：${dn.join('、')}` : ''}</p>`;
}
const DIFFS = [['やさしい', -8], ['ふつう', 0], ['むずかしい', 6]];
function setupHTML() {
  const d = S.diff ?? 1, pv = G.preview;
  return `<div class="exrow"><span>難易度</span><div class="seg diffseg" role="group" aria-label="CPUの強さ">${DIFFS.map((x, i) => `<button data-diff="${i}" aria-pressed="${i === d}">${x[0]}</button>`).join('')}</div>
    <span class="wx">${pv && pv.rain ? '天候：雨　ボールが走り、足元が滑る' : '天候：晴れ'}</span></div>${condNews()}`;
}
function modeTabs() {
  return `<div class="seg kmode" role="group" aria-label="試合の種類"><button data-km="league" aria-pressed="${G.kmode === 'league'}">リーグ戦</button><button data-km="ex" aria-pressed="${G.kmode === 'ex'}">親善試合</button></div>`;
}
function exPicker() {
  const row = (lab, key, cur, other) => `<div class="exrow"><span>${lab}</span><div class="seg teamseg">${S.teams.map((t, i) => `<button class="t-${t.key}" data-${key}="${i}" aria-pressed="${i === cur}" ${i === other ? 'disabled' : ''}>${t.name}</button>`).join('')}</div></div>`;
  return `<h3>親善試合　${S.teams[G.exMe].name} 対 ${S.teams[G.exOp].name}</h3>
    ${row('自チーム', 'exme', G.exMe, -1)}${row('相手', 'exop', G.exOp, G.exMe)}
    ${setupHTML()}
    <div class="kbtns"><button class="btn gold" id="kickoffM">操作してキックオフ</button><button class="btn ghost" id="kickoffW">観戦する</button></div>
    <p class="small">好きなチーム同士で1試合。リーグの順位や成長には影響しない。</p>`;
}
function renderOverlay() {
  const o = $('#overlay');
  if (G.match && !G.match.over) { o.hidden = G.running; if (!G.running) o.innerHTML = G.subUI ? subPanel() : pausePanel(); bindOverlay(); return; }
  o.hidden = false;
  if (G.showResult && G.exResult) {
    const r = G.exResult, gs = r.score[0], gc = r.score[1];
    o.innerHTML = `<div class="in"><h3>親善試合　${gs > gc ? '勝利' : gs < gc ? '敗北' : '引き分け'}　${S.teams[r.h].name} ${gs} - ${gc} ${S.teams[r.a].name}</h3>
      ${statsHTML(G.lastMatch, G.lastFixture)}
      <div class="kbtns"><button class="btn gold" id="exAgain">もう一試合</button><button class="btn ghost" id="exBack">戻る</button></div></div>`;
  } else if (G.kmode === 'ex') {
    o.innerHTML = `<div class="in">${modeTabs()}${exPicker()}</div>`;
  } else if (finalPending()) {
    const fn = S.final, mine = fn.h === S.my || fn.a === S.my;
    o.innerHTML = `<div class="in">${modeTabs()}<h3>決勝　${S.teams[fn.h].name} 対 ${S.teams[fn.a].name}</h3>
      <p>全6節を終えて勝点・得失点差が並んだ。優勝は一発勝負の決勝で決める。引き分けならPK戦。</p>
      ${setupHTML()}
      <div class="kbtns">${mine ? '<button class="btn gold" id="kickoffM">操作してキックオフ</button>' : ''}<button class="btn ${mine ? 'ghost' : 'gold'}" id="kickoffW">観戦する</button></div>
      ${mine ? '' : '<p class="small">あなたのチームは決勝に進めなかった。</p>'}</div>`;
  } else if (seasonOver()) {
    const st = standings(), ci = champion(), champ = S.teams[ci], fn = S.final;
    const myPos = fn && (fn.h === S.my || fn.a === S.my) ? 2 : st.findIndex(x => x.i === S.my) + 1;
    o.innerHTML = `<div class="in"><h3>第${S.season}期 優勝 ${champ.name}・${esc(champ.full)}</h3>
      ${fn ? `<p>決勝　${finalText(fn)}</p>${fn.pk ? `<p class="small">PK戦　${S.teams[fn.h].name} ${pkLine(fn.pk.kicks[0])}　${S.teams[fn.a].name} ${pkLine(fn.pk.kicks[1])}</p>` : ''}` : ''}
      ${growSummary()}
      ${(aw => `<p class="small">${aw.scorer ? `得点王　${esc(aw.scorer.name)}（${S.teams[aw.scorer.t].name}・${aw.scorer.g}点）` : ''}${aw.mvp ? `　年間MVP　${esc(aw.mvp.name)}（${S.teams[aw.mvp.t].name}・${aw.mvp.n}回）` : ''}</p>`)(seasonAwards())}
      <p class="small">次の期へ進むと、選手が1つ年をとる。ベテランは衰え、引退した選手の代わりに新人が入る。</p>
      <p>${ci === S.my ? '四国制覇！ あなたのチームが頂点に立った。' : `あなたのチームは${myPos}位。鍛え直して次のシーズンへ。`}</p>
      <p>能力の成長は次の期に引き継がれる。</p>
      <button class="btn gold" id="newSeason">第${S.season + 1}期を始める</button>${modeTabs()}</div>`;
  } else if (S.lastResult && G.showResult) {
    const r = S.lastResult;
    o.innerHTML = `<div class="in"><h3>${resultHeadline(r)}</h3>
      ${statsHTML(G.lastMatch, G.lastFixture)}
      ${growSummary()}
      <p>他会場：${S.teams[r.other.h].name} ${r.other.score[0]} - ${r.other.score[1]} ${S.teams[r.other.a].name}</p>
      <button class="btn gold" id="nextRound">第${S.round + 1}節へ</button></div>`;
  } else {
    const [h, a] = fixtureOf(S.round);
    o.innerHTML = `<div class="in">${modeTabs()}<h3>第${S.round + 1}節　${S.teams[h].name} 対 ${S.teams[a].name}</h3>
      ${rivalNote(h, a)}
      ${S.round === 0 && S.news ? newsHTML(S.news) : ''}
      <p>試合で活躍した選手ほど伸びる。疲れた選手は控えと交代できる（3人まで・「交代」ボタン）。</p>
      ${setupHTML()}
      <div class="kbtns"><button class="btn gold" id="kickoffM">操作してキックオフ</button><button class="btn ghost" id="kickoffW">観戦する</button></div>
      <p class="small">${matchMedia('(pointer: coarse)').matches ? 'スマホは横向き・全画面がおすすめ。左のスティックで移動、右のボタンでパスとシュート。' : '自チームの選手を1人ずつ操作して戦う。キー操作は画面の下にある。'}</p></div>`;
  }
  bindOverlay();
}
function rivalNote(h, a) {
  const me = S.my, op = h === me ? a : h, R0 = S.rival || [];
  const mine = R0[me], theirs = R0[op];
  if (mine && mine.t === op) return `<p style="color:#ffd36a"><b>因縁の一戦</b>　前回 ${mine.score[0]}-${mine.score[1]} で敗れた${S.teams[op].name}への雪辱戦。勝てば全員のメンタルが大きく伸びる。</p>`;
  if (theirs && theirs.t === me) return `<p style="color:#ffd36a"><b>因縁の一戦</b>　${S.teams[op].name}は前回の敗戦の雪辱に燃えている（相手の能力が少し上がる）。</p>`;
  return '';
}
function newsHTML(n) {
  const tn = i => S.teams[i].name;
  const ret = n.retired.map(r => `${esc(r.name)}（${tn(r.t)}・${r.age}歳）`).join('、'), rk0 = n.rookies.map(r => `${esc(r.name)}（${tn(r.t)}・${r.pos}・${esc(r.ep)}）`).join('、');
  return `<p class="small">${ret ? `引退：${ret}` : '引退した選手はいない'}${rk0 ? `<br>新人：${rk0}` : ''}</p>`;
}
function growSummary() {
  const g = S.lastGrow; if (!g || !g.list) return '';
  const kc = g.kc && g.kc.length ? `<p class="small" style="color:#ffe27a">課題カード獲得：${g.kc.map(c => `${c.card}（${esc(c.name)}）`).join('・')}</p>` : '';
  const rated = g.list.filter(x => x.rt).sort((a, b) => b.rt - a.rt), nks = g.list.filter(x => x.nk);
  const rtLine = rated.length ? `<p class="small">評価点：${rated.slice(0, 3).map(x => `${esc(x.name)} <b class="num">${x.rt.toFixed(1)}</b>`).join('　')}　…　${rated.slice(-1).map(x => `${esc(x.name)} <span class="num">${x.rt.toFixed(1)}</span>`).join('')}</p>` : '';
  const nkLine = nks.length ? `<p class="small" style="color:#9fe0ff">ひらめき：${nks.slice(0, 3).map(x => `${esc(x.name)}「${x.nk.why}」→ ${statLabel(x.nk.k)}が課題`).join('　')}</p>` : '';
  const ups = g.list.filter(x => !x.bench && Object.keys(x.out).length).sort((a, b) => sumUp(b.out) - sumUp(a.out)).slice(0, 4);
  const gots = g.list.filter(x => x.got && x.got.length).map(x => `${esc(x.name)}が${x.got.join('・')}を手に入れた`);
  return `${kc}${rtLine}${nkLine}${gots.length ? `<p class="small" style="color:#ffe27a">${gots.join('　')}</p>` : ''}<p class="small">${g.mvp ? `MVP：${esc(g.mvp.name)}（${S.teams[g.mvp.t].name}）　` : ''}成長：${ups.map(x => `${esc(x.name)} ${Object.entries(x.out).map(([k, v]) => `${statLabel(k)}+${v}`).join(' ')}`).join('、') || 'なし'}</p>`;
}
const sumUp = o => Object.values(o).reduce((a, b) => a + b, 0);
function resultHeadline(r) {
  const my = r.h === S.my ? 0 : 1, gs = r.score[my], gc = r.score[1 - my];
  const word = gs > gc ? '勝利' : gs < gc ? '敗北' : '引き分け';
  return `${word}　${S.teams[r.h].name} ${r.score[0]} - ${r.score[1]} ${S.teams[r.a].name}`;
}
function bindOverlay() {
  const k = $('#kickoffM'); if (k) k.onclick = () => startMatch(true);
  const kw = $('#kickoffW'); if (kw) kw.onclick = () => startMatch(false);
  const r = $('#resume'); if (r) r.onclick = () => { G.running = true; renderOverlay(); renderControls(); };
  const oSub = $('#oSub'); if (oSub) oSub.onclick = () => { G.subUI = { out: null }; renderOverlay(); };
  document.querySelectorAll('[data-osign]').forEach(b => b.onclick = () => { giveSign(G.match, mySide(), b.dataset.osign); G.running = true; renderOverlay(); renderControls(); });
  document.querySelectorAll('[data-otac]').forEach(b => b.onclick = () => { G.match.tactic[mySide()] = +b.dataset.otac; renderOverlay(); renderControls(); });
  document.querySelectorAll('[data-ocam]').forEach(b => b.onclick = () => { G.cam = b.dataset.ocam; if (V3on) V3.setCam(G.cam); renderOverlay(); renderControls(); });
  const sdn = $('#subDone'); if (sdn) sdn.onclick = () => { G.subUI = null; G.running = true; renderOverlay(); renderControls(); };
  document.querySelectorAll('[data-sout]').forEach(b => b.onclick = () => { G.subUI.out = G.match.side[mySide()][+b.dataset.sout]; renderOverlay(); });
  document.querySelectorAll('[data-sin]').forEach(b => b.onclick = () => { const m = G.match, sd = mySide(); if (subIn(m, sd, G.subUI.out, m.bench[sd][+b.dataset.sin])) { G.subUI.out = null; } renderOverlay(); renderControls(); });
  const n = $('#nextRound'); if (n) n.onclick = () => { G.showResult = false; G.lastMatch = null; G.preview = null; renderMatchView(); };
  const s = $('#newSeason'); if (s) s.onclick = newSeason;
  const o = $('#overlay');
  o.querySelectorAll('[data-diff]').forEach(b => b.onclick = () => { S.diff = +b.dataset.diff; save(); renderOverlay(); });
  o.querySelectorAll('[data-km]').forEach(b => b.onclick = () => { G.kmode = b.dataset.km; G.preview = null; renderMatchView(); });
  o.querySelectorAll('[data-exme]').forEach(b => b.onclick = () => { G.exMe = +b.dataset.exme; if (G.exOp === G.exMe) G.exOp = (G.exMe + 1) % 4; G.preview = null; renderMatchView(); });
  o.querySelectorAll('[data-exop]').forEach(b => b.onclick = () => { G.exOp = +b.dataset.exop; G.preview = null; renderMatchView(); });
  const ea = $('#exAgain'); if (ea) ea.onclick = () => { G.exResult = null; G.showResult = false; G.lastMatch = null; G.preview = null; G.kmode = 'ex'; renderMatchView(); };
  const eb = $('#exBack'); if (eb) eb.onclick = () => { G.exResult = null; G.showResult = false; G.lastMatch = null; G.preview = null; G.kmode = 'league'; renderMatchView(); };
}

function pausePanel() {
  const m = G.match, my = mySide(), left = MAX_SUBS - m.subs[my];
  return `<div class="in" style="max-width:640px;width:100%"><h3>一時停止中</h3>
    <div class="ctl"><button class="btn gold" id="resume">再開</button><button class="btn ghost" id="oSub" ${left > 0 && m.bench[my].length ? '' : 'disabled'}>交代（残り${left}）</button></div>
    <div class="ctl"><span class="small">指示</span><div class="seg">${Object.entries(SIGNS).map(([k, v]) => `<button data-osign="${k}">${v.replace('！', '')}</button>`).join('')}</div></div>
    <div class="ctl"><span class="small">作戦</span><div class="seg">${[[-1, '守備的'], [0, '普通'], [1, '攻撃的']].map(([v, l]) => `<button data-otac="${v}" aria-pressed="${m.tactic[my] === v}">${l}</button>`).join('')}</div>
      <span class="small">カメラ</span><div class="seg">${[['tv', '中継'], ['near', '寄り'], ['high', '俯瞰']].map(([v, l]) => `<button data-ocam="${v}" aria-pressed="${G.cam === v}">${l}</button>`).join('')}</div></div></div>`;
}
function mySide() { return G.fixture ? (G.fixture[0] === myTeam() ? 0 : 1) : 0; }
function subPanel() {
  const m = G.match, sd = mySide(), left = MAX_SUBS - m.subs[sd], sel = G.subUI.out;
  const on = m.side[sd].map(p => `<button class="${p === sel ? 'on' : ''}" data-sout="${p.i}" ${p.off ? 'disabled' : ''}><b>${esc(p.name)}</b><span class="num">${p.pos}</span><small><i style="width:${Math.round(p.energy)}%"></i></small></button>`).join('');
  const bn = m.bench[sd].map((d, j) => `<button data-sin="${j}" ${sel && left > 0 ? '' : 'disabled'}><b>${esc(d.name)}</b><span class="num">${d.pos}</span><span class="num muted">${overall(d)}</span></button>`).join('') || '<span class="small">控えはもういない</span>';
  return `<div class="in subui"><h3>選手交代　残り${left}人</h3><p class="small">${sel ? `${esc(sel.name)}と替える控えを選ぶ` : '下げる選手を選ぶ（バーは残りの体力）'}</p>
    <div class="sublist">${on}</div><div class="sublist">${bn}</div><button class="btn gold" id="subDone">試合に戻る</button></div>`;
}
function renderControls() {
  const live = G.match && !G.match.over;
  const my = G.match ? (G.fixture[0] === myTeam() ? 0 : 1) : 0;
  const tac = G.match ? G.match.tactic[my] : 0;
  $('#controls').innerHTML = `
    <div class="grp"><span>作戦</span><div class="seg" role="group" aria-label="作戦">
      ${[[-1, '守備的'], [0, '普通'], [1, '攻撃的']].map(([v, l]) => `<button data-tac="${v}" aria-pressed="${tac === v}" ${live ? '' : 'disabled'}>${l}</button>`).join('')}
    </div></div>
    <div class="grp"><span>モード</span><div class="seg" role="group" aria-label="モード">
      <button data-mode="1" aria-pressed="${G.manual}">操作</button><button data-mode="0" aria-pressed="${!G.manual}">観戦</button>
    </div></div>
    <div class="grp"><span>速度</span><div class="seg" role="group" aria-label="再生速度">
      ${[1, 2, 4, 8].map(v => `<button data-sp="${v}" aria-pressed="${G.manual ? v === 1 : G.speed === v}" ${G.manual ? 'disabled' : ''}>×${v}</button>`).join('')}
    </div></div>
    ${V3on ? `<div class="grp"><span>カメラ</span><div class="seg" role="group" aria-label="カメラ">
      ${[['tv', '中継'], ['near', '寄り'], ['high', '俯瞰']].map(([v, l]) => `<button data-cam="${v}" aria-pressed="${G.cam === v}">${l}</button>`).join('')}
    </div><div class="seg" role="group" aria-label="ズーム"><button data-zoom="-1" aria-label="ズームアウト">－</button><button data-zoom="1" aria-label="ズームイン">＋</button></div></div>
    <div class="grp"><span>画質</span><div class="seg" role="group" aria-label="画質">
      <button data-q="1" aria-pressed="${G.q === 1}">高</button><button data-q="0" aria-pressed="${G.q === 0}">軽</button>
    </div></div>` : ''}
    ${live ? `<div class="grp" style="flex-basis:100%"><span>指示</span><div class="seg" role="group" aria-label="試合中の指示">${Object.entries(SIGNS).map(([k, v]) => `<button data-sign="${k}" ${G.match.sign && G.match.sign[my] && G.match.t < G.match.sign[my].until && G.match.sign[my].plan === k ? 'aria-pressed="true"' : ''}>${v.replace('！', '')}</button>`).join('')}</div></div>` : ''}
    <div class="grp"><button class="btn ghost" id="sndBtn">${AU.on ? '音あり' : '音なし'}</button></div>
    <div class="grp">
      <button class="btn ghost" id="pauseBtn" ${live ? '' : 'disabled'}>${G.running ? '一時停止' : '再開'}</button>
      <button class="btn ghost" id="subBtn" ${live && G.match.subs[mySide()] < MAX_SUBS && G.match.bench[mySide()].length ? '' : 'disabled'}>交代${G.match ? `（残り${MAX_SUBS - G.match.subs[mySide()]}）` : ''}</button>
      <button class="btn ghost" id="skipBtn" ${live ? '' : 'disabled'}>結果まで進める</button>
    </div>`;
  $('#controls').querySelectorAll('[data-tac]').forEach(b => b.onclick = () => { if (!G.match) return; G.match.tactic[my] = +b.dataset.tac; renderControls(); });
  $('#controls').querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { G.speed = +b.dataset.sp; renderControls(); });
  $('#controls').querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
    G.manual = b.dataset.mode === '1';
    if (G.match && !G.match.over) G.match.hum = G.manual ? { team: my, p: null, ix: 0, iy: 0 } : null;
    renderControls();
  });
  $('#controls').querySelectorAll('[data-zoom]').forEach(b => b.onclick = () => V3.setZoom(V3.zoom * (b.dataset.zoom === '1' ? 1 / 1.25 : 1.25)));
  $('#controls').querySelectorAll('[data-cam]').forEach(b => b.onclick = () => { G.cam = b.dataset.cam; V3.setCam(G.cam); renderControls(); });
  $('#controls').querySelectorAll('[data-q]').forEach(b => b.onclick = () => { G.q = +b.dataset.q; V3.setQuality(G.q); renderControls(); });
  const sb = $('#sndBtn'); if (sb) sb.onclick = () => { AU.init(); AU.toggle(); renderControls(); };
  const p = $('#pauseBtn'); if (p) p.onclick = () => { G.running = !G.running; renderOverlay(); renderControls(); };
  $('#controls').querySelectorAll('[data-sign]').forEach(b => b.onclick = () => { if (!G.match || G.match.over) return; giveSign(G.match, my, b.dataset.sign); renderControls(); });
  const subB = $('#subBtn'); if (subB) subB.onclick = () => { if (!G.match) return; G.running = false; G.subUI = { out: null }; renderOverlay(); renderControls(); };
  const s = $('#skipBtn'); if (s) s.onclick = () => { if (V3on) V3.skipReplay(); G.match.hum = null; simulateFull(G.match); G.match.fx.length = 0; finishMatch(); };
}

function startMatch(manual) {
  AU.init();
  G.manual = !!manual;
  const ex = G.kmode === 'ex';
  const fin = !ex && finalPending();
  const f = ex ? [G.exMe, G.exOp] : leagueFixture(), me = ex ? G.exMe : S.my;
  G.fixture = f;
  G.match = makeMatch(S.teams[f[0]], S.teams[f[1]]);
  G.match.ex = ex; G.match.final = fin;
  G.match.cpu = [f[0] !== me, f[1] !== me];
  G.match.rain = !!(G.preview && G.preview.rain);
  const bo = DIFFS[S.diff ?? 1][1];   // CPU側の能力補正
  if (!ex && S.rival) f.forEach((ti, sd) => { const o = f[1 - sd], r = S.rival[ti]; if (r && r.t === o && ti !== me) G.match.side[sd].forEach(p => { p.boost = (p.boost || 0) + 2; }); });
  if (!ex && S.rival && f.some((ti, sd) => S.rival[ti] && S.rival[ti].t === f[1 - sd])) G.match.derby = true;
  if (G.manual && bo) G.match.players.forEach(p => { if (G.match.cpu[p.team]) p.boost = (p.boost || 0) + bo; });
  if (G.manual && f.includes(me)) G.match.hum = { team: f[0] === me ? 0 : 1, p: null, ix: 0, iy: 0 };
  G.preview = null; G.running = true; G.showResult = false;
  log(G.match, 'half', -1, `${fin ? '決勝　' : G.match.derby ? '因縁の一戦　' : ''}キックオフ　${S.teams[f[0]].name}対${S.teams[f[1]].name}${G.match.rain ? '　雨の中の一戦' : ''}`);
  renderMatchView();
}

function updateHUD() {
  const m = curMatch(); if (!m) return;
  const f = curFixture();
  const sc = $('#score'); if (sc) sc.textContent = `${m.score[0]} - ${m.score[1]}`;
  const cl = $('#clock'); if (cl) cl.textContent = m.over ? '試合終了' : m.t === 0 ? 'キックオフ前' : `${clockText(m).replace("'", '分')}${m.half === 1 ? '（前半）' : '（後半）'}${m.rain ? '　雨' : ''}`;
  const pt = m.poss[0] + m.poss[1], p0 = pt ? Math.round(m.poss[0] / pt * 100) : 50;
  if (f) {
    const [h, a] = f;
    $('#statsCard').innerHTML = `<h3 class="sec">スタッツ</h3><div class="statsrow">
      <span class="a num">${m.shots[0]}</span><span class="c">シュート</span><span class="b num">${m.shots[1]}</span>
      <span class="a num">${m.ont[0]}</span><span class="c">枠内</span><span class="b num">${m.ont[1]}</span>
      <span class="a num">${p0}%</span><span class="c">支配率</span><span class="b num">${100 - p0}%</span>
      <span class="a t-${S.teams[h].key}" style="color:var(--tc);font-family:var(--f-disp);font-size:18px">${S.teams[h].name}</span><span class="c">得点</span><span class="b t-${S.teams[a].key}" style="color:var(--tc);font-family:var(--f-disp);font-size:18px">${S.teams[a].name}</span>
    </div>
    <div class="small" style="margin-top:8px;display:grid;grid-template-columns:1fr 1fr;gap:4px 10px">
      <div>${m.goals.filter(g => g.team === 0).map(g => `<div><span class="num muted">${g.min}'</span> ${esc(g.name)}</div>`).join('') || '<span class="muted">—</span>'}</div>
      <div style="text-align:right">${m.goals.filter(g => g.team === 1).map(g => `<div>${esc(g.name)} <span class="num muted">${g.min}'</span></div>`).join('') || '<span class="muted">—</span>'}</div>
    </div>
    ${(m.cards || [[], []]).some(L => L.length) ? `<div class="small" style="margin-top:6px;padding-top:6px;border-top:1px dashed var(--line);display:grid;grid-template-columns:1fr 1fr;gap:4px 10px">${[0, 1].map(i => `<div style="${i ? 'text-align:right' : ''}">${(m.cards[i] || []).map(c => `<div>${cardIcons(c)}${esc(c.name)}${c.r ? ' <span class="muted">退場</span>' : ''}</div>`).join('') || '<span class="muted">—</span>'}</div>`).join('')}</div>` : ''}`;
    if (G.logN !== m.events.length) {
      G.logN = m.events.length;
      const items = m.events.slice(-80).reverse().map(e => {
        const key = e.team >= 0 ? S.teams[f[e.team]].key : '';
        return `<li class="${e.type} ${key ? 't-' + key : ''}"><span class="m">${e.type === 'half' || e.type === 'end' ? '' : e.min + "'"}</span><span>${e.team >= 0 ? '<i class="tm"></i>' : ''}${esc(e.text)}</span></li>`;
      }).join('');
      $('#log').innerHTML = items || '<li><span class="m"></span><span class="muted">キックオフを待っている。</span></li>';
    }
  }
}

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
    // 課題：クリア判定と新しいひらめき
    if (d.kadai && d.s[d.kadai.k] >= d.kadai.start + 4) { got.push(`課題クリア（${statLabel(d.kadai.k)}）`); d.kadai = null; bump(d, 'me', out, 1); }
    const nk = null;
    res.push({ name: d.name, pos: d.pos, out, act: a, mvp: p === mvp, got, sub: p.subT !== undefined, duty: dutyOf(d), rt, nk });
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
function finishMatch() {
  const m = G.match, [h, a] = G.fixture;
  G.running = false; IN.shootT = -1;
  if (V3on) V3.banner(null);
  if (m.ex) {   // 親善試合はリーグに記録しない
    G.exResult = { h, a, score: m.score.slice() };
    G.lastMatch = m; G.lastFixture = G.fixture; G.match = null; G.showResult = true;
    renderMatchView(); return;
  }
  if (m.final) {
    const fn = S.final; fn.score = m.score.slice();
    if (fn.score[0] === fn.score[1]) fn.pk = pkShootout(m);
    const s = fn.pk ? fn.pk.score : fn.score; fn.winner = s[0] > s[1] ? h : a;
    { const gr = growBoth(m, h, a); S.lastGrow = { round: 'final', mvp: gr.mvp, list: gr.mine }; }
    if (fn.pk) AU.say(`PK戦の末、${S.teams[fn.winner].name}が優勝！`, true);
    G.lastMatch = m; G.lastFixture = G.fixture; G.match = null; G.showResult = true;
    save(); renderSeason(); renderMatchView(); return;
  }
  recordGame(h, a, m);
  const o = otherFixture(S.round);
  const om = makeMatch(S.teams[o[0]], S.teams[o[1]]); simulateFull(om); recordGame(o[0], o[1], om);
  S.results.push({ round: S.round, games: [{ h, a, score: m.score.slice() }, { h: o[0], a: o[1], score: om.score.slice() }] });
  const gr = growBoth(m, h, a); growBoth(om, o[0], o[1]);
  for (let i = 0; i < 4; i++) if (i !== S.my) cpuMenus(i);
  S.lastGrow = { round: S.round, mvp: gr.mvp, list: gr.mine, kc: (m.kcards || [[], []])[h === S.my ? 0 : 1] };
  S.lastResult = { h, a, score: m.score.slice(), other: { h: o[0], a: o[1], score: om.score.slice() } };
  S.round++;
  G.lastMatch = m; G.lastFixture = G.fixture; G.match = null; G.showResult = true;
  save(); renderSeason(); renderMatchView();
}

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
function newSeason() {
  const keepTeams = S.teams, my = S.my, season = S.season + 1;
  const news = passYear(), hist = S.history;
  S = freshState(); S.teams = keepTeams; S.my = my; S.season = season; S.history = hist; S.news = news; snapBase();
  G.lastMatch = null; G.preview = null; G.showResult = false;
  save(); renderSeason(); renderMatchView();
}

// ---------- 描画 ----------
const cv = $('#pitch'), ctx = cv.getContext('2d');
function draw() { if (!V3on) draw2d(); }
function draw2d() {
  const m = curMatch(); if (!m || $('#v-match').hidden) return;
  const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
  if (!w) return;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const M = 4, sc = w / (PW + 2 * M);
  ctx.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * M * sc, dpr * M * sc);
  ctx.fillStyle = '#245f2e'; ctx.fillRect(-M, -M, PW + 2 * M, PH + 2 * M);
  for (let i = 0; i < 14; i++) { ctx.fillStyle = i % 2 ? '#2a6f35' : '#2e7739'; ctx.fillRect(i * PW / 14, 0, PW / 14 + 0.05, PH); }
  ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = Math.max(0.22, 1.3 / sc);
  ctx.strokeRect(0, 0, PW, PH);
  ctx.beginPath(); ctx.moveTo(PW / 2, 0); ctx.lineTo(PW / 2, PH); ctx.stroke();
  ctx.beginPath(); ctx.arc(PW / 2, PH / 2, 9.15, 0, 6.283); ctx.stroke();
  for (const side of [0, 1]) {
    const x0 = side ? PW : 0, d = side ? -1 : 1;
    ctx.strokeRect(Math.min(x0, x0 + d * 16.5), PH / 2 - 20.16, 16.5, 40.32);
    ctx.strokeRect(Math.min(x0, x0 + d * 5.5), PH / 2 - 9.16, 5.5, 18.32);
    ctx.beginPath(); ctx.arc(x0 + d * 11, PH / 2, 9.15, side ? Math.PI - 0.93 : -0.93, side ? Math.PI + 0.93 : 0.93); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(Math.min(x0, x0 - d * 1.8), GY0, 1.8, GW);
  }
  ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(PW / 2, PH / 2, 0.35, 0, 6.283); ctx.fill();
  const f = curFixture();
  const kitIdx = t => f ? KIT[f[t]] : KIT[t];
  const r = Math.max(1.15, 5.5 / sc), showNames = sc >= 6, b = m.ball;
  ctx.font = `700 ${11 / sc}px "Zen Kaku Gothic New", system-ui, sans-serif`; ctx.textAlign = 'center';
  // 影
  for (const p of m.players) { ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(p.x + 0.3, p.y + 0.5, r, r * 0.6, 0, 0, 6.283); ctx.fill(); }
  for (const p of m.players) {
    const k = kitIdx(p.team);
    ctx.fillStyle = p.role === 'GK' ? (p.team ? '#e2c044' : '#1e1e1e') : k.fill;
    ctx.strokeStyle = b.owner === p ? '#ffd75e' : k.ring; ctx.lineWidth = (b.owner === p ? 2.4 : 1.4) / sc;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.283); ctx.fill(); ctx.stroke();
    if (showNames || b.owner === p) {
      ctx.lineWidth = 3 / sc; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText(p.name, p.x, p.y - r - 3 / sc);
      ctx.fillStyle = '#fff'; ctx.fillText(p.name, p.x, p.y - r - 3 / sc);
    }
  }
  // ボール（浮き球は影とずらして描く）
  let lift = 0; if (b.air > 0 && b.airT) { const q = 1 - b.air / b.airT; lift = Math.sin(q * Math.PI) * Math.min(4, b.airT * 2.2); }
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(b.x + 0.2, b.y + 0.3, 0.6, 0.4, 0, 0, 6.283); ctx.fill();
  const br = Math.max(0.55, 3 / sc) * (1 + lift * 0.08);
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#222'; ctx.lineWidth = 0.8 / sc;
  ctx.beginPath(); ctx.arc(b.x, b.y - lift, br, 0, 6.283); ctx.fill(); ctx.stroke();
}
window.addEventListener('resize', () => draw());

// ---------- 3D表示・操作・音 ----------
let V3on = false;
// 音：合成サウンド（ブラウンノイズの歓声＋どよめき層、コンプレッサー、ファンファーレ、音声実況）
const AU = (function () {
  let ctx = null, master = null, crowdG = null, roarG = null, on = true, voice = null, lastSay = 0;
  function noiseBuf(sec, color) {
    const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let last = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (color === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; } }
    return b;
  }
  function pickVoice() { try { const vs = speechSynthesis.getVoices().filter(v => /^ja/i.test(v.lang)); voice = vs.find(v => /male|男|Otoya|Ichiro|Keita/i.test(v.name)) || vs[0] || null; } catch (e) { voice = null; } }
  const now = () => ctx.currentTime;
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function burst(dur, type, freq, q, peak, t) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(Math.max(0.05, dur), 'white'); const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); s.connect(f); f.connect(g); g.connect(master); env(g, t, 0.002, peak, dur); s.start(t); s.stop(t + dur + 0.05);
  }
  function tone(type, f0, f1, dur, peak, t) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    o.connect(g); g.connect(master); env(g, t, 0.003, peak, dur); o.start(t); o.stop(t + dur + 0.05);
  }
  return {
    get on() { return on; },
    init() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { ctx = new AC(); } catch (e) { return; }
      master = ctx.createGain(); master.gain.value = on ? 0.9 : 0;
      const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
      const base = ctx.createBufferSource(); base.buffer = noiseBuf(5, 'brown'); base.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.6;
      crowdG = ctx.createGain(); crowdG.gain.value = 0.16; base.connect(bp); bp.connect(crowdG); crowdG.connect(master); base.start();
      const wn = ctx.createBufferSource(); wn.buffer = noiseBuf(4, 'white'); wn.loop = true;
      const bp2 = ctx.createBiquadFilter(); bp2.type = 'bandpass'; bp2.frequency.value = 1400; bp2.Q.value = 0.9;
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.35; lg.gain.value = 500; lfo.connect(lg); lg.connect(bp2.frequency); lfo.start();
      roarG = ctx.createGain(); roarG.gain.value = 0; wn.connect(bp2); bp2.connect(roarG); roarG.connect(master); wn.start();
      pickVoice(); if (window.speechSynthesis) speechSynthesis.onvoiceschanged = pickVoice;
    },
    toggle() { on = !on; if (master) master.gain.value = on ? 0.9 : 0; if (!on && window.speechSynthesis) speechSynthesis.cancel(); return on; },
    level(l) { if (crowdG) crowdG.gain.setTargetAtTime(0.13 + l * 0.18, now(), 0.5); },
    roar(level, dur) {
      if (!ctx) return; const t = now(), g = roarG.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0.5 * level, t + 0.25); g.linearRampToValueAtTime(0.02, t + 0.25 + dur);
    },
    // キック：ボールが速いほど大きく・鋭く（p=0〜1）
    kick(p) { if (!ctx) return; const t = now(); tone('sine', 130 + 40 * p, 50, 0.08 + 0.07 * p, 0.1 + 0.62 * p, t); burst(0.03 + 0.02 * p, 'highpass', 1200 + 900 * p, 0.7, 0.03 + 0.22 * p, t); },
    // トラップ：小さめで柔らかい音。速いボールを止めたときだけ少し強く（v=ボールの速さ m/s）
    trap(v) { if (!ctx) return; const t = now(), k = Math.min(1, Math.max(0, (v - 3) / 22)); tone('sine', 105 + 25 * k, 55, 0.06 + 0.04 * k, 0.05 + 0.17 * k, t); if (k > 0.35) burst(0.025, 'lowpass', 700, 0.7, 0.03 + 0.05 * k, t); },
    duck(d) { if (master) master.gain.value = on ? (d ? 0.12 : 0.9) : 0; },
    tap() { if (!ctx) return; const t = now(); tone('sine', 120, 70, 0.05, 0.035, t); },   // ドリブルの小さなタッチ音
    thud(v) { if (!ctx) return; const t = now(); tone('sine', 95, 45, 0.12, 0.15 + 0.35 * v, t); burst(0.06, 'lowpass', 500, 0.7, 0.12 * v + 0.04, t); },
    post() { if (!ctx) return; const t = now(); tone('triangle', 900, 860, 0.5, 0.25, t); tone('sine', 1350, 1300, 0.4, 0.12, t); },
    whistle(k) {
      if (!ctx) return; let t = now();
      const n = k === 'end' ? 3 : k === 'half' ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const dur = i === n - 1 && n > 1 ? 0.75 : 0.3;
        const o = ctx.createOscillator(), l = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain(), f = ctx.createBiquadFilter();
        o.type = 'square'; o.frequency.value = 2650; l.frequency.value = 32; lg.gain.value = 90; l.connect(lg); lg.connect(o.frequency);
        f.type = 'bandpass'; f.frequency.value = 2700; f.Q.value = 3;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.14, t + 0.02); g.gain.setValueAtTime(0.14, t + dur - 0.05); g.gain.linearRampToValueAtTime(0, t + dur);
        o.connect(f); f.connect(g); g.connect(master); o.start(t); l.start(t); o.stop(t + dur); l.stop(t + dur);
        t += dur + 0.12;
      }
    },
    fanfare() {
      if (!ctx) return; let t = now() + 0.1; const seq = [[67, 71, 74], [67, 71, 74], [67, 71, 74], [72, 76, 79]], dur = [0.16, 0.16, 0.16, 0.9];
      seq.forEach((ch, i) => { ch.forEach(n => { const f = 440 * Math.pow(2, (n - 69) / 12), o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.linearRampToValueAtTime(2600, t + 0.08);
        o.connect(lp); lp.connect(g); g.connect(master); env(g, t, 0.02, 0.07, dur[i]); o.start(t); o.stop(t + dur[i] + 0.1); }); t += dur[i] + 0.04; });
    },
    // 実況（ブラウザの音声読み上げ）。important は割り込み、それ以外は話し中なら飛ばす
    say(text, important, rate) {
      if (!on || !window.speechSynthesis || (!important && G.speed >= 4 && !(G.match && G.match.hum))) return;
      try {
        const busy = speechSynthesis.speaking || speechSynthesis.pending || performance.now() - lastSay < 700;
        if (busy && !important) return;
        if (important) speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(yomi(text)); u.lang = 'ja-JP'; if (voice) u.voice = voice; u.rate = rate || 1.3; u.pitch = 1.05; u.volume = 1;
        // 読み始めが遅れたセリフはプレーとずれるので捨てる
        const t0 = performance.now(), lim = important ? 1500 : 650;
        u.onstart = () => { if (performance.now() - t0 > lim && speechSynthesis.speaking) speechSynthesis.cancel(); };
        speechSynthesis.speak(u); lastSay = performance.now();
      } catch (e) {}
    },
  };
})();

// 課題カードの絵（線画）
const BALL = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="#222" stroke-width="2"/><path d="M${x} ${y - r * .45}l${r * .42} ${r * .3}-${r * .16} ${r * .5}h-${r * .52}l-${r * .16}-${r * .5}z" fill="#222"/>`;
const ICON = {
  fig: (x, y, c) => `<circle cx="${x}" cy="${y}" r="4" fill="${c || '#222'}"/><path d="M${x} ${y + 4}v12M${x} ${y + 16}l-5 10M${x} ${y + 16}l5 10M${x} ${y + 8}l-7 5M${x} ${y + 8}l7 5" stroke="${c || '#222'}" stroke-width="3" stroke-linecap="round"/>`,
  arrow: (x1, y1, x2, y2, c) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c || '#c33'}" stroke-width="3" stroke-linecap="round"/><circle cx="${x2}" cy="${y2}" r="3" fill="${c || '#c33'}"/>`,
  goal: `<path d="M14 14h32v18M14 14v18" stroke="#222" stroke-width="3" fill="none"/><path d="M17 17h26M17 23h26M17 29h26M22 14v18M30 14v18M38 14v18" stroke="#aaa" stroke-width="1"/>`,
};
const KCARD_ART_MORE = {
  'パス': `<circle cx="12" cy="44" r="6" fill="#3a76cf"/><circle cx="50" cy="20" r="6" fill="#3a76cf"/><path d="M18 40q14-2 26-16" stroke="#c33" stroke-width="2.5" fill="none" stroke-dasharray="4 3"/>${BALL(30, 33, 5)}`,
  'キック': `<path d="M14 54l10-18 6-6" stroke="#222" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M28 30l8 2" stroke="#222" stroke-width="5" stroke-linecap="round"/>${BALL(46, 22, 7)}<path d="M38 30l-6 4M40 34l-6 5" stroke="#c33" stroke-width="2"/>`,
  'プレースキック': `${BALL(18, 46, 7)}<path d="M8 54h22" stroke="#2e9a4a" stroke-width="3"/><path d="M26 40q12-30 28-24" stroke="#c33" stroke-width="2.5" fill="none" stroke-dasharray="3 3"/><path d="M50 8v14l6-4z" fill="#d6a514"/>`,
  'PK練習': `${ICON.goal}<circle cx="30" cy="48" r="2" fill="#222"/>${BALL(30, 42, 6)}<text x="30" y="58" font-size="7" text-anchor="middle" fill="#c33" font-weight="700">PK</text>`,
  'ダッシュ': `${ICON.fig(38, 14)}<path d="M8 22h14M4 30h16M10 38h12" stroke="#c33" stroke-width="2.5" stroke-linecap="round"/>`,
  'ウェイト': `<path d="M10 30h40" stroke="#222" stroke-width="4"/><rect x="6" y="20" width="8" height="20" rx="2" fill="#555"/><rect x="46" y="20" width="8" height="20" rx="2" fill="#555"/><path d="M22 52l8-16 8 16" stroke="#222" stroke-width="3" fill="none"/>`,
  'ストレッチ': `<circle cx="14" cy="22" r="4" fill="#222"/><path d="M16 26l12 14h20M28 40l-12 10M20 30l26 6" stroke="#222" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M4 54h52" stroke="#2e9a4a" stroke-width="2"/>`,
  'アジリティ': `<path d="M8 50h44M8 40h44M8 30h44" stroke="#d6a514" stroke-width="2"/><path d="M14 52l8-12 8 12 8-12 8 12" stroke="#c33" stroke-width="3" fill="none" stroke-linejoin="round"/>${ICON.fig(30, 4)}`,
  'エアロビクス': `${ICON.fig(30, 10)}<path d="M23 18l-10-8M37 18l10-8" stroke="#222" stroke-width="3" stroke-linecap="round"/><path d="M10 48q10-6 20 0t20 0" stroke="#e07fbf" stroke-width="2.5" fill="none"/>`,
  'マンツーマン': `${ICON.fig(20, 16, '#3a76cf')}${ICON.fig(40, 16, '#c33')}<path d="M26 30h8" stroke="#222" stroke-width="2" stroke-dasharray="2 2"/>`,
  'プレス': `${ICON.fig(30, 22, '#3a76cf')}${ICON.arrow(6, 10, 22, 22)}${ICON.arrow(54, 10, 38, 22)}${ICON.arrow(30, 58, 30, 50)}`,
  'カウンター': `<path d="M8 50q20-40 46-38" stroke="#c33" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M48 8l8 4-8 4z" fill="#c33"/>${BALL(12, 48, 6)}`,
  'ラインコントロール': `<path d="M6 34h48" stroke="#222" stroke-width="2" stroke-dasharray="4 3"/><circle cx="14" cy="34" r="5" fill="#3a76cf"/><circle cx="30" cy="34" r="5" fill="#3a76cf"/><circle cx="46" cy="34" r="5" fill="#3a76cf"/><path d="M30 26v-12" stroke="#c33" stroke-width="3"/><path d="M25 16l5-8 5 8z" fill="#c33"/>`,
  'セットプレー': `${ICON.goal}<circle cx="18" cy="44" r="4" fill="#3a76cf"/><circle cx="28" cy="46" r="4" fill="#3a76cf"/><circle cx="38" cy="44" r="4" fill="#3a76cf"/><path d="M50 56l4-4" stroke="#d6a514" stroke-width="3"/>`,
  'ミニゲーム': `<rect x="6" y="14" width="48" height="34" fill="#3d9b4b" stroke="#222" stroke-width="2"/><path d="M30 14v34" stroke="#fff" stroke-width="1.5"/><circle cx="30" cy="31" r="5" fill="none" stroke="#fff" stroke-width="1.5"/>${BALL(20, 31, 4)}`,
  'ミーティング': `<rect x="8" y="10" width="44" height="26" fill="#fff" stroke="#222" stroke-width="2"/><path d="M14 30l10-12 8 8 12-10" stroke="#c33" stroke-width="2" fill="none"/><circle cx="16" cy="48" r="5" fill="#222"/><circle cx="30" cy="48" r="5" fill="#222"/><circle cx="44" cy="48" r="5" fill="#222"/>`,
  'ミニキャンプ': `<path d="M8 50l22-34 22 34z" fill="#e07f22" stroke="#222" stroke-width="2"/><path d="M30 16v34" stroke="#222" stroke-width="1.5"/><path d="M4 52h52" stroke="#2e9a4a" stroke-width="3"/>`,
  'イメージトレーニング': `<circle cx="22" cy="38" r="10" fill="#e0b090" stroke="#222" stroke-width="2"/><ellipse cx="40" cy="18" rx="16" ry="10" fill="#fff" stroke="#222" stroke-width="2"/>${BALL(40, 18, 5)}<circle cx="30" cy="30" r="2" fill="#222"/>`,
  '座禅': `<circle cx="30" cy="16" r="6" fill="#222"/><path d="M30 22v12M16 46q14-12 28 0M20 34l10 4 10-4" stroke="#222" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M10 52h40" stroke="#9a7a4a" stroke-width="3"/>`,
  '合気道': `<circle cx="20" cy="14" r="4" fill="#222"/><circle cx="42" cy="22" r="4" fill="#3a76cf"/><path d="M20 18v16l-6 12M20 34l8 12M20 24l14 0M42 26q-6 14 6 24" stroke="#222" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M12 34h16" stroke="#fff" stroke-width="5"/><path d="M12 34h16" stroke="#222" stroke-width="1"/>`,
  '温泉': `<path d="M8 40q22 10 44 0v8q-22 10-44 0z" fill="#7fc0e0" stroke="#222" stroke-width="2"/><path d="M20 30q-4-6 0-12t0-12M30 30q-4-6 0-12t0-12M40 30q-4-6 0-12t0-12" stroke="#c33" stroke-width="2" fill="none"/>`,
  'アロマテラピー': `<path d="M22 54h16l-2-22h-12z" fill="#b78ad6" stroke="#222" stroke-width="2"/><path d="M30 32v-6" stroke="#222" stroke-width="2"/><path d="M30 24q-8-8 0-16q8 8 0 16" fill="#ffd23a" stroke="#d6a514"/><path d="M14 18q4-4 0-8M46 18q-4-4 0-8" stroke="#b78ad6" stroke-width="2" fill="none"/>`,
  'カラオケ': `<circle cx="22" cy="16" r="8" fill="#555" stroke="#222" stroke-width="2"/><path d="M27 22l14 22" stroke="#222" stroke-width="4" stroke-linecap="round"/><path d="M42 12v12M42 12l8-3v12" stroke="#c33" stroke-width="2" fill="none"/><circle cx="40" cy="24" r="2.5" fill="#c33"/><circle cx="48" cy="21" r="2.5" fill="#c33"/>`,
  'サイン会': `<rect x="10" y="12" width="30" height="40" fill="#fff" stroke="#222" stroke-width="2"/><path d="M14 40q6-10 10-2t10-6" stroke="#3a76cf" stroke-width="2" fill="none"/><path d="M40 44l14-26" stroke="#222" stroke-width="4" stroke-linecap="round"/><path d="M14 20h22M14 26h16" stroke="#aaa" stroke-width="1.5"/>`,
  '四国カルチョ': `<path d="M30 6l24 12v20q0 12-24 18q-24-6-24-18V18z" fill="#2c5bb0" stroke="#222" stroke-width="2"/><path d="M18 24h10v10H18zM32 24h10v10H32zM18 36h10v8H18zM32 36h10v8H32z" fill="#fff"/><text x="30" y="22" font-size="6" fill="#ffd23a" text-anchor="middle" font-weight="700">四国</text>`,
};
const KCARD_ART = {
  'リフティング': `<path d="M22 56l6-18 4-14M32 24l8 6 10-2" stroke="#222" stroke-width="3" fill="none" stroke-linecap="round"/>${BALL(46, 14, 7)}<path d="M44 26v-2M48 27v-3" stroke="#c33" stroke-width="2"/>`,
  'ドリブル': `${BALL(16, 44, 7)}<path d="M24 40l8-10 8 8 8-12 6 6" stroke="#c33" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M50 26l6 6-8 1z" fill="#c33"/>`,
  'シュート': `<path d="M30 10h28v22M30 10v22" stroke="#222" stroke-width="3" fill="none"/><path d="M33 13h22v16M36 13v16M42 13v16M48 13v16M33 19h22M33 25h22" stroke="#999" stroke-width="1"/>${BALL(14, 48, 7)}<path d="M20 42l14-12M18 36l10-8M24 46l12-9" stroke="#c33" stroke-width="2"/>`,
  'パス＆ゴー': `<circle cx="12" cy="44" r="6" fill="#3a76cf"/><circle cx="50" cy="20" r="6" fill="#3a76cf"/><path d="M18 42q14-2 26-18" stroke="#222" stroke-width="2" fill="none" stroke-dasharray="4 3"/><path d="M14 36q6-22 30-26" stroke="#c33" stroke-width="2.5" fill="none"/><path d="M44 8l4 3-5 2z" fill="#c33"/>${BALL(30, 34, 5)}`,
  'ヘディング': `<circle cx="30" cy="40" r="11" fill="#e0b090" stroke="#222" stroke-width="2"/><path d="M19 37q11-12 22 0" fill="#222"/>${BALL(30, 16, 8)}<path d="M20 22l-4-4M40 22l4-4M30 6V2" stroke="#c33" stroke-width="2"/>`,
  'スライディング': `<path d="M8 50l26-8 14-14" stroke="#222" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="50" cy="24" r="5" fill="#222"/>${BALL(14, 40, 6)}<path d="M4 56h20M10 58h18" stroke="#9a7a4a" stroke-width="2"/>`,
  'ランニング': `<circle cx="36" cy="12" r="5" fill="#222"/><path d="M34 18l-4 16 10 8 2 12M30 34l-12 6M34 22l10 6M34 22l-12 2" stroke="#222" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M6 30h10M4 38h10M8 46h8" stroke="#c33" stroke-width="2"/>`,
  'ビデオ研究': `<rect x="8" y="12" width="44" height="32" rx="3" fill="#2a3346" stroke="#222" stroke-width="2"/><path d="M26 20v16l13-8z" fill="#ffd23a"/><path d="M24 50h12M30 44v6" stroke="#222" stroke-width="3"/>`,
};
const KCARD_COL = { 技: '#b8922e', 体: '#c0453a', 戦: '#2c5bb0', 心: '#73479e' };
const kcardHTML = (card, sub) => `<div class="kc" style="border-color:${KCARD_COL[(KCARDS[card] || {}).c] || '#b8922e'}"><div class="kc-t">${card}</div><svg viewBox="0 0 60 60" width="60" height="60" aria-hidden="true">${KCARD_ART[card] || KCARD_ART_MORE[card] || ''}</svg>${sub ? `<div class="kc-s">${sub}</div>` : ''}</div>`;
// 試合中：課題が生じた瞬間に、攻めていない側の画面下にカードを出す
const KQ = [];
function showKcard(e) {
  KQ.push(e); if (KQ.length > 1) return;
  const next = () => {
    const ev = KQ[0], el = $('#kcard'); if (!ev || !el) { KQ.length = 0; return; }
    const m = G.match, ballRight = m && m.ball.x > PW / 2;   // 画面の右側（x大）で攻めていれば左下に出す
    el.className = 'kcardpop ' + (ballRight ? 'l' : 'r');
    el.innerHTML = `<small>課題カード獲得</small>${kcardHTML(ev.card, `${esc(ev.p.name)}：${KCARDS[ev.card].why}`)}`;
    el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    AU.say(`${ev.p.name}、${KCARDS[ev.card].why}。課題カード、${ev.card}`);
    setTimeout(() => { el.hidden = true; KQ.shift(); if (KQ.length) setTimeout(next, 300); }, 2600);
  };
  next();
}
// ゴール演出のカットイン
function cutIn(p, teamKey, title) {
  const el = $('#cutin'); if (!el) return;
  el.style.setProperty('--tint', V3.KIT[teamKey].css);
  el.innerHTML = `<div class="cb"><span>${esc(p.ep || '')}</span><b>${esc(p.name)}</b></div><div class="cn">${title}</div>`;
  el.hidden = false; el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
  clearTimeout(cutIn.t); cutIn.t = setTimeout(() => { el.hidden = true; }, 2300);
}
function speedLines() { const el = $('#speedfx'); if (!el) return; el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); }
// 中継テロップ（ローワーサード）
function lowerThird(p, teamKey, note) {
  const el = $('#lower3'); if (!el) return;
  const ranks = STAT_KEYS.map(k => `<span><i>${STAT_SHORT[k].slice(0, 1)}</i>${rk(p.s[k])}</span>`).join('');
  el.style.setProperty('--c', V3.KIT[teamKey].css);
  el.innerHTML = `<div class="no">${p.num}</div><div class="bd"><div class="ps">${esc(p.ep || '')}・${p.pos}</div><div class="nm">${esc(p.name)}</div><div class="gr">${ranks}</div>${note ? `<div class="nt">${note}</div>` : ''}</div>`;
  el.hidden = false; clearTimeout(lowerThird.t); lowerThird.t = setTimeout(() => { el.hidden = true; }, 3000);
}

// 実況のバリエーション
const pick = a => a[(Math.random() * a.length) | 0];
const LINES = {
  shot: n => pick([`${n}、シュート！`, `${n}、打った！`, `${n}、狙った！`, `ここで${n}！`, `${n}、思い切って！`]),
  far: n => pick([`${n}、ミドルシュート！`, `${n}、遠目から！`, `${n}、ロングシュート！`]),
  goal: (n, h) => pick(h ? [`${n}、頭で決めたー！`, `ヘディング！ ${n}！ ゴール！`] : [`ゴール！ ${n}！`, `決めたー！ ${n}！`, `${n}、ネットを揺らした！`, `ゴール！ ゴール！ ${n}！`, `入ったー！ ${n}！`]),
  save: n => pick([`${n}、止めた！`, `${n}、ビッグセーブ！`, `${n}、弾き出した！`, `これは${n}の好セーブ！`]),
  miss: () => pick(['惜しい！', 'わずかに外れた！', 'あー、枠の外！', 'ポストの横！']),
  skill: n => pick([`${n}！`, `出た、${n}！`, `${n}で抜いた！`]),
};

const tmName = t => S.teams[curFixture()[t]].name;
const HOOKS = {
  kick: (pw, shot, p) => {
    AU.kick(pw);
    if (shot && p) {
      if (pw > .8 || p.s.k >= 90) speedLines();
      const dG = Math.hypot(goalX(p.team) - p.x, PH / 2 - p.y);
      AU.say(dG > 23 ? LINES.far(p.name) : LINES.shot(p.name));
      AU.roar(.35, 1);
    }
  },
  goal: (e) => {
    const m = G.match, f = curFixture(), key = S.teams[f[e.team]].key, p = e.p;
    if (e.og) {
      AU.roar(.8, 3); AU.say(pick([`オウンゴール！ ${p.name}、痛恨…`, `これはオウンゴール！ ${tmName(e.team)}に1点`]), true);
      cutIn({ name: p.name, ep: S.teams[f[1 - e.team]].name }, key, 'OWN GOAL');
      const show = () => { if (p.s) lowerThird(p, S.teams[f[1 - e.team]].key, `オウンゴール　${m.score[0]} - ${m.score[1]}`); };
      setTimeout(show, 2400); return;
    }
    AU.roar(1, 4); AU.fanfare(); AU.say(LINES.goal(p.name, G.match && G.match.events.length && /ヘディング/.test(G.match.events[G.match.events.length - 1].text)), true, 1.15);
    cutIn(p, key, 'GOAL');
    const n = m.goals.filter(g => g.name === p.name && g.team === e.team).length;
    const show = () => lowerThird(p, key, `この試合 ${n}点目　${m.score[0]} - ${m.score[1]}`);
    setTimeout(show, 2400);   // カットインの直後、祝福の間だけ
  },
  whistle: (k) => {
    AU.whistle(k);
    if (k === 'kick') { const l3 = $('#lower3'); if (l3) { l3.hidden = true; clearTimeout(lowerThird.t); } }   // 再開したら得点者の情報は消す
    const m = G.match;
    if (k === 'kick' && m && (m.t < 1 || (m.half === 2 && m.t - MATCH_T / 2 < 1.5))) { AU.say(m.half === 1 ? 'キックオフ！' : '後半キックオフ！', true); AU.roar(.4, 1.5); }
    if (k === 'half') { V3.banner('HALF TIME', 'info'); AU.say('前半終了！', true); setTimeout(() => { if (!V3.replaying) V3.banner(null); }, 1800); }
    if (k === 'end') { V3.banner('FULL TIME', 'info'); AU.say('試合終了！', true); AU.roar(.8, 3); }
  },
  save: (gk) => { AU.roar(.55, 1.2); if (gk) AU.say(LINES.save(gk.name)); },
  touch: (soft, v) => soft ? AU.tap() : AU.trap(v || 8),
  rkick: (pw) => AU.kick(pw),   // リプレイ中のキック音
  trait: (e) => {
    const n = e.p.name, L = { 神速: [`${n}、速い！`, `${n}、ぶっちぎる！`, `神速の${n}！`], 天空: [`${n}、高い！`, `${n}、空中戦は負けない！`], 鉄人: [`${n}、まだ走れる！`, `${n}、この時間でも衰えない！`],
      剛力: [`${n}、吹き飛ばした！`, `${n}のパワー！`], 軽業: [`${n}、ひらりとかわす！`], 剛脚: [`${n}、強烈！`, `${n}の剛脚！`], 技巧: [`${n}、うまい！`], 冷静: [`${n}、冷静に決めた！`],
      守護神: [`守護神${n}！`, `${n}、止めた！`, `${n}、立ちはだかる！`], 跳躍: [`${n}、競り勝った！`], 強靭: [`${n}、倒れない！`], 俊足: [`${n}、速い！`], 狙撃: [`${n}、遠目から狙った！`], 闘志: [`${n}、激しく行く！`] }[e.name];
    if (L) AU.say(pick(L)); AU.roar(.3, .8);
  },
  net: (v) => AU.thud(Math.min(1, v / 20) * .6),
  ev: (e) => {
    const m = G.match; if (!m) return;
    const tm = t => S.teams[curFixture()[t]].name;
    if (e.t === 'foul') {
      const c = e.card === 'yellow' ? 'イエローカード' : e.card === 'red2' ? '2枚目のイエロー　退場' : e.card ? 'レッドカード　退場' : '';
      V3.banner(`FOUL<small>${esc(e.f.name)}${c ? '　' + c : ''}</small>`, 'info'); setTimeout(() => { if (!V3.replaying) V3.banner(null); }, 1600);
      AU.say(e.card === 'yellow' ? `${e.f.name}、イエローカード` : e.card === 'red2' ? `${e.f.name}、2枚目のイエロー！ 退場！` : e.card ? `レッドカード！ ${e.f.name}、一発退場！` : 'ファール！', !!e.card);
    } else if (e.t === 'advantage') { V3.banner('ADVANTAGE', 'info'); setTimeout(() => { if (!V3.replaying) V3.banner(null); }, 1300); AU.say('アドバンテージ！'); }
    else if (e.t === 'offside') { AU.whistle('kick'); V3.banner(`OFFSIDE<small>${esc(e.p.name)}</small>`, 'info'); setTimeout(() => { if (!V3.replaying) V3.banner(null); }, 1500); AU.say('オフサイド！', true); }
    else if (e.t === 'pkcall') { V3.banner(`PK!<small>${tm(e.team)}にペナルティキック</small>`, 'info'); setTimeout(() => { if (!V3.replaying) V3.banner(null); }, 2200); AU.say('ペナルティキック！', true); AU.roar(.7, 2); }
    else if (e.t === 'kcard') { const f = curFixture(), mine = f && f[e.team] === myTeam(), anyMine = f && f.includes(myTeam()); if (mine || !anyMine) showKcard(e); }
    else if (e.t === 'sign') { V3.banner(`${SIGNS[e.plan]}<small>${tmName(e.team)}・監督の指示</small>`, 'info'); setTimeout(() => { if (!V3.replaying) V3.banner(null); }, 1500); AU.say(`${tmName(e.team)}ベンチから指示、${SIGNS[e.plan].replace('！', '')}`); }
    else if (e.t === 'sub') { V3.banner(`交代<small>${esc(e.o.name)} → ${esc(e.p.name)}</small>`, 'info'); setTimeout(() => { if (!V3.replaying) V3.banner(null); }, 1600); AU.say(`${tmName(e.team)}、選手交代。${e.o.name}に代わって${e.p.name}`); }
    else if (e.t === 'addtime') { V3.banner(`+${e.n}<small>アディショナルタイム</small>`, 'info'); setTimeout(() => { if (!V3.replaying) V3.banner(null); }, 1800); AU.say(`アディショナルタイムは${e.n}分`, true); }
    else if (e.t === 'block') { AU.say('ブロック！'); AU.roar(.4, 1); }
    else if (e.t === 'layoff') { AU.say(pick(['ポストプレー！', 'うまく落とした！', '背負って、落とす！'])); }
    else if (e.t === 'miss') { if (e.close) { AU.roar(.6, 1.3); AU.say(LINES.miss(), true); } }
  },
  skill: (e) => { if (e.ok) { AU.say(LINES.skill(e.name)); AU.roar(.3, .8); } },
  bump: (v) => AU.thud(v),
  post: (e) => { AU.post(); AU.roar(.6, 1.4); AU.say(e.bar ? 'クロスバー！' : 'ポスト！', true); },
};

const IN = { k: {}, jx: 0, jy: 0, dash: false, press: false, shootT: -1 };
const KEYMAP = { KeyU: 'skill', KeyO: 'skill', KeyB: 'skill', KeyJ: 'pass', KeyK: 'shoot', KeyL: 'through', KeyI: 'lob', KeyQ: 'switch', ShiftLeft: 'dash', ShiftRight: 'dash', KeyZ: 'pass', KeyX: 'shoot', KeyC: 'through', KeyV: 'lob' };
const DIRS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
function liveManual() { return !!(G.match && G.running && !G.match.over && G.match.hum && G.tab === 'match'); }
function attacking() { const m = G.match; return !!(m && m.hum && m.hum.p && m.ball.owner === m.hum.p); }
function act(a, down) {
  const m = G.match;
  if (V3on && V3.replaying) { if (down) V3.skipReplay(); return; }
  if (!liveManual()) return;
  if (a === 'dash') { IN.dash = down; return; }
  if (a === 'pass') { if (down) { if (attacking()) humanPass(m, 'short'); else IN.press = true; } else IN.press = false; return; }
  if (a === 'shoot') {
    if (down) { if (attacking()) IN.shootT = 0; else humanSlide(m); }
    else if (IN.shootT >= 0) { humanShoot(m, Math.min(1, IN.shootT / 0.9)); IN.shootT = -1; }
    return;
  }
  if (!down) return;
  if (a === 'skill') humanSkill(m);
  else if (a === 'through') { if (attacking() || (m.ball.pass && m.ball.pass.to === m.hum.p)) humanPass(m, 'through'); else humanTackle(m); }
  else if (a === 'lob') humanPass(m, 'lob');
  else if (a === 'switch') humanSwitch(m);
}
window.addEventListener('keydown', e => {
  if (G.tab !== 'match' || !G.match || e.target.closest && e.target.closest('input,textarea')) return;
  if (e.code === 'KeyP' || (e.code === 'Escape' && !document.fullscreenElement)) { togglePause(); e.preventDefault(); return; }
  if (DIRS[e.code]) { IN.k[e.code] = 1; if (liveManual()) e.preventDefault(); return; }
  if (e.code === 'Space' || e.code === 'Enter') { if (V3on && V3.replaying) { V3.skipReplay(); e.preventDefault(); } return; }
  const a = KEYMAP[e.code]; if (a) { if (!e.repeat) act(a, true); if (liveManual()) e.preventDefault(); }
});
window.addEventListener('keyup', e => {
  if (DIRS[e.code]) { IN.k[e.code] = 0; return; }
  const a = KEYMAP[e.code]; if (a) act(a, false);
});
window.addEventListener('blur', () => { IN.k = {}; IN.dash = false; IN.press = false; });
function applyInput(m) {
  if (!m.hum) return;
  let x = IN.jx, y = IN.jy;
  for (const c in IN.k) if (IN.k[c]) { x += DIRS[c][0]; y += DIRS[c][1]; }
  const L = Math.hypot(x, y); if (L > 1) { x /= L; y /= L; }
  m.hum.ix = x; m.hum.iy = y; m.hum.dash = IN.dash; m.hum.press = IN.press;
  if (IN.shootT >= 0 && !attacking()) IN.shootT = -1;
}
function togglePause() {
  if (!G.match || G.match.over) return;
  G.running = !G.running; renderOverlay(); renderControls();
}
function bindTouch() {
  const joy = $('#joy'), knob = joy.querySelector('i');
  let id = null;
  const mv = e => {
    const r = joy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R0 = r.width / 2;
    let dx = (e.clientX - cx) / R0, dy = (e.clientY - cy) / R0; const L = Math.hypot(dx, dy); if (L > 1) { dx /= L; dy /= L; }
    IN.jx = Math.abs(dx) > 0.12 ? dx : 0; IN.jy = Math.abs(dy) > 0.12 ? dy : 0;
    knob.style.transform = `translate(${dx * R0 * 0.55}px, ${dy * R0 * 0.55}px)`;
  };
  joy.addEventListener('pointerdown', e => { id = e.pointerId; joy.setPointerCapture(id); mv(e); e.preventDefault(); });
  joy.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); });
  const up = e => { if (e.pointerId !== id) return; id = null; IN.jx = IN.jy = 0; knob.style.transform = ''; };
  joy.addEventListener('pointerup', up); joy.addEventListener('pointercancel', up);
  document.querySelectorAll('.tbtns [data-act]').forEach(b => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); act(b.dataset.act, true); });
    const rel = () => { if (!b.classList.contains('on')) return; b.classList.remove('on'); act(b.dataset.act, false); };
    b.addEventListener('pointerup', rel); b.addEventListener('pointercancel', rel);
  });
  $('#stage').addEventListener('pointerdown', e => { if (V3on && V3.replaying && !e.target.closest('.overlay')) V3.skipReplay(); });
}
// 横向きのスマホ（iPhoneなど）は、試合タブを開いている間は自動で全画面にする
const phoneLand = () => matchMedia('(orientation: landscape) and (max-height: 520px) and (pointer: coarse)').matches;
function setFS(on) {
  const st = $('#stage'); if (st.classList.contains('fs') === on) return;
  st.classList.toggle('fs', on); document.body.classList.toggle('fsmode', on);
  $('#fsBtn').textContent = on ? '縮小' : '全画面';
  if (on) scrollTo(0, 0);
  setTimeout(() => V3on && V3.resize(), 60); setTimeout(() => V3on && V3.resize(), 400);
}
function autoFS() {
  if (!phoneLand()) { if ($('#stage').dataset.auto === '1') { $('#stage').dataset.auto = ''; setFS(false); } G.noAutoFS = false; return; }
  const want = G.tab === 'match' && !G.noAutoFS;
  if (want && !$('#stage').classList.contains('fs')) { $('#stage').dataset.auto = '1'; setFS(true); }
  else if (!want && $('#stage').dataset.auto === '1') { $('#stage').dataset.auto = ''; setFS(false); }
}
addEventListener('resize', () => setTimeout(autoFS, 120)); addEventListener('orientationchange', () => setTimeout(autoFS, 300));
function toggleFS() {
  const st = $('#stage'), on = !st.classList.contains('fs');
  if (phoneLand()) { G.noAutoFS = !on; st.dataset.auto = on ? '1' : ''; setFS(on); return; }
  $('#fsBtn').textContent = on ? '縮小' : '全画面';
  st.classList.toggle('fs', on); document.body.classList.toggle('fsmode', on);
  try { if (on && st.requestFullscreen) st.requestFullscreen().catch(() => {}); else if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (e) {}
  setTimeout(() => V3on && V3.resize(), 60);
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && $('#stage').classList.contains('fs')) { $('#stage').classList.remove('fs'); document.body.classList.remove('fsmode'); } setTimeout(() => V3on && V3.resize(), 60); });

let hudKey = '';
function paintHUD(m) {
  const f = curFixture(); if (!f) return;
  const [h, a] = f, th = S.teams[h], ta = S.teams[a];
  const clock = m.over ? 'FT' : m.t === 0 ? '0:00' : clockText(m);
  const cards = (m.cards || [[], []]).map(c => c.map(x => x.name + x.y + x.r).join(',')).join('|');
  const key = `${m.score}|${clock}|${h}|${a}|${cards}`;
  if (key !== hudKey) {
    hudKey = key;
    $('#sb3d').innerHTML = `<span class="tn t-${th.key}">${th.name}</span><span class="sc">${m.score[0]} - ${m.score[1]}</span><span class="tn t-${ta.key}">${ta.name}</span><span class="tm">${clock}</span>${(m.cards || [[], []]).map((c, i) => c.length ? `<span class="cards t-${S.teams[[h, a][i]].key}">${c.map(x => `${cardIcons(x)}${esc(x.name)}`).join('　')}</span>` : '').join('')}`;
  }
  const pi = $('#pinfo'), hp = m.hum && m.hum.p;
  if (hp && G.match === m && !m.over) {
    pi.hidden = false;
    pi.innerHTML = `<span>${typeof condIcon === 'function' ? condIcon(hp) : ''}${pCard(m, hp)}${esc(hp.name)} <small class="num">${hp.pos}・${hp.num}</small></span><span class="sta"><i style="width:${Math.round(hp.energy)}%"></i></span>`;
  } else pi.hidden = true;
  const pg = $('#pgauge');
  if (IN.shootT >= 0) { pg.hidden = false; pg.firstElementChild.style.width = Math.min(100, IN.shootT / 0.9 * 100) + '%'; } else pg.hidden = true;
  const touch = $('#touch'); touch.hidden = !(liveManual() && matchMedia('(pointer: coarse)').matches);
  $('#stage').classList.toggle('tc', !touch.hidden);
  if (touch && !touch.hidden) {
    const att = attacking();
    const lb = { pass: att ? 'パス' : '寄せ', shoot: att ? 'シュート' : 'スライ<br>ディング', through: att ? 'スルー' : 'タックル' };
    touch.querySelector('[data-act="through"]').innerHTML = lb.through;
    touch.querySelector('[data-act="pass"]').innerHTML = lb.pass; touch.querySelector('[data-act="shoot"]').innerHTML = lb.shoot;
  }
  if (G.match === m && G.running && !m.over) {
    const d = Math.min(Math.hypot(m.ball.x, m.ball.y - PH / 2), Math.hypot(PW - m.ball.x, m.ball.y - PH / 2));
    AU.level(Math.max(0, 1 - d / 40));
  }
}
function paint(dt, simDt) {
  const m = curMatch(); if (!m) return;
  if (V3on) {
    const f = curFixture(); if (!f) return;
    V3.setMatch(m, [S.teams[f[0]].key, S.teams[f[1]].key]);
    V3.render(m, dt, simDt, G.match === m ? HOOKS : null, m.hum && m.hum.p);
    paintHUD(m);
  } else { draw2d(); paintHUD(m); }
}

let lastTs = 0, endHold = 0;
// 1フレームの処理でエラーが出ても、次のフレームは必ず回す（試合が固まらないように）
function frame(ts) {
  requestAnimationFrame(frame);
  try { frameBody(ts); } catch (e) { console.error(e); }
}
function frameBody(ts) {
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0); lastTs = ts;
  const m = G.match; let simDt = 0;
  if (m && G.running) {
    if (!m.over) {
      if (!(V3on && V3.replaying)) {
        applyInput(m);
        if (IN.shootT >= 0) { IN.shootT += dt; if (IN.shootT > 1.15) { humanShoot(m, 1); IN.shootT = -1; } }
        let t = dt * (m.hum || m.pause > 0 ? 1 : G.speed); simDt = t;
        while (t > 1e-6 && !m.over) { const h = Math.min(1 / 60, t); step(m, h); t -= h; }
        if (!V3on) m.fx.length = 0;
      }
      updateHUD();
      if (m.over) endHold = V3on ? 2.2 : 0.01;
    } else { endHold -= dt; if (endHold <= 0) finishMatch(); }
  }
  if (G.tab === 'match') paint(dt, simDt);
}

// ---------- 順位表 ----------
function renderTable() {
  const st = standings();
  const rows = st.map((r, n) => `<tr class="${r.i === S.my ? 'mine' : ''}"><td class="num">${n + 1}</td><td class="l">${tName(r.i)}</td>
    <td class="num">${r.pl}</td><td class="num">${r.w}</td><td class="num">${r.d}</td><td class="num">${r.l}</td>
    <td class="num">${r.gf}</td><td class="num">${r.ga}</td><td class="num">${r.gd > 0 ? '+' : ''}${r.gd}</td><td class="num"><b>${r.pts}</b></td></tr>`).join('');
  const sc = Object.values(S.scorers).sort((a, b) => b.g - a.g).slice(0, 10);
  const scRows = sc.length ? sc.map((x, n) => `<tr><td class="num">${n + 1}</td><td class="l"><b>${esc(x.name)}</b></td><td class="l">${tName(x.t, { short: true })}</td><td class="num"><b>${x.g}</b></td></tr>`).join('')
    : `<tr><td colspan="4" class="muted">まだ得点はない。第1節の結果を待とう。</td></tr>`;
  const fixtures = ROUNDS.map((rd, ri) => {
    const res = S.results.find(x => x.round === ri);
    return `<div class="small muted" style="margin-top:${ri ? 6 : 0}px">第${ri + 1}節</div>` + rd.map(([h, a], gi) => {
      const g = res && res.games.find(x => x.h === h && x.a === a);
      return `<div class="row"><span class="small muted">${h === S.my || a === S.my ? '自チーム' : '他会場'}</span><span class="r">${tName(h, { short: true })}</span><span class="s">${g ? g.score.join(' - ') : 'vs'}</span><span>${tName(a, { short: true })}</span></div>`;
    }).join('');
  }).join('') + (finalState() ? `<div class="small muted" style="margin-top:6px">決勝</div><div class="row"><span class="small muted">決勝</span><span class="r">${tName(S.final.h, { short: true })}</span><span class="s">${S.final.score ? S.final.score.join(' - ') + (S.final.pk ? ` (PK ${S.final.pk.score.join('-')})` : '') : 'vs'}</span><span>${tName(S.final.a, { short: true })}</span></div>` : '');
  $('#v-table').innerHTML = `<div class="grid2">
    <div class="stack">
      <div><h3 class="sec">順位表　第${S.season}期</h3><div class="tablewrap"><table>
        <thead><tr><th>順</th><th class="l">チーム</th><th>試</th><th>勝</th><th>分</th><th>敗</th><th>得</th><th>失</th><th>差</th><th>点</th></tr></thead><tbody>${rows}</tbody></table></div>
        <p class="small muted" style="margin:6px 0 0">総当たり2回ずつ・全6節。勝ち3点・引き分け1点。勝点が並んだら得失点差。首位が勝点・得失点差とも並んだら上位2チームで決勝（引き分けならPK戦）。</p></div>
      <div><h3 class="sec">得点ランキング</h3><div class="tablewrap"><table>
        <thead><tr><th>順</th><th class="l">選手</th><th class="l">チーム</th><th>点</th></tr></thead><tbody>${scRows}</tbody></table></div></div>
    </div>
    <div class="stack"><div><h3 class="sec">日程と結果</h3><div class="fix">${fixtures}</div></div>
    ${(S.history || []).length ? `<div><h3 class="sec">歴代の記録</h3><div class="tablewrap"><table><thead><tr><th>期</th><th class="l">優勝</th><th class="l">得点王</th><th class="l">年間MVP</th></tr></thead><tbody>
      ${S.history.slice().reverse().map(h => `<tr><td class="num">${h.season}</td><td class="l">${tName(h.champ, { short: true })}</td><td class="l">${h.scorer ? `${esc(h.scorer.name)} <span class="num">${h.scorer.g}</span>` : '-'}</td><td class="l">${h.mvp ? esc(h.mvp.name) : '-'}</td></tr>`).join('')}
    </tbody></table></div></div>` : ''}</div>
  </div>`;
}

// ---------- スペシャルメニュー（課題カードを組み合わせて特訓。疲労なし）----------
// 今のカードでできるメニュー（一番上）
function spAvail() {
  const own = (S.kcards || [])[S.my] || {}, avail = SP_MENUS.filter(([n, cs]) => canUse(own, cs));
  return `<div class="card"><h3 class="sec">今のカードでできるメニュー　<small class="muted">押すとカードがそろう</small></h3>${avail.length ? `<div class="spavail">${avail.map(([n, cs, g]) => `<button class="spq" data-spm="${n}"><b>${n}</b><small>${cs.join('＋')}　${STAT_KEYS.map((k, i) => g[i] ? `${STAT_SHORT[k]}${g[i] > 0 ? '+' : ''}${g[i]}` : '').filter(Boolean).join(' ')}</small></button>`).join('')}</div>` : '<p class="small muted">まだない。試合で課題カードを集めると、ここに作れるメニューが出る。</p>'}</div>`;
}
function spPanel() {
  const t = S.teams[S.my], own = (S.kcards || [])[S.my] || {}, sel = G.smSel || [], who = allOf(t).find(d => d.name === G.smP) || t.players[0];
  const mn = sel.length >= 2 ? SP_BY[spKey(sel)] : null, gkBad = mn && SP_GK.includes(mn.n) && who.pos !== 'GK';
  const left = { ...own }; sel.forEach(c => left[c]--);
  const chips = Object.entries(own).sort().map(([c, n]) => `<button class="spc" data-spc="${c}" ${left[c] > 0 && sel.length < 3 ? '' : 'disabled'} style="--kc:${KCARD_COL[KCARDS[c].c]}">${c}<span class="num">${left[c]}</span></button>`).join('') || '<span class="small muted">カードがない</span>';
  const fmt = g => STAT_KEYS.map((k, i) => g[i] ? `${STAT_NAME[k]}<b class="${g[i] > 0 ? 'gain' : 'neg'}">${g[i] > 0 ? '+' : ''}${(g[i] * SP_SCALE * (g[i] > 0 ? spEff(who) : 1)).toFixed(1)}</b>` : '').filter(Boolean).join(' ');
  const avail = SP_MENUS.filter(([n, cs]) => canUse(own, cs));
  const q = (G.smQ || '').trim();
  const list = SP_MENUS.filter(([n, cs]) => !q || n.includes(q) || cs.some(c => c.includes(q))).map(([n, cs, g]) => { const ok = canUse(own, cs); return `<tr class="${ok ? 'ok' : ''}" data-spm="${n}"><td class="l"><b>${n}</b>${SP_GK.includes(n) ? ' <small class="muted">GKのみ</small>' : ''}</td><td class="l small">${cs.join('＋')}</td>${g.map(v => `<td class="num ${v < 0 ? 'neg' : ''}">${v || ''}</td>`).join('')}<td class="num">${g.reduce((a, b) => a + b, 0)}</td></tr>`; }).join('');
  return `<div class="card sp"><h3 class="sec">スペシャルメニュー　<small class="muted">課題カードを2〜3枚組み合わせて特訓する。疲労はない</small></h3>
    <p class="small muted" style="margin:6px 0 4px">特訓する選手をタップして選ぶ${mn ? `（「${mn.n}」で伸びる量を右の列に表示）` : ''}</p>
    <div class="tablewrap"><table class="sppl"><thead><tr><th>位置</th><th class="l">選手</th><th>年齢</th><th>伸び<br>しろ</th>${STAT_KEYS.map(k => `<th>${STAT_SHORT[k]}</th>`).join('')}<th>総合</th>${mn ? '<th class="l">伸びる量</th>' : '<th>効率</th>'}</tr></thead><tbody>
      ${allOf(t).map((d, i) => { const gk = mn && SP_GK.includes(mn.n) && d.pos !== 'GK', f = spEff(d);
        const gain = mn ? (gk ? '<span class="muted">GKのみ</span>' : STAT_KEYS.map((k, j) => mn.g[j] ? `<span class="${mn.g[j] > 0 ? 'gain' : 'neg'}">${STAT_SHORT[k]}${mn.g[j] > 0 ? '+' : ''}${(mn.g[j] * SP_SCALE * (mn.g[j] > 0 ? f : 1)).toFixed(1)}</span>` : '').filter(Boolean).join(' ')) : `×${f.toFixed(2)}`;
        return `<tr data-spp="${esc(d.name)}" class="${d === who ? 'sel' : ''}${i >= 11 ? ' sub' : ''}"><td class="pos">${i >= 11 ? '控' : d.pos}</td><td class="l"><b>${esc(d.name)}</b></td><td class="num">${d.age}</td><td>${rk2(potRank(d)[0])}</td>${STAT_KEYS.map(k => `<td class="num">${d.s[k]}</td>`).join('')}<td class="num"><b>${overall(d)}</b></td><td class="${mn ? 'l small' : 'num'}">${gain}</td></tr>`; }).join('')}
    </tbody></table></div>
    <p class="small" style="margin:8px 0 0"><b>${esc(who.name)}</b>　${esc(who.pos)}・${who.age}歳・伸びしろ ${potRank(who)[0]}（${potRank(who)[1]}）・伸び効率 ×${spEff(who).toFixed(2)}</p>
    ${spStats(who, mn && !gkBad ? mn : null)}
    <div class="spcs">${chips}</div>
    <div class="spsel">${sel.length ? sel.map((c, i) => `<button class="spx" data-spx="${i}">${kcardHTML(c)}</button>`).join('<b class="plus">＋</b>') : '<span class="small muted">カードを選ぶ（2枚か3枚）</span>'}</div>
    <div class="spres">${mn ? `<b class="spn">${mn.n}</b>　${fmt(mn.g)} ${gkBad ? '<span class="neg small">GKのみのメニュー</span>' : `<button class="btn gold" id="smGo">${esc(who.name)}が特訓する</button>`}` : sel.length >= 2 ? '<span class="small muted">この組み合わせではメニューにならない</span>' : ''}${G.smLast ? `<div class="small" style="margin-top:6px">${G.smLast}</div>` : ''}</div>
    <details ${G.smOpen ? 'open' : ''} id="smList"><summary class="small">全メニュー一覧（${SP_MENUS.length}種類・どの組み合わせで何が出るか）</summary>
      <input id="smQ" placeholder="メニュー名・カード名で検索" value="${esc(q)}" style="margin:6px 0;padding:4px 8px;width:min(320px,100%)">
      <div class="tablewrap" style="max-height:420px;overflow:auto"><table class="sptab"><thead><tr><th class="l">メニュー</th><th class="l">カード</th>${STAT_KEYS.map(k => `<th>${STAT_SHORT[k]}</th>`).join('')}<th>計</th></tr></thead><tbody>${list}</tbody></table></div>
      <p class="small muted" style="margin:4px 0 0">数値はカルチョビットの値。このゲームでは1/10にして、年齢と伸びしろの効率を掛けて伸びる（端数は次の特訓に持ち越し）。テクニックとキックは、メニューに合った内訳が伸びる。</p></details>
  </div>`;
}
// 選んだ選手の能力（選んだメニューで伸びる分を薄く重ねる）
function spStats(d, mn) {
  const f = spEff(d), add = {};
  if (mn) STAT_KEYS.forEach((k, i) => { if (mn.g[i]) add[k] = mn.g[i] * SP_SCALE * (mn.g[i] > 0 ? f : 1); });
  const row = (k, sub) => { const v = d.s[k], a = sub ? 0 : (add[k] || 0);
    return `<span class="lb${sub ? ' sub' : ''}">${statLabel(k)}</span><span class="bar${sub ? ' sub' : ''}"><i style="width:${v}%"></i>${a > 0 ? `<i class="add" style="left:${v}%;width:${Math.min(a, 100 - v)}%"></i>` : ''}</span><span class="num${sub ? ' sub' : ''}">${v}${a ? `<small class="${a > 0 ? 'gain' : 'neg'}"> ${a > 0 ? '+' : ''}${a.toFixed(1)}</small>` : ''}</span>${rk(v)}`; };
  return `<div class="spst t-${S.teams[S.my].key}"><div class="bars">${STAT_KEYS.map(k => row(k) + (SUBS[k] || []).map(s => row(s, true)).join('')).join('')}</div>
    <div class="small muted">総合 <b class="num">${overall(d)}</b> ${rk(overall(d))}・${esc(d.pos)}の適性 ${posFit(d).mark}・特性 ${traitsOf(d).join('・')}${d.frac && Object.values(d.frac).some(x => Math.abs(x) >= 0.05) ? `・貯まっている端数 ${Object.entries(d.frac).filter(([k, x]) => Math.abs(x) >= 0.05).map(([k, x]) => `${STAT_SHORT[k]}${x > 0 ? '+' : ''}${x.toFixed(1)}`).join(' ')}` : ''}</div></div>`;
}
function bindSp() {
  const v = $('#v-train'), t = S.teams[S.my];
  v.querySelectorAll('[data-spp]').forEach(r => r.onclick = () => { G.smP = r.dataset.spp; G.smLast = null; const y = scrollY, tw = r.closest('.tablewrap'), ty = tw ? tw.scrollTop : 0; renderTrain(); scrollTo(0, y); const tw2 = $('#v-train .sppl') && $('#v-train .sppl').closest('.tablewrap'); if (tw2) tw2.scrollTop = ty; });
  v.querySelectorAll('[data-spc]').forEach(b => b.onclick = () => { G.smSel = [...(G.smSel || []), b.dataset.spc].slice(0, 3); G.smLast = null; renderTrain(); });
  v.querySelectorAll('[data-spx]').forEach(b => b.onclick = () => { G.smSel = (G.smSel || []).filter((_, i) => i !== +b.dataset.spx); renderTrain(); });
  v.querySelectorAll('[data-spm]').forEach(b => b.onclick = () => { const m = SP_MENUS.find(x => x[0] === b.dataset.spm); if (m && canUse((S.kcards || [])[S.my] || {}, m[1])) { G.smSel = m[1].slice(); G.smLast = null; renderTrain(); } });
  const q = $('#smQ'); if (q) q.oninput = () => { G.smQ = q.value; G.smOpen = true; const pos = q.selectionStart; renderTrain(); const q2 = $('#smQ'); if (q2) { q2.focus(); q2.setSelectionRange(pos, pos); } };
  const dl = $('#smList'); if (dl) dl.ontoggle = () => { G.smOpen = dl.open; };
  const go = $('#smGo'); if (go) go.onclick = () => {
    const own = S.kcards[S.my], sel = G.smSel || [], mn = SP_BY[spKey(sel)], who = allOf(t).find(d => d.name === G.smP) || t.players[0];
    if (!mn || !canUse(own, sel) || G.match) return;
    const out = applyMenu(who, mn);
    for (const c of sel) { own[c]--; if (!own[c]) delete own[c]; }
    G.smLast = `${esc(who.name)}が「${mn.n}」を特訓した：${Object.entries(out).map(([k, v]) => `${statLabel(k)}${v > 0 ? '+' : ''}${v}`).join(' ') || '（端数が貯まった。次の特訓で伸びる）'}`;
    G.smSel = []; save(); renderTrain();
  };
}
// ---------- 成長 ----------
function renderTrain() {
  const t = S.teams[S.my], base = S.base || {};
  const rows = allOf(t).map((p, i) => {
    const b = base[p.name] || p.s, o0 = overall({ pos: p.pos, s: b }), o1 = overall(p), d = o1 - o0;
    const cells = STAT_KEYS.map(k => { const dk = p.s[k] - (b[k] ?? p.s[k]); return `<td class="num">${p.s[k]}${dk > 0 ? `<small class="gain"> +${dk}</small>` : ''}</td>`; }).join('');
    return `<tr class="${i >= 11 ? 'sub' : ''}"><td class="pos">${i >= 11 ? '控' : p.pos}</td><td class="l"><b>${esc(p.name)}</b></td>${cells}<td class="num">${o0}→<b>${o1}</b> ${rk(o1)}</td><td class="num gain">${d > 0 ? '+' + d : ''}</td></tr>`;
  }).join('');
  const g = S.lastGrow;
  const last = g && g.list ? g.list.filter(x => Object.keys(x.out).length || (x.got && x.got.length) || x.nk).sort((a, b) => sumUp(b.out) - sumUp(a.out)).map(x => {
    const acts = Object.entries(x.act || {}).filter(([k, v]) => ACT_NAME[k] && v && (k !== 'ps' || v >= 10)).map(([k, v]) => `${ACT_NAME[k]}${v}`).join('・');
    return `<tr><td class="pos">${x.bench ? '控' : x.pos}</td><td class="l"><b>${esc(x.name)}</b> <span class="small muted">${x.duty ? DUTIES[x.duty].n : ''}</span>${x.mvp ? ' <span class="trait" style="--tcol:#d6a514">MVP</span>' : ''}</td><td class="num">${x.rt ? x.rt.toFixed(1) : ''}</td><td class="l small">${acts || (x.bench ? '自主トレ' : x.sub ? '途中出場' : '出場')}</td><td class="l">${Object.entries(x.out).map(([k, v]) => `${statLabel(k)}<span class="gain">+${v}</span>`).join(' ')}${(x.got || []).map(s => ` <span class="chip">${esc(s)}</span>`).join('')}${x.nk ? ` <span class="chip" style="color:#2b7fb8;border-color:#2b7fb8">ひらめき：${statLabel(x.nk.k)}</span>` : ''}</td></tr>`;
  }).join('') : '';
  $('#v-train').innerHTML = `
    ${S.news ? `<div class="card"><h3 class="sec">第${S.news.season}期のニュース</h3>${newsHTML(S.news)}</div>` : ''}
    ${spAvail()}
    ${spPanel()}
    <div><h3 class="sec">課題カード　<small class="muted">チームで共有。誰が獲得したカードでも誰にでも使える</small></h3>${(cs => cs.length ? `<div class="kcards">${cs.map(([c, n]) => `<div style="position:relative">${kcardHTML(c, KCARDS[c].why)}<span class="n">${n}</span></div>`).join('')}</div>` : '<p class="small muted">まだない。試合でミスが重なると、その瞬間に課題カードがひらめく。</p>')(Object.entries((S.kcards || [])[S.my] || {}))}</div>
    <p class="intro">練習はない。選手は試合で育つ。試合でミスが重なると、その瞬間に「課題カード」がひらめいてチームのものになる。ハーフタイムや試合終了でも、試合の流れや結果に応じたカードが手に入る。カードを組み合わせたスペシャルメニューで選手を伸ばせる（疲労なし）。出場したポジションには慣れていき（ポジション経験）、不慣れな所では力が少し落ちる。スタメン画面で選手ごとの「役割」とチームの「戦術」を決めると、試合での動き方が変わり、その役割で使う能力が伸びやすくなる（例：ポストプレー → フィジカル・テクニック）。ゴールでキック、アシストやパスでテクニック、ボール奪取でフィジカル、空中戦やセーブでジャンプ、よく走ればスタミナとスピードが伸びる。能力が低いほど伸びやすく、MVPはさらに伸びる。控えも少しずつ自主トレで伸びるが、途中出場させるほうがずっと伸びる。若いほど・伸びしろが大きいほど伸びやすい。通算の実績で特性や称号を手に入れる。他のチームも同じ仕組みで育つ。</p>
    ${last ? `<div><h3 class="sec">前の試合で伸びた選手${g.mvp ? `　<small class="muted">MVP ${esc(g.mvp.name)}</small>` : ''}</h3><div class="tablewrap"><table>
      <thead><tr><th>位置</th><th class="l">選手</th><th>評価</th><th class="l">活躍</th><th class="l">伸び</th></tr></thead><tbody>${last}</tbody></table></div></div>` : ''}
    <div><h3 class="sec">第${S.season}期の成長　${esc(t.full)}</h3><div class="tablewrap"><table>
      <thead><tr><th>位置</th><th class="l">選手</th>${STAT_KEYS.map(k => `<th>${STAT_SHORT[k]}</th>`).join('')}<th>総合（期首→今）</th><th>伸び</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  bindSp();
}

// ---------- 起動 ----------
function start(data) {
  S = fixNums((data && data.S && migrate(data.S)) || load() || freshState());
  if (!S.base) snapBase();
  S.teams.forEach(t => { if (!t.plan) t.plan = PLAN_DEF[t.key] || 'balance'; });
  (S.kcards || []).forEach(o => { if (o && o['パス＆ゴー']) { o['パス'] = (o['パス'] || 0) + o['パス＆ゴー']; delete o['パス＆ゴー']; } });
  S.teams.forEach(t => allOf(t).forEach(d => { if (d.yomi) YOMI[d.name] = d.yomi; })); refreshYomi();
  G.view = S.my;
  try { V3on = !!(V3 && V3.init($('#stage'))); } catch (e) { V3on = false; }
  if (V3on) { cv.hidden = true; if (matchMedia('(max-width: 700px)').matches) { G.q = 0; V3.setQuality(0); } }
  else $('#stage').querySelector('.radar').hidden = true;
  bindTouch(); $('#fsBtn').onclick = toggleFS;
  $('#stbar').querySelectorAll('[data-st]').forEach(b => b.onclick = e => { e.stopPropagation();
    const k = b.dataset.st;
    if (k === 'cam') { const order = ['tv', 'near', 'high']; G.cam = order[(order.indexOf(G.cam || 'tv') + 1) % 3]; if (V3on) V3.setCam(G.cam); renderControls(); }
    else if (k === 'in' && V3on) V3.setZoom(V3.zoom / 1.25);
    else if (k === 'out' && V3on) V3.setZoom(V3.zoom * 1.25);
    else if (k === 'pause' && G.match && !G.match.over) { G.running = !G.running; G.subUI = null; renderOverlay(); renderControls(); }
  });
  setTimeout(autoFS, 200);
  renderSeason(); setTab('lineup');
  requestAnimationFrame(frame);
}
window.claude?.hot?.snapshot?.(() => ({ S }));
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});

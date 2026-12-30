// ===== 試合を、少し先まで書きとめる =====
/* 試合の計算（engine.js）を1/60秒ずつ進め、選手・ボール・審判の場所と動き、できごとを時間の帯（TL）に書く。
   画面はこの帯を後から追いかけて見せるだけなので、カメラは「これから起きる場所」に先回りできる */
const REC = (function () {
  const N = 25, REF = 22, DT = TL.DT, LEAD = 3.4, TAIL = 9, PRE = 6.2, cl = TL.cl;
  function make(m, pre) {
    const S = { m, pre: pre == null ? PRE : pre, stop: null, want: [], log: [], todo: [], run: null, same: true, tl: TL.make(N), ev: [], hud: [], slot: m.players.map(p => [{ T: 0, p }]), score: [{ T: 0, s: [0, 0] }], cards: [], flags: [], done: false, endT: null, n: N,
      bod: Array.from({ length: N }, () => ({ x: 0, y: 0, face: null, look: null, look2: null, en: 1 })),
      ref: { x: 52.5, y: 43, vx: 0, vy: 0, sd: 1, go: null }, lin: [{ x: 80, y: -1.15, vx: 0 }, { x: 25, y: 69.15, vx: 0 }], bl: { x: 0, y: 0, z: 0, g0: 0, g1: 0 } };
    S.slot.push([{ T: 0, p: { name: '主審', ref: 1 } }], [{ T: 0, p: { name: '副審A', ref: 2 } }], [{ T: 0, p: { name: '副審B', ref: 2 } }]);
    m.subQ = m.subQ || []; drain(S); snap(S); if (S.pre > 0) warm(S); return S;
  }
  // 笛を待つあいだ：とぶ・手をたたく・腰に手・肩をほぐす
  function warm(S) {
    S.m.players.forEach((p, i) => { const h = nameHash(p.name); let t = .2 + (h % 9) * .12, k = h >> 4; while (t < S.pre - .8) { const q = k % 5, ty = q < 2 ? 'hop' : q === 2 ? 'clap' : q === 3 ? 'hips' : 'fist'; const d = ty === 'hop' ? .52 : ty === 'clap' ? 1.1 : ty === 'hips' ? 1.8 : .72; const n = ty === 'hop' ? 2 + k % 2 : 1; for (let j = 0; j < n && t < S.pre - .8; j++) { gest(S, i, ty, t, d, { h: .2 }); t += d + .06; } t += .5 + (k % 7) * .16; k = (k * 13 + 7) & 1023; } });
  }
  // engine の「この動きをした」を、帯の時刻に直して置く
  function take(S, a) {
    const m = S.m, i = m.players.indexOf(a.p); if (i < 0) return; const T = m.T;
    if (a.k === 'kick' || a.k === 'touch' || a.k === 'head' || a.k === 'toss') a.t = a.t0 = Math.max(0, T - DT + a.dt);
    else if (a.k === 'trap' || a.k === 'tackle' || a.k === 'acro') a.t = a.t0 = T + a.dt;
    else if (a.k === 'dive') { a.t0 = T + a.dt; a.t = T + a.dtc; }
    else if (a.k === 'hold') a.t0 = T + a.dt;
    else { a.t0 = T + a.dt; a.t1 = a.t0 + a.dur; }
    if (a.jdt != null) a.jt = T + a.jdt;
    TL.act(S.tl, i, a);
  }
  const gest = (S, i, ty, dt, dur, o) => { const t0 = S.m.T + dt; TL.act(S.tl, i, Object.assign({ k: 'gest', ty, t0, t1: t0 + dur, dur, s: 1 }, o)); };
  function drain(S) {
    const m = S.m;
    for (const a of m.mv) take(S, a); m.mv.length = 0;
    for (const f of m.fx) { const b = m.ball; f.T = m.T; f.bx = b.x; f.by = b.y; f.bz = b.z || 0; f.i = m.players.indexOf(f.p || f.gk || f.f || f.o); if (f.d && f.d.name) f.j = m.players.indexOf(f.d); else if (f.o && f.p) f.j = m.players.indexOf(f.o); S.ev.push(f); judge(S, f); if (f.t === 'goal') S.score.push({ T: m.T, s: m.score.slice() }); } m.fx.length = 0;
  }
  /* ---------- 審判 ---------- */
  function judge(S, f) {
    const m = S.m, R = S.ref;
    if (f.t === 'foul') { gest(S, REF, 'whistle', .1, 1.7, { up: 0 }); R.go = { x: f.v.x, y: f.v.y, t: 4.5, d: 3.2 }; if (f.card) { const t0 = m.T + 1.9; S.cards.push({ t0, t1: t0 + 1.7, col: f.card === 'yellow' ? 'y' : 'r', f: f.f, two: f.card === 'red2' }); gest(S, REF, 'card', 1.9, 1.7); R.go = { x: f.f.x, y: f.f.y, t: 4.5, d: 2.3, p: f.f }; if (m.restart) m.restart.t -= 1.6; } }
    else if (f.t === 'advantage') gest(S, REF, 'adv', .1, 1.5);
    else if (f.t === 'pkcall') gest(S, REF, 'point', .5, 1.6);
    else if (f.t === 'whistle' && f.k !== 'foul') gest(S, REF, 'whistle', -.05, f.k === 'kick' ? 1.1 : 2.6, { up: f.k !== 'kick' });
    else if (f.t === 'goal') gest(S, REF, 'point', .8, 1.8);
    else if (f.t === 'offside') { const i = m.ball.x > 52.5 ? 0 : 1; gest(S, REF + 1 + i, 'card', -.1, 2.2); S.flags.push({ i, t0: m.T - .1, t1: m.T + 2.2 }); gest(S, REF, 'whistle', .3, 1.4); }
  }
  function officials(S) {
    const m = S.m, b = m.ball, R = S.ref, r = m.restart, sp = m.setPlay, q = r || sp; let tx, ty, mx = 6.4;
    if (R.go) { R.go.t -= DT; if (R.go.t <= 0) R.go = null; }
    if (R.go) { const g = R.go, gx = g.p ? g.p.x : g.x, gy = g.p ? g.p.y : g.y, dx = R.x - gx, dy = R.y - gy, d = Math.hypot(dx, dy) || 1; tx = gx + dx / d * g.d; ty = gy + dy / d * g.d; mx = 6.8; }
    else if (m.pause > 0 && m.celeb) { tx = 52.5; ty = 42; mx = 3; }
    else if (q && (q.kind === 'ck' || q.type === 'corner')) { const gx = goalX(q.team); tx = gx + (gx > 50 ? -15 : 15); ty = 34 + (b.y > 34 ? -13 : 13); }
    else if (q && (q.kind === 'pk' || q.type === 'pk')) { const gx = goalX(q.team); tx = gx + (gx > 50 ? -9.5 : 9.5); ty = 34 + 10; }
    else {
      const o = b.owner || b.lastP, dir = o ? (L0(o.team) ? 1 : -1) : 0; if (b.y > 43) R.sd = -1; else if (b.y < 25) R.sd = 1;
      tx = 52.5 + (b.x - 52.5) * .84 - dir * 5; ty = 34 + (b.y - 34) * .55 + R.sd * 9.5;
      const dx = R.x - b.x, dy = R.y - b.y, d = Math.hypot(dx, dy) || 1; if (d < 6) { tx = R.x + dx / d * 5; ty = R.y + dy / d * 5; }
    }
    tx = cl(tx, 3, 102); ty = cl(ty, 3, 65);
    { const dx = tx - R.x, dy = ty - R.y, d = Math.hypot(dx, dy), v = d < .7 ? 0 : Math.min(mx, d * .75), k = 1 - Math.exp(-2.6 * DT); R.vx += ((d ? dx / d * v : 0) - R.vx) * k; R.vy += ((d ? dy / d * v : 0) - R.vy) * k; R.x += R.vx * DT; R.y += R.vy * DT; }
    // 副審：後ろから2人目の守備の線についていく
    for (let i = 0; i < 2; i++) {
      const L = S.lin[i], def = L0(0) === (i === 0) ? 1 : 0; let a = -1, c = -1;
      for (const p of m.side[def]) { if (p.off) continue; const v = i ? 105 - p.x : p.x; if (v > a) { c = a; a = v; } else if (v > c) c = v; }
      const bx = i ? 105 - b.x : b.x, X = cl(Math.max(c, bx, 52.5), 52.5, 105), t = i ? 105 - X : X, d = t - L.x, v = Math.abs(d) < .35 ? 0 : cl(d * 1.6, -7, 7); L.vx += (v - L.vx) * (1 - Math.exp(-4 * DT)); L.x += L.vx * DT;
    }
  }
  function put(b, x, y, o) { b.x = x; b.y = y; b.face = o.face == null ? null : o.face; b.look = o.look == null ? null : o.look; b.look2 = o.look2 == null ? null : o.look2; b.en = o.en == null ? 1 : o.en; }
  function snap(S) {
    const m = S.m, b = m.ball, B = S.bod; if (m.flip && S.flipT == null) S.flipT = m.T;
    for (let i = 0; i < 22; i++) { const p = m.players[i], L = S.slot[i]; if (L[L.length - 1].p !== p) L.push({ T: m.T, p }); const q = B[i]; q.x = p.x; q.y = p.y; q.face = p.face == null ? null : p.face; q.look = p.lookF == null ? null : p.lookF; q.en = p.energy / 100; }
    const bd = Math.atan2(b.y - S.ref.y, b.x - S.ref.x); let c = null; for (let k = S.cards.length - 1; k >= 0 && k > S.cards.length - 3; k--) if (m.T > S.cards[k].t0 - .6 && m.T < S.cards[k].t1) c = S.cards[k];
    put(B[REF], S.ref.x, S.ref.y, { look: c ? Math.atan2(c.f.y - S.ref.y, c.f.x - S.ref.x) : bd });
    for (let i = 0; i < 2; i++) put(B[REF + 1 + i], S.lin[i].x, S.lin[i].y, { look: i ? -Math.PI / 2 : Math.PI / 2 });
    const l = S.bl; l.x = b.x; l.y = b.y; l.z = b.z || 0; l.g0 = b.spinY || 0; l.g1 = b.shot ? 1 : 0;
    TL.rec(S.tl, B, l, b.owner ? m.players.indexOf(b.owner) : null);
    if (S.tl.len % 15 === 1) S.hud.push({ T: TL.now(S.tl), c: clockText(m), h: half1(m) ? 1 : 2, sh: m.shots.slice(), on: m.ont.slice(), ps: m.poss.slice(), fo: (m.fouls || [0, 0]).slice(), d: m.restart || m.pause > 0 || m.setPlay ? 1 : 0 });
  }
  /* ---------- 笛のあと ---------- */
  function tail(S) {
    const m = S.m; m.T += DT; const t = m.T - S.endT;
    if (!S.bye) { S.bye = 1; const d = m.score[0] - m.score[1]; m.players.forEach((p, i) => { if (p.off) return; const w = d === 0 ? 0 : (d > 0) === (p.team === 0) ? 1 : -1, r = nameHash(p.name) % 4; const ty = w > 0 ? ['fist', 'sky', 'hug', 'fist'][r] : w < 0 ? ['bend', 'lament', 'hips', 'bend'][r] : ['hips', 'clap', 'bend', 'clap'][r]; gest(S, i, ty, .15 + (i * .13) % .6, w > 0 ? 3.4 : 4.2, { jump: w > 0 ? 1 : 0 }); if (w > 0) gest(S, i, r % 2 ? 'hug' : 'clap', 4.3, 4, { jump: 1, hi: 1 }); else if (w === 0) gest(S, i, 'clap', 5, 3); }); }
    const d = m.score[0] - m.score[1], win = d > 0 ? 0 : d < 0 ? 1 : -1; let cx = 0, cy = 0, n = 0; if (win >= 0) for (const p of m.side[win]) if (!p.off && p.role !== 'GK') { cx += p.x; cy += p.y; n++; } cx /= n || 1; cy /= n || 1;
    for (const p of m.players) { if (p.off) continue; p.face = null; let vx = 0, vy = 0; if (p.team === win && t > .8) { const dx = cx - p.x, dy = cy - p.y, q = Math.hypot(dx, dy); if (q > 1.6 + (p.i % 4) * .5) { const v = Math.min(3.6, q); vx = dx / q * v; vy = dy / q * v; } } const k = 1 - Math.exp(-3 * DT); p.vx += (vx - p.vx) * k; p.vy += (vy - p.vy) * k; p.x += p.vx * DT; p.y += p.vy * DT; }
    for (let i = 0; i < 22; i++) for (let j = i + 1; j < 22; j++) { const a = m.players[i], c = m.players[j]; if (a.off || c.off) continue; const dx = c.x - a.x, dy = c.y - a.y, q = Math.hypot(dx, dy); if (q < .7 && q > .001) { const o = (.7 - q) / 2; a.x -= dx / q * o; a.y -= dy / q * o; c.x += dx / q * o; c.y += dy / q * o; } }
    const b = m.ball; b.owner = null; const f = Math.exp(-1.4 * DT); b.vx *= f; b.vy *= f; b.x += b.vx * DT; b.y += b.vy * DT; b.z = Math.max(0, (b.z || 0) - 4 * DT);
  }
  /* ---------- 続きから見るための記録 ---------- */
  // 声援・指示・交代は、帯の何こま目でしたかを書きとめておく（log）。続きから見る時は、それを todo に入れて、同じこまで、もう一度行う
  function act(S, a) { const g = RG; RG = S.m.rg; const r = S.run ? S.run(a) : null; RG = g; if (r !== false) S.log.push([S.tl.len, ...a]); return r; }
  function redo(S) { while (S.todo.length && S.todo[0][0] <= S.tl.len) { const a = S.todo.shift(); if (a[1] === '#') S.same = a[0] === S.tl.len && a[2] === print(S); else { S.log.push(a); if (S.run) S.run(a.slice(1)); } } }
  // 試合の指紋：作りなおした試合が、前に見ていた試合と同じかを確かめる
  function print(S) { const m = S.m; let h = 7; const add = v => { h = Math.imul(h ^ Math.round(v * 1000), 16777619); h ^= h >>> 13; }; add(m.T); add(m.score[0] * 100 + m.score[1]); add(m.ball.x); add(m.ball.y); for (const p of m.players) { add(p.x); add(p.y); add(p.energy); } return h >>> 0; }
  // 帯を until 秒まで伸ばす（ms をこえたら、続きは次のこまで）
  function advance(S, until, ms) { const g = RG; RG = S.m.rg; const r = more(S, until, ms); RG = g; return r; }
  function more(S, until, ms) {
    if (S.done) return true; const m = S.m, t0 = ms ? performance.now() : 0; let k = 0;
    while (TL.now(S.tl) < until) {
      if (S.todo.length) redo(S);
      if (S.pre > 0) { S.pre -= DT; m.T += DT; officials(S); snap(S); continue; }
      if (S.stop != null && m.T >= S.stop) return true;   // ハーフタイム：監督の話が終わるまで待つ
      if (dead(m) && !(m.celeb && m.pause > .3) && (S.want.length || m.subQ.length)) { S.want.splice(0).forEach(f => f()); m.subQ.splice(0).forEach(q => subIn(m, q[0], q[1], q[2])); }   // 交代は、ボールが止まった時に
      if (m.over) { if (S.endT == null) { S.endT = m.T; } if (m.T - S.endT > TAIL) { S.done = true; return true; } tail(S); }
      else { step(m, DT); drain(S); }
      officials(S); snap(S); if (ms && (++k & 31) === 0 && performance.now() - t0 > ms) return false;
    }
    return true;
  }
  /* ---------- 帯の読みかた ---------- */
  const dead = m => !!(m.restart && m.restart.t > .3 || m.pause > .4 || m.over);
  const at = (L, t) => { let r = L[0]; for (let i = L.length - 1; i >= 0; i--) if (L[i].T <= t + 1e-6) { r = L[i]; break; } return r; };
  const playerAt = (S, i, t) => at(S.slot[i], t).p, scoreAt = (S, t) => at(S.score, t).s;
  function hudAt(S, t) { const L = S.hud; return L[cl(Math.floor(t * TL.HZ / 15), 0, L.length - 1)]; }
  // その時刻に、そのチームが攻める向き（右＝+1）
  const dirAt = (S, t, team) => ((team === 0) !== (S.flipT != null && t >= S.flipT)) ? 1 : -1;
  const idx = (S, p, t) => { for (let i = 0; i < 22; i++) { const L = S.slot[i]; for (const q of L) if (q.p === p) return i; } return -1; };
  // T が a より後のできごとの、最初の番号
  function evFrom(S, a) { const L = S.ev; let lo = 0, hi = L.length; while (lo < hi) { const q = (lo + hi) >> 1; if (L[q].T <= a) lo = q + 1; else hi = q; } return lo; }
  function find(S, a, b, f) { const L = S.ev; for (let i = evFrom(S, a); i < L.length && L[i].T <= b; i++) if (f(L[i])) return L[i]; return null; }
  return { make, advance, act, print, dead, dirAt, playerAt, scoreAt, hudAt, idx, evFrom, find, REF, LEAD, N };
})();

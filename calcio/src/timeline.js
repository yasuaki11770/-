// ===== 時間の帯 =====
/* 試合の計算を、画面より少し先まで進めて書きとめておく帯。
   画面はこの帯の「ある時刻」を絵にするだけなので、スローも、別の角度からのリプレイも、名場面集も、同じしくみで見られる。
   先のことがわかっているので、選手は蹴る前に足を振りかぶり、カメラは技の前に寄っていける */
const TL = (function () {
  const HZ = 60, DT = 1 / HZ, CH = 600, PS = 7, BS = 6, PI = Math.PI, TAU = PI * 2;
  const wrap = a => { a %= TAU; return a > PI ? a - TAU : a < -PI ? a + TAU : a; };
  const cl = (v, a, b) => v < a ? a : v > b ? b : v;
  // 1秒に何周ぶん足を回すか（右左で1周）と、足が地面についている割合
  const MINSW = .17;   // 足が宙にある時間の下限（画面は少し後から追うので、さかのぼって直せる）
  const cad = (v, side) => (1.5 + .32 * v) * .5 * (1 + .55 * side);
  const share = (v, c, side) => cl((.84 - .36 * side) * c / Math.max(v, .3), .19, .62);
  function make(n) {
    return { n, len: 0, P: [], B: [], ev: [], acts: Array.from({ length: n }, () => []), steps: Array.from({ length: n }, () => [[], []]), st: Array.from({ length: n }, () => null), cut: [], bcut: [], pc: Array.from({ length: n }, () => []), bx: 0, by: 0 };
  }
  const now = tl => (tl.len - 1) * DT;
  function foot(tl, i, f, T, x, y, a) { const L = tl.steps[i][f]; if (L.length) { const q = L[L.length - 1]; q.u = Math.max(q.l + .03, Math.min(q.u, T - MINSW)); } L.push({ l: T, u: 1e9, x, y, a }); }
  // 1こま書きとめる。bodies[i] = {x,y, face(向きを決め打ちするとき), look(見る先), en}、ball = {x,y,z}
  function rec(tl, bodies, ball, own) {
    const k = tl.len % CH; if (k === 0) { tl.P.push(new Float32Array(CH * tl.n * PS)); tl.B.push(new Float32Array(CH * BS)); }
    const T = tl.len * DT, A = tl.P[tl.P.length - 1], B = tl.B[tl.B.length - 1];
    for (let i = 0; i < tl.n; i++) {
      const b = bodies[i]; let s = tl.st[i];
      const bdx = ball.x - b.x, bdy = ball.y - b.y, bd = Math.atan2(bdy, bdx);
      if (!s || Math.hypot(b.x - s.x, b.y - s.y) > 1.2) {
        const a = b.face != null ? b.face : s ? s.a : bd; s = tl.st[i] = { x: b.x, y: b.y, a, ph: .55, co: 0, hy: 0, vx: 0, vy: 0, on: [true, true], ad: 0, fz: 0 };
        for (const f of [0, 1]) { const sd = f ? -.11 : .11; foot(tl, i, f, T, b.x - Math.sin(a) * sd, b.y + Math.cos(a) * sd, a); }
        if (tl.len) { tl.cut.push(T); tl.pc[i].push(T); }
      }
      const vx = (b.x - s.x) * HZ, vy = (b.y - s.y) * HZ; s.vx += (vx - s.vx) * .35; s.vy += (vy - s.vy) * .35; s.x = b.x; s.y = b.y;
      const sp = Math.hypot(s.vx, s.vy), dir = Math.atan2(s.vy, s.vx);
      // 体の向き：ゆっくりの時はボールを見て横や後ろへ動き、速い時は走る方を向く
      if (b.face != null) s.a = b.face; else {
        let tg; const look = b.look != null ? b.look : bd;
        if (own === i) tg = sp > .5 ? dir : (b.look != null ? b.look : s.a);
        else { const off = Math.abs(wrap(dir - look)), k = cl((sp - (off > 1.7 ? 2.4 : 1.1)) / (off > 1.7 ? 1.6 : 2.6), 0, 1); tg = look + wrap(dir - look) * k * k * (3 - 2 * k); }
        const df = wrap(tg - s.a), mx = (own === i ? 11 : 7.5) * DT; s.a = wrap(s.a + cl(df * 9 * DT, -mx, mx));
      }
      // 足の運び：着いた場所を書きとめる（着いている間は絶対に動かない）
      const rel = wrap(dir - s.a), side = sp > .4 ? Math.max(Math.abs(Math.sin(rel)), -Math.cos(rel) * .8) : 0, c = cad(sp, side), sh = share(sp, c, side), p0 = s.ph;
      const both = s.on[0] && s.on[1];
      if (sp > .35 || !both) {
        s.fz = 0; if (s.ad) { if (T >= s.ad) land(s.adf, true); } else {
          let dp = (sp > .35 ? c : Math.max(c, 1.1)) * DT;
          // 足がのびきったら、すぐ次の一歩へ
          for (const f of [0, 1]) if (s.on[f]) { const L = tl.steps[i][f], z = L[L.length - 1]; if (T - z.l > .05 && Math.hypot(b.x - z.x, b.y - z.y) > .56) { const q = p0 + f * .5; dp = Math.max(dp, sh - (q - Math.floor(q)) + 1e-4); } }
          s.ph += dp;
          for (const f of [0, 1]) { const o = f * .5, q0 = p0 + o, q1 = s.ph + o; if (s.on[f] && (q0 - Math.floor(q0)) < sh && (q1 - Math.floor(q1)) >= sh || s.on[f] && Math.floor(q1) > Math.floor(q0)) lift(f); if (Math.floor(q1) > Math.floor(q0)) land(f, false); }
          if (s.ph > 1e4) s.ph -= 1e4;
        }
      } else {
        // 止まっている時：足の位置がずれすぎたら、片足ずつ踏みかえる
        s.fz += DT; const er = [0, 1].map(f => { const q = tl.steps[i][f], z = q[q.length - 1], sd = f ? -.115 : .115; return Math.hypot(z.x - (b.x - Math.sin(s.a) * sd), z.y - (b.y + Math.cos(s.a) * sd)) + Math.abs(wrap(z.a - s.a)) * .18; });
        if (s.fz > .1) { const f = er[0] > er[1] ? 0 : 1; if (er[f] > .15) { lift(f); s.ad = T + .26; s.adf = f; s.fz = 0; } }
      }
      function lift(f) { if (!s.on[f]) return; s.on[f] = false; const L = tl.steps[i][f]; L[L.length - 1].u = T; }
      function land(f, idle) {
        const st = sh / Math.max(c, .4), lead = idle || sp < .35 ? 0 : st * .42, w = (f ? -1 : 1) * (idle || sp < .35 ? .115 : cl(.105 - sp * .006, .055, .1) + side * .05);
        foot(tl, i, f, T, b.x + s.vx * lead - Math.sin(s.a) * w, b.y + s.vy * lead + Math.cos(s.a) * w, s.a); s.on[f] = true; if (idle || s.ad) { s.ad = 0; s.ph = Math.floor(s.ph) + (f ? .55 : 1.05); }
      }
      const lk = b.look2 != null ? b.look2 : bd, ht = cl(wrap(lk - s.a), -1.25, 1.25); s.hy += (ht - s.hy) * .13;
      const j = (k * tl.n + i) * PS; A[j] = b.x; A[j + 1] = b.y; A[j + 2] = s.a; A[j + 3] = s.ph; A[j + 4] = s.hy; A[j + 5] = b.en == null ? 1 : b.en; s.co += (Math.cos(TAU * s.ph) - s.co) * .3; A[j + 6] = s.co;
    }
    if (tl.len && Math.abs(ball.x - tl.bx) + Math.abs(ball.y - tl.by) > 3) { tl.bcut.push(T); if (tl.cut[tl.cut.length - 1] !== T) tl.cut.push(T); } tl.bx = ball.x; tl.by = ball.y;
    const j = k * BS; B[j] = ball.x; B[j + 1] = ball.y; B[j + 2] = ball.z || 0; B[j + 3] = own == null ? -1 : own; B[j + 4] = ball.g0 || 0; B[j + 5] = ball.g1 || 0;
    tl.len++;
    return T;
  }
  function act(tl, i, a) { const L = tl.acts[i]; let n = L.length; L.push(a); while (n > 0 && L[n - 1].t0 > a.t0) { L[n] = L[n - 1]; L[n - 1] = a; n--; } return a; }
  // 帯から読む
  function P(tl, i, t, out) {
    const q = cl(t * HZ, 0, tl.len - 1), n0 = Math.min(tl.len - 1, q | 0), n1 = Math.min(tl.len - 1, n0 + 1), k = q - n0, n = tl.n;
    const A = tl.P[(n0 / CH) | 0], B = tl.P[(n1 / CH) | 0], a = ((n0 % CH) * n + i) * PS, b = ((n1 % CH) * n + i) * PS;
    if (Math.abs(B[b] - A[a]) + Math.abs(B[b + 1] - A[a + 1]) > 1.2) { for (let j = 0; j < PS; j++) out[j] = k < .5 ? A[a + j] : B[b + j]; return out; }
    out[0] = A[a] + (B[b] - A[a]) * k; out[1] = A[a + 1] + (B[b + 1] - A[a + 1]) * k; out[2] = A[a + 2] + wrap(B[b + 2] - A[a + 2]) * k; out[3] = A[a + 3] + (B[b + 3] - A[a + 3]) * k; out[4] = A[a + 4] + (B[b + 4] - A[a + 4]) * k; out[5] = A[a + 5]; out[6] = A[a + 6] + (B[b + 6] - A[a + 6]) * k; return out;
  }
  function ball(tl, t, out) {
    const q = cl(t * HZ, 0, tl.len - 1), n0 = Math.min(tl.len - 1, q | 0), n1 = Math.min(tl.len - 1, n0 + 1), k = q - n0, A = tl.B[(n0 / CH) | 0], B = tl.B[(n1 / CH) | 0], a = (n0 % CH) * BS, b = (n1 % CH) * BS;
    if (Math.abs(B[b] - A[a]) + Math.abs(B[b + 1] - A[a + 1]) > 1.6) { for (let j = 0; j < BS; j++) out[j] = k < .5 ? A[a + j] : B[b + j]; return out; }
    out[0] = A[a] + (B[b] - A[a]) * k; out[1] = A[a + 1] + (B[b + 1] - A[a + 1]) * k; out[2] = A[a + 2] + (B[b + 2] - A[a + 2]) * k; out[3] = A[a + 3]; out[4] = A[a + 4]; out[5] = A[a + 5]; return out;
  }
  // 時刻 t の足あと：いま着いている（か、最後に着いた）番号
  function step(L, t) { let lo = 0, hi = L.length - 1; if (hi < 0) return -1; if (L[hi].l <= t) return hi; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (L[m].l <= t) lo = m; else hi = m - 1; } return lo; }
  return { make, rec, act, P, ball, step, now, wrap, cl, HZ, DT, PS };
})();

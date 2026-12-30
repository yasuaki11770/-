// ===== 動き =====
/* 帯の「ある時刻」の1人の姿勢を作る。
   土台は足あと（着いた足は地面に固定）から作った走り。その上に、技・キック・ヘディング・飛びつき・転倒などを重ねる */
const MOTION = (function () {
  if (!HUMAN) return null;
  const PI = Math.PI, TAU = PI * 2, ANK = .075, G = 9.81, cl = TL.cl, wrap = TL.wrap, D2R = PI / 180, N = 32;
  const sm = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k), lerp = (a, b, k) => a + (b - a) * k;
  /* 姿勢の並び：0-2 腰(前,高さ,右) 3-5 腰の傾き(右へ,右へひねり,前へ) 6-8 背すじ(同じ) 9-11 頭(右向き,下向き,右へ傾け)
     12-15 右腕(外へ,ひねり,前へ,肘) 16-19 左腕 20-25 右足(前,高さ,右,つま先上げ,つま先外,膝の開き) 26-31 左足 */
  function KP(o) {
    const a = new Float32Array(N).fill(NaN), put = (i, v) => { if (v) for (let j = 0; j < v.length; j++) if (v[j] != null) a[i + j] = v[j]; };
    put(0, o.h); put(3, o.r); put(6, o.s); put(9, o.hd); put(12, o.aR); put(16, o.aL); put(20, o.fR); put(26, o.fL); return a;
  }
  function mir(a) { if (!a) return a; if (a.m) return a.m; const b = new Float32Array(a); for (const i of [2, 3, 4, 6, 7, 9, 11]) b[i] = -a[i]; for (let j = 0; j < 4; j++) { b[12 + j] = a[16 + j]; b[16 + j] = a[12 + j]; } for (let j = 0; j < 6; j++) { b[20 + j] = a[26 + j]; b[26 + j] = a[20 + j]; } b[22] = -b[22]; b[28] = -b[28]; a.m = b; b.m = a; return b; }

  const A = new Float32Array(N), Q = [0, 0, 0, 0, 0, 0, 0], Qa = Q.slice(), Qb = Q.slice(), Qc = Q.slice(), BL = [0, 0, 0, 0, 0, 0], BC = [0, 0, 0, 0, 0, 0];
  const W = [{ x: 0, y: 0, h: 0, p: 0, a: 0, k: 0, pl: 1 }, { x: 0, y: 0, h: 0, p: 0, a: 0, k: 0, pl: 1 }], W0 = [{}, {}], HN = [[0, 0, 0, 0], [0, 0, 0, 0]];
  const c = { tl: null, i: 0, t: 0, x: 0, y: 0, a: 0, ca: 1, sa: 0, sc: 1, sx: 1, sp: 0, vf: 0, vl: 0, lift: 0, dx: 0, dy: 0 };
  // 着いている足のかかとが上がる：つま先のつけ根を軸に足首が上がる
  const heel = (w, x, y, a, up) => { const cs = Math.cos(up), sn = Math.sin(up), f = .11 * (1 - cs) + .055 * sn; w.x = x + Math.cos(a) * f; w.y = y + Math.sin(a) * f; w.h = ANK + .11 * sn - .055 * (1 - cs); w.p = -up; w.a = a; w.px = x; w.py = y; w.pa = a; w.up = up; };

  // 着いた足が体から離れたぶんだけ、かかとが上がる
  const far = (s, x, y) => cl((Math.hypot(s.x - x, s.y - y) - .37) * 3.4, 0, 1.15);

  /* ---------- 土台：走り ---------- */
  function base(o) {
    const tl = c.tl, t = c.t, i = c.i; TL.P(tl, i, t, Q); TL.P(tl, i, t - .06, Qa); TL.P(tl, i, t + .06, Qb); TL.ball(tl, t, BL);
    let vx = (Qb[0] - Qa[0]) / .12, vy = (Qb[1] - Qa[1]) / .12; if (Math.hypot(vx, vy) > 14) vx = vy = 0;
    TL.P(tl, i, t - .16, Qa); TL.P(tl, i, t + .16, Qb); let ax = (Qb[0] - 2 * Q[0] + Qa[0]) / .0256, ay = (Qb[1] - 2 * Q[1] + Qa[1]) / .0256; if (Math.hypot(ax, ay) > 30) ax = ay = 0;
    c.x = Q[0]; c.y = Q[1]; c.a = Q[2]; c.ca = Math.cos(c.a); c.sa = Math.sin(c.a); c.sp = Math.hypot(vx, vy); c.vx = vx; c.vy = vy; c.lift = 0;
    const sp = c.sp, vf = c.vf = vx * c.ca + vy * c.sa, vl = c.vl = -vx * c.sa + vy * c.ca, af = cl(ax * c.ca + ay * c.sa, -9, 9), al = cl(-ax * c.sa + ay * c.ca, -9, 9);
    const run = sm((sp - 1.6) / 3.2), spr = sm((sp - 5) / 3.5), mv = sm(sp / .9), ph = Q[3], co = Q[6];
    for (let f = 0; f < 2; f++) {
      const L = tl.steps[i][f], k = TL.step(L, t), s = L[k], w = W[f]; if (!s) continue; const n = L[k + 1];
      if (t <= s.u || !n) { const q = s.u > 1e8 ? .3 : (t - s.l) / Math.max(.05, s.u - s.l), up = cl((q - .5) / .5, 0, 1) * (vf > .3 ? .72 * mv : .22 * mv) * (.7 + .3 * run); heel(w, s.x, s.y, s.a, Math.max(up, far(s, c.x, c.y))); if (q < .2 && run < .7 && vf > .3) w.p += (1 - q / .2) * .28 * (1 - run) * mv; w.pl = 1; w.k = .1; w.e = sm((t - s.l) / .06) * sm((s.u - t) / .09); }
      else {
        const k2 = cl((t - s.u) / Math.max(.05, n.l - s.u), 0, 1), S = sm(k2), up = (TL.P(tl, i, s.u, Qc), Math.max((vf > .3 ? .72 * mv : .22 * mv) * (.7 + .3 * run), far(s, Qc[0], Qc[1]))); heel(w, s.x, s.y, s.a, up);
        const a = s.a + wrap(n.a - s.a) * S, h0 = w.h; w.px = null; w.x = lerp(w.x, n.x, S); w.y = lerp(w.y, n.y, S); w.a = a;
        const H = .045 + .055 * Math.min(sp, 8.2) * (vf > -.3 ? 1 : .6); w.h = lerp(h0, ANK, sm(k2 * 1.3)) + H * Math.pow(Math.sin(PI * Math.pow(k2, .72)), 1.15);
        w.p = lerp(-up, 0, sm(k2 * 1.5)) - (.35 + .75 * run) * Math.sin(PI * Math.pow(k2, .7)) * (k2 < .75 ? 1 : 1 - (k2 - .75) * 2) + .26 * (1 - run) * mv * sm((k2 - .7) / .3) * (vf > .3 ? 1 : 0); w.pl = 0; w.k = .1;
      }
    }
    const shr = TL.cl(.84 * (1.5 + .32 * sp) * .5 / Math.max(sp, .3), .19, .62), bob = Math.cos(2 * TAU * (ph - shr * .5));
    const amp = .22 * mv + .55 * run + .25 * spr, br = Math.sin(t * 2.1 + i * 1.7);
    A[0] = 0; A[1] = .937 - .006 * mv - .03 * run - .012 * spr + mv * (.010 * (1 - run) * bob - .030 * run * bob) + (1 - mv) * br * .004; A[2] = -.018 * (1 - run) * mv * Math.sin(TAU * ph);
    const lean = cl(.014 * Math.max(0, vf) + .042 * af, -.34, .52), roll = cl(.052 * al, -.42, .42);
    A[3] = roll * .6 + (1 - run) * mv * .03 * Math.sin(TAU * ph); A[4] = -.13 * amp * co; A[5] = lean * .55; A[6] = roll * .25; A[7] = .34 * amp * co; A[8] = lean * .45 + .03 + run * .04; A[9] = Q[4]; A[10] = 0; A[11] = -roll * .4;
    const ab = .10 + .13 * run + Math.abs(roll) * .5, el = .28 + 1.15 * run;
    A[12] = ab; A[13] = .1 + .5 * run; A[14] = -amp * co * .95 - .05 + run * .12; A[15] = el + (.25 * run) * -co; A[16] = ab; A[17] = .1 + .5 * run; A[18] = amp * co * .95 - .05 + run * .12; A[19] = el + (.25 * run) * co;
    HN[0][3] = HN[1][3] = 0;
    // 目線：ボールの高さと遠さに合わせて顔を上下
    const bd = Math.max(.35, Math.hypot(BL[0] - c.x, BL[1] - c.y)), look = Math.atan2(1.6 - (BL[2] + .1), bd); A[10] = cl(look * .8, -.7, .62) - lean * .75;
    if (o.gk && bd < 38 && sp < 4.5) { const w = sm((38 - bd) / 14) * (1 - run * .7); body(KP_READY, w); spread(.20, w * (1 - mv)); }
    else if (o.jk > 0) body(KP_JOCKEY, o.jk * (1 - run * .75));
    for (let f = 0; f < 2; f++) Object.assign(W0[f], W[f]);
  }
  function spread(d, w) { if (w <= 0) return; for (let f = 0; f < 2; f++) { const s = f ? -1 : 1; W[f].x -= c.sa * s * (d - .11) * w; W[f].y += c.ca * s * (d - .11) * w; } }
  // 姿勢を重ねる（足は体から見た位置→地面の位置へ直す）
  function body(kp, w) {
    if (!kp || w <= 0) return; for (let j = 0; j < 20; j++) { const v = kp[j]; if (v === v) A[j] += (v - A[j]) * w; }
    for (let f = 0; f < 2; f++) { const j = 20 + f * 6; if (kp[j] === kp[j]) { const m = W[f]; m.px = null; const F = kp[j] * c.sx, L = kp[j + 2] * c.sx; m.x += (c.x + F * c.ca - L * c.sa - m.x) * w; m.y += (c.y + F * c.sa + L * c.ca - m.y) * w; m.h += (kp[j + 1] - m.h) * w; m.p += ((kp[j + 3] || 0) - m.p) * w; m.a += wrap(c.a + (f ? -1 : 1) * (kp[j + 4] || 0) - m.a) * w; m.k += ((kp[j + 5] || 0) - m.k) * w; if (w > .5) m.pl = 0; } }
  }
  // 並べた姿勢を時間でつなぐ：[[秒, 姿勢か null(土台)], …]
  function seq(K, d, m, w) {
    const n = K.length; if (d <= K[0][0] || d >= K[n - 1][0]) return; let i = 0; while (i < n - 2 && d > K[i + 1][0]) i++;
    const k = sm((d - K[i][0]) / (K[i + 1][0] - K[i][0])), a = K[i][1], b = K[i + 1][1]; w = w == null ? 1 : w;
    if (a && b) { const T = seq.t; for (let j = 0; j < N; j++) { const p = (m < 0 ? mir(a) : a)[j], q = (m < 0 ? mir(b) : b)[j]; T[j] = p === p ? q === q ? p + (q - p) * k : p : q; } body(T, w); }
    else if (a) body(m < 0 ? mir(a) : a, w * (1 - k)); else if (b) body(m < 0 ? mir(b) : b, w * k);
  }
  seq.t = new Float32Array(N);

  // 着いた足が体から離れたら、かかとを上げて届かせる（技や反応に切りかわる境目でも、同じ形になるように）
  function reach(w, sd) {
    const X = c.x + c.dx, Y = c.y + c.dy, hx = A[0], hz = A[2], ox = X + (hx * c.ca - (hz + sd * .095) * c.sa) * c.sx, oy = Y + (hx * c.sa + (hz + sd * .095) * c.ca) * c.sx, du = Math.hypot(w.x - ox, w.y - oy) / c.sx; if (du <= .36) return;
    const nu = Math.min(1.15, (du - .36) * 3.4); if (nu > (w.up || 0)) { const p = w.p, u0 = w.up || 0; heel(w, w.px, w.py, w.pa, nu); if (p > -u0) w.p = Math.min(p, -nu * .9); }
  }

  /* ---------- 足をねらった場所へ ---------- */
  // K: [時, 基準, 前, 横, 高さ, つま先上下, つま先外]。h は座標の向き、s は左右、T(時)=帯の時刻、ha は足先の基準の向き（null なら体の向き）
  const K0 = {}, K1 = {};
  function key(k, f, h, s, T, ha, o, gk) {
    const b = k[1], up = k[5] || 0; if (b === '-') { const w = W0[f]; o.x = w.x; o.y = w.y; o.h = w.h; o.p = w.p; o.a = w.a; o.pl = w.pl; if (w.pl && w.px != null) { o.px = w.px; o.py = w.py; o.pa = w.pa; o.up = w.up; reach(o, f ? -1 : 1); } return; }
    let X = c.x, Y = c.y, a = ha == null ? c.a : ha; if (b === 'b') { X = BL[0]; Y = BL[1]; } else if (b === 'c') { X = key.cx; Y = key.cy; } else if (b === 'g') { TL.P(c.tl, c.i, T((gk || k)[0]), Qc); X = Qc[0]; Y = Qc[1]; if (ha == null) a = Qc[2]; k = gk || k; }
    const F = k[2], L = k[3] * s, ch = Math.cos(h), sh = Math.sin(h); o.x = X + F * ch - L * sh; o.y = Y + F * sh + L * ch; o.h = ANK + k[4]; o.p = k[5] || 0; o.a = a + (f ? -1 : 1) * (k[6] || 0); o.pl = b === 'g' || b === 'c' ? 1 : 0; o.rx = o.x; o.ry = o.y; if (o.pl && up < 0) heel(o, o.x, o.y, o.a, Math.min(-up * 2.4, .9));
  }
  function feet(K, f, u, h, s, T, ha, inn, out) {
    if (FW < 1) { const w = W[f], q = FW; Object.assign(WB, w); FW = 1; feet(K, f, u, h, s, T, ha, inn, out); FW = q; w.px = null; w.x = lerp(WB.x, w.x, q); w.y = lerp(WB.y, w.y, q); w.h = lerp(WB.h, w.h, q); w.p = lerp(WB.p, w.p, q); w.a = WB.a + wrap(w.a - WB.a) * q; w.pl = q > .5 ? w.pl : WB.pl; return; }
    const n = K.length; let a, b, ka, kb; if (K[0][1] === '-' && n === 1) return;
    if (u < K[0][0]) { if (u < K[0][0] - inn) return; a = [K[0][0] - inn, '-']; b = K[0]; } else if (u >= K[n - 1][0]) { if (u >= K[n - 1][0] + out) return; a = K[n - 1]; b = [K[n - 1][0] + out, '-']; } else { let i = 0; while (i < n - 1 && u >= K[i + 1][0]) i++; a = K[i]; b = K[i + 1]; }
    // 続く g は、最初に踏んだ場所のまま
    const root = q => { if (q[1] === 'c') return KC; if (q[1] !== 'g') return null; let i = K.indexOf(q); while (i > 0 && K[i - 1][1] === 'g') i--; return K[i]; };
    ka = root(a); kb = root(b); key(a, f, h, s, T, ha, K0, ka === KC ? null : ka); key(b, f, h, s, T, ha, K1, kb === KC ? null : kb);
    const k = sm((u - a[0]) / Math.max(1e-4, b[0] - a[0])), w = W[f];
    if (ka && kb && ka === kb) { const up = Math.max(0, -lerp(a[5] || 0, b[5] || 0, k)) * 2.4; heel(w, K0.rx, K0.ry, K0.a, Math.min(up, .9)); w.pl = 1; let i = K.indexOf(a), j = K.indexOf(b); while (i > 0 && root(K[i - 1]) === ka) i--; while (j < n - 1 && root(K[j + 1]) === ka) j++; w.e = sm((u - K[i][0]) / .09) * sm((K[j][0] - u) / .13); return; }
    w.px = null; w.x = lerp(K0.x, K1.x, k); w.y = lerp(K0.y, K1.y, k); w.h = lerp(K0.h, K1.h, k); w.p = lerp(K0.p, K1.p, k); w.a = K0.a + wrap(K1.a - K0.a) * k; w.pl = 0; if (K1.pl && !K0.pl) w.h += .05 * Math.sin(PI * k); w.k = .1;
  }
  const KC = {}; let FW = 1; const WB = {};
  const near = (l, k) => { const s = l.length; let r = l[0]; for (let i = 0; i < s; i++) if (l[i][0] <= k) r = l[i]; return r; };

  /* ---------- 技 ---------- */
  function skill(k) {
    const S = SKILLS[k.n]; if (!S) return; const u = (c.t - k.t0) / k.dur; if (u < -.25 || u > 1.25) return; const s = k.s, T = v => k.t0 + v * k.dur;
    const cut = k.t1cut != null ? 1 - sm((u - k.t1cut + .02) / .16) : 1; if (cut <= 0) return; FW = cut;   // 途中で止められたら、そこで動きがほどける
    const w = sm((u + .10) / .16) * sm((1.12 - u) / .2) * cut, uc = cl(u, 0, 1);
    const rl = kfRead(S.rl, uc, 1) * D2R * s, ln = S.ln ? kfRead(S.ln, uc, 1) * D2R : .06, hp = kfRead(S.hp, uc, 1);
    A[1] += (.915 + hp * 1.1 - A[1]) * w; A[2] += (rl * .30 - A[2]) * w; A[3] += (rl * .62 - A[3]) * w; A[5] += (ln * .55 - A[5]) * w; A[6] += (rl * .30 - A[6]) * w; A[8] += (ln * .5 + .06 - A[8]) * w; A[4] *= 1 - w * .6; A[7] *= 1 - w * .5; A[11] += (-rl * .55 - A[11]) * w; A[10] += (.42 - A[10]) * w * .7;
    feet(S.R, s > 0 ? 0 : 1, u, k.hd, s, T, null, .1, .14); feet(S.L, s > 0 ? 1 : 0, u, k.hd, s, T, null, .1, .14); FW = 1;
    // 腕は体のバランスをとる：傾いた側と反対の腕が上がり、出した足と反対の腕が前に出る
    const fr = ((W[0].x - W[1].x) * c.ca + (W[0].y - W[1].y) * c.sa) * .9, up = cl(rl * 1.7, -.75, .75);
    let aR = [.48 - up, .2, cl(-fr, -.8, .8), .85], aL = [.48 + up, .2, cl(fr, -.8, .8), .85];
    if (S.arm === 'kick') { const q = sm((uc - .05) / .2) * (1 - sm((uc - .42) / .25)), O = s > 0 ? aR : aL, K = s > 0 ? aL : aR; O[0] = lerp(O[0], 1.15, q); O[2] = lerp(O[2], .35, q); K[0] = lerp(K[0], .7, q); K[2] = lerp(K[2], -.7, q); }
    for (let j = 0; j < 4; j++) { A[12 + j] += (aR[j] - A[12 + j]) * w; A[16 + j] += (aL[j] - A[16 + j]) * w; }
  }

  /* ---------- 蹴る・止める ---------- */
  // {t, ft:±1, ty, dir, pw, z}
  const KICK = {
    in: { c: [-.05, .135, 0, .06, 1.28], lace: 0 }, lace: { c: [-.175, .02, .005, -.72, .1], lace: 1 }, out: { c: [-.13, -.09, .01, -.4, -.7], lace: .6 }, lob: { c: [-.17, .03, -.03, .05, .35], lace: .7 }, heel: { c: [.16, 0, .03, .0, 0], lace: 0, back: 1 }, toe: { c: [-.24, 0, -.01, .1, 0], lace: .6 }, volley: { c: [-.15, .02, .0, -.5, .2], lace: 1 },
  };
  function kick(k) {
    const d = c.t - k.t, X = KICK[k.ty] || KICK.in, pw = k.pw, tw = .13 + .15 * pw, fo = .16 + .2 * pw; if (d < -tw - .2 || d > fo + .32) return; const f = k.ft > 0 ? 0 : 1, sd = k.ft, h = k.dir;
    TL.ball(c.tl, k.t, BC); key.cx = BC[0]; key.cy = BC[1]; const T = v => k.t + v, z = k.z || 0, q = X.c, hb = X.back ? h + PI : h;
    if (X.back) { // かかと：後ろへ
      feet([[-.12, 'p', .30, .10 * sd, .22, -.2, .1], [0, 'b', q[0] * -1 + .32, 0, .05, .1, 0], [.10, 'p', -.30, .10 * sd, .20, -.7, 0], [.26, '-']], f, d, hb, 1, T, hb, .12, .1); feet([[-.10, 'c', .12, -.24 * sd, 0, 0, .1], [.10, 'c', .12, -.24 * sd, 0, 0, .1], [.24, '-']], 1 - f, d, hb, 1, T, hb, .1, .1);
      body(KP({ s: [null, null, .25] }), sm((d + .2) / .2) * sm((.25 - d) / .2)); return;
    }
    const bx = -.30 - .34 * pw, L = q[1] * sd, up = X.lace * pw;
    feet([[-tw, 'p', bx, .13 * sd, .20 + .36 * pw + z * .4, -.8 - .5 * pw, .15], [-tw * .42, 'b', bx * .72, L + .08 * sd, .10 + .16 * pw + z * .7, -.9 * X.lace - .2, q[4] * .7], [0, 'b', q[0], L, q[2] + z, q[3], q[4]], [.045, 'b', q[0], L, q[2] + z + .02, q[3], q[4]], [.045 + fo * .5, 'p', .52 + .22 * pw, .06 * sd, .16 + .42 * up + z * .5, q[3] * .8, q[4] * .6], [fo + .05, 'p', .50 + .20 * pw, -.10 * sd, .22 + .62 * up + z * .4, q[3] * .7, .1], [fo + .26, '-']], f, d, h, 1, T, h, .14, .1);
    if (!k.air) feet([[-.11 - .03 * pw, 'c', -.07 - .05 * pw, -.27 * sd, 0, 0, .12], [.12 + .05 * pw, 'c', -.07 - .05 * pw, -.27 * sd, 0, -.3, .12], [.30 + .05 * pw, '-']], 1 - f, d, h, 1, T, h, .14, .1);
    const w = sm((d + tw + .16) / .16) * sm((fo + .26 - d) / .2), e = sm((d + tw) / tw), g = sm(d / fo), p = .35 + .65 * pw;
    const tw0 = sd * lerp(lerp(.42, .05, e), -.55, g) * p, ln = lerp(lerp(-.16, .16, e), k.ty === 'lob' ? -.24 : -.02, g) * p;
    A[1] += (.885 - .02 * pw - A[1]) * w; A[2] += (-sd * .07 - A[2]) * w; A[3] += (-sd * (.12 + .16 * pw) - A[3]) * w; A[4] += (tw0 - A[4]) * w; A[5] += (ln - A[5]) * w; A[6] += (sd * .06 - A[6]) * w; A[7] += (-tw0 * 1.05 - A[7]) * w; A[8] += (.12 + ln * .6 - A[8]) * w; A[10] += (.55 - .25 * g - A[10]) * w; A[9] *= 1 - w * .7;
    const o = f ? 12 : 16, s = f ? 16 : 12; const ao = [lerp(1.0, .7, g) * p, .1, lerp(lerp(-.55, .2, e), .95, g) * p, .55], as = [.55 * p, .1, lerp(lerp(.45, -.2, e), -.8, g) * p, .5];
    for (let j = 0; j < 4; j++) { A[o + j] += (ao[j] - A[o + j]) * w; A[s + j] += (as[j] - A[s + j]) * w; }
  }
  // ドリブルの小さなタッチ {t, ft, ty}
  function touch(k) {
    const d = c.t - k.t; if (d < -.13 || d > .2) return; if (!k.fx) { k.fx = 1; const air = [0, 1].map(g => { const L = c.tl.steps[c.i][g], n = TL.step(L, k.t), z = L[n], y = L[n + 1]; return z && k.t > z.u ? (y ? (k.t - z.u) / Math.max(.05, y.l - z.u) : .5) : 0; }); if (Math.max(...air) > .15) k.ft = air[0] >= air[1] ? 1 : -1; if (k.r != null) k.ty = Math.abs(k.r) < .28 ? 'lace' : k.r * k.ft > 0 ? 'out' : 'in'; } const f = k.ft > 0 ? 0 : 1, h = k.dir, q = k.ty === 'in' ? [-.03, .14, .02, 0, 1.1] : k.ty === 'out' ? [-.06, -.14, .02, -.3, -.5] : [-.18, 0, .015, -.55, 0];
    // 触る瞬間に宙にある足で触る（いちど決めたら変えない）
    feet([[0, 'b', q[0], q[1] * k.ft, q[2], q[3], q[4]], [.05, 'p', .5, .08 * k.ft, .06, -.4, q[4]], [.16, '-']], f, d, h, 1, v => k.t + v, h, .12, .1);
  }
  // 受けて止める {t, ft, ty, z}
  const KP_CHEST = KP({ h: [.10, .90], r: [0, null, -.30], s: [0, null, -.30], hd: [null, .5], aR: [.95, .2, -.1, 1.0], aL: [.95, .2, -.1, 1.0] });
  function trap(k) {
    const d = c.t - k.t; if (d < -.34 || d > .4) return; const f = k.ft > 0 ? 0 : 1, h = c.a, sd = k.ft, w = sm((d + .3) / .22) * sm((.34 - d) / .24), z = k.z || 0;
    if (k.ty === 'chest') { body(KP_CHEST, w); return; }
    if (k.ty === 'thigh') { feet([[-.02, 'p', .16, .10 * sd, .42, -.6, .1], [.10, 'p', .14, .10 * sd, .34, -.5, .1], [.28, '-']], f, d, h, 1, v => k.t + v, null, .2, .1); A[8] += (-.12 - A[8]) * w; }
    else { const q = k.ty === 'sole' ? [-.05, 0, .15, .3, 0] : k.ty === 'out' ? [-.02, -.14, .03, -.1, -.5] : k.ty === 'lace' ? [-.16, 0, .0, .1, 0] : [-.03, .135, .03, .05, 1.15]; feet([[-.03, 'b', q[0], q[1] * sd, q[2] + z, q[3], q[4]], [.12, 'b', q[0], q[1] * sd, q[2], q[3], q[4]], [.27, '-']], f, d, h, 1, v => k.t + v, null, .2, .1); }
    A[1] += (.885 - A[1]) * w * .8; A[12] += (.55 - A[12]) * w; A[16] += (.55 - A[16]) * w; A[10] += (.5 - A[10]) * w * .7;
  }

  /* ---------- 姿勢の見本 ---------- */
  const KP_READY = KP({ h: [0, .80], r: [null, null, .20], s: [null, null, .24], aR: [.42, .1, .45, .75], aL: [.42, .1, .45, .75] });
  const KP_JOCKEY = KP({ h: [0, .845], r: [null, null, .16], s: [null, null, .16], aR: [.42, .1, .1, .7], aL: [.42, .1, .1, .7] });
  const R = { // 相手の反応。s=+1 は「自分の右へ釣られた」
    lean: { d: .62, b: [[0, null], [.15, KP({ h: [0, .80, .15], r: [.34, .1, .08], s: [.12, 0, .12], hd: [null, .2, -.2], aL: [1.15, .1, .1, .6], aR: [.35, .1, .2, .8] })], [.30, KP({ h: [0, .80, .12], r: [.20, 0, .1], s: [-.1, 0, .12], aL: [.9, .1, -.1, .7], aR: [.8, .1, .2, .8] })], [.62, null]], R: [[.10, 'g', .08, .46, 0, 0, .3], [.36, 'g', .08, .46, 0, -.25, .3], [.55, '-']], L: [[.12, 'p', -.03, -.16, .02, -.4, .1], [.30, 'p', -.03, -.24, .04, -.4, .1], [.48, '-']] },
    poke: { d: .6, b: [[0, null], [.16, KP({ h: [.10, .77, 0], r: [-.08, .15, -.14], s: [0, -.1, .10], hd: [null, .45], aR: [.7, .1, -.3, .6], aL: [.9, .1, .4, .6] })], [.32, KP({ h: [.12, .76, 0], r: [-.05, .2, -.05], s: [0, -.1, .16], aR: [.9, .1, -.2, .7], aL: [.9, .1, .3, .7] })], [.6, null]], R: [[.16, 'p', .84, .10, .035, .12, .3], [.30, 'p', .80, .14, .02, 0, .3], [.5, '-']], L: [[.06, 'g', .0, -.14, 0, 0, .3], [.36, 'g', .0, -.14, 0, -.3, .3], [.5, '-']] },
    legs: { d: .8, b: [[0, null], [.08, KP({ h: [0, .80, 0], r: [0, 0, .05], s: [0, 0, .30], hd: [0, .7], aR: [.75, .1, .2, .8], aL: [.75, .1, .2, .8] })], [.26, KP({ h: [0, .78, 0], r: [0, 0, .12], s: [0, 0, .42], hd: [0, .8], aR: [.6, .1, .5, .6], aL: [.6, .1, .5, .6] })], [.46, KP({ h: [0, .86, 0], s: [0, .4, .1], aR: [.9, .1, .1, .7], aL: [.9, .1, -.1, .7] })], [.8, null]], R: [[.02, 'g', .06, .40, 0, 0, .5], [.30, 'g', .06, .40, 0, -.2, .5], [.46, '-']], L: [[.02, 'g', .03, -.40, 0, 0, .5], [.40, 'g', .03, -.40, 0, -.3, .5], [.56, '-']] },
    freeze: { d: .62, b: [[0, null], [.12, KP({ h: [-.03, .86, 0], r: [0, 0, -.10], s: [0, 0, .04], aR: [.75, .1, .3, 1.0], aL: [.75, .1, .3, 1.0] })], [.38, KP({ h: [-.05, .87, 0], r: [0, 0, -.14], s: [0, 0, 0], aR: [.85, .1, .1, 1.0], aL: [.85, .1, .1, 1.0] })], [.62, null]], R: [[.08, 'g', .14, .20, 0, 0, .3], [.38, 'g', .14, .20, 0, 0, .3], [.52, '-']], L: [[.08, 'g', .10, -.20, 0, 0, .3], [.44, 'g', .10, -.20, 0, 0, .3], [.58, '-']] },
    block: { d: .8, b: [[0, null], [.16, KP({ h: [.05, .84, 0], r: [-.15, .7, .02], s: [0, -.2, .15], hd: [-.7, .25], aR: [.22, .6, -.5, 1.2], aL: [.22, .6, -.5, 1.2] })], [.42, KP({ h: [.08, .80, 0], r: [-.22, .8, .05], s: [0, -.2, .18], hd: [-.8, .3], aR: [.3, .6, -.5, 1.3], aL: [.3, .6, -.5, 1.3] })], [.8, null]], R: [[.18, 'p', .58, .10, .38, 0, .5], [.34, 'p', .66, .06, .22, 0, .5], [.5, 'p', .4, .1, .02, 0, .4], [.7, '-']], L: [[.05, 'g', .1, -.12, 0, 0, .4], [.5, 'g', .1, -.12, 0, -.2, .4], [.66, '-']] },
    spin: { d: .6, b: [[0, null], [.14, KP({ h: [0, .82, .08], r: [.22, .2, .05], s: [.1, .4, .10], aR: [1.0, .1, -.4, .6], aL: [.8, .1, .6, .7] })], [.34, KP({ h: [0, .85, 0], r: [.12, .1, .22], s: [0, .2, .2], aR: [.8, .1, .3, .9], aL: [.8, .1, -.5, .9] })], [.6, null]], R: [[1, '-']], L: [[1, '-']] },
    over: { d: .95, b: [[0, null], [.16, KP({ h: [0, .90, 0], r: [0, 0, -.12], s: [0, 0, -.22], hd: [0, -.75], aR: [.9, .2, .5, 1.1], aL: [.9, .2, .5, 1.1] })], [.5, KP({ h: [0, .88, 0], r: [0, .3, -.16], s: [0, .3, -.20], hd: [.4, -.7], aR: [1.1, .2, .2, .9], aL: [1.1, .2, .2, .9] })], [.95, null]], R: [[1, '-']], L: [[1, '-']] },
    slip: { d: .8, b: [[0, null], [.16, KP({ h: [-.12, .74, .04], r: [.10, 0, -.36], s: [0, 0, .24], hd: [null, .3], aR: [1.25, .1, .5, .5], aL: [1.15, .1, .3, .5] })], [.38, KP({ h: [-.10, .72, .10], r: [.24, .3, -.22], s: [.1, .3, .28], aR: [.9, .1, -.5, .4], aL: [1.3, .1, .4, .6] })], [.8, null]], R: [[.10, 'g', .42, .22, 0, .15, .3], [.46, 'g', .42, .22, 0, 0, .3], [.62, '-']], L: [[.16, 'g', .30, -.18, 0, .1, .3], [.40, 'g', .30, -.18, 0, 0, .3], [.56, '-']] },
  };
  const S_SIT = KP({ h: [-.05, .17, 0], r: [0, 0, -.42], s: [0, 0, .34], hd: [0, .15], aR: [.35, 0, -.75, .15], aL: [.35, 0, -.75, .15], fR: [.60, .08, .16, .25, .3, .3], fL: [.48, .08, -.18, .1, .3, .3] });
  const S_KNEEL = KP({ h: [0, .50, 0], r: [0, 0, .22], s: [0, 0, .28], hd: [0, .1], aR: [.3, 0, .5, .5], aL: [.3, 0, .5, .5], fR: [.30, .078, .12, 0, .1, .1], fL: [-.38, .13, -.12, -1.1, .1, .1] });
  const S_PRONE = KP({ h: [0, .16, 0], r: [.15, 0, 1.42], s: [0, 0, -.12], hd: [.3, -.5], aR: [.9, 0, 1.6, 1.0], aL: [.9, 0, 1.6, 1.0], fR: [-.80, .12, .12, -1.35, .1, .1], fL: [-.74, .15, -.14, -1.35, .1, .2] });
  // 倒れる {t0, dur, s, ty}
  function fall(k) {
    const d = c.t - k.t0, D = k.dur, g = D - .55; if (d < 0 || d > D) return; const s = k.s || 1;
    if (k.ty === 'butt') { seq([[0, null], [.22, KP({ h: [-.10, .55, 0], r: [.1, 0, -.35], s: [0, 0, .4], aR: [1.2, 0, -.5, .3], aL: [1.2, 0, .3, .5], fR: [.55, .08, .2, .2, .3, .2], fL: [.42, .08, -.2, .1, .3, .2] })], [.42, S_SIT], [Math.max(.6, g), S_SIT], [Math.max(.6, g) + .28, S_KNEEL], [D, null]], d, s); return; }
    seq([[0, null], [.14, KP({ h: [.05, .80, 0], r: [.15, 0, .45], s: [0, 0, .3], hd: [0, .2], aR: [.7, 0, 1.0, .7], aL: [.7, 0, .7, .7], fR: [-.45, .30, .1, -1.0, .1, .1], fL: [-.20, .16, -.1, -.7, .1, .1] })], [.34, KP({ h: [.10, .42, 0], r: [.2, 0, 1.15], s: [0, 0, 0], hd: [0, -.3], aR: [.5, 0, 1.7, .6], aL: [.5, 0, 1.6, .6], fR: [-.68, .34, .1, -1.3, .1, .1], fL: [-.60, .22, -.1, -1.2, .1, .1] })], [.50, S_PRONE], [Math.max(.72, g * .55), S_PRONE], [Math.max(.98, g), k.hurt ? KP_ANKLE : S_SIT], [Math.max(1.25, g + .28), S_KNEEL], [D, null]], d, s);
  }
  const KP_ANKLE = KP({ h: [0, .17, 0], r: [.2, 0, .1], s: [.1, 0, .75], hd: [0, .4], aR: [.2, 0, .9, .4], aL: [.2, 0, .9, .4], fR: [.42, .10, .10, 0, .2, .3], fL: [.62, .08, -.16, .2, .3, .3] });
  // 滑りこみ {t0, dur, ft, up:立ち上がりの長さ}
  const S_SLIDE = KP({ h: [-.12, .20, 0], r: [.18, 0, -.80], s: [-.1, 0, .52], hd: [0, .1], aR: [1.0, 0, -.6, .2], aL: [1.2, 0, .5, .5], fR: [.74, .10, .06, .30, .2, .1], fL: [.14, .13, -.26, -.7, .5, 1.0] });
  function slide(k) { const d = c.t - k.t0, e = k.dur; seq([[-.10, null], [.10, KP({ h: [0, .58, 0], r: [.1, 0, -.25], s: [0, 0, .3], aR: [1.0, 0, -.5, .4], aL: [.9, 0, .5, .6], fR: [.62, .16, .06, .1, .2, .1], fL: [-.12, .10, -.14, -.5, .3, .4] })], [.20, S_SLIDE], [e, S_SLIDE], [e + .26, S_KNEEL], [e + .55, null]], d, k.ft || 1); }
  // 立ったままの奪いあい {t, ft}
  function tackle(k) { const d = c.t - k.t, s = k.ft; if (d < -.22 || d > .5) return; const f = s > 0 ? 0 : 1; body(s > 0 ? KP_TK : mir(KP_TK), sm((d + .2) / .18) * sm((.45 - d) / .3)); feet([[0, k.hit ? 'b' : 'p', k.hit ? -.02 : .68, k.hit ? .12 * s : .06 * s, .02, .05, 1.1], [.10, 'p', .60, .02, .04, 0, .8], [.3, '-']], f, d, c.a, 1, v => k.t + v, null, .18, .1); }
  const KP_TK = KP({ h: [.06, .80, 0], r: [-.10, .15, .02], s: [0, -.1, .22], hd: [null, .45], aR: [.7, .1, -.3, .7], aL: [.85, .1, .5, .7] });

  /* ---------- 頭で ---------- */
  // {t, z:ボールの高さ, ty:'stand|jump|dive', lose}
  const KP_CROUCH = KP({ h: [0, .74, 0], r: [null, null, .22], s: [null, null, .22], aR: [.4, 0, -.7, .5], aL: [.4, 0, -.7, .5] }), KP_AIR = KP({ h: [0, .93, 0], r: [0, 0, -.10], s: [0, 0, -.24], aR: [.85, .3, .5, 1.3], aL: [.85, .3, .5, 1.3], fR: [-.22, .30, .10, -.9, .1, .1], fL: [-.05, .19, -.10, -.7, .1, .1] }), KP_NOD = KP({ h: [0, .93, 0], r: [0, 0, .10], s: [0, 0, .34], hd: [null, .30], aR: [.8, .3, -.3, 1.2], aL: [.8, .3, -.3, 1.2], fR: [.05, .20, .10, -.6, .1, .1], fL: [-.08, .24, -.10, -.8, .1, .1] });
  const KP_DHEAD = KP({ h: [0, .62, 0], r: [0, 0, 1.18], s: [0, 0, .05], hd: [0, -.75], aR: [.9, 0, 1.1, .5], aL: [.9, 0, 1.1, .5], fR: [-.72, .55, .1, -1.3, .1, .1], fL: [-.66, .70, -.1, -1.3, .1, .3] });
  function head(k) {
    const d = c.t - k.t; if (d < -.75 || d > 1.7) return;
    if (k.ty === 'dive') { off(k, d, .75, .25); seq([[-.42, null], [-.24, KP_CROUCH], [-.02, KP_DHEAD], [.10, KP_DHEAD], [.36, S_PRONE], [.95, S_PRONE], [1.25, S_KNEEL], [1.6, null]], d, 1); return; }
    const need = k.z + .11 - 1.68 * c.sc, L = cl(need + (k.lose ? -.12 : 0), 0, .82), up = Math.sqrt(2 * L / G) || 0; off(k, d, .20, .3);
    if (L < .07) { seq([[-.30, null], [-.12, KP({ s: [0, 0, -.26], hd: [null, -.2], aR: [.6, .2, .2, .9], aL: [.6, .2, .2, .9] })], [.02, KP({ s: [0, 0, .32], hd: [null, .35], aR: [.6, .2, -.4, .9], aL: [.6, .2, -.4, .9] })], [.32, null]], d, 1); return; }
    seq([[-up - .30, null], [-up - .07, KP_CROUCH], [-up * .5, KP_AIR], [-.06, KP_AIR], [.05, k.lose ? KP_AIR : KP_NOD], [up, KP({ h: [0, .92, 0], fR: [.02, .10, .12, -.3, .1, .1], fL: [.02, .10, -.12, -.3, .1, .1] })], [up + .10, KP({ h: [0, .80, 0], r: [null, null, .18] })], [up + .34, null]], d, 1);
    if (Math.abs(d) < up) c.lift = L - .5 * G * d * d;
  }
  // 体をボールにぴったり合わせる（最大 mx まで、画面の上だけで寄せる）
  function off(k, d, front, wd) { TL.ball(c.tl, k.t, BC); TL.P(c.tl, c.i, k.t, Qc); const a = Qc[2], ex = BC[0] - (Qc[0] + Math.cos(a) * front), ey = BC[1] - (Qc[1] + Math.sin(a) * front), m = Math.hypot(ex, ey), q = m > .7 ? .7 / m : 1, w = sm((d + wd + .1) / wd) * sm((wd + .35 - d) / (wd + .1)); c.dx += ex * q * w; c.dy += ey * q * w; }

  /* ---------- キーパー ---------- */
  // {t0:踏みきり, t:触る時, x,y,z:触る場所, res:'catch|parry|miss', end}
  function dive(k) {
    const d = c.t - k.t, pre = k.t - k.t0; if (d < -pre - .05 || d > 2.0) return;
    TL.P(c.tl, c.i, k.t, Qc); const a = Qc[2], ca = Math.cos(a), sa = Math.sin(a), rx = k.x - Qc[0], ry = k.y - Qc[1], lf = rx * ca + ry * sa, ll = -rx * sa + ry * ca, s = ll >= 0 ? 1 : -1, z = Math.max(.12, k.z);
    const dl = Math.abs(ll), D = Math.hypot(dl, z - .85), u = dl > .05 ? Math.atan2(dl, Math.max(.1, z - .35)) : 0, big = z > 1.5 ? sm((dl - .75) / .6) : sm((dl - .35) / .5) || (z < .4 ? .6 : 0), roll = Math.min(1.62, u) * big;
    // 腰をどこに置けば手が届くか
    const reach = 1.02, hz = cl(dl - Math.sin(roll) * reach, -.3, 2.2), hy = big > .3 ? cl(z - Math.cos(roll) * reach, .20, 1.25) : cl(z > 1.55 ? .93 + (z - 1.9) * .8 : .60 + z * .22, .42, 1.35);
    const w = sm((d + pre) / Math.max(.12, pre * .92)), land = sm((d - .02) / .30), rise = k.res === 'catch' ? 1.35 : 1.05, up = sm((d - rise) / .5), keep = 1 - up, g = keep * w;
    const Y = lerp(hy, big > .3 ? .20 : .88, big > .3 ? land : sm(d / .4)), Rr = roll * (1 + .12 * land);
    A[0] += (cl(lf, -.5, .8) * .7 - A[0]) * g; A[1] += (Y - A[1]) * g; A[2] += (s * hz - A[2]) * g; A[3] += (s * Rr * .82 - A[3]) * g; A[4] += (0 - A[4]) * g; A[5] += (.12 - A[5]) * g; A[6] += (s * Rr * .12 - A[6]) * g; A[7] *= 1 - g; A[8] += (.10 - A[8]) * g; A[9] += (s * .15 - A[9]) * g; A[10] += (0 - A[10]) * g; A[11] += (-s * .25 * big - A[11]) * g;
    // 足：踏みきった足が後に残り、もう片方の膝が上がる
    if (big > .3) for (let f = 0; f < 2; f++) { const nearF = (f ? -1 : 1) === s, L = (hz - Math.sin(Rr) * (nearF ? .62 : .80)) * s, F = nearF ? .30 : -.02, H = Math.max(.09, Y - Math.cos(Rr) * (nearF ? .55 : .80) + (nearF ? .08 : 0) + .06), m = W[f], tk = nearF ? g : g * sm((d + pre * .5) / Math.max(.1, pre * .5)); m.x += (c.x + F * c.ca - L * c.sa - m.x) * tk; m.y += (c.y + F * c.sa + L * c.ca - m.y) * tk; m.h += (H - m.h) * tk; m.p += (-.7 - m.p) * tk; if (tk > .4) m.pl = 0; }
    else if (z > 1.9) c.lift = 0;
    // 手はボールへ
    const hold = k.res === 'catch' ? keep : sm((.28 - d) / .22), hw = sm((d + pre * .75) / Math.max(.1, pre * .7)) * hold; let bx = BL[0], by = BL[1], bz = BL[2] + .11; if (d < 0 || k.res !== 'catch') { const q = sm((d + .12) / .12); bx = lerp(k.x, bx, d < 0 ? q * .6 : 0); by = lerp(k.y, by, d < 0 ? q * .6 : 0); bz = lerp(z + .11, bz, d < 0 ? q * .6 : 0); }
    for (let h = 0; h < 2; h++) { const sd = h ? -1 : 1; hand(h, bx, by, bz, .09 * sd, hw * (k.res === 'miss' && sd !== s ? .4 : 1)); A[12 + h * 4] += (.9 - A[12 + h * 4]) * (1 - hw) * g; }
  }
  function hand(h, x, y, z, side, w) { if (w <= 0) return; const dx = x - c.x, dy = y - c.y, H = HN[h]; H[0] = (dx * c.ca + dy * c.sa) / c.sx; H[1] = z / c.sc; H[2] = (-dx * c.sa + dy * c.ca) / c.sx + side; H[3] = Math.max(H[3], w); }
  // 正面で受ける・持っている {t0, t1}
  const KP_CATCH = KP({ h: [0, .84, 0], r: [null, null, .14], s: [null, null, .22] });
  function hold(k) { const d = c.t - k.t0, e = k.t1 - c.t; if (d < -.22 || e < -.2) return; const w = sm((d + .2) / .2) * sm((e + .05) / .1); if (k.low) body(KP_LOW, sm((d + .24) / .22) * sm((.5 - d) / .35)); else body(KP_CATCH, sm((d + .24) / .22) * sm((.7 - d) / .4)); for (const h of [0, 1]) hand(h, BL[0], BL[1], BL[2] + .11, h ? -.10 : .10, w); }
  const KP_LOW = KP({ h: [.05, .50, 0], r: [0, 0, .55], s: [0, 0, .60], hd: [0, -.1], fR: [.12, .078, .14, 0, .1, .2], fL: [-.30, .13, -.14, -1.0, .1, .5] });
  // 手で投げる（キーパー・スローイン） {t, ty:'roll|throw|ti'}
  function toss(k) {
    const d = c.t - k.t; if (d < -(k.pre || .7) || d > .55) return;
    if (k.ty === 'ti') { const w = sm((d + (k.pre || .7)) / .35) * sm((.35 - d) / .25), b = sm((d + .42) / .26) * (1 - sm((d + .14) / .14)), g = sm((d + .14) / .16); A[1] += (.915 - A[1]) * w; A[5] += (-.10 * b + .10 * g - A[5]) * w; A[8] += (-.42 * b + .38 * g - A[8]) * w; for (const h of [0, 1]) { const H = HN[h]; if (d < 0) hand(h, BL[0], BL[1], BL[2] + .10, h ? -.11 : .11, w); else { H[0] = .62; H[1] = 1.50; H[2] = h ? -.12 : .12; H[3] = Math.max(H[3], w); } } return; }
    const w = sm((d + .55) / .3) * sm((.45 - d) / .3), e = sm((d + .30) / .28), low = k.ty === 'roll'; body(low ? KP({ h: [.1, .66, 0], r: [0, 0, .40], s: [0, -.2, .45] }) : KP({ h: [0, .90, 0], r: [0, 0, .05], s: [0, lerp(.6, -.5, e), .10] }), w); const a = low ? [.15, 0, lerp(-1.1, 1.2, e), .1] : [lerp(1.3, 1.6, e), .2, lerp(-.8, 1.2, e), lerp(1.2, .3, e)]; for (let j = 0; j < 4; j++) { A[12 + j] += (a[j] - A[12 + j]) * w; } HN[0][3] *= 1 - w; HN[1][3] *= 1 - w * sm((d + .1) / .1); A[16] += (.9 - A[16]) * w; A[18] += (.6 - A[18]) * w;
  }

  /* ---------- しぐさ ---------- */
  const KP_HOP = KP({ h: [0, .90, 0], r: [0, 0, .12], s: [0, 0, .20], hd: [0, .3], aR: [1.1, .1, .3, .6], aL: [1.1, .1, -.1, .6], fR: [.28, .34, .12, -.3, .1, .1], fL: [-.30, .38, -.12, -1.0, .1, .2] }), armUp = [2.75, .2, .1, .25], KP_LAMENT = KP({ h: [0, .90, 0], r: [0, 0, -.08], s: [0, 0, -.12], hd: [0, -.25] }), KP_BEND = KP({ h: [-.12, .84, 0], r: [0, 0, .62], s: [0, 0, .45], hd: [0, .2], aR: [.25, 0, .95, .35], aL: [.25, 0, .95, .35] });
  const KP_KNEE = KP({ h: [.02, .50, 0], r: [0, 0, -.22], s: [0, 0, -.14], hd: [0, -.35], aR: [1.75, 0, .1, .35], aL: [1.75, 0, .1, .35], fR: [-.36, .10, .16, -1.45, .1, .25], fL: [-.36, .10, -.16, -1.45, .1, .25] }), KP_PLANE = KP({ s: [0, 0, .05], hd: [0, -.15], aR: [1.55, 0, 0, .05], aL: [1.55, 0, 0, .05] }), KP_HUG = KP({ r: [0, 0, .12], s: [0, 0, .12], aR: [1.15, .6, 1.1, .7], aL: [1.15, .6, 1.1, .7] }), KP_FLEX = KP({ s: [0, 0, -.06], hd: [0, -.15], aR: [1.5, 0, .1, 2.0], aL: [1.5, 0, .1, 2.0] });
  function gest(k) {
    const d = c.t - k.t0, D = k.dur; if (d < 0 || d > D) return; const w = sm(d / .25) * sm((D - d) / .3), s = k.s || 1, o = s > 0 ? 12 : 16;
    const put = (i, v, q) => { for (let j = 0; j < 4; j++) A[i + j] += (v[j] - A[i + j]) * (q == null ? w : q); };
    switch (k.ty) {
      case 'call': put(o, [2.55, .2, .15, .3 + .15 * Math.sin(d * 9)]); break;
      case 'point': put(o, [.55, .3, 1.35, .08]); break;
      case 'clap': { const q = Math.sin(d * 15) * .5 + .5; for (const h of [0, 1]) { const H = HN[h]; H[0] = .36; H[1] = k.hi ? 1.78 : 1.32; H[2] = (h ? -1 : 1) * (.03 + .13 * q); H[3] = w; } break; }
      case 'lament': body(KP_LAMENT, w); for (const h of [0, 1]) { const H = HN[h]; H[0] = .02; H[1] = 1.72; H[2] = h ? -.13 : .13; H[3] = w; } break;
      case 'bend': body(KP_BEND, w * (1 - sm((c.sp - .6) / 1))); break;
      case 'hips': for (const h of [0, 1]) { const H = HN[h]; H[0] = .02; H[1] = 1.02; H[2] = h ? -.20 : .20; H[3] = w * (1 - sm((c.sp - 1.5) / 1.5)); } break;
      case 'whistle': { const H = HN[0]; H[0] = .15; H[1] = 1.58; H[2] = .04; H[3] = w * sm((.75 - d) / .2); if (d > .5) put(16, k.up ? armUp : [1.45, .2, .5, .05], sm((d - .5) / .25) * sm((D - d) / .3)); break; }
      case 'card': put(12, [2.8, .2, .15, .12]); break;
      case 'adv': put(12, [.9, .3, 1.2, .1]); put(16, [.9, .3, 1.2, .1]); break;
      case 'knee': { const g = sm(d / .28) * sm((D - d) / .45); body(KP_KNEE, g); if (g > .6) { A[12] += .12 * Math.sin(d * 9); A[16] += .12 * Math.sin(d * 9 + 1); } break; }
      case 'plane': body(KP_PLANE, w); A[3] += w * .22 * Math.sin(d * 2.6); break;
      case 'fist': { const n = .72, q = (d % n) / n, L = .34 * 4 * q * (1 - q) * w, m = q < .5 ? sm(q * 2) : sm(2 - q * 2); if (k.jump) c.lift = L; body(KP({ s: [0, 0, -.10], hd: [0, -.2] }), w); put(o, [lerp(.6, 2.7, m), .2, .4, lerp(1.9, .5, m)]); break; }
      case 'sky': body(KP({ hd: [0, -.6], s: [0, 0, -.12] }), w); put(12, [2.75, .1, .25, .08]); put(16, [2.75, .1, .25, .08]); break;
      case 'flex': body(KP_FLEX, w); break;
      case 'thumb': body(KP({ hd: [0, -.1], s: [0, 0, -.05] }), w); for (const h of [0, 1]) { const H = HN[h]; H[0] = .17; H[1] = 1.32 + .02 * Math.sin(d * 12); H[2] = h ? -.12 : .12; H[3] = w; } break;
      case 'hug': body(KP_HUG, w); { const q = (d * 1.7 + c.i * .13) % 1; c.lift = Math.max(0, .16 * 4 * q * (1 - q)) * w * (k.jump ? 1 : 0); } break;
      case 'wall': { for (const h of [0, 1]) { const H = HN[h]; H[0] = .15; H[1] = .93; H[2] = h ? -.05 : .05; H[3] = w; } if (k.jt && Math.abs(c.t - k.jt) < .27) { const e = c.t - k.jt; c.lift = Math.max(0, .36 - .5 * G * e * e); } break; }
      case 'post': body(KP({ h: [-.04, .82, 0], r: [0, 0, -.06], s: [0, 0, .20], aR: [1.05, .1, -.35, .9], aL: [1.05, .1, -.35, .9] }), w); spread(.22, w); break;
      case 'push': body(KP({ h: [.05, .85, 0], r: [0, 0, .26], s: [0, 0, .12], aR: [.35, .3, 1.15, .55], aL: [.35, .3, 1.15, .55] }), w); break;
      case 'shoulder': body(s > 0 ? KP({ h: [0, .86, .06], r: [.26, .1, .10], s: [.10, 0, .1], aR: [.12, 0, .1, .6], aL: [.9, 0, -.2, .7] }) : mir(KP({ h: [0, .86, .06], r: [.26, .1, .10], s: [.10, 0, .1], aR: [.12, 0, .1, .6], aL: [.9, 0, -.2, .7] })), w); break;
      case 'stagger': body(KP({ h: [0, .82, 0], r: [.2 * s, 0, .30], s: [.1 * s, 0, .2], aR: [1.1, .1, .4 * s, .6], aL: [1.1, .1, -.4 * s, .6] }), w); break;
      case 'tip': c.lift = .02; put(12, armUp); break;
      case 'hop': { const q = d / D; c.lift = (k.h || .42) * 4 * q * (1 - q); body(KP_HOP, w); break; }
    }
  }
  function react(k) {
    const r = R[k.ty]; if (!r) return; const q = r.d / k.dur, d = (c.t - k.t0) * q, s = k.s || 1; if (d < -.05 || d > r.d + .1) return;
    seq(r.b, d, s); const T = v => k.t0 + v / q, ease = K => cl(K[0][0] - .01, .06, .15); feet(r.R, s > 0 ? 0 : 1, d, c.a, s, T, null, ease(r.R), .1); feet(r.L, s > 0 ? 1 : 0, d, c.a, s, T, null, ease(r.L), .1);
  }
  // オーバーヘッド・ボレーの体 {t, ft, z}
  function acro(k) {
    const d = c.t - k.t, s = k.ft; if (k.ty === 'bike') {
      if (k.z) c.lift = cl(k.z / c.sc - 1.86, -.42, .34) * sm((d + .30) / .24) * sm((.32 - d) / .28);   // 打つ高さに体を合わせる
      off(k, d, -.30, .28); seq([[-.55, null], [-.34, KP_CROUCH], [-.16, KP({ h: [-.10, 1.05, 0], r: [0, 0, -.95], s: [0, 0, .2], hd: [0, -.3], aR: [1.0, 0, -.5, .3], aL: [1.0, 0, -.5, .3], fR: [.25, 1.05, .1, .2, .1, .1], fL: [.60, 1.45, -.1, .3, .1, .1] })], [0, KP({ h: [-.12, 1.05, 0], r: [0, 0, -1.55], s: [0, 0, .25], hd: [0, .1], aR: [1.2, 0, -.6, .2], aL: [1.2, 0, -.6, .2], fR: [-.10, 1.86, .06, .5, .1, .1], fL: [.55, 1.10, -.1, .3, .1, .1] })], [.14, KP({ h: [-.10, .85, 0], r: [0, 0, -1.5], s: [0, 0, .5], hd: [0, .4], aR: [.9, 0, -.9, .2], aL: [.9, 0, -.9, .2], fR: [.30, 1.45, .06, .5, .1, .1], fL: [.60, .85, -.1, .3, .1, .1] })], [.34, S_SIT], [1.1, S_SIT], [1.35, S_KNEEL], [1.65, null]], d, s); return;
    }
    // 横に倒れながらのボレー
    off(k, d, .45, .25); if (k.big) { seq([[-.45, null], [-.20, KP({ h: [0, .86, 0], r: [-.35, .4, .05], s: [0, -.3, .1], aR: [.8, 0, -.5, .5], aL: [1.3, 0, .4, .4] })], [0, KP({ h: [0, .88, 0], r: [-.85, .2, .05], s: [.1, -.2, .12], aR: [.9, 0, -.7, .4], aL: [1.4, 0, .5, .4] })], [.18, KP({ h: [0, .80, 0], r: [-.70, -.4, .1], s: [.1, .2, .15], aR: [.9, 0, -.5, .4], aL: [1.3, 0, .2, .4] })], [.5, null]], d, s); }
  }
  const FN = { skill, kick, touch, trap, head, dive, hold, toss, fall, slide, tackle, gest, react, acro };
  const ORD = { gest: 1, react: 2, touch: 3, trap: 4, skill: 5, tackle: 6, hold: 7, kick: 8, head: 9, acro: 7.5, toss: 10, dive: 11, slide: 12, fall: 13 };
  const cur = [];

  /* ---------- まとめ：骨に入れて、置く ---------- */
  const P = HUMAN.newPose();
  function pose(tl, i, t, f, o) {
    c.tl = tl; c.i = i; c.t = t; c.sc = f.sc; c.sx = f.sc * f.wk; c.dx = c.dy = 0; o = o || {};
    // 今と、その前後に重なる動き
    const L = tl.acts[i]; cur.length = 0; let turn = 0, tw = 0;
    for (let n = L.length - 1; n >= 0; n--) { const a = L[n]; if (a.t0 > t + 1.2) continue; if (a.t0 < t - 14) break; if ((a.t1 || a.t0 + (a.dur || .6)) + 2 < t) continue; cur.push(a); }
    base(o);
    // 蹴る前には、蹴る方へ体を向ける
    for (const a of cur) if (a.k === 'kick' && a.ty !== 'heel') { const d = t - a.t, w = sm((d + .34) / .28) * sm((.42 - d) / .3) * (.55 + .35 * a.pw); if (w > 0) { const e = wrap(a.dir - c.a); turn = cl(e, -1.5, 1.5) * w; tw = 1; } } else if (a.k === 'head' || a.k === 'toss') { const d = t - a.t, w = sm((d + .3) / .25) * sm((.4 - d) / .3) * .7; if (w > 0 && a.dir != null) turn = cl(wrap(a.dir - c.a), -1.3, 1.3) * w; }
    if (turn) { c.a += turn; c.ca = Math.cos(c.a); c.sa = Math.sin(c.a); A[9] -= turn; }
    if (cur.length > 1) cur.sort((a, b) => ORD[a.k] - ORD[b.k]);
    for (const a of cur) { for (let q = 0; q < 2; q++) { W0[q].px = null; Object.assign(W0[q], W[q]); } FN[a.k](a); }   // 前の動きの形から始まり、そこへ戻る（2つの動きが重なっても足が飛ばない）
    // 足を体の座標に直す。着いた足が体から離れたら、かかとを上げて届かせる
    const X = c.x + c.dx, Y = c.y + c.dy, hx = A[0], hz = A[2];
    for (let q = 0; q < 2; q++) { const w = W[q]; if (w.pl && w.px != null) reach(w, q ? -1 : 1); }
    for (let q = 0; q < 2; q++) { const w = W[q], F = q ? P.fL : P.fR, dx = w.x - (w.pl ? X : c.x), dy = w.y - (w.pl ? Y : c.y); F[0] = (dx * c.ca + dy * c.sa) / c.sx; F[1] = w.h / c.sc + (w.pl ? 0 : c.lift); F[2] = (-dx * c.sa + dy * c.ca) / c.sx; F[3] = w.p; F[4] = cl((q ? -1 : 1) * wrap(w.a - c.a), -.95, 1.35); F[5] = w.k || .1; if (F[1] < .062) F[1] = .062; }
    // 腰の高さ：着いている足に届くところまで下げる
    let hy = A[1] + c.lift; if (!c.lift) for (let q = 0; q < 2; q++) { const w = W[q], F = q ? P.fL : P.fR, sd = q ? -1 : 1; if (!w.pl) continue; const du = Math.hypot(F[0] - hx, F[2] - hz - sd * .095); const lim = F[1] + Math.sqrt(Math.max(.02, .7056 - Math.min(du * du, .60))) + .034; if (hy > lim) hy = lerp(hy, Math.max(lim, Math.min(hy, .80)), w.e == null ? 1 : w.e); }
    P.hip[0] = hx; P.hip[1] = hy; P.hip[2] = hz; P.hr[0] = A[3]; P.hr[1] = -A[4]; P.hr[2] = -A[5]; P.sp[0] = A[6]; P.sp[1] = -A[7]; P.sp[2] = -A[8]; P.hd[0] = A[11]; P.hd[1] = -A[9]; P.hd[2] = -A[10];
    for (let j = 0; j < 4; j++) { P.aR[j] = A[12 + j]; P.aL[j] = A[16 + j]; }
    P.hR = HN[0][3] > .01 ? HN[0] : null; P.hL = HN[1][3] > .01 ? HN[1] : null;
    HUMAN.apply(f, P); f.root.position.set(X - 52.5, 0, Y - 34); f.root.rotation.y = -c.a;
    return c;
  }
  return { pose, KP, sm };
})();

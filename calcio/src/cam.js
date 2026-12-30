// ===== カメラ =====
/* それぞれのカメラは「時刻を入れると、置き場所と向きが決まる」だけの式。帯の先の時刻も読めるので、
   ふるえも遅れもなく、ボールの行く先へなめらかに先回りできる。スローでもリプレイでも同じ式を使う */
const CAM = (function () {
  const PI = Math.PI, D2R = PI / 180, cl = TL.cl, wrap = TL.wrap, lerp = (a, b, k) => a + (b - a) * k, sm = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);
  const Q = [0, 0, 0, 0, 0, 0, 0], B = [0, 0, 0, 0, 0, 0], KN = [-1, -.6, -.25, 0, .25, .6, 1], KW = [.07, .13, .19, .22, .19, .13, .07];
  let S = null, lo = 0, hi = 1e9, nc = 0;
  // 瞬間移動（キックオフの整列など）をまたいで平均しない
  function seg(t) { const L = S.tl.bcut; if (t >= lo && t < hi && nc === L.length) return; nc = L.length; lo = 0; hi = 1e9; for (const c of L) { if (c <= t) lo = Math.max(lo, c); else if (c < hi) hi = c - .02; } }
  const tc = u => cl(u, lo, Math.min(hi, TL.now(S.tl)));
  let ma = 0, mb = 1e9; const mc = u => cl(u, ma, Math.min(mb, TL.now(S.tl)));   // 選手は、その選手が置き直された時だけ区切る
  function ms(i, t) { ma = 0; mb = 1e9; for (const c of S.tl.pc[i]) if (c <= t) ma = c; else { mb = c - .02; break; } }
  // なめらかにしたボール・選手（w 秒の前後の平均）
  function ball(t, w, o) { seg(t); o = o || {}; let x = 0, y = 0, z = 0; for (let k = 0; k < 7; k++) { TL.ball(S.tl, tc(t + KN[k] * w), B); x += B[0] * KW[k]; y += B[2] * KW[k]; z += B[1] * KW[k]; } o.x = x - 52.5; o.y = y + .11; o.z = z - 34; TL.ball(S.tl, tc(t), B); o.own = B[3]; return o; }
  function man(i, t, w, o) { ms(i, t); o = o || {}; let x = 0, z = 0; for (let k = 0; k < 7; k++) { TL.P(S.tl, i, mc(t + KN[k] * w), Q); x += Q[0] * KW[k]; z += Q[1] * KW[k]; } o.x = x - 52.5; o.z = z - 34; TL.P(S.tl, i, mc(t), Q); o.a = Q[2]; return o; }
  // 走っている向き（止まっていれば体の向き）
  function head(i, t, w) { ms(i, t); const a = [0, 0, 0, 0, 0, 0, 0], b = [0, 0, 0, 0, 0, 0, 0]; TL.P(S.tl, i, mc(t - w), a); TL.P(S.tl, i, mc(t + w), b); const dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz); let sx = 0, cx = 0; for (let k = 0; k < 7; k++) { TL.P(S.tl, i, mc(t + KN[k] * w), Q); cx += Math.cos(Q[2]) * KW[k]; sx += Math.sin(Q[2]) * KW[k]; } const f = Math.atan2(sx, cx), v = d / (w * 2), k = sm((v - 1) / 2.2); return k > 0 ? f + wrap(Math.atan2(dz, dx) - f) * k : f; }
  const b0 = {}, b1 = {}, b2 = {}, m0 = {}, m1 = {};
  // 追いかけるカメラの向き：撮りはじめから少しずつ回して、急な切り返しでも振り回されないようにする
  function lead(i, u) { ms(i, u); const a = [0, 0, 0, 0, 0, 0, 0], b = [0, 0, 0, 0, 0, 0, 0]; TL.P(S.tl, i, mc(u - .15), a); TL.P(S.tl, i, mc(u + .75), b); const dx = b[0] - a[0], dz = b[1] - a[1]; return Math.hypot(dx, dz) > .9 ? Math.atan2(dz, dx) : null; }
  const toBall = (i, u) => { man(i, u, .06, m1); ball(u + .22, .2, b1); const dx = b1.x - m1.x, dz = b1.z - m1.z; return Math.hypot(dx, dz) > 1.6 ? Math.atan2(dz, dx) : null; };
  function swing(p, i, t, to) { to = to || lead; const st = 1 / 30; seg(t); if (!p.H) { p.T0 = t; const h = to(i, t + (to === lead ? .2 : 0)); p.H = [h == null ? head(i, t, .5) : h]; p.V = 0; } while (p.H.length < (t - p.T0) / st + 2 && p.H.length < 900) { const n = p.H.length, u = p.T0 + n * st, h = p.H[n - 1], g = to(i, u), e = g == null ? 0 : wrap(g - h), w = cl(e * 3.4, -2.3, 2.3); p.V += (w - p.V) * .22; p.H.push(h + p.V * st); } const q = cl((t - p.T0) / st, 0, p.H.length - 1.001), n = q | 0; return p.H[n] + (p.H[n + 1] - p.H[n]) * (q - n); }
  const noise = (t, s) => Math.sin(t * 1.7 + s * 5.1) * .5 + Math.sin(t * 3.1 + s * 2.3) * .3 + Math.sin(t * 6.3 + s * 9.7) * .2;
  // 幅 w・高さ h（m）が d m 先でちょうど入る画角
  const fit = (w, h, d, a) => a < 1 ? cl(2 * Math.atan(Math.max(h / 2 / d, w * .72 / 2 / d / a)) / D2R, 5, 70) : cl(2 * Math.atan(Math.max(h / 2 / d, w / 2 / d / a)) / D2R, 5, 66);
  function put(C, px, py, pz, lx, ly, lz, fov) { C.px = px; C.py = py; C.pz = pz; C.lx = lx; C.ly = ly; C.lz = lz; C.fov = fov; C.roll = 0; C.blur = 0; C.keep = null; C.eye = null; C.own = 0; return C; }
  const dist = C => Math.hypot(C.px - C.lx, C.py - C.ly, C.pz - C.lz);
  const hand = (C, t, k) => { const d = dist(C) * k * Math.tan(C.fov * D2R / 2); C.lx += noise(t, 1) * d; C.ly += noise(t, 2) * d * .7; C.lz += noise(t, 3) * d; C.roll += noise(t * .7, 4) * k * .25; return C; };

  /* ---------- カメラの置き方 ---------- */
  // at(t, 設定 p, 縦横比 a, C)
  const SH = {
    // 放送席：いつもの中継
    tv(t, p, a, C) { const b = ball(t, .8, b0), x = cl(b.x, -43, 43), box = sm((Math.abs(b.x) - 26) / 14); return put(C, x * .9, 15.5, 45 + b.z * .22, x + cl(b.x - x, -4, 4), b.y * .22, b.z * .70 - .6, fit(lerp(24, 20, box), lerp(16.4, 14.2, box), Math.hypot(46 - b.z * .5, 15), a)); },
    // 寄りの中継：看板のすぐ後ろの台から
    tvt(t, p, a, C) { const b = ball(t, .42, b0), x = cl(b.x, -47, 47); put(C, x * .93, 7.6, 40.4, x + cl(b.x - x, -3, 3), .6 + b.y * .3, b.z * .92, 30); C.fov = fit(12.5, 8.8, dist(C), a); C.blur = .5; return hand(C, t, .010); },
    // レール：タッチラインを走る台車。目線は選手の腰
    rail(t, p, a, C) { const b = ball(t, .38, b0), d = p.dir || 1, ez = p.z || 36.4; put(C, cl(b.x - d * 3.2, -50, 50), 1.15, ez, b.x + d * .6, .9 + b.y * .4, b.z, 30); const q = dist(C); C.fov = fit(5.2 + q * .11, 3.3 + q * .05, q, a); C.blur = 1.2; return hand(C, t, .012); },
    // ドリブルの真後ろを追いかける
    chase(t, p, a, C) { const i = p.i, q = man(i, t, .22, m0), h = swing(p, i, t), s = p.s || 1, D = p.d || 3.7, c = Math.cos(h), n = Math.sin(h), v = Math.hypot(...vel(i, t)); put(C, q.x - c * D - n * .75 * s, 1.55 + (p.h || 0), q.z - n * D + c * .75 * s, q.x + c * 5, .75, q.z + n * 5, a < 1 ? 60 : 48); const k = cl(v / 8, 0, 1); C.py += Math.sin(t * 13) * .022 * k; C.lx += noise(t * 2.2, 1) * .16 * k; C.ly += noise(t * 2.6, 2) * .12 * k; C.roll = noise(t * 1.3, 5) * .018 * k; C.keep = i; return C; },
    // 主審の胸につけたカメラ
    ref(t, p, a, C) { const r = man(22, t, .06, m0), b = ball(t, .22, b0), v = Math.hypot(...vel(22, t)), k = cl(v / 5, 0, 1), l0 = Math.max(5, Math.hypot(b.x - r.x, b.z - r.z)), h = swing(p, 22, t, toBall), x = r.x + Math.cos(h) * l0, z = r.z + Math.sin(h) * l0;   // ボールがすぐ横を通っても、首はゆっくり回す
      put(C, r.x, 1.6 + Math.sin(t * 15) * .03 * k, r.z, x, .8 + b.y * .7, z, 40); const q = Math.max(2, dist(C)); C.fov = cl(fit(7 + q * .25, 4.4 + q * .12, q, a), 26, 62); C.lx += noise(t * 2.4, 1) * q * .02 * (k + .3); C.ly += noise(t * 2.9, 2) * q * .018 * (k + .3); C.roll = noise(t * 1.6, 3) * .022 * (k + .2); C.eye = 22; return C; },
    // ワイヤーで空を飛ぶカメラ：攻める方を見おろす
    spider(t, p, a, C) { const b = ball(t, .5, b0), e = ball(t, 1.15, b1), d = p.dir || 1; put(C, cl(e.x - d * 15.5, -60, 60), 8.2, e.z * .74, lerp(b.x, e.x, .4) + d * 6.5, .3, lerp(b.z, e.z, .4) * .92, a < 1 ? 50 : 37); return C; },
    // たて持ちの中継：味方が画面の上へ攻める
    up(t, p, a, C) { const b = ball(t, .5, b0), e = ball(t, 1.1, b1), d = REC.dirAt(S, t, p.team || 0), k = sm((-e.x * d - 22) / 26); put(C, cl(e.x - d * lerp(21, 15, k), -62, 62), lerp(12.5, 14.5, k), e.z * .66, lerp(b.x, e.x, .5) + d * lerp(4.5, 2, k), .3, lerp(b.z, e.z, .5) * .86, a < 1 ? 44 : 32); return C; },
    // ゴール裏
    goal(t, p, a, C) { const b = ball(t, .32, b0), e = ball(t, 1.0, b1), g = p.g, s = p.s || 1, y = cl(b.z * .3, -5, 5) + 4.0 * s, n = .8 * (1 - sm((Math.hypot(b.x - g * 57, b.z - y) - 5) / 9)); put(C, g * 57.0, 2.15, y, g * Math.min(52.6, g * lerp(lerp(b.x, e.x, n), g * 47, .12)), .95 + lerp(b.y, e.y, n) * .6, lerp(b.z, e.z, n) * .9, 40); const q = dist(C); C.fov = fit(8 + q * .16, 4.6 + q * .10, q, a); C.blur = .4; return hand(C, t, .010); },
    // ゴールの上：クロスバーごしに見おろす
    bar(t, p, a, C) { const b = ball(t, .32, b0), e = ball(t, 1.0, b1), g = p.g, n = .75 * (1 - sm((Math.hypot(b.x - g * 55.2, b.z * .75) - 4) / 10)); put(C, g * 55.2, 5.6, lerp(b.z, e.z, n) * .25, lerp(b.x, e.x, n), .6 + lerp(b.y, e.y, n) * .5, lerp(b.z, e.z, n) * .95, 40); const q = dist(C); C.fov = fit(12, 8, q, a); return C; },
    // ネットの中
    net(t, p, a, C) { const b = ball(t, .10, b0), e = ball(t, .7, b1), g = p.g, y = p.z != null ? p.z : -2.7, n = .85 * (1 - sm((Math.hypot(b.x - g * 54.05, b.z - y) - 1.2) / 3)); put(C, g * 54.05, .55, y, lerp(b.x, e.x, n), lerp(b.y, e.y, n) * .9 + .15, lerp(b.z, e.z, n), a < 1 ? 66 : 56); return C; },
    // セットプレー：キッカーの肩ごし
    kick(t, p, a, C) {
      const P = a < 1, g = p.g, k = man(p.i, Math.min(Math.max(t, (p.t0 || 0) + .05), p.t || 1e9), .5, m0), bx = p.bx, bz = p.bz, dx = g * 52.5 - bx, dz = -bz * .9, d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d, z = sm((t - (p.t0 || 0)) / 5);
      // キッカーの背中がいつも画面に入るように、助走の位置に合わせて引く
      const lat = cl(-(k.x - bx) * uz + (k.z - bz) * ux, -2.6, 2.6), bk = cl(-(k.x - bx) * ux - (k.z - bz) * uz, 0, 4), s = p.sd || (p.sd = lat < 0 ? 1 : -1), D = Math.max((p.d || 6.2) * (P ? 1.15 : 1) - z * .7, bk + (P ? 5.4 : 4.1)), sd = P ? lat * .85 + .5 * s : lat * .9 + .38 * s;
      put(C, bx - ux * D - uz * sd, p.h || 1.75, bz - uz * D + ux * sd, bx + ux * d * .8, P ? 1.15 - (d * .8 + D) * .11 : .9, bz + uz * d * .8, 34); C.fov = fit(Math.max(5, d * .42), 5.2, d * .8 + D, a); C.fov = cl(C.fov, P ? 2 * Math.atan(.175 / a) / D2R : 26, 52);
      // 蹴ったあとは、ゴールへ顔を上げる
      const u = sm((t - (p.t || 1e9) - .06) / .5); if (u > 0) { const e = ball(t, .5, b0); C.lx = lerp(C.lx, g * 52.5, u); C.ly = lerp(C.ly, 1.35, u); C.lz = lerp(C.lz, cl(e.z, -3.4, 3.4) * .75, u); if (!P) C.fov = lerp(C.fov, cl(fit(11, 4.8, d + D, a), 12, C.fov), u); }
      return C;
    },
    // 一騎打ち：真横の低い位置から、2人の足もとまで
    duel(t, p, a, C) { const q = man(p.i, t, .16, m0), r = p.j >= 0 ? man(p.j, t, .22, m1) : null, e = ball(t, .10, b0), far = r ? Math.hypot(r.x - q.x, r.z - q.z) : 9, w = r ? sm((3.8 - far) / 1.6) * .42 : 0, x = lerp(lerp(q.x, e.x, .25), r ? r.x : 0, w), z = lerp(lerp(q.z, e.z, .25), r ? r.z : 0, w), an = p.an + (t - p.t0) * (p.w == null ? .16 : p.w), D = p.d || 5.6; put(C, x + Math.cos(an) * D, p.h || .82, z + Math.sin(an) * D, x, .82, z, 30); C.fov = fit(Math.max(2.5, w * 2.4 * far + 1.5), p.hh || (a < 1 ? 2.35 : 2.7), D, a); C.blur = 2.2; C.keep = p.i; return hand(C, t, .008); },
    // 足もとだけの大写し
    // 大わざ：打つ選手をゴールの反対側から待ちかまえ、打ったあとはボールの行方を追う
    acro(t, p, a, C) { const q = man(p.i, t, .14, m0), z = man(p.i, p.t, .06, m1), e = ball(t, .08, b0), k = sm((t - p.t - .05) / .42), an = p.an + (t - p.t) * .08, D = p.d || 6, up = p.up || 1.3, x = z.x + Math.cos(an) * D, y = z.z + Math.sin(an) * D, w = k * .85 * sm((Math.hypot(e.x - x, e.z - y) - 1.8) / 2.6); put(C, x, p.h || .9, y, lerp(q.x, e.x, w), lerp(up, .55 + e.y * .7, k), lerp(q.z, e.z, w), 40); C.fov = lerp(fit(2.9, p.hh || 3.3, Math.max(D * .8, Math.hypot(q.x - x, q.z - y)), a), a < 1 ? 50 : 36, k); C.blur = 1.6 * (1 - k); C.keep = p.i; return hand(C, t, .007); },
    feet(t, p, a, C) { const e = ball(t, .09, b0), q = man(p.i, t, .14, m0), an = p.an + (t - p.t0) * (p.w || .1), x = lerp(e.x, q.x, .45), z = lerp(e.z, q.z, .45), D = p.d || 3.0; put(C, x + Math.cos(an) * D, .30, z + Math.sin(an) * D, x, .42, z, 30); C.fov = fit(1.55, 1.15, D, a); C.blur = 3; C.keep = p.i; return C; },
    // 真上：抜いた道すじがわかる
    top(t, p, a, C) { const e = ball(t, .2, b0), q = man(p.i, t, .25, m0), x = lerp(e.x, q.x, .5), z = lerp(e.z, q.z, .5); put(C, x, 8.5, z + 1.1, x, 0, z, 40); C.fov = fit(4.8, 4.2, 8.5, a); return C; },
    // 顔・上半身
    face(t, p, a, C) { const q = man(p.i, t, .45, m0), h = p.wa != null ? p.wa : head(p.i, t, .45) + (p.an || .32), D = p.d || 4.4, W = p.w || 1.15, H = p.hh || .95, y = p.y || 1.52, z = 1 - .10 * sm((t - (p.t0 || 0)) / 3); put(C, q.x + Math.cos(h) * D, y + .06, q.z + Math.sin(h) * D, q.x, y, q.z, 20); C.fov = fit(W * z, H * z, D, a); C.blur = 3; C.keep = p.i; return hand(C, t, .012); },
    // 走って喜ぶ選手の前を、後ろ向きに走りながら
    run(t, p, a, C) { const q = man(p.i, t, .35, m0), h = p.wa != null ? p.wa : head(p.i, t, 1.0) + (p.an || .3), D = p.d || 4.6; put(C, q.x + Math.cos(h) * D, 1.25, q.z + Math.sin(h) * D, q.x, a < 1 ? 1.42 : 1.12, q.z, 30); C.fov = fit(a < 1 ? 2.2 : 1.9, 2.15, D, a); C.blur = 1.8; C.keep = p.i; C.roll = noise(t * 1.8, 2) * .02; C.py += Math.abs(Math.sin(t * 8)) * .02; return hand(C, t, .03); },
    // まわりを回る
    orbit(t, p, a, C) { const q = man(p.i, t, .9, m0), an = p.an + (t - p.t0) * (p.w || .42), D = p.d || 6.4; put(C, q.x + Math.cos(an) * D, p.h || 1.9, q.z + Math.sin(an) * D, q.x, 1.05, q.z, 40); C.fov = fit(p.ww || 4.6, 3.1, D, a); C.blur = .8; C.keep = p.i; return hand(C, t, .015); },
    // 蹴られたボールの後ろを飛ぶ
    fly(t, p, a, C) { const e = ball(t, .05, b0), f = ball(p.t || 0, .02, b1), g = p.g || 1; let ax = g * 52.5 - f.x, az = -f.z * .75, l = Math.hypot(ax, az) || 1, dx = ax / l, dz = az / l; const h = p.e != null && t > p.e ? ball(p.e, .05, b2) : e, cx = h.x - f.x, cz = h.z - f.z, cd = Math.hypot(cx, cz), w = sm((t - (p.t || 0)) / .45) * sm((cd - 1) / 3); if (w > 0) { dx = lerp(dx, cx / cd, w); dz = lerp(dz, cz / cd, w); } const dy = 0, d = Math.hypot(dx, dz) || 1, D = 3.1; put(C, e.x - dx / d * D, Math.max(.45, e.y * .72 + .55), e.z - dz / d * D, e.x + dx / d * 5, e.y * .75 + .35, e.z + dz / d * 5, a < 1 ? 62 : 52); return C; },
    // キーパーの後ろから
    keeper(t, p, a, C) { const k = man(p.i, Math.min(t, p.t || 1e9), .4, m0), e = ball(t, .16, b0), g = p.g, P = a < 1; put(C, g * (P ? 61 : 57.4), P ? 2.7 : 1.95, k.z + (P ? 1.1 : 1.8) * (p.s || 1), lerp(e.x, k.x, .3), .8 + e.y * .4, lerp(e.z, k.z, .3), 40); C.fov = fit(P ? 7.4 : 7, 4.4, Math.hypot(C.px - k.x, C.pz - k.z) + .6, a); return C; },
    // 選手の目線
    eye(t, p, a, C) { const i = p.i, q = man(i, t, .09, m0), e = ball(t, .14, b0), v = Math.hypot(...vel(i, t)), k = cl(v / 6, 0, 1); let h; if (p.gk) { h = swing(p, i, t, toBall); e.x = q.x + Math.cos(h) * 6; e.z = q.z + Math.sin(h) * 6; } else h = swing(p, i, t); const c = Math.cos(h), n = Math.sin(h), bx = e.x - q.x, bz = e.z - q.z, bd = Math.hypot(bx, bz), w = p.gk ? 1 : sm((bd - 1.2) / 5) * .55, L = 7, tx = lerp(q.x + c * L, e.x, w), tz = lerp(q.z + n * L, e.z, w), far = p.gk ? 0 : sm((bd - 5) / 20), ty = p.gk ? lerp(.9, e.y, .7) : lerp(-.25, .6 + e.y * .5, w) + far * bd * (a < 1 ? .062 : .03); put(C, q.x + c * .10, (p.gk ? 1.5 : 1.62) + Math.sin(t * 13.5) * .035 * k, q.z + n * .10, tx, ty, tz, p.gk ? (a < 1 ? 58 : 46) : a < 1 ? lerp(78, 46, far) : lerp(66, 36, far)); C.roll = Math.sin(t * 6.75) * .018 * k; C.eye = i; return C; },
    // ゴール前をまるごと
    box(t, p, a, C) { const e = ball(t, .7, b0), g = p.g, z = e.z * .22, D = 34; if (a < 1 || p.v) put(C, g * (45 - D), 12.5, z * .4, g * 45.5, .4, z, 40); else put(C, g * 36, 8.8, 40.2, g * 44.5, .8, z * .6 - 1, 40); C.fov = fit(a < 1 ? 26 : 21, a < 1 ? 15 : 12.5, dist(C), a); return C; },
    // コーナーのすぐ後ろ
    corner(t, p, a, C) { const g = p.g, s = p.s, z = sm((t - (p.t0 || 0)) / 3); put(C, g * 53.7, 2.0 - .3 * z, s * 37.4, g * 45.5, .95, s * 9, a < 1 ? 56 : 40); return C; },
    // 客席
    crowd(t, p, a, C) { const u = t - p.t0, e = p.e || 0, x = e ? e * 40 : p.x || 0; if (e) put(C, x, 3.5, -8 + u * 1.1, e * 78, 9, 5 + u * 2.2, 30); else put(C, x - 6 + u * 1.2, 3.5, -20, x + u * 2.4, 9.5, -58, 30); C.fov = fit(11, 7, 32, a); return C; },
    // 空からおりてくる（試合の前）
    crane(t, p, a, C) { const u = sm((t - p.t0) / (p.len || 6)); put(C, lerp(-50, -4, u), lerp(33, 7, u), lerp(37, 39, u), lerp(20, 0, u), lerp(9, .6, u), lerp(-34, 0, u), lerp(a < 1 ? 62 : 52, a < 1 ? 50 : 34, u)); return C; },
    // 全体を上から（作戦板のように）
    plan(t, p, a, C) { const b = ball(t, 1, b0); if (a < 1) { const d = REC.dirAt(S, t, 0); return put(C, b.x * .55 - d * 34, 46, b.z * .15, b.x * .55 + d * 2, 0, b.z * .2, 58); } return put(C, b.x * .55, 50, b.z * .2 + 33, b.x * .55, 0, b.z * .2 + 1, 42); },
    // 推しの選手だけを追う
    oshi(t, p, a, C) { const q = man(p.i, t, .45, m0), e = ball(t, .5, b0), dx = e.x - q.x, dz = e.z - q.z, d = Math.hypot(dx, dz) || 1, k = cl(d, 0, 9) * (a < 1 ? .12 : .30), ux = dx / d, uz = dz / d; const k2 = sm(d / 6), an = Math.atan2(5.2 - uz * 3.2 * k2, -ux * 5.5 * k2), D = 6.6; put(C, q.x + Math.cos(an) * D, 2.35, q.z + Math.sin(an) * D, q.x + ux * k, .95, q.z + uz * k, 40); C.fov = fit(4.6 + k * 1.1, 3.6, D, a); C.blur = .8; C.keep = p.i; return hand(C, t, .012); },
  };
  function vel(i, t) { const a = [0, 0, 0, 0, 0, 0, 0], b = [0, 0, 0, 0, 0, 0, 0]; ms(i, t); TL.P(S.tl, i, mc(t - .15), a); TL.P(S.tl, i, mc(t + .15), b); return [(b[0] - a[0]) / .3, (b[1] - a[1]) / .3]; }
  // 寄りのカメラの角度をえらぶ：ほかの選手がかぶらない所
  function angle(t0, t1, i, j, base, tries, D) {
    let best = base, bs = 1e9; const P = {}, R = {}; for (const dv of tries) { const an = base + dv; let s = Math.abs(dv) * .25; for (let t = t0; t <= t1; t += .22) { man(i, t, .1, P); const cx = P.x + Math.cos(an) * D, cz = P.z + Math.sin(an) * D; if (Math.abs(cx) > 57.5 || Math.abs(cz) > 38) s += 1.5; for (let k = 0; k < Math.min(23, S.n); k++) { if (k === i || k === j) continue; man(k, t, .05, R); const vx = R.x - cx, vz = R.z - cz, u = -(vx * Math.cos(an) + vz * Math.sin(an)), l = Math.abs(-vx * Math.sin(an) + vz * Math.cos(an)); if (u > -.4 && u < D + .3 && l < .7) s += 1.2 - l; } } if (s < bs) { bs = s; best = an; } } return best;
  }
  function use(s) { if (S !== s) { S = s; } lo = 0; hi = -1; }
  function shake(C, t) { if (!S.ev) return; let k = 0; for (let i = REC.evFrom(S, t - .5); i < S.ev.length && S.ev[i].T <= t; i++) { const f = S.ev[i], u = t - f.T; const a = f.t === 'post' ? 1 : f.t === 'goal' ? .8 : f.t === 'block' ? .5 : f.t === 'fall' ? .3 : f.t === 'bump' && f.v > 5 ? .35 : 0; if (a) k = Math.max(k, a * Math.exp(-u * 9)); } if (k > .02) { const d = dist(C) * Math.tan(C.fov * D2R / 2) * .022 * k; C.lx += Math.sin(t * 71) * d; C.ly += Math.sin(t * 83 + 1) * d; } }
  function at(n, t, p, a, C) { (SH[n] || SH.tv)(t, p || {}, a, C); if (C.py < .2) C.py = .2; shake(C, t); return C; }
  return { at, use, angle, ball, man, head, vel, SH, fit, sm, noise, dist };
})();

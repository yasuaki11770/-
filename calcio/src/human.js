// ===== 人の体 =====
// 1人を1枚のなめらかな網（SkinnedMesh）で作る。骨は16本。
// 足と手は「届かせたい場所」から関節の角度を逆算するので（IK）、足はボールや芝にきちんと当たる
const HUMAN = (function () {
  if (!window.THREE) return null;
  const T = THREE, PI = Math.PI, TAU = PI * 2;
  const HIPS = 0, SPINE = 1, CHEST = 2, HEAD = 3, UAR = 4, FAR = 5, HDR = 6, UAL = 7, FAL = 8, HDL = 9, THR = 10, SHR = 11, FTR = 12, THL = 13, SHL = 14, FTL = 15;
  // 骨の付け根（立った姿勢。身長およそ1.8m）
  const BP = [[0, .95, 0], [0, 1.06, 0], [0, 1.22, 0], [0, 1.49, 0], [0, 1.415, .188], [0, 1.135, .188], [0, .885, .188], [0, 1.415, -.188], [0, 1.135, -.188], [0, .885, -.188],
    [0, .915, .095], [0, .48, .095], [0, .075, .095], [0, .915, -.095], [0, .48, -.095], [0, .075, -.095]];
  const PAR = [-1, 0, 1, 2, 2, 4, 5, 2, 7, 8, 0, 10, 11, 0, 13, 14];
  const L_TH = .435, L_SH = .405, L_UA = .28, L_FA = .25, ANK = .075;
  const SEG = 12;
  // 色の場所：0肌 1シャツ 2差し色 3パンツ 4靴下 5靴下の線 6靴 7靴底 8髪 9手袋・手 10白（絵をそのまま出す所） 11はちまき
  const S = { skin: 0, shirt: 1, trim: 2, shorts: 3, sock: 4, sockT: 5, boot: 6, sole: 7, hair: 8, hand: 9, pic: 10, band: 11 };

  /* ---------- 網を作る道具 ---------- */
  function Net() { return { P: [], SI: [], SW: [], SL: [], UV: [], IX: [], n: 0 }; }
  function vert(N, x, y, z, slot, w, uv) {
    N.P.push(x, y, z); const a = w.slice(0, 4); while (a.length < 4) a.push([0, 0]);
    N.SI.push(a[0][0], a[1][0], a[2][0], a[3][0]); N.SW.push(a[0][1], a[1][1], a[2][1], a[3][1]); N.SL.push(slot);
    N.UV.push(uv ? uv[0] : -1, uv ? uv[1] : -1); return N.n++;
  }
  // 輪を積み重ねて筒にする。輪：{c:[x,y,z], a:前後の半径, b:左右の半径, s:色, w:骨の重み, e:角ばり, br:色の切れ目, uv:(角度)=>[u,v]}
  function loft(N, rings, o) {
    o = o || {}; const seg = o.seg || SEG, ax = o.axis || 'y', rows = [];
    for (const r of rings) {
      const row = [], e = 2 / (r.e || 2);
      for (let j = 0; j <= seg; j++) {
        const th = (o.start || 0) + j / seg * TAU, cs = Math.cos(th), sn = Math.sin(th);
        const ca = Math.sign(cs) * Math.pow(Math.abs(cs), e), sb = Math.sign(sn) * Math.pow(Math.abs(sn), e);
        let d = r.f ? r.f(th) : 0;
        const x = ax === 'y' ? r.c[0] + ca * (r.a + d) : r.c[0], y = ax === 'y' ? r.c[1] : r.c[1] + sb * (r.a + d), z = r.c[2] + (ax === 'y' ? sb * (r.b + d) : ca * (r.b + d));
        row.push(vert(N, x, y + (r.fy ? r.fy(th) : 0), z, r.s, r.w, r.uv ? r.uv(j / seg) : null));
      }
      rows.push(row);
    }
    const quad = (a, b, c, d) => { if (o.flip) N.IX.push(a, c, b, b, c, d); else N.IX.push(a, b, c, b, d, c); };
    for (let i = 0; i < rows.length - 1; i++) { if (rings[i].br) continue; for (let j = 0; j < seg; j++) quad(rows[i][j], rows[i][j + 1], rows[i + 1][j], rows[i + 1][j + 1]); }
    const cap = (row, r, rev) => { const c = vert(N, r.c[0], r.c[1], r.c[2], r.s, r.w, r.uv ? r.uv(.5) : null); for (let j = 0; j < seg; j++) { const f = rev !== !!o.flip; if (f) N.IX.push(c, row[j + 1], row[j]); else N.IX.push(c, row[j], row[j + 1]); } };
    if (o.cap0) cap(rows[0], rings[0], true); if (o.cap1) cap(rows[rows.length - 1], rings[rings.length - 1], false);
    return rows;
  }
  const W1 = b => [[b, 1]], W2 = (a, b, k) => k <= 0 ? [[a, 1]] : k >= 1 ? [[b, 1]] : [[a, 1 - k], [b, k]];
  const cl = (v, a, b) => v < a ? a : v > b ? b : v;
  // 頭の形：高さ y（頭の中心から）での前後・左右の半径と、前へのずれ
  const HP = [[-.128, .012, .016, .040], [-.118, .040, .042, .030], [-.092, .070, .064, .016], [-.055, .088, .077, .006], [-.012, .098, .083, 0], [.03, .103, .086, -.003], [.07, .099, .083, -.006], [.102, .080, .068, -.007], [.122, .050, .043, -.007], [.132, .016, .014, -.007]];
  function headAt(y) { if (y <= HP[0][0]) return HP[0].slice(1); for (let i = 0; i < HP.length - 1; i++) { const a = HP[i], b = HP[i + 1]; if (y <= b[0]) { const k = (y - a[0]) / (b[0] - a[0]); return [1, 2, 3].map(j => a[j] + (b[j] - a[j]) * k); } } return HP[HP.length - 1].slice(1); }
  const HC = 1.635;   // 頭の中心の高さ
  const HZ = 1.14;    // 頭は少しだけ大きめ（遠くからでも見わけやすい）
  function hairNet(N, style) {
    const w = W1(HEAD), seg = 16;
    const line = { short: [.066, .004, -.066], buzz: [.070, .006, -.060], spiky: [.062, .0, -.066], long: [.058, -.055, -.150], parted: [.044, -.004, -.070], mohawk: [.074, .012, -.056], band: [.060, -.012, -.085], bun: [.070, .002, -.062], curly: [.056, -.006, -.072] }[style];
    if (!line) return;
    const thick = { short: .014, buzz: .005, spiky: .016, long: .022, parted: .019, mohawk: .004, band: .018, bun: .011, curly: .030 }[style];
    const rowsN = 7, rows = [];
    for (let i = 0; i <= rowsN; i++) {
      const row = [], v = i / rowsN;
      for (let j = 0; j <= seg; j++) {
        const th = j / seg * TAU, f = Math.cos(th);   // f=1 が正面
        let lo = f > 0 ? line[1] + (line[0] - line[1]) * Math.pow(f, .7) : line[1] + (line[2] - line[1]) * Math.pow(-f, .8);
        if (style === 'parted') lo += Math.sin(th) * .02 * Math.max(0, f);
        const y = .131 + (lo - .131) * v, h = headAt(y);
        let t = thick * (v > .92 ? .25 : 1) * (f < -.2 && style === 'long' ? 1.25 : 1);
        if (style === 'spiky') t += (j % 2 ? .020 : 0) * (1 - v * .7) + (i % 2 ? .006 : 0);
        if (style === 'curly') t += Math.sin(th * 7 + i * 2.1) * .006;
        if (style === 'parted' && f > .2) t += .008;
        const top = 1 - v, yy = y + t * (.35 + .9 * top);
        row.push(vert(N, h[2] * HZ + Math.cos(th) * (h[0] + t) * HZ, HC + yy * HZ, Math.sin(th) * (h[1] + t) * HZ, S.hair, w));
      }
      rows.push(row);
    }
    for (let i = 0; i < rowsN; i++) for (let j = 0; j < seg; j++) N.IX.push(rows[i][j], rows[i][j + 1], rows[i + 1][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]);
    { const c = vert(N, -.007 * HZ, HC + (.131 + thick * 1.25) * HZ, 0, S.hair, w); for (let j = 0; j < seg; j++) N.IX.push(c, rows[0][j + 1], rows[0][j]); }
    const ball = (x, y, z, r, sl) => loft(N, [-1, -.7, 0, .7, 1].map(k => ({ c: [x, y + k * r, z], a: r * Math.sqrt(Math.max(.02, 1 - k * k)), b: r * Math.sqrt(Math.max(.02, 1 - k * k)), s: sl || S.hair, w })), { seg: 10, flip: true, cap0: true, cap1: true });
    if (style === 'bun') ball(-.142, HC + .082, 0, .050);
    if (style === 'mohawk') {   // 頭のまん中に、前から後ろへ立てた一列
      const n = 12, rs = []; for (let i = 0; i <= n; i++) { const a = .52 + i / n * 2.25, u = i / n, c = Math.cos(a), sn = Math.sin(a), rr = 1 / Math.sqrt((c * c) / (.110 * .110) + (sn * sn) / (.134 * .134)), hgt = .044 * Math.pow(Math.sin(PI * (u * .92 + .04)), .55) + .004, p = (r, z) => vert(N, -.006 * HZ + c * r * HZ, HC + sn * r * HZ, z * HZ, S.hair, w); rs.push([p(rr - .008, .026), p(rr + hgt * .7, .017), p(rr + hgt, 0), p(rr + hgt * .7, -.017), p(rr - .008, -.026)]); }
      for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) N.IX.push(rs[i][k], rs[i][k + 1], rs[i + 1][k], rs[i][k + 1], rs[i + 1][k + 1], rs[i + 1][k]); for (const [r, f] of [[rs[0], 0], [rs[n], 1]]) for (let k = 1; k < 4; k++) if (f) N.IX.push(r[0], r[k], r[k + 1]); else N.IX.push(r[0], r[k + 1], r[k]);
    }
    if (style === 'band') loft(N, [.050, .076].map(y => { const h = headAt(y); return { c: [h[2] * HZ, HC + y * HZ, 0], a: (h[0] + .030) * HZ, b: (h[1] + .030) * HZ, s: S.band, w }; }), { flip: true });
  }

  const TPL = {};
  // 髪型と、長袖（キーパー）かどうかごとに網を1つだけ作り、同じ型の選手で使いまわす
  function template(style, gk) {
    const key = style + (gk ? '|gk' : ''); if (TPL[key]) return TPL[key];
    const N = Net();
    // 胴：またの下から首の付け根まで。シャツの部分には背番号などの絵を貼る
    const ty = [1.035, 1.475];
    const uvT = y => u => [1 - u, cl((y - ty[0]) / (ty[1] - ty[0]), 0, 1), 1];   // 継ぎ目は左わき
    const tw = y => y < 1.0 ? W1(HIPS) : y < 1.1 ? W2(HIPS, SPINE, (y - 1.0) / .1) : y < 1.17 ? W1(SPINE) : y < 1.29 ? W2(SPINE, CHEST, (y - 1.17) / .12) : W1(CHEST);
    const R = (y, a, b, s, o) => Object.assign({ c: [0, y, 0], a, b, s, w: tw(y), e: 2.35 }, o || {});
    loft(N, [R(.835, .05, .05, S.shorts), R(.865, .095, .135, S.shorts), R(.91, .118, .168, S.shorts), R(.97, .123, .172, S.shorts), R(1.03, .112, .158, S.shorts, { br: 1 }),
      R(1.0, .131, .179, S.trim), R(1.018, .130, .178, S.trim, { br: 1 })], { flip: true, cap0: true });
    const sh = [[1.018, .130, .178], [1.06, .122, .168], [1.12, .116, .160], [1.19, .116, .164], [1.26, .123, .176], [1.33, .129, .188], [1.385, .124, .192], [1.425, .108, .176], [1.455, .085, .132], [1.478, .066, .086]];
    loft(N, sh.map(r => { const o = R(r[0], r[1], r[2], S.pic); o.uv = uvT(r[0]); return o; }), { flip: true, seg: 20, start: -PI / 2 });
    loft(N, [R(1.472, .070, .090, S.trim, { e: 2 }), R(1.492, .060, .068, S.trim, { e: 2, br: 1 }), R(1.480, .053, .056, S.skin, { e: 2 }), R(1.53, .051, .054, S.skin, { e: 2, w: W2(CHEST, HEAD, .6) }), R(1.57, .054, .056, S.skin, { e: 2, w: W1(HEAD), c: [.004, 1.57, 0] })], { flip: true });
    // 頭：前半分に顔の絵を貼る
    { const w = W1(HEAD), seg = 16, rows = [];
      for (const [y, a, b, cx] of HP) { const row = []; for (let j = 0; j <= seg; j++) { const th = -PI / 2 + j / seg * PI * 1; const nose = Math.pow(Math.max(0, Math.cos(th)), 14) * (y > -.075 && y < .02 ? .020 * (1 - Math.abs(y + .035) / .05) : 0); const x = (cx + Math.cos(th) * a + Math.max(0, nose)) * HZ, z = Math.sin(th) * b * HZ; row.push(vert(N, x, HC + y * HZ, z, S.pic, w, [.5 + z / (.2 * HZ), (y + .14) / .28, 2])); } rows.push(row); }
      for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < seg; j++) N.IX.push(rows[i][j], rows[i + 1][j], rows[i][j + 1], rows[i][j + 1], rows[i + 1][j], rows[i + 1][j + 1]);
      const rb = []; for (const [y, a, b, cx] of HP) { const row = []; for (let j = 0; j <= 10; j++) { const th = PI / 2 + j / 10 * PI; row.push(vert(N, (cx + Math.cos(th) * a) * HZ, HC + y * HZ, Math.sin(th) * b * HZ, S.skin, w)); } rb.push(row); }
      for (let i = 0; i < rb.length - 1; i++) for (let j = 0; j < 10; j++) N.IX.push(rb[i][j], rb[i + 1][j], rb[i][j + 1], rb[i][j + 1], rb[i + 1][j], rb[i + 1][j + 1]);
      { const y = HP[HP.length - 1][0], top = vert(N, HP[HP.length - 1][3] * HZ, HC + (y + .001) * HZ, 0, S.skin, w), ring = []; for (let j = 0; j <= 12; j++) { const th = j / 12 * TAU, q = HP[HP.length - 1]; ring.push(vert(N, (q[3] + Math.cos(th) * q[1]) * HZ, HC + y * HZ, Math.sin(th) * q[2] * HZ, S.skin, w)); } for (let j = 0; j < 12; j++) N.IX.push(top, ring[j + 1], ring[j]); }
      for (const sd of [1, -1]) loft(N, [[-.028, .008], [-.014, .018], [.008, .021], [.022, .012]].map(([y, r]) => ({ c: [-.006, HC + (y - .008) * HZ, sd * .088 * HZ], a: r, b: .012, s: S.skin, w })), { seg: 6, flip: true });
    }
    hairNet(N, style);
    // 腕
    for (const sd of [1, -1]) {
      const U = sd > 0 ? UAR : UAL, F = sd > 0 ? FAR : FAL, H = sd > 0 ? HDR : HDL, y0 = 1.415, z = sd * .188;
      const aw = d => d < .02 ? W2(CHEST, U, .35 + d * 12) : d < .23 ? W1(U) : d < .33 ? W2(U, F, (d - .23) / .1) : d < .51 ? W1(F) : W2(F, H, (d - .51) / .04);
      const A = (d, a, b, s, o) => Object.assign({ c: [0, y0 - d, z], a, b, s, w: aw(d) }, o || {});
      const arm = [A(-.030, .030, .040, S.shirt, { c: [0, y0 + .036, z - sd * .050] }), A(-.020, .052, .050, S.shirt, { c: [0, y0 + .024, z - sd * .030] }), A(.005, .064, .056, S.shirt, { c: [0, y0 - .005, z - sd * .010] }), A(.05, .065, .058, S.shirt), A(.12, .061, .058, S.shirt)];
      if (gk) arm.push(A(.2, .053, .051, S.shirt), A(.28, .049, .047, S.shirt), A(.34, .049, .046, S.shirt), A(.44, .042, .040, S.shirt), A(.5, .037, .036, S.trim), A(.525, .037, .036, S.trim, { br: 1 }));
      else arm.push(A(.165, .061, .059, S.shirt, { br: 1 }), A(.165, .061, .059, S.trim), A(.19, .061, .059, S.trim, { br: 1 }), A(.17, .046, .044, S.skin), A(.23, .044, .042, S.skin), A(.28, .042, .040, S.skin), A(.32, .043, .040, S.skin), A(.40, .038, .036, S.skin), A(.49, .029, .028, S.skin), A(.525, .026, .027, S.skin, { br: 1 }));
      const hk = gk ? 1.45 : 1;
      arm.push(A(.518, .024 * hk, .027 * hk, S.hand), A(.555, .036 * hk, .022 * hk, S.hand), A(.60, .040 * hk, .022 * hk, S.hand), A(.64, .032 * hk, .021 * hk, S.hand), A(.668, .014 * hk, .012 * hk, S.hand));
      loft(N, arm, { seg: 10, cap0: false, cap1: true });
    }
    // 脚
    for (const sd of [1, -1]) {
      const U = sd > 0 ? THR : THL, F = sd > 0 ? SHR : SHL, G = sd > 0 ? FTR : FTL, y0 = .915, z = sd * .095;
      const lw = d => d < .06 ? W2(HIPS, U, .3 + (d + .04) * 6) : d < .375 ? W1(U) : d < .5 ? W2(U, F, (d - .375) / .125) : d < .80 ? W1(F) : W2(F, G, (d - .80) / .05);
      const A = (d, a, b, s, o) => Object.assign({ c: [0, y0 - d, z], a, b, s, w: lw(d) }, o || {});
      loft(N, [A(-.04, .098, .074, S.shorts), A(.02, .108, .086, S.shorts), A(.09, .109, .092, S.shorts), A(.17, .108, .096, S.shorts), A(.235, .110, .099, S.shorts, { br: 1 }), A(.235, .110, .099, S.trim), A(.25, .110, .099, S.trim, { br: 1 }),
        A(.20, .083, .074, S.skin), A(.28, .077, .068, S.skin), A(.36, .066, .058, S.skin), A(.42, .060, .053, S.skin, { c: [.004, y0 - .42, z] }), A(.46, .058, .051, S.skin, { c: [.005, y0 - .46, z] }), A(.50, .055, .050, S.skin, { br: 1 }),
        A(.485, .060, .055, S.sockT), A(.52, .061, .056, S.sockT, { br: 1 }), A(.52, .061, .056, S.sock), A(.57, .064, .056, S.sock, { c: [-.006, y0 - .57, z] }), A(.65, .057, .050, S.sock, { c: [-.004, y0 - .65, z] }), A(.74, .043, .040, S.sock), A(.80, .037, .035, S.sock), A(.85, .040, .035, S.sock)], { seg: 10 });
      // 靴
      const fw = W1(G), Q = (x, hy, hz, cy, s, o) => Object.assign({ c: [x, cy, z], a: hy, b: hz, s, w: fw }, o || {});
      loft(N, [Q(-.088, .012, .014, .046, S.boot), Q(-.076, .034, .030, .046, S.boot), Q(-.035, .047, .038, .052, S.boot), Q(.015, .046, .040, .050, S.boot), Q(.065, .036, .044, .040, S.boot), Q(.115, .029, .047, .033, S.boot), Q(.158, .023, .040, .028, S.boot), Q(.182, .012, .022, .024, S.boot)], { axis: 'x', seg: 10, cap0: true, cap1: true, flip: true });
      loft(N, [Q(-.080, .008, .024, .009, S.sole), Q(-.030, .009, .034, .009, S.sole), Q(.06, .009, .041, .009, S.sole), Q(.13, .009, .041, .009, S.sole), Q(.172, .006, .020, .012, S.sole)], { axis: 'x', seg: 6, cap0: true, cap1: true, flip: true });
    }
    // 法線：つなぎ目は同じ場所どうしで平均する
    const g = new T.BufferGeometry(), pos = new T.Float32BufferAttribute(N.P, 3); g.setAttribute('position', pos); g.setIndex(N.IX); g.computeVertexNormals();
    const na = g.attributes.normal.array, map = new Map();
    for (let i = 0; i < N.n; i++) { const k = N.P[i * 3].toFixed(4) + ',' + N.P[i * 3 + 1].toFixed(4) + ',' + N.P[i * 3 + 2].toFixed(4) + ',' + (N.SL[i] === S.pic ? 0 : N.SL[i]); (map.get(k) || map.set(k, []).get(k)).push(i); }
    for (const L of map.values()) if (L.length > 1) { let x = 0, y = 0, z = 0; for (const i of L) { x += na[i * 3]; y += na[i * 3 + 1]; z += na[i * 3 + 2]; } const d = Math.hypot(x, y, z) || 1; for (const i of L) { na[i * 3] = x / d; na[i * 3 + 1] = y / d; na[i * 3 + 2] = z / d; } }
    return (TPL[key] = { n: N.n, pos, nor: g.attributes.normal, idx: g.index, si: new T.Uint16BufferAttribute(N.SI, 4), sw: new T.Float32BufferAttribute(N.SW, 4), slot: N.SL, uv: N.UV, part: null });
  }

  /* ---------- 絵（背番号・顔）を1枚の大きな紙にまとめる ---------- */
  const CELL = 256, COLS = 8;
  let atlas = null, actx = null, atlasTex = null, cellN = 0;
  const redraw = [];
  function initAtlas(size) {
    if (atlas) return; atlas = document.createElement('canvas'); atlas.width = atlas.height = CELL * COLS; actx = atlas.getContext('2d'); actx.fillStyle = '#fff'; actx.fillRect(0, 0, atlas.width, atlas.height);
    atlasTex = new T.CanvasTexture(atlas); atlasTex.anisotropy = 4; atlasTex.flipY = true;
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { redraw.forEach(f => f()); if (atlasTex) atlasTex.needsUpdate = true; }).catch(() => {});
  }
  function resetAtlas() { cellN = 0; redraw.length = 0; }
  const css = c => '#' + ('000000' + (c >>> 0).toString(16)).slice(-6);
  const mix = (a, b, k) => { const f = s => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k) << s; return f(16) | f(8) | f(0); };
  // シャツ：横に1周ぶん。左端が左わき、1/4が背中の中央、3/4が胸の中央
  function drawShirt(x, y, L) {
    const c = actx, w = CELL, h = CELL; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y);
    c.fillStyle = css(L.shirt); c.fillRect(0, 0, w, h);
    const pt = L.pattern;
    if (pt === 'side') { c.fillStyle = css(L.trim); for (const u of [0, .5, 1]) c.fillRect(w * u - 9, 0, 18, h); }
    else if (pt === 'hoop') { c.fillStyle = css(L.trim); c.fillRect(0, h * .36, w, h * .13); c.fillStyle = css(mix(L.shirt, 0, .25)); c.fillRect(0, h * .50, w, h * .035); }
    else if (pt === 'sash') { c.fillStyle = css(L.trim); for (const u of [.75]) { c.beginPath(); c.moveTo(w * (u - .24), 0); c.lineTo(w * (u - .10), 0); c.lineTo(w * (u + .24), h); c.lineTo(w * (u + .10), h); c.fill(); } }
    else if (pt === 'pin') { c.fillStyle = css(mix(L.shirt, L.trim, .55)); for (let i = 0; i < 16; i++) c.fillRect(i * w / 16 + w / 32 - 2, 0, 4, h); }
    else if (pt === 'gk') { c.fillStyle = css(mix(L.shirt, 0, .28)); for (let i = -1; i < 9; i++) { c.beginPath(); c.moveTo(i * 32, h); c.lineTo(i * 32 + 16, h * .6); c.lineTo(i * 32 + 32, h); c.fill(); } }
    // しわの陰影
    const g = c.createLinearGradient(0, 0, w, 0); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, i % 2 ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,.07)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const num = String(L.num || ''), tc = css(L.numCol), oc = css(L.numOut);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    if (num) {
      c.font = `900 ${num.length > 1 ? 88 : 98}px "Zen Kaku Gothic New","Hiragino Sans",system-ui,sans-serif`; c.save(); c.translate(w * .25, h * .50); c.scale(.78, 1.12); c.lineWidth = 10; c.strokeStyle = oc; c.strokeText(num, 0, 4); c.fillStyle = tc; c.fillText(num, 0, 4); c.restore();
      if (L.back) { c.save(); c.translate(w * .25, h * .20); const n = [...L.back].length; c.scale(n > 3 ? .62 : .80, 1); c.font = '900 25px "Zen Kaku Gothic New","Hiragino Sans",system-ui,sans-serif'; c.lineWidth = 5; c.strokeStyle = oc; c.strokeText(L.back, 0, 0); c.fillStyle = tc; c.fillText(L.back, 0, 0); c.restore(); }
      c.font = '900 26px "Zen Kaku Gothic New","Hiragino Sans",system-ui,sans-serif'; c.lineWidth = 5; c.save(); c.translate(w * .80, h * .34); c.scale(.8, 1); c.strokeStyle = oc; c.strokeText(num, 0, 0); c.fillStyle = tc; c.fillText(num, 0, 0); c.restore();
      if (L.mark) { c.save(); c.translate(w * .695, h * .34); c.fillStyle = tc; c.beginPath(); c.arc(0, 0, 11, 0, TAU); c.fill(); c.fillStyle = css(L.shirt); c.font = '900 14px "Zen Kaku Gothic New","Hiragino Sans",system-ui,sans-serif'; c.fillText(L.mark, 0, 1); c.restore(); }
    }
    c.restore();
  }
  function drawFace(x, y, L) {
    const c = actx, w = CELL, h = CELL, sk = L.skin, X = z => w / 2 + z / .2 * w, Y = v => h - (v + .14) / .28 * h; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y);
    c.fillStyle = css(sk); c.fillRect(0, 0, w, h);
    let g = c.createRadialGradient(w / 2, h * .5, 20, w / 2, h * .5, w * .55); g.addColorStop(0, 'rgba(255,240,220,.10)'); g.addColorStop(.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(70,30,10,.28)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const dark = css(mix(sk, 0x3a1a0c, .45)), hair = css(L.hair);
    for (const s of [-1, 1]) {
      const ex = X(s * .034), ey = Y(.004);
      g = c.createRadialGradient(ex, ey, 3, ex, ey, 26); g.addColorStop(0, 'rgba(60,25,10,.30)'); g.addColorStop(1, 'rgba(60,25,10,0)'); c.fillStyle = g; c.fillRect(ex - 30, ey - 30, 60, 60);
      c.fillStyle = '#f7f3ec'; c.beginPath(); c.ellipse(ex, ey, 15, 8.5, 0, 0, TAU); c.fill();
      c.fillStyle = L.eye || '#1c120c'; c.beginPath(); c.ellipse(ex - s * 1, ey - .5, 7, 8, 0, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(ex - s * 1 + 2.5, ey - 3, 2, 0, TAU); c.fill();
      c.strokeStyle = '#1a0f0a'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(ex - 16, ey - 1 + (s < 0 ? -1 : 1)); c.quadraticCurveTo(ex, ey - 12, ex + 16, ey - 1 + (s < 0 ? 1 : -1)); c.stroke();
      c.strokeStyle = hair; c.lineWidth = L.brow || 7; c.beginPath(); c.moveTo(X(s * .014), Y(.030)); c.quadraticCurveTo(X(s * .036), Y(.044), X(s * .058), Y(.030)); c.stroke();
    }
    c.strokeStyle = dark; c.lineWidth = 3; c.beginPath(); c.moveTo(X(-.013), Y(-.040)); c.quadraticCurveTo(X(0), Y(-.050), X(.013), Y(-.040)); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(X(-.004), Y(.0), 6, 30);
    c.strokeStyle = css(mix(sk, 0x7a2a20, .62)); c.lineWidth = 5; c.beginPath(); c.moveTo(X(-.024), Y(-.070)); c.quadraticCurveTo(X(0), Y(-.077), X(.024), Y(-.069)); c.stroke();
    if (L.beard) { c.fillStyle = hair; c.globalAlpha = L.beard > 1 ? .85 : .28; c.beginPath(); c.moveTo(X(-.075), Y(-.035)); c.quadraticCurveTo(X(-.05), Y(-.062), X(-.030), Y(-.058)); c.lineTo(X(.030), Y(-.058)); c.quadraticCurveTo(X(.05), Y(-.062), X(.075), Y(-.035)); c.lineTo(X(.06), Y(-.14)); c.lineTo(X(-.06), Y(-.14)); c.fill(); c.globalAlpha = 1; c.strokeStyle = css(mix(sk, 0x7a2a20, .5)); c.lineWidth = 5; c.beginPath(); c.moveTo(X(-.020), Y(-.072)); c.lineTo(X(.020), Y(-.072)); c.stroke(); }
    c.restore();
  }

  /* ---------- 見た目 ---------- */
  const HAIRS = ['short', 'short', 'buzz', 'spiky', 'long', 'parted', 'mohawk', 'band', 'bald', 'spiky', 'parted', 'curly', 'bun', 'short'];
  const HCOL = [0x18110d, 0x18110d, 0x221812, 0x2e2016, 0x3a2a1c, 0x18110d, 0x5a3a20, 0xc89a50];
  const SKIN = [0xeac3a2, 0xe5b895, 0xe0b090, 0xd89a74, 0xeac3a2];
  const BOOT = [0x16181c, 0xf2f2f2, 0xe8482e, 0x20b0d8, 0xd8e02a, 0x16181c, 0xf08a20, 0x3a4ad8, 0xe84a9a];
  function lookOf(name) {
    if (name === '主審') return { h: 'short', hair: 0x151515, sk: 0xe0b090, sc: 1, w: 1, beard: 0, boot: 0x16181c, band: 0xffffff };
    let x = 7; for (const ch of String(name)) x = (x * 131 + ch.charCodeAt(0)) >>> 0;
    const r = n => { x = (x * 1103515245 + 12345) >>> 0; return (x >>> 8) % n; };
    const hair = HCOL[r(HCOL.length)];
    return { h: HAIRS[r(HAIRS.length)], hair, sk: SKIN[r(SKIN.length)], sc: .965 + r(10) / 125, w: .94 + r(12) / 100, beard: r(6) === 0 ? 2 : r(5) === 0 ? 1 : 0, band: [0xffffff, 0x151515, 0xd83a2a][r(3)], boot: BOOT[r(BOOT.length)], brow: 6 + r(4) };
  }

  let matBody = null, matLine = null, matDepth = null;
  const uniO = { value: 1 };
  function materials(opt) {
    if (matBody) return;
    initAtlas();
    const gd = new T.DataTexture(new Uint8Array([96, 118, 176, 226, 246, 255]), 6, 1, T.LuminanceFormat); gd.minFilter = gd.magFilter = T.LinearFilter; gd.needsUpdate = true;
    matBody = new T.MeshToonMaterial({ vertexColors: true, map: atlasTex, gradientMap: gd, skinning: true });
    matLine = new T.MeshBasicMaterial({ color: 0x0c0e14, side: T.BackSide, skinning: true });
    matLine.onBeforeCompile = s => { s.uniforms.uO = uniO; s.vertexShader = 'uniform float uO;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = vec3(position);\n{ float dd = -(modelViewMatrix * vec4(position, 1.0)).z; transformed += normal * uO * clamp(dd * .00115, .0035, .0125); }'); };
  }

  /* ---------- 1人ぶん ---------- */
  // L: {name,num,back,h,hair,sk,shirt,trim,shorts,sock,sockT,boot,hand,pattern,gk,sc,w,numCol,numOut,mark,beard,band}
  function build(L) {
    materials();
    const t = template(L.h, L.gk), g = new T.BufferGeometry();
    g.setAttribute('position', t.pos); g.setAttribute('normal', t.nor); g.setAttribute('skinIndex', t.si); g.setAttribute('skinWeight', t.sw); g.setIndex(t.idx);
    const ca = new Float32Array(t.n * 3), ua = new Float32Array(t.n * 2), C = [L.sk, L.shirt, L.trim, L.shorts, L.sock, L.sockT, L.boot, 0xe8e8e8, L.hair, L.hand, 0xffffff, L.band].map(c => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]);
    const c0 = cellN++, c1 = cellN++, SZ = CELL * COLS, cx = i => (i % COLS) * CELL, cy = i => ((i / COLS) | 0) * CELL;
    const uvOf = (i, u, v) => { const p = 1.5; return [(cx(i) + p + u * (CELL - p * 2)) / SZ, 1 - (cy(i) + p + (1 - v) * (CELL - p * 2)) / SZ]; };
    // 63番のますは真っ白のまま（絵のない所はここを見る）
    const wh = [(cx(63) + CELL / 2) / SZ, 1 - (cy(63) + CELL / 2) / SZ];
    for (let i = 0; i < t.n; i++) {
      const c = C[t.slot[i]]; ca[i * 3] = c[0]; ca[i * 3 + 1] = c[1]; ca[i * 3 + 2] = c[2];
      let uv = wh; if (t.slot[i] === S.pic) { const isFace = t.pos.array[i * 3 + 1] > 1.485; uv = uvOf(isFace ? c1 : c0, t.uv[i * 2], t.uv[i * 2 + 1]); } ua[i * 2] = uv[0]; ua[i * 2 + 1] = uv[1];
    }
    g.setAttribute('color', new T.BufferAttribute(ca, 3)); g.setAttribute('uv', new T.BufferAttribute(ua, 2));
    const D = { shirt: L.shirt, trim: L.trim, pattern: L.gk ? 'gk' : L.pattern, num: L.num, back: L.back, numCol: L.numCol, numOut: L.numOut, mark: L.mark }, F = { skin: L.sk, hair: L.h === 'bald' ? 0x2a1c14 : L.hair, beard: L.beard, brow: L.brow };
    const draw = () => { drawShirt(cx(c0), cy(c0), D); drawFace(cx(c1), cy(c1), F); }; draw(); redraw.push(draw); atlasTex.needsUpdate = true;
    const root = new T.Group(), bones = BP.map((p, i) => { const b = new T.Bone(); const q = PAR[i] < 0 ? [0, 0, 0] : BP[PAR[i]]; b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); return b; });
    bones.forEach((b, i) => { if (PAR[i] >= 0) bones[PAR[i]].add(b); });
    const mesh = new T.SkinnedMesh(g, matBody); mesh.frustumCulled = false; mesh.castShadow = true;
    root.add(bones[0]); root.add(mesh); root.updateMatrixWorld(true);
    const sk = new T.Skeleton(bones); mesh.bind(sk, mesh.matrixWorld);
    const line = new T.SkinnedMesh(g, matLine); line.frustumCulled = false; root.add(line); line.updateMatrixWorld(true); line.bind(sk, line.matrixWorld);
    root.scale.set(L.sc * L.w, L.sc, L.sc * L.w);
    return { root, bones, mesh, line, skel: sk, L, sc: L.sc, wk: L.w, dispose() { g.dispose(); if (sk.dispose) sk.dispose(); } };
  }

  /* ---------- 姿勢を骨に入れる ---------- */
  const v0 = new T.Vector3(), v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), v4 = new T.Vector3(), q0 = new T.Quaternion(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), e0 = new T.Euler(), m0 = new T.Matrix4();
  // 2本の骨の逆算：付け根から見た的 t（親の座標）、曲がる向き pole。elbow=1 なら肘（前に曲がる）、-1 なら膝（後ろに曲がる）
  function ik2(bA, bB, t, L1, L2, pole, elbow) {
    let d = t.length(); const mx = L1 + L2 - .002, mn = Math.abs(L1 - L2) + .06; if (d < 1e-4) { t.set(0, -1, 0); d = 1; }
    v3.copy(t).multiplyScalar(1 / d); d = cl(d, mn, mx);
    v4.copy(pole).addScaledVector(v3, -pole.dot(v3)); if (v4.lengthSq() < 1e-6) v4.set(-v3.y, v3.x, 0); v4.normalize();
    const cA = cl((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), sA = Math.sqrt(1 - cA * cA);
    // 上の骨の向き u と、それに直角な X 軸
    const ux = v3.x * cA + v4.x * sA, uy = v3.y * cA + v4.y * sA, uz = v3.z * cA + v4.z * sA;
    let xx = v4.x * cA - v3.x * sA, xy = v4.y * cA - v3.y * sA, xz = v4.z * cA - v3.z * sA; if (elbow > 0) { xx = -xx; xy = -xy; xz = -xz; }
    const yx = -ux, yy = -uy, yz = -uz, zx = xy * yz - xz * yy, zy = xz * yx - xx * yz, zz = xx * yy - xy * yx;
    m0.set(xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, 0, 0, 0, 1); bA.quaternion.setFromRotationMatrix(m0);
    const cK = cl((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1), k = PI - Math.acos(cK);
    bB.quaternion.setFromAxisAngle(ZA, elbow > 0 ? k : -k);
    return k;
  }
  const ZA = new T.Vector3(0, 0, 1), YA = new T.Vector3(0, 1, 0);
  /* 姿勢 P（体の座標：x=前 y=上 z=右。足もとが原点）
     hip:[x,y,z] 腰の位置  hr:[右への傾き, ひねり, 後ろへの傾き]  sp:[同じ] 背すじ  hd:[同じ] 頭
     fR/fL:[x,y,z, つま先の上下, つま先の外向き, 膝の開き] 足首の位置   aR/aL:[外へ, ひねり, 前へ, 肘]
     hR/hL:[x,y,z,重み] 手を届かせる場所（あれば優先）  loc:1 なら足の位置を腰の座標で読む */
  function apply(f, P) {
    const b = f.bones, r = f.root;
    b[HIPS].position.set(P.hip[0], P.hip[1], P.hip[2]);
    e0.set(P.hr[0], P.hr[1], P.hr[2], 'YXZ'); q0.setFromEuler(e0); b[HIPS].quaternion.copy(q0);
    e0.set(P.sp[0] * .5, P.sp[1] * .45, P.sp[2] * .5, 'YXZ'); b[SPINE].quaternion.setFromEuler(e0);
    e0.set(P.sp[0] * .5, P.sp[1] * .55, P.sp[2] * .5, 'YXZ'); b[CHEST].quaternion.setFromEuler(e0);
    e0.set(P.hd[0], P.hd[1], P.hd[2], 'YXZ'); b[HEAD].quaternion.setFromEuler(e0);
    q1.copy(q0).invert();
    for (let s = 0; s < 2; s++) {
      const F = s ? P.fL : P.fR, th = b[s ? THL : THR], sh = b[s ? SHL : SHR], ft = b[s ? FTL : FTR], sd = s ? -1 : 1;
      if (P.loc) v0.set(F[0], F[1] + .035, F[2] - sd * .095);
      else { v1.set(0, -.035, sd * .095).applyQuaternion(q0); v0.set(F[0] - P.hip[0] - v1.x, F[1] - P.hip[1] - v1.y, F[2] - P.hip[2] - v1.z).applyQuaternion(q1); }
      const L = v0.length() || 1; v2.set(-v0.y / L, v0.x / L, sd * (F[5] || 0)); if (v0.y > .1) v2.set(v0.y / L * .5 + .4, .6, sd * (F[5] || 0)); v2.normalize();
      const k = ik2(th, sh, v0, L_TH, L_SH, v2, -1);
      // 足首：つま先の向きを、地面に対する角度で決める
      q2.copy(P.loc ? q2.identity() : q0).multiply(th.quaternion).multiply(sh.quaternion).invert();
      e0.set(0, -sd * (F[4] || 0), F[3] || 0, 'YZX'); ft.quaternion.setFromEuler(e0).premultiply(q2);
    }
    const Qc = q2.copy(q0).multiply(b[SPINE].quaternion).multiply(b[CHEST].quaternion);
    for (let s = 0; s < 2; s++) {
      const A = s ? P.aL : P.aR, H = s ? P.hL : P.hR, ua = b[s ? UAL : UAR], fa = b[s ? FAL : FAR], sd = s ? -1 : 1;
      e0.set(-sd * A[0], -sd * A[1], A[2], 'XYZ'); ua.quaternion.setFromEuler(e0); fa.quaternion.setFromAxisAngle(ZA, A[3]);
      if (H && H[3] > .001) {
        // 肩の位置（体の座標）
        v1.set(0, .11, 0).applyQuaternion(q0); v0.set(P.hip[0] + v1.x, P.hip[1] + v1.y, P.hip[2] + v1.z);
        q1.copy(q0).multiply(b[SPINE].quaternion); v1.set(0, .16, 0).applyQuaternion(q1); v0.add(v1);
        v1.set(0, .195, sd * .188).applyQuaternion(Qc); v0.add(v1);
        v1.set(H[0] - v0.x, H[1] - v0.y, H[2] - v0.z).applyQuaternion(q1.copy(Qc).invert());
        const qa = ua.quaternion.clone(), qf = fa.quaternion.clone(); v2.set(-.5, -.35, sd * .8);
        ik2(ua, fa, v1, L_UA, L_FA + .05, v2, 1);
        if (H[3] < .999) { ua.quaternion.slerpQuaternions(qa, ua.quaternion.clone(), H[3]); fa.quaternion.slerpQuaternions(qf, fa.quaternion.clone(), H[3]); }
      }
    }
  }
  function newPose() { return { hip: [0, .945, 0], hr: [0, 0, 0], sp: [0, 0, 0], hd: [0, 0, 0], fR: [0, ANK, .1, 0, .15, .1], fL: [0, ANK, -.1, 0, .15, .1], aR: [.12, 0, .05, .25], aL: [.12, 0, .05, .25], hR: null, hL: null, loc: 0 }; }
  return { build, apply, newPose, lookOf, resetAtlas, ANK, outline: uniO, get mat() { return matBody; }, get lineMat() { return matLine; }, get atlas() { return atlasTex; }, HEAD, HDR, HDL, FTR, FTL, mix, css };
})();

// ===== スタジアム =====
/* 芝・ゴール・看板・客席・照明・空。客席は1人ずつの板（約1万人）を1回の描画でまとめて出し、跳ねるのは描画側の計算でやる */
const STAGE = (function () {
  if (!window.THREE) return null;
  const T = THREE, PI = Math.PI, TAU = PI * 2, OX = 52.5, OZ = 34;
  const U = { t: { value: 0 }, exA: { value: 0 }, exB: { value: 0 }, blur: { value: 0 }, lit: { value: 1 }, beat: { value: 0 } };
  const cl = (v, a, b) => v < a ? a : v > b ? b : v;
  function canvasTex(w, h, draw, mip) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.anisotropy = 8; return t; }
  let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return (seed >>> 8) / 16777216; };
  const MODES = {   // 時間帯：空の色・主な光・まわりの明るさ
    night: { sky: ['#03050c', '#0c1530', '#26304f', '#0a0d14'], key: 0xfff4e2, ki: .62, hs: 0xc4d4ff, hg: 0x35503a, hi: .48, amb: .14, fog: 0x0b1122, stand: .74, star: 1, glow: 1, grass: [1.06, 1.0, 1.06], extra: .20 },
    dusk: { sky: ['#1b2450', '#6a4a7c', '#f0905a', '#4a3040'], key: 0xffd2a0, ki: .66, hs: 0xd8b8d0, hg: 0x4a4a34, hi: .48, amb: .14, fog: 0x5a4058, stand: .88, star: .25, glow: .8, grass: [1.2, 1.02, .94], extra: .12 },
    day: { sky: ['#2a6fc8', '#6fb0ea', '#d4ebfa', '#a8b8b0'], key: 0xfffaee, ki: .70, hs: 0xdcecff, hg: 0x5a6a48, hi: .52, amb: .16, fog: 0xa8c4dc, stand: 1.12, star: 0, glow: 0, grass: [1.18, 1.10, 1.08], extra: 0 },
  };
  let scene, G, mode = 'night', keyL, hemi, amb, fill, rim, skyM, stars, glows = [], pitchM, crowdM, seatMs = [], roofMs = [], nets = [], ads = [], screens = [], flags = [], flashP, extraSh = 0;

  /* ---------- 芝と線（線は計算で描くので、近くでもくっきり） ---------- */
  const PITCH_FN = `
varying vec3 vWp; uniform vec3 uGr;
float aLn(float d){ float px = fwidth(d) * .8 + .0012, w = .06, W = max(w, px * .75); return (1. - smoothstep(W - px * .5, W + px * .5, abs(d))) * min(1., w / (px * .75) + .10); }
float aDs(float r, float w){ float px = fwidth(r) * .8 + .0012; return 1. - smoothstep(w - px * .5, w + px * .5, r); }
float aBx(vec2 p, vec2 c, vec2 h){ vec2 q = abs(p - c) - h; return aLn(length(max(q, 0.)) + min(max(q.x, q.y), 0.)); }
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vno(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float pLines(vec2 p){
  vec2 q = vec2(abs(p.x), p.y); float r = length(p), s = length(q - vec2(41.5, 0.)); vec2 k = vec2(q.x, abs(p.y)) - vec2(52.5, 34.);
  float a = max(aBx(p, vec2(0.), vec2(52.5, 34.)), aLn(p.x) * step(abs(p.y), 34.)); a = max(a, max(aLn(r - 9.15), aDs(r, .12)));
  a = max(a, max(aBx(q, vec2(44.25, 0.), vec2(8.25, 20.16)), aBx(q, vec2(49.75, 0.), vec2(2.75, 9.16))) * step(q.x, 52.56));
  a = max(a, aDs(s, .11)); a = max(a, aLn(s - 9.15) * step(q.x, 36.)); return max(a, aLn(length(k) - 1.) * step(k.x, .03) * step(k.y, .03));
}`;
  function buildPitch() {
    const tile = canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#4e9a45'; x.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { x.fillStyle = Math.random() < .5 ? 'rgba(10,50,8,.16)' : 'rgba(190,230,130,.10)'; const a = Math.random() * 512, b = Math.random() * 512; x.fillRect(a, b, 1.5, 5); } });
    tile.wrapS = tile.wrapT = T.RepeatWrapping; tile.repeat.set(132 / 5.5, 96 / 5.5);
    const gm = new T.MeshLambertMaterial({ map: tile }); gm.extensions = { derivatives: true };
    if (typeof ASSET !== 'undefined') { const img = new Image(); img.onload = () => { const c = tile.image, x = c.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.drawImage(img, 0, 0, c.width, c.height); x.globalCompositeOperation = 'multiply'; x.fillStyle = 'rgb(150,176,120)'; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'screen'; x.fillStyle = 'rgb(22,30,14)'; x.fillRect(0, 0, c.width, c.height); tile.needsUpdate = true; }; img.src = ASSET.grass; }
    gm.userData.uGr = { value: new T.Vector3(1, 1, 1) };
    gm.onBeforeCompile = s => {
      s.uniforms.uGr = gm.userData.uGr;
      s.vertexShader = 'varying vec3 vWp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * vec4(position, 1.)).xyz;');
      s.fragmentShader = PITCH_FN + '\n' + s.fragmentShader.replace('#include <map_fragment>', `
  vec2 wp = vWp.xz; float dst = length(cameraPosition - vWp), near = 1. - smoothstep(5., 16., dst);
  vec3 g0 = texture2D(map, vUv).rgb, g1 = texture2D(map, vUv * 4.3 + .37).rgb, g2 = texture2D(map, vUv * .23).rgb;
  vec3 g = g0 * mix(vec3(1.), g1 * 2.1, near * .75) * (.72 + g2 * .75);
  float inn = step(abs(wp.x), 52.5) * step(abs(wp.y), 36.5), s0 = mod(floor((wp.x + 52.5) / 5.8333), 2.) * 2. - 1.; vec2 vd = normalize(cameraPosition.xz - wp + 1e-4);
  g *= 1. + inn * s0 * (.060 + .045 * vd.x) ; g *= .92 + .16 * vno(wp * .35) ;
  float wear = smoothstep(5.5, 0., length((vec2(abs(wp.x), wp.y) - vec2(51.6, 0.)) * vec2(1., .55))) + smoothstep(2., 0., length(wp)) * .5; wear *= .35 + .65 * vno(wp * 2.3); g = mix(g, vec3(.42, .38, .20), wear * .42);
  g *= uGr; float li = pLines(wp);
  g = mix(g, vec3(.95, .97, .93) * (.86 + .14 * g1.g * 2.), li * (.90 - .18 * near * (1. - g1.g)));
  diffuseColor.rgb *= g;`);
    };
    const p = new T.Mesh(new T.PlaneGeometry(132, 96), gm); p.rotation.x = -PI / 2; p.receiveShadow = true; G.add(p); pitchM = p;
    const out = new T.Mesh(new T.PlaneGeometry(420, 420), new T.MeshLambertMaterial({ color: 0x1a211d })); out.rotation.x = -PI / 2; out.position.y = -.03; G.add(out); roofMs.push(out.material);
  }

  /* ---------- 客席 ---------- */
  // 絵は「服・肌・髪」の塗りわけだけ持ち、色は1人ずつ変える。3段：座る・両手を上げる・タオルを回す
  function peopleTex() {
    return canvasTex(512, 384, (x, w, h) => {
      x.clearRect(0, 0, w, h); const C = '#ff0000', S = '#00ff00', H = '#0000ff';
      for (let r = 0; r < 3; r++) for (let k = 0; k < 8; k++) {
        const cx = k * 64 + 32, y = r * 128, wd = 15 + (k % 3) * 1.6; x.lineCap = 'round';
        x.fillStyle = C; x.beginPath(); x.moveTo(cx - wd, y + 126); x.lineTo(cx - wd - 1, y + 74); x.quadraticCurveTo(cx - wd, y + 62, cx - 6, y + 60); x.lineTo(cx + 6, y + 60); x.quadraticCurveTo(cx + wd, y + 62, cx + wd + 1, y + 74); x.lineTo(cx + wd, y + 126); x.fill();
        x.lineWidth = 8; const arm = (s, ex, ey, hx, hy) => { x.strokeStyle = C; x.beginPath(); x.moveTo(cx + s * (wd - 2), y + 70); x.lineTo(cx + s * ex, y + ey); x.stroke(); x.strokeStyle = S; x.lineWidth = 6.5; x.beginPath(); x.moveTo(cx + s * ex, y + ey); x.lineTo(cx + s * hx, y + hy); x.stroke(); x.lineWidth = 8; };
        if (r === 0) { arm(1, wd + 3, 92, 5, 98); arm(-1, wd + 3, 92, 5, 98); }
        else if (r === 1) { arm(1, wd + 7, 50, wd + 4 + (k % 2) * 4, 18); arm(-1, wd + 7, 50, wd + 2 + (k % 3) * 3, 16); }
        else { arm(1, wd + 5, 48, 9, 22); arm(-1, wd + 3, 90, 7, 96); x.strokeStyle = C; x.lineWidth = 9; x.beginPath(); x.moveTo(cx + 9, y + 20); x.quadraticCurveTo(cx - 10, y + 2, cx - 26, y + 14); x.stroke(); }
        x.fillStyle = S; x.fillRect(cx - 4, y + 52, 8, 10); x.beginPath(); x.ellipse(cx, y + 44, 9.6, 12, 0, 0, TAU); x.fill();
        x.fillStyle = k === 5 || k === 2 ? C : H; x.beginPath(); x.ellipse(cx, y + 38, 10.6, 9.5, 0, PI, TAU); x.fill(); if (k % 4 === 1) x.fillRect(cx - 10.6, y + 38, 4, 18), x.fillRect(cx + 6.6, y + 38, 4, 18); if (k === 5 || k === 2) x.fillRect(cx - 12, y + 36, 24, 3);
        x.fillStyle = H; x.fillRect(cx - 5, y + 43, 2.4, 2.4); x.fillRect(cx + 2.6, y + 43, 2.4, 2.4); if (r) { x.beginPath(); x.ellipse(cx, y + 50, 2.8, 2.6, 0, 0, TAU); x.fill(); } else x.fillRect(cx - 2.5, y + 50, 5, 1.4);
      }
    });
  }
  const SKN = [[.93, .77, .64], [.88, .70, .56], [.82, .62, .48], [.95, .80, .68]], HRC = [[.08, .06, .05], [.12, .09, .07], [.28, .19, .12], [.16, .13, .12], [.55, .52, .50]], CAS = [[.86, .85, .80], [.24, .28, .36], [.42, .46, .52], [.13, .14, .17], [.62, .30, .24], [.35, .45, .60], [.72, .66, .52], [.90, .90, .92]];
  let CR = null;
  // zone(x,z)＝[どちらの応援か -1〜1, 熱さ 0〜1]
  function buildCrowd(density) {
    const L = []; seed = 11; const add = (x, y, z, yaw, side, hot, sz) => L.push([x, y, z, yaw, side, hot, sz || 1]);
    const stand = (len, dist, yaw) => { const rows = 33, cs = Math.cos(yaw), sn = Math.sin(yaw); for (let r = 0; r < rows; r++) { const d = dist + .75 + r * .885, y = 2.05 + r * .502, n = Math.floor(len / .62); for (let k = 0; k < n; k++) { const lx = (k + .5) * .62 - len / 2, ais = Math.abs(((lx + 200) % 14.5) - 7.25) > 6.75; if (ais || rnd() < .07) continue; if (rnd() > density) continue;
      const X = lx * cs - d * sn, Z = -lx * sn - d * cs, ends = dist > 50, home = X < 0; let side = ends ? (home ? 1 : -1) : Math.abs(lx) > len * .22 ? (home ? 1 : -1) : 0, hot = ends ? (Math.abs(lx) < 30 ? 1 : .7) : .35; if (rnd() < .14) side = 0; add(X + (rnd() - .5) * .12, y, Z, yaw, side, hot * (.7 + rnd() * .3)); } } };
    stand(108, 42.2, 0); stand(108, 42.2, PI); stand(76, 63.6, PI / 2); stand(76, 63.6, -PI / 2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let r = 0; r < 33; r++) { const d = .75 + r * .885, rx = 9.4 + d, rz = 4 + d, n = Math.floor((rx + rz) / 2 * PI / 2 / .62); for (let k = 0; k < n; k++) { const a = (k + .5) / n * PI / 2; if (Math.abs(a - PI / 4) < .5 / (rx + rz) * 2 || rnd() < .07 || rnd() > density) continue; const s = rnd() < .2 ? 0 : sx < 0 ? 1 : -1; add(sx * (54 + rx * Math.sin(a)), 2.05 + r * .502, sz * (38 + rz * Math.cos(a)), Math.atan2(-sx * Math.sin(a), -sz * Math.cos(a)), s, .5 * (.7 + rnd() * .3)); } }
    // ベンチと、ゴール裏の写真班
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) add(s * (9 + i * .72), .42, -37.15, 0, s < 0 ? 1.5 : -1.5, .8, .95);
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const z = (i < 6 ? -1 : 1) * (6.4 + (i % 6) * 1.25); add(s * 57.3, .05, z, s < 0 ? -PI / 2 : PI / 2, 2, 0, .82); }
    for (let i = L.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0, e = L[i]; L[i] = L[j]; L[j] = e; }   // まぜておくと、数を減らしてもまんべんなく座る
    const n = L.length, g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1); q.translate(0, .5, 0); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv;
    const aP = new Float32Array(n * 4), aC = new Float32Array(n * 4), aS = new Float32Array(n * 4), aI = new Float32Array(n * 4);
    L.forEach((e, i) => { aP.set([e[0], e[1], e[2], e[3]], i * 4); aI.set([(rnd() * 8) | 0, e[4], e[5], (1.42 + rnd() * .14) * e[6]], i * 4); const s = SKN[(rnd() * 4) | 0]; aS.set([s[0], s[1], s[2], (rnd() * HRC.length) | 0], i * 4); aC[i * 4 + 3] = rnd(); });
    g.setAttribute('aP', new T.InstancedBufferAttribute(aP, 4)); g.setAttribute('aC', new T.InstancedBufferAttribute(aC, 4)); g.setAttribute('aS', new T.InstancedBufferAttribute(aS, 4)); g.setAttribute('aI', new T.InstancedBufferAttribute(aI, 4)); g.instanceCount = n;
    const m = new T.ShaderMaterial({ uniforms: { map: { value: peopleTex() }, uT: U.t, uA: U.exA, uB: U.exB, uBl: U.blur, uLit: U.lit, uBeat: U.beat, uFog: { value: new T.Color(0) }, uFk: { value: 330 }, uHr: { value: HRC.map(h => new T.Vector3(...h)) }, uTint: { value: new T.Color(1, 1, 1) } }, side: T.DoubleSide,
      vertexShader: `attribute vec4 aP, aC, aS, aI; uniform float uT, uA, uB, uBeat; varying vec2 vU; varying vec3 vC, vS; varying float vH, vD, vSh; varying vec2 vL;
void main(){ float ex = aI.y > .5 ? uA : aI.y < -.5 ? uB : (uA + uB) * .32, r = aC.a, hot = aI.z; ex *= .45 + hot * .55; if (abs(aI.y) > 1.8) ex = 0.;
 float ph = r * 6.283 * (1. - hot * .65), hop = hot > .62 ? max(0., sin(uBeat * 6.283 + ph * .35)) * .10 : 0.;
 float jmp = max(0., sin(uT * (6.5 + r * 3.) + ph)) * ex * (.20 + .26 * r) + hop * (1. - ex); float row = ex > .12 + r * .62 ? (r > .62 && hot > .6 ? 2. : 1.) : (hot > .62 && fract(uBeat * .5 + r * .12) < .5 && r > .35 ? 1. : 0.);
 vec3 p = position; float sw = sin(uT * (1.1 + r) + r * 30.) * .035 + (row > 1.5 ? sin(uT * 11. + r * 9.) * .10 : 0.); p.x = (p.x * .5 + p.y * sw); p *= aI.w; p.y += jmp; float c = cos(aP.w), s = sin(aP.w); vec3 w = vec3(p.x * c, p.y, -p.x * s) + aP.xyz;
 vU = vec2((aI.x + uv.x) / 8., 1. - (row + 1. - uv.y) / 3.); vC = aC.rgb; vS = aS.rgb; vH = aS.a; vL = uv; vSh = .62 + .38 * uv.y; vec4 mv = modelViewMatrix * vec4(w, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; uniform float uBl, uLit, uFk; uniform vec3 uFog, uHr[5], uTint; varying vec2 vU; varying vec3 vC, vS; varying float vH, vD, vSh; varying vec2 vL;
void main(){ vec4 t = texture2D(map, vU, uBl); float bk = clamp(uBl * 1.4 - .5, 0., 1.), ds = length((vL - vec2(.5, .40)) * vec2(1.25, 1.)), al = mix(smoothstep(.36, .54, t.a), 1. - smoothstep(.30, .44, ds), bk); if (al < .04) discard; vec3 k = t.rgb / max(.2, t.r + t.g + t.b); int h = int(vH + .5); vec3 hc = h == 0 ? uHr[0] : h == 1 ? uHr[1] : h == 2 ? uHr[2] : h == 3 ? uHr[3] : uHr[4];
 vec3 c = (vC * k.r + vS * k.g + hc * k.b) * vSh * uLit * uTint; c = mix(c, vec3(dot(c, vec3(.33))) * .9, min(.35, uBl * .1)); float f = 1. - exp(-vD * vD / (uFk * uFk)); gl_FragColor = vec4(mix(c, uFog, f), al); }`, alphaToCoverage: true });
    CR = { L, aC, g }; crowdM = new T.Mesh(g, m); crowdM.frustumCulled = false; G.add(crowdM);
  }
  // 応援の色を、その試合の2チームの色にする
  function dress(ca, cb, wa, wb) {
    if (!CR) return; seed = 23; const f = c => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255], A = f(ca), B = f(cb), WA = f(wa), WB = f(wb);
    CR.L.forEach((e, i) => { const s = e[4]; let c; if (Math.abs(s) > 1.8) c = [.20, .24, .20]; else if (s === 0 || (Math.abs(s) < 1.2 && rnd() > e[5] + .1)) c = CAS[(rnd() * CAS.length) | 0]; else { const w = rnd() < .16; c = s > 0 ? (w ? WA : A) : (w ? WB : B); } const k = .80 + rnd() * .28; CR.aC[i * 4] = c[0] * k; CR.aC[i * 4 + 1] = c[1] * k; CR.aC[i * 4 + 2] = c[2] * k; });
    CR.g.attributes.aC.needsUpdate = true;
    flags.forEach(F => { F.m.uniforms.uC.value.setRGB(...(F.home ? A : B)); F.m.uniforms.uD.value.setRGB(...(F.home ? WA : WB)); });
  }

  const lam = (c, o) => { const m = new T.MeshLambertMaterial(Object.assign({ color: c }, o)); return m; };
  const box = (w, h, d, m, x, y, z, p) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); (p || G).add(o); return o; };
  function buildStands() {
    const seat = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#20242e'; x.fillRect(0, 0, w, h); for (let r = 0; r < 8; r++) { x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(0, r * 32, w, 5); for (let k = 0; k < 10; k++) { x.fillStyle = (k + r) % 2 ? '#33507e' : '#2c4670'; x.fillRect(k * 25.6 + 3, r * 32 + 9, 19, 15); } } });
    seat.wrapS = seat.wrapT = T.RepeatWrapping; const con = lam(0x3a414c), dark = lam(0x1b1f27), roof = lam(0x2a2f39, { side: T.DoubleSide }), strip = new T.MeshBasicMaterial({ color: 0xfff6dc }); roofMs.push(con, dark, roof);
    const stand = (len, dist, ry) => {
      const g = new T.Group(); g.rotation.y = ry; G.add(g); const dep = 30, rise = 17, tx = seat.clone(); tx.needsUpdate = true; tx.repeat.set(len / 6.2, 4.2);
      const m = lam(0xffffff, { map: tx }); seatMs.push(m); const tri = new T.Mesh(new T.PlaneGeometry(len, Math.hypot(dep, rise)), m); tri.position.set(0, 1.9 + rise / 2, -(dist + dep / 2)); tri.rotation.x = -(PI / 2 - Math.atan2(rise, dep)); g.add(tri);
      box(len, 2.05, .4, con, 0, 1.02, -dist + .1, g); box(len, .1, .12, new T.MeshBasicMaterial({ color: 0x8fa2b8 }), 0, 2.75, -dist + .1, g); for (let i = 0; i <= len / 6; i++) box(.06, .7, .06, con, i * 6 - len / 2, 2.4, -dist + .1, g);
      box(len, 25, .8, dark, 0, 12.5, -(dist + dep + .6), g); const r = box(len, .5, 25, roof, 0, 26.2, -(dist + dep - 11.5), g); r.rotation.x = .07; box(len * .96, .22, .35, strip, 0, 25.5, -(dist + dep - 22.5), g);
      for (let i = -3; i <= 3; i++) box(.35, 26, .35, con, i * len / 7, 13, -(dist + dep - .8), g); for (const s of [-1, 1]) { const sh = new T.Shape([new T.Vector2(0, 0), new T.Vector2(dep, 0), new T.Vector2(dep, 24), new T.Vector2(dep - 1, 24), new T.Vector2(0, 2.4)]), w = new T.Mesh(new T.ShapeGeometry(sh), lam(0x232933, { side: T.DoubleSide })); w.rotation.y = PI / 2; w.position.set(s * len / 2, 0, -dist); g.add(w); }
      return g;
    };
    stand(108, 42, 0); stand(108, 42, PI); const e1 = stand(76, 63.4, PI / 2), e2 = stand(76, 63.4, -PI / 2);
    // すみの客席：直線の客席どうしを、丸くつなぐ
    const arc = (d, y, a) => [54 + (9.4 + d) * Math.sin(a), y, 38 + (4 + d) * Math.cos(a)], face = (f, m) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const g = new T.PlaneGeometry(1, 1, 12, 1), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const v = f(uv.getX(i), uv.getY(i)); p.setXYZ(i, v[0] * sx, v[1], v[2] * sz); } g.computeVertexNormals(); const o = new T.Mesh(g, m); G.add(o); } };
    const tc = seat.clone(); tc.needsUpdate = true; tc.repeat.set(6, 4.2); const cm = lam(0xffffff, { map: tc, side: T.DoubleSide }), cw = lam(0x3a414c, { side: T.DoubleSide }), cb = lam(0x1b1f27, { side: T.DoubleSide }); seatMs.push(cm); roofMs.push(cw, cb); const H2 = PI / 2;
    face((u, v) => arc(v * 30, 1.9 + v * 17, u * H2), cm); face((u, v) => arc(0, v * 2.05, u * H2), cw); face((u, v) => arc(30, v * 21.5, u * H2), cb); face((u, v) => arc(30 + v * .8, 21.5, u * H2), cw);
    const sc = document.createElement('canvas'); sc.width = 512; sc.height = 224; const st = new T.CanvasTexture(sc); [e1, e2].forEach(g => { box(17.4, 8.2, .5, dark, 0, 30.6, -84, g); const m = new T.Mesh(new T.PlaneGeometry(16.6, 7.3), new T.MeshBasicMaterial({ map: st })); m.position.set(0, 30.6, -83.7); g.add(m); }); screens.push({ c: sc, t: st });
    // ベンチの屋根
    for (const s of [-1, 1]) { const b = new T.Group(); b.position.set(s * 12, 0, -37.4); G.add(b); box(7.4, .42, .9, lam(0x2b3444), 0, .21, 0, b); box(7.4, 1.95, .08, lam(0x46566e, { transparent: true, opacity: .55 }), 0, 1.1, -.55, b); const r = box(7.4, .06, 1.4, lam(0x9fb4cc, { transparent: true, opacity: .5 }), 0, 2.1, .1, b); r.rotation.x = -.16; }
  }
  /* ---------- 看板 ---------- */
  const SPONSORS = ['かつお急便', 'さぬき麺業', 'みかん果汁', 'すだち飲料', '四国カルチョ', '渦潮観光船', 'ゆず工房', 'しまなみ自転車', '清流米', '温泉郷ホテル'];
  let adC, adT, adMsg = '';
  function drawAds(msg, col) {
    const x = adC.getContext('2d'), w = adC.width, h = adC.height; adMsg = msg || ''; x.textBaseline = 'middle';
    if (msg) { x.fillStyle = col || '#c8202a'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '900 50px "Zen Kaku Gothic New","Hiragino Sans",system-ui,sans-serif'; const tw = x.measureText(msg).width + 70; for (let p = 20; p < w; p += tw) x.fillText(msg, p, h / 2 + 3); }
    else { let px = 0, i = 0; while (px < w) { const s = SPONSORS[i % SPONSORS.length], bg = ['#b8202a', '#123c8a', '#0f6a3c', '#d8a020', '#17191f'][i % 5]; x.font = '900 40px "Zen Kaku Gothic New","Hiragino Sans",system-ui,sans-serif'; const tw = x.measureText(s).width + 64; x.fillStyle = bg; x.fillRect(px, 0, tw + 1, h); x.fillStyle = bg === '#d8a020' ? '#1a1206' : '#fff'; x.fillText(s, px + 32, h / 2 + 2); px += tw; i++; } }
    ads.forEach(a => { a.needsUpdate = true; });
  }
  function buildAds() {
    adC = document.createElement('canvas'); adC.width = 2048; adC.height = 64; const dk = lam(0x111318); roofMs.push(dk);
    const add = (len, x, z, ry) => { const t = new T.CanvasTexture(adC); t.wrapS = T.RepeatWrapping; t.repeat.set(len / 44, 1); t.anisotropy = 8; const f = new T.MeshBasicMaterial({ map: t }); f.onBeforeCompile = s => { s.uniforms.uBl = U.blur; s.fragmentShader = 'uniform float uBl;\n' + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor *= texture2D(map, vUv, min(3.2, uBl * 1.15));'); }; const m = new T.Mesh(new T.BoxGeometry(len, .92, .14), [dk, dk, dk, dk, f, dk]); m.position.set(x, .47, z); m.rotation.y = ry; G.add(m); ads.push(t); };
    add(114, 0, -38.6, 0); add(114, 0, 38.6, PI); add(26, -58.3, -20.5, PI / 2); add(26, -58.3, 20.5, PI / 2); add(26, 58.3, -20.5, -PI / 2); add(26, 58.3, 20.5, -PI / 2); add(14.6, -58.6, 0, PI / 2); add(14.6, 58.6, 0, -PI / 2); drawAds('');
  }
  /* ---------- ゴールと網（網は1こまごとにボールの形へふくらむ） ---------- */
  function buildGoals() {
    const nt = canvasTex(128, 128, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = 'rgba(255,255,255,.92)'; x.lineWidth = 3; for (let i = 0; i <= 4; i++) { const v = i * 32; x.beginPath(); x.moveTo(v, 0); x.lineTo(v, h); x.stroke(); x.beginPath(); x.moveTo(0, v); x.lineTo(w, v); x.stroke(); } }); nt.wrapS = nt.wrapT = T.RepeatWrapping;
    const post = new T.MeshPhongMaterial({ color: 0xffffff, shininess: 60, specular: 0x888888 }), pip = lam(0xd8dde4), H = 2.44, W = 7.32, dt = .7, db = 2.1, nm = () => { const m = new T.MeshBasicMaterial({ map: nt, transparent: true, opacity: .62, side: T.DoubleSide, depthWrite: false, color: 0xe8eef4 }); m.onBeforeCompile = s => { s.vertexShader = 'varying float vNz;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vNz = -mvPosition.z;'); s.fragmentShader = 'varying float vNz;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a *= .22 + .78 * smoothstep(1.2, 7., vNz);'); }; return m; };
    for (const sd of [0, 1]) {
      const g = new T.Group(); g.position.x = sd ? OX : -OX; if (sd) g.rotation.y = PI; G.add(g); const cyl = (r, a, b, m) => { const d = new T.Vector3().subVectors(b, a), o = new T.Mesh(new T.CylinderGeometry(r, r, d.length(), 10), m); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); o.castShadow = true; g.add(o); }, V = (x, y, z) => new T.Vector3(x, y, z), h = W / 2 + .06;
      cyl(.06, V(0, 0, -h), V(0, H + .06, -h), post); cyl(.06, V(0, 0, h), V(0, H + .06, h), post); cyl(.06, V(0, H + .06, -h - .06), V(0, H + .06, h + .06), post);
      for (const z of [-h, h]) { cyl(.022, V(0, H, z), V(-dt, H, z), pip); cyl(.022, V(-db, .03, z), V(0, .03, z), pip); cyl(.022, V(-dt, H, z), V(-db, .03, z), pip); } cyl(.022, V(-db, .03, -h), V(-db, .03, h), pip);
      // 奥・天井・横の網。base を覚えておき、ボールの分だけ外へ押す
      const mesh = (nu, nv, f, ru, rv) => { const geo = new T.PlaneGeometry(1, 1, nu, nv), p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) { const u = uv.getX(i), v = uv.getY(i), q = f(u, v); p.setXYZ(i, q[0], q[1], q[2]); uv.setXY(i, u * ru, v * rv); } const m = new T.Mesh(geo, nm()); m.frustumCulled = false; g.add(m); return { m, p, b: new Float32Array(p.array), z0: 0 }; };
      const sag = v => .10 * Math.sin(PI * v), back = mesh(26, 12, (u, v) => { const x = -(db + (dt - db) * v); return [x - sag(v), .02 + H * v, (u - .5) * W]; }, W / .5, 5.4), top = mesh(26, 3, (u, v) => [-dt * (1 - v), H - .03 * Math.sin(PI * v), (u - .5) * W], W / .5, 1.4), s1 = mesh(8, 10, (u, v) => [-(db + (dt - db) * v) * (1 - u), .02 + H * v, -W / 2], 4, 5.4), s2 = mesh(8, 10, (u, v) => [-(db + (dt - db) * v) * (1 - u), .02 + H * v, W / 2], 4, 5.4);
      nets.push({ g, sd, back, top, s1, s2, hot: 0 });
    }
    // コーナーの旗
    const fm = lam(0xffd23a, { side: T.DoubleSide }); for (const [x, z] of [[-OX, -OZ], [OX, -OZ], [-OX, OZ], [OX, OZ]]) { const p = new T.Mesh(new T.CylinderGeometry(.02, .02, 1.5, 6), lam(0xf4f4f4)); p.position.set(x, .75, z); p.castShadow = true; G.add(p); const f = new T.Mesh(new T.PlaneGeometry(.42, .30), fm); f.position.set(x - Math.sign(x) * .21, 1.34, z); G.add(f); }
  }
  // bx,by,bz：ボール（世界の座標）。rip：[{T,y,z,v}] 網に当たった記録
  function net(t, bx, by, bz, rip) {
    for (const n of nets) {
      const s = n.sd ? 1 : -1, lx = (bx - s * OX) * -s, near = lx < .2 && lx > -3.2 && Math.abs(bz) < 4.4, act = near || rip.length; if (!act && !n.hot) continue; n.hot = act ? 1 : 0; const zl = n.sd ? -bz : bz, nxz = v => 1 - v * v;
      const push = (q, nx, ny, nz, amt) => { const a = q.p.array, b = q.b; for (let i = 0; i < a.length; i += 3) { let d = 0; if (near) { const ex = b[i] - lx, ey = b[i + 1] - by, ez = b[i + 2] - zl, r2 = ex * ex * nxz(nx) + ey * ey * (1 - ny * ny) + ez * ez * (1 - nz * nz), pen = (lx - b[i]) * nx + (by - b[i + 1]) * ny + (zl - b[i + 2]) * nz + .13; if (pen > 0) d += pen * Math.exp(-r2 / .32); }
        for (const w of rip) { const tau = t - w.T; if (tau < 0 || tau > 1.4) continue; const ey = b[i + 1] - w.z, ez = b[i + 2] - (n.sd ? -(w.y - OZ) : w.y - OZ), r = Math.sqrt(ey * ey + ez * ez); if (Math.sign(w.x - 52.5) !== s) continue; d += amt * Math.min(1, w.v / 22) * Math.exp(-tau * 3.4) * Math.sin(tau * 21 - r * 2.2) * Math.exp(-r * .55); }
        a[i] = b[i] + nx * d; a[i + 1] = b[i + 1] + ny * d; a[i + 2] = b[i + 2] + nz * d; } q.p.needsUpdate = true; };
      push(n.back, -.87, .49, 0, .20); push(n.top, 0, 1, 0, .05); push(n.s1, 0, 0, -1, .06); push(n.s2, 0, 0, 1, .06);
    }
  }
  /* ---------- 照明・空・大旗・フラッシュ ---------- */
  function buildSky() {
    skyM = new T.Mesh(new T.SphereGeometry(330, 24, 14), new T.MeshBasicMaterial({ side: T.BackSide, fog: false, depthWrite: false })); skyM.renderOrder = -10; G.add(skyM);
    const n = 700, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const p = rnd() * TAU, e = .22 + rnd() * 1.2; a.set([Math.cos(p) * Math.cos(e) * 310, Math.sin(e) * 310, Math.sin(p) * Math.cos(e) * 310], i * 3); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3)); stars = new T.Points(g, new T.PointsMaterial({ color: 0xcfd8ff, size: 1.5, sizeAttenuation: false, fog: false, transparent: true, opacity: .7, depthWrite: false })); G.add(stars);
    const gt = canvasTex(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,244,1)'); g.addColorStop(.12, 'rgba(255,250,226,.75)'); g.addColorStop(.4, 'rgba(255,240,205,.16)'); g.addColorStop(1, 'rgba(255,240,205,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
    const st = canvasTex(256, 256, x => { x.translate(128, 128); for (let i = 0; i < 8; i++) { x.rotate(PI / 4); const g = x.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, 'rgba(255,250,230,.5)'); g.addColorStop(1, 'rgba(255,250,230,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, -2.2); x.lineTo(i % 2 ? 78 : 126, 0); x.lineTo(0, 2.2); x.fill(); } });
    const pm = lam(0x3a4150), lamp = new T.MeshBasicMaterial({ color: 0xfffbea }); for (const [x, z] of TOWERS) { const p = new T.Mesh(new T.CylinderGeometry(.5, .9, 46, 8), pm); p.position.set(x, 23, z); G.add(p); const f = new T.Group(); f.position.set(x * .985, 48, z * .985); f.lookAt(0, 6, 0); G.add(f); box(9, 5.4, .4, pm, 0, 0, -.3, f); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const o = new T.Mesh(new T.CircleGeometry(.56, 10), lamp); o.position.set((i - 2.5) * 1.42, (j - 1.5) * 1.25, 0); f.add(o); }
      for (const [tx, s, o] of [[gt, 34, .85], [st, 46, .55]]) { const sp = new T.Sprite(new T.SpriteMaterial({ map: tx, color: 0xfff2d2, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, fog: false })); sp.scale.set(s, s, 1); sp.position.copy(f.position); sp.userData.o = o; G.add(sp); glows.push(sp); } }
    { const N = 70, a = new Float32Array(N * 3), c = new Float32Array(N * 3), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3)); flashP = new T.Points(g, new T.PointsMaterial({ size: 3.2, map: gt, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); flashP.frustumCulled = false; flashP.userData = { N, a, c }; G.add(flashP); for (let i = 0; i < N; i++) a[i * 3 + 1] = -99; }
    // ゴール裏の大旗
    const pg = new T.PlaneGeometry(1, 1, 14, 6); pg.translate(.5, 0, 0); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const m = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uT: U.t, uE: s < 0 ? U.exA : U.exB, uP: { value: i * 1.7 }, uC: { value: new T.Color(1, 0, 0) }, uD: { value: new T.Color(1, 1, 1) }, uL: U.lit, uK: { value: i % 3 } },
      vertexShader: 'uniform float uT, uE, uP; varying vec2 vU; varying float vS; void main(){ vU = uv; vec3 p = position; float w = sin(p.x * 5. - uT * 5.2 + uP) * .16 * p.x + sin(p.x * 9. - uT * 8. + uP) * .05 * p.x; vS = cos(p.x * 5. - uT * 5.2 + uP); p.z += w; p.y += sin(uT * 1.7 + uP) * .10 * p.x - p.x * p.x * .10; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
      fragmentShader: 'uniform vec3 uC, uD; uniform float uL, uK; varying vec2 vU; varying float vS; void main(){ vec3 c = uC; if (uK < .5) { if (abs(vU.y - .5) < .16) c = uD; } else if (uK < 1.5) { if (distance(vU * vec2(1.5, 1.), vec2(.75, .5)) < .27) c = uD; } else if (vU.x + vU.y < .85) c = uD; gl_FragColor = vec4(c * (.70 + .26 * vS) * uL, 1.); }' });
      const h = new T.Group(), z = -26 + i * 10.4, r = 7 + (i % 3) * 7; h.position.set(s * (64 + r), 2 + r * .567 + 1.2, z); G.add(h); const pole = new T.Mesh(new T.CylinderGeometry(.04, .05, 5, 5), lam(0xd8d8d8)); pole.position.y = 2.5; h.add(pole); const f = new T.Mesh(pg, m); f.scale.set(4.6, 3, 1.6); f.position.set(0, 3.6, 0); f.rotation.y = s < 0 ? -PI / 2 : PI / 2; h.add(f); flags.push({ h, m, home: s < 0, i }); }
  }
  const TOWERS = [[-91, -69], [91, -69], [-91, 69], [91, 69]];
  function setMode(k) {
    mode = MODES[k] ? k : 'night'; const M = MODES[mode]; keyL.color.setHex(M.key); keyL.intensity = M.ki; hemi.color.setHex(M.hs); hemi.groundColor.setHex(M.hg); hemi.intensity = M.hi; amb.intensity = M.amb; scene.fog.color.setHex(M.fog); fill.intensity = mode === 'day' ? .08 : .15; rim.intensity = mode === 'day' ? .06 : .17; U.lit.value = M.stand; extraSh = M.extra;
    skyM.material.map = canvasTex(8, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, M.sky[0]); g.addColorStop(.34, M.sky[1]); g.addColorStop(.5, M.sky[2]); g.addColorStop(.56, M.sky[3]); g.addColorStop(1, M.sky[3]); x.fillStyle = g; x.fillRect(0, 0, w, h); }); skyM.material.needsUpdate = true; stars.material.opacity = M.star * .7; stars.visible = M.star > 0; glows.forEach(s => { s.material.opacity = s.userData.o * M.glow; s.visible = M.glow > 0; });
    pitchM.material.userData.uGr.value.set(...M.grass); if (crowdM) crowdM.material.uniforms.uFog.value.setHex(M.fog); const d = mode === 'day' ? 1.5 : mode === 'dusk' ? 1.2 : 1; seatMs.forEach(m => m.color.setScalar(.8 * d)); return M;
  }
  function build(sc, density) {
    scene = sc; G = new T.Group(); scene.add(G); scene.fog = new T.Fog(0x0b1122, 120, 420);
    hemi = new T.HemisphereLight(0xffffff, 0x334433, .5); amb = new T.AmbientLight(0xffffff, .12); keyL = new T.DirectionalLight(0xffffff, .8); fill = new T.DirectionalLight(0xa8c0ff, .22); fill.position.set(60, 45, -50); rim = new T.DirectionalLight(0xffe6c0, .26); rim.position.set(-60, 30, -60); scene.add(hemi, amb, keyL, keyL.target, fill, rim);
    keyL.castShadow = true; keyL.shadow.mapSize.set(2048, 2048); keyL.shadow.bias = -.0005; keyL.shadow.normalBias = .02;
    buildPitch(); buildStands(); buildAds(); buildGoals(); buildSky(); buildCrowd(density == null ? 1 : density); setMode('night');
  }
  // 影の光：見ている場所のまわりだけに当てて、影の細かさを保つ
  function light(x, z, r) { const c = keyL.shadow.camera; keyL.position.set(x - 26, 50, z + 26); keyL.target.position.set(x, 0, z); keyL.target.updateMatrixWorld(); if (Math.abs(c.right - r) > .01) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 8; c.far = 130; c.updateProjectionMatrix(); } }
  function flash(t, k) { const { N, a, c } = flashP.userData; for (let i = 0; i < N; i++) { const q = Math.floor(t * 9 + i * .37), h = Math.sin(q * 91.7 + i * 47.3) * 43758.5, r = h - Math.floor(h), on = r < k * .16; if (on) { const e = CR.L[Math.floor((r * 977 + i * 131.7 + q * 17) % CR.L.length)]; a[i * 3] = e[0]; a[i * 3 + 1] = e[1] + 1.1; a[i * 3 + 2] = e[2]; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = 1; } else a[i * 3 + 1] = -99; } flashP.geometry.attributes.position.needsUpdate = true; flashP.geometry.attributes.color.needsUpdate = true; }
  function tick(t, ex) { U.t.value = t % 4000; U.beat.value = (t * .95) % 1000; U.exA.value = ex[0]; U.exB.value = ex[1]; for (const a of ads) a.offset.x = (t * (adMsg ? .10 : .018)) % 1; for (const f of flags) { const e = f.home ? ex[0] : ex[1]; f.h.rotation.x = Math.sin(t * (1.5 + e) + f.i * 2.1) * (.14 + .25 * e); f.h.rotation.z = Math.sin(t * (1.2 + e * .8) + f.i) * .12; } }
  function board(draw) { for (const s of screens) { draw(s.c.getContext('2d'), s.c.width, s.c.height); s.t.needsUpdate = true; } }
  return { build, setMode, dress, light, net, flash, tick, drawAds, board, U, TOWERS, MODES, canvasTex, get key() { return keyL; }, get mode() { return mode; }, get extra() { return extraSh; }, get crowd() { return crowdM; }, get pitch() { return pitchM; }, get group() { return G; } };
})();

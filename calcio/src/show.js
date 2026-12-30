// ===== 見せる：カメラの監督と再生 =====
/* 試合の計算は、画面より3秒あまり先に進んでいる。監督はその先を読んで、
   「もうすぐ技が出る」「もうすぐ蹴る」の直前にカメラを切りかえておく。
   結果までは読むが、ゴールかどうかで撮り方を変えることはしない（見ていて先がばれないように） */
const SHOW = (function () {
  const LEAD = REC.LEAD, cl = TL.cl, sm = CAM.sm, B = [0, 0, 0, 0, 0, 0], PI = Math.PI;
  const hs = (a, b) => { const v = Math.sin(a * 127.1 + (b || 0) * 311.7) * 43758.5453; return v - Math.floor(v); };
  let S = null, t = 0, rate = 1, sp = 'auto', mode = 'auto', pause = false, cur = null, reqs = [], si = 0, ei = 0, li = 0, rp = null, rpQ = [], me = 0, oshi = -1, hk = {}, bl = null, ex = [.12, .12], conf = null, seek = null, hl = [], reel = null, lastX = -99, lastRp = -99, hist = [], flash = 0, heat = 0, hold = null, nRp = 0, clean = false, halt = true, seek0 = 0;
  const C = {}, C2 = {};
  const asp = () => VIEW.aspect, port = () => VIEW.aspect < 1;
  const FAR = { tv: 1, tvt: 1, up: 1, spider: 1, plan: 1 };   // 引いた絵
  const NEARB = { acro: 1, fly: 1, goal: 1, bar: 1, keeper: 1, box: 1, net: 1, rail: 1 };   // ボールを追う寄り
  const GLIDE = { 'tv tvt': 1, 'tvt tv': 1, 'up spider': 1, 'spider up': 1, 'tv plan': 1, 'plan tv': 1 };   // 切らずに、なめらかに移れる組
  const NAMES = { tv: '中継', tvt: '寄りの中継', rail: 'タッチラインの台車', chase: '追いかけるカメラ', ref: '主審の目線', spider: '空を飛ぶカメラ', up: 'スタンドの上', goal: 'ゴール裏', bar: 'クロスバーの上', net: 'ネットの中', kick: 'キッカーの背中', duel: '一騎打ち', eye: '選手の目線', box: 'ゴール前', feet: '足もと', acro: 'ゴール前の寄り', top: '真上', face: '寄り', run: '寄り', orbit: '寄り', fly: 'ボールの後ろ', keeper: 'キーパーの背中', corner: 'コーナー', crowd: '客席', crane: '空から', plan: '真上から', oshi: '推しカメラ', me: '推しの目線' };
  const gk = team => team * 11, ownAt = u => { TL.ball(S.tl, u, B); return B[3]; };
  const sideOf = f => { const p = f.p || f.gk; return p ? p.team : 0; };

  function load(s, o) { S = s; o = o || {}; me = o.me || 0; hk = o.hk || {}; t = 0; rate = 1; cur = null; reqs = []; si = ei = li = 0; rp = null; rpQ = []; bl = null; ex = [.12, .12]; conf = null; seek = null; hl = []; reel = null; lastX = lastRp = -99; t0f = 0; hist = []; flash = heat = 0; hold = null; nRp = 0; pause = false; clean = false; CAM.use(S); }
  const slotOf = p => p ? REC.idx(S, p, t) : -1;

  /* ---------- 見どころを書きとめる ---------- */
  const BIG = /^(bike|dive|volley)$/, FIRST = /^(head|bike|dive|volley)$/;   // 大わざ・止めずに合わせるシュート
  const lastEv = (T, w, f) => { for (let i = REC.evFrom(S, T + 1e-6) - 1; i >= 0 && S.ev[i].T > T - w; i--) if (f(S.ev[i])) return S.ev[i]; return null; };
  function note(f) {
    const nm = f.p && f.p.name; let w = 0, a = f.T - 3.6, b = f.T + 1.8, ti = '', ic = '';
    if (f.t === 'goal') {
      const q = lastEv(f.T, 4, e => e.t === 'shot'), k = !f.og && lastEv(q ? q.T : f.T, 7, e => e.t === 'skillEnd' && e.ok && e.p === f.p); w = 100; b = f.T + 5.4; ic = 'G'; if (q) a = q.T - 3.4; if (k) a = Math.min(a, k.T - 2.2);
      ti = f.og ? `${nm}のオウンゴール` : k ? `${nm}、${k.name}からゴール！` : f.pk ? `${nm} PKを決める` : f.fk ? `${nm} 直接フリーキック！` : f.header ? `${nm} ヘディングでゴール！` : `${nm} ゴール！`;
    } else if (f.t === 'saved') { if (f.big) { w = 60; ti = `${f.gk.name} ビッグセーブ`; } else if (f.hard) { w = 43; ti = `${f.gk.name} 好セーブ`; } ic = 'S'; }
    else if (f.t === 'post') { w = 56; ti = `${nm || ''} ${f.bar ? 'クロスバー' : 'ポスト'}に当てる`; ic = 'P'; }
    else if (f.t === 'miss' && f.close) { w = 40; ti = `${nm} おしいシュート`; ic = 'M'; }
    else if (f.t === 'ankle') { w = 60; ti = `${nm}が${f.d ? f.d.name : '相手'}を転ばせる`; ic = 'D'; }
    else if (f.t === 'skillEnd' && f.spark) { w = 68; ti = `${nm} 「${f.name}」をひらめく！`; ic = 'D'; }
    else if (f.t === 'skillEnd' && f.ok) { w = f.lv >= 5 ? 58 : f.lv === 4 ? 50 : f.lv === 3 ? 36 : 0; if (f.combo > 1) { w = Math.max(w, 34) + 14; } if (w) { ti = f.combo > 1 ? `${nm} ${f.combo}人抜き（${f.name}）` : `${nm} ${f.name}`; ic = 'D'; } }
    else if (f.t === 'shot' && BIG.test(f.style)) { w = f.style === 'bike' ? 56 : 42; ti = `${nm} ${f.name}`; ic = 'A'; }
    else if (f.t === 'roundgk') { w = 54; ti = `${nm} キーパーをかわす`; ic = 'D'; }
    else if (f.t === 'pkready') { w = 50; ti = `PK キッカーは${nm}`; a = f.T - 1; b = f.T + 4; ic = 'K'; }
    else if (f.t === 'foul' && f.card && f.card !== 'yellow') { w = 46; ti = `${f.f.name} 退場`; b = f.T + 3.6; ic = 'R'; }
    if (!w) return; const i = f.t === 'saved' ? gk(f.gk.team) : f.i; if (i === oshi && oshi >= 0) w += 8;
    const h = { T: f.T, a: Math.max(0, a), b, w, i, ti, ic, f, team: f.t === 'goal' ? f.team : f.t === 'saved' ? f.gk.team : sideOf(f), min: (REC.hudAt(S, f.T) || {}).c }, L = hl[hl.length - 1];
    if (L && h.a < L.T + 1.2 && f.T - L.T < 6 && !(L.w >= 100)) { h.a = Math.min(h.a, L.a); if (h.w >= L.w) { if (L.ic === 'D' && h.ic !== 'D' && !/から/.test(h.ti) && L.f.p === f.p && L.f.name) h.ti = `${L.f.name}から、${h.ti}`; hl[hl.length - 1] = h; } else { L.b = Math.max(L.b, h.b); L.w += 4; } } else hl.push(h);
  }

  /* ---------- 監督への注文：これから起きることから、撮りたい場面を並べる ---------- */
  const ask = q => { reqs.push(q); return q; };
  function plan(f) {
    const T = f.T;
    switch (f.t) {
      case 'lineup': ask({ k: 'intro', a: 0, b: 3.0, pri: 90, f }); ask({ k: 'introA', a: 3.0, b: 4.6, pri: 90, f }); ask({ k: 'introB', a: 4.6, b: 6.1, pri: 90, f }); break;
      case 'skill': ask({ k: 'skill', a: T - .55, late: T - .06, b: T + f.dur + .75, T, pri: 38 + f.lv * 6 + (f.i === oshi ? 26 : 0) + (f.spark ? 34 : 0), f }); break;
      case 'shot': if (BIG.test(f.style)) { const c = lastEv(T, 2.4, e => e.t === 'play' && e.cross); ask({ k: 'acro', a: Math.max(T - 1.7, c ? c.T + .12 : T - .95), late: T - .3, b: T + 1.4, T, pri: 88, f }); rpQ.push({ T: T + 1.8, k: 'acro', f, w: 66 }); } else ask({ k: 'shot', a: T - 1.15, late: T - .34, b: T + 1.9, T, pri: f.fk || f.pk ? 70 : 76, f }); break;
      case 'saved': case 'miss': case 'post': case 'block': case 'goal': {
        if (f.t === 'goal') rpQ = rpQ.filter(q => q.k === 'goal'); const n0 = rpQ.length;   // ゴールのリプレイが、直前の技や大わざもかねる
        for (let i = reqs.length - 1; i >= 0; i--) { const q = reqs[i]; if (q.f && q.f.t === 'shot' && T - q.T < 4) { q.b = Math.max(q.b, T + (f.t === 'goal' ? 1.25 : 1.1)); if (cur && cur.q === q) cur.b = q.b; } if (q.k === 'fk' && T - q.T < 6) { q.b = T + 1.15; if (cur && cur.q === q) cur.b = q.b; } }
        if (f.t === 'goal') { const o = f.og ? f.team * 11 + 9 : f.i; ask({ k: 'cel', a: T + 1.2, b: T + (f.og ? 4.6 : 3.6), pri: 97, f, i: o }); if (!f.og) { ask({ k: 'crowd', a: T + 3.6, b: T + 4.9, pri: 97, f }); ask({ k: 'cel2', a: T + 4.9, b: T + 7.1, pri: 97, f, i: o }); } rpQ.push({ T: T + (f.og ? 4.6 : 7.0), k: 'goal', f, w: 100 }); }
        else if (f.t === 'saved') { if (f.big || f.hard) { ask({ k: 'face', a: T + 1.25, b: T + 2.9, pri: 44, f, i: gk(f.gk.team) }); rpQ.push({ T: T + 1.6, k: 'save', f, w: f.big ? 62 : 40 }); } }
        else if (f.t !== 'block' && f.i >= 0) { ask({ k: 'face', a: T + 1.15, b: T + 2.8, pri: 44, f, i: f.i }); if (f.t === 'post' || f.close) rpQ.push({ T: T + 1.6, k: 'near', f, w: f.t === 'post' ? 58 : 34 }); }
        if (rpQ.length > n0) { const i = rpQ.findIndex(q => q.k === 'acro' && T - q.f.T < 4); if (i >= 0) { rpQ.splice(i, 1); rpQ[rpQ.length - 1].w += 34; } }   // 大わざの行方が決まったら、リプレイは1つにまとめる
        break;
      }
      case 'skillEnd': if (f.spark || f.ok && (f.lv >= 4 || f.combo > 1 || f.i === oshi && f.lv >= 2)) rpQ.push({ T: T + .9, k: 'skill', f, w: 30 + (f.lv || 1) * 6 + (f.combo > 1 ? 12 : 0) + (f.i === oshi ? 14 : 0) + (f.spark ? 30 : 0) }); break;
      case 'ankle': rpQ.push({ T: T + .9, k: 'skill', f, w: 64 }); break;
      case 'slide': ask({ k: 'slide', a: T - .5, late: T - .05, b: T + 1.25, T, pri: 41, f }); break;
      case 'foul': ask({ k: 'fouled', a: T + .5, b: T + 1.85, pri: 56, f, i: slotAt(f.v, T) }); if (f.card) ask({ k: 'card', a: T + 1.75, b: T + 3.6, pri: 88, f }); break;
      case 'out': if (f.k !== 'fk' && f.k !== 'fkd' && f.k !== 'ifk' || f.far) { const s = lastEv(T, 3.2, e => e.t === 'shot'), i = f.k === 'gk' && s ? s.i : slotAt(f.p, T); ask({ k: 'dead', a: T + .5, b: T + (f.k === 'gk' ? 2.35 : f.k === 'ti' ? 1.9 : 2.5), pri: 79, f, i }); } break;
      case 'ckready': ask({ k: 'corner', a: T - .02, b: T + 1.95, pri: 72, f }); ask({ k: 'cross', a: T + 1.95, b: T + 4.0, pri: 71, f }); break;
      case 'fkready': ask({ k: 'face', a: T - 1.9, b: T - .02, pri: 57, f, i: f.i }); ask({ k: 'fk', a: T - .02, b: T + 3.6, T, pri: 86, f }); break;
      case 'pkready': ask({ k: 'face', a: T - 3.0, b: T - 1.5, pri: 57, f, i: f.i }); ask({ k: 'face', a: T - 1.5, b: T - .02, pri: 57, f, i: gk(f.gk.team) }); ask({ k: 'fk', a: T - .02, b: T + 4.0, T, pri: 86, f }); break;
      case 'sub': ask({ k: 'sub', a: T - .03, b: T + 2.5, pri: 82, f, i: slotAt(f.p, T) }); break;
      case 'whistle': if (f.k !== 'kick') { for (const q of reqs) if (q.a < T) q.b = Math.min(q.b, T + .9); if (cur) cur.b = Math.min(cur.b, T + .9); } if (f.k === 'half') ask({ k: 'crowd', a: T + .9, b: T + 2.66, pri: 80, f }); else if (f.k === 'end') { ask({ k: 'end1', a: T + 1.0, b: T + 4.0, pri: 92, f }); ask({ k: 'end2', a: T + 4.0, b: T + 6.0, pri: 92, f }); ask({ k: 'end3', a: T + 6.0, b: T + 30, pri: 92, f }); } break;
    }
  }
  const slotAt = (p, T) => { const i = REC.idx(S, p, T); return i < 0 ? 0 : i; };
  function scan() { while (si < S.ev.length) { const f = S.ev[si++]; note(f); plan(f); if (hk.rec) hk.rec(f); if (f.t === 'whistle' && f.k === 'half') S.stop = f.T + 2.3; } }

  /* ---------- 1つの場面を、どのカメラで撮るか ---------- */
  // 一騎打ち：横（たて持ちなら、ななめ後ろ）から。ほかの選手がかぶらない角度をさがす
  function duel(t0, t1, i, j, D, rev) {
    const h = CAM.head(i, (t0 + t1) / 2, .5); let base; if (port()) base = h + PI + (Math.sin(h) > 0 ? .8 : -.8) * (rev ? -1 : 1); else { base = h + PI / 2; if ((Math.sin(base) > 0) === !!rev) base += PI; }
    return { n: 'duel', p: { i, j, an: CAM.angle(t0, t1, i, j, base, [0, .28, -.28, .56, -.56, .85, -.85], D), t0, d: D, w: hs(t0) < .5 ? .16 : -.16 } };
  }
  function acro(f, s) { const g = goalSide(f.T, f.p.team), m = CAM.man(f.i, f.T, .06, {}), P = port(), D = P ? 6.4 : 5.6; return { n: 'acro', p: { i: f.i, t: f.T, d: D, h: f.style === 'dive' ? .55 : .95, up: f.style === 'dive' ? 1.0 : 1.35, an: CAM.angle(f.T - .6, f.T + .25, f.i, -1, Math.atan2(m.z, m.x - g * 52.5) + s * (P ? .5 : .85), [0, .3, -.3, .6, -.6, .95, -.95], D) } }; }
  const kickT = f => { const e = REC.find(S, f.T, f.T + 6, z => z.t === 'shot' && (z.pk || z.fk) && z.i === f.i); return e ? e.T + .05 : undefined; };   // PK・フリーキックを蹴る時刻
  const endOf = T => { const e = REC.find(S, T + .01, T + 3.5, z => /^(saved|goal|miss|post|block)$/.test(z.t)); return e ? e.T : T + 1.5; };
  const goalSide = (T, team) => REC.dirAt(S, T, team);
  function ace(team) { let b = team * 11 + 9, bs = -1; for (let i = team * 11 + 1; i < team * 11 + 11; i++) { const p = REC.playerAt(S, i, 0), v = p.s.k + p.s.te + p.s.dr * .5; if (v > bs) { bs = v; b = i; } } return b; }
  function pick(L, r) { let s = 0; for (const e of L) s += e[1]; r *= s; for (const e of L) { r -= e[1]; if (r <= 0) return e[0]; } return L[0][0]; }
  function open(q) {
    const f = q.f, P = port(), a0 = Math.max(t, q.a), r = hs(q.a * 3.7, 2);
    switch (q.k) {
      case 'intro': return { n: 'crane', p: { t0: 0, len: 3.4 } };
      case 'introA': case 'introB': { const i = q.k === 'introB' ? ace(1 - me) : oshi >= 0 ? oshi : ace(me); return { n: 'face', p: { i, t0: q.a, wa: CAM.head(i, q.a + .5, .4) + (q.k === 'introA' ? .5 : -.5), d: 4.2, hh: 1.1, y: 1.5 } }; }
      case 'skill': {
        const T1 = f.T + f.dur, K = SKILLS[f.name] || {}, turn = Math.abs(K.ang || 0) > 75, nx = REC.find(S, f.T, T1 + 2.2, e => e.t === 'shot' && e.i === f.i), i = f.i, j = f.j == null ? -1 : f.j; let c;
        if (!turn && (nx || r < (P ? .5 : .34))) { const h = CAM.head(i, f.T, .4), d = j >= 0 ? CAM.man(j, f.T, .1, {}) : null, m = CAM.man(i, f.T, .1, {}), s = d ? ((d.x - m.x) * -Math.sin(h) + (d.z - m.z) * Math.cos(h) > 0 ? 1 : -1) : 1; c = { n: 'chase', p: { i, s: -s } }; if (nx) { const e = REC.find(S, nx.T, nx.T + 3.5, z => /^(saved|goal|miss|post|block)$/.test(z.t)); q.b = (e ? e.T : nx.T + 1) + 1.1; q.pri = 78; } }
        else c = duel(a0, T1 + .3, i, j, P ? 5.2 : 5.6); lastX = q.b; return c;
      }
      case 'slide': { const o = REC.find(S, f.T - .1, f.T + 1, e => (e.t === 'steal' || e.t === 'beat') && e.slide); lastX = q.b; return duel(a0, f.T + .8, f.i, o ? (o.p === f.p ? slotAt(o.o, f.T) : slotAt(o.p, f.T)) : -1, 6.2); }
      case 'acro': lastX = q.b; return acro(f, r < .5 ? 1 : -1);
      case 'shot': {
        const g = goalSide(f.T, f.p.team), m = CAM.man(f.i, f.T, .1, {}), H = FIRST.test(f.style), D = Math.hypot(g * 52.5 - m.x, m.z), wing = Math.abs(m.z) > 13, L = H ? [['acro', 3], ['goal', 1.5], ['bar', 1], ['keeper', 1.2]] : P ? [['up', 2.2], ['goal', 2], ['spider', 2.2], ['bar', 1], ['keeper', D < 26 ? 1.3 : .4], ['fly', D > 19 ? 2.2 : .9]] : [['tvt', 3], ['goal', 1.9], ['rail', wing && m.z > 0 ? 2 : .9], ['bar', 1], ['spider', 1.4], ['keeper', D < 26 ? 1.2 : .4], ['fly', D > 19 ? 2 : .8]], n = pick(L, r); lastX = q.b; if (n === 'acro') return acro(f, r * 7 % 1 < .5 ? 1 : -1);
        const s = m.z > 0 ? -1 : 1; return n === 'keeper' ? { n, p: { i: gk(1 - f.p.team), g, s, t: f.T - .1 } } : n === 'fly' ? { n, p: { t: f.T, g, e: endOf(f.T) } } : n === 'goal' ? { n, p: { g, s: -s } } : n === 'bar' ? { n, p: { g } } : n === 'up' ? { n, p: { team: me } } : { n, p: { dir: g } };
      }
      case 'cel': return { n: 'run', p: { i: q.i, wa: CAM.head(q.i, a0 + 1.0, 1.0) + (r < .5 ? .32 : -.32) } };
      case 'cel2': { const m = CAM.man(q.i, a0, .3, {}), w = r < .5 ? .34 : -.34, out = Math.atan2(m.z < 0 ? -1 : 1, m.x > 0 ? .5 : -.5); return { n: 'orbit', p: { i: q.i, an: CAM.angle(a0, q.b - .4, q.i, -1, out - w * 1.1, [0, .3, -.3, .6, -.6], 6.4), t0: q.a, w } }; }   // スタンド側から、喜ぶ顔を
      case 'crowd': { const tm = f.t === 'goal' ? f.team : me; return { n: 'crowd', p: { t0: q.a, e: r < .82 ? (tm === 0 ? -1 : 1) : 0, x: (tm === 0 ? -1 : 1) * 37 } }; }
      case 'dead': if (r < .18 && f.k !== 'ti') return { n: 'crowd', p: { t0: a0, e: (me === 0) === (r < .12) ? -1 : 1 } };   // fall through
      case 'face': case 'sub': return { n: 'face', p: { i: q.i, t0: a0, wa: CAM.head(q.i, a0 + .8, .8) + (r < .5 ? .35 : -.35), d: 4.6 } };
      case 'fouled': return { n: 'orbit', p: { i: q.i, an: CAM.angle(a0, q.b, q.i, -1, PI / 2, [0, .6, -.6, 1.2, -1.2], 5.6), t0: q.a, w: .2, d: 5.6, h: 1.3, ww: 4.2 } };
      case 'card': { const c = CAM.man(slotAt(f.f, q.a), q.a + .5, .2, {}), m = CAM.man(22, q.a + .5, .2, {}), h = Math.atan2(c.z - m.z, c.x - m.x); return { n: 'orbit', p: { i: 22, an: h + (Math.sin(h + PI / 2) > 0 ? .75 : -.75), t0: q.a, w: .06, d: 4.6, h: 1.55, ww: 2.4 } }; }
      case 'corner': { const b = CAM.ball(f.T, .02, {}); return { n: 'corner', p: { g: Math.sign(b.x), s: Math.sign(b.z), t0: q.a } }; }
      case 'cross': { const g = goalSide(f.T, f.p.team), n = pick([['bar', 1], ['box', 2.6], ['goal', 1.2]], r); return { n, p: { g, s: r < .5 ? 1 : -1 } }; }
      case 'fk': { const g = goalSide(f.T, f.p.team), b = CAM.ball(f.T, .02, {}); return { n: 'kick', p: { g, i: f.i, bx: b.x, bz: b.z, t0: q.a, s: b.z > 0 ? 1 : -1, t: kickT(f), d: f.t === 'pkready' ? 5.2 : 6.4, h: f.t === 'pkready' ? 1.6 : 1.9 } }; }
      case 'end1': case 'end3': case 'end2': { const s = REC.scoreAt(S, t), w = s[0] === s[1] ? me : s[0] > s[1] ? 0 : 1; if (q.k === 'end2') return { n: 'crowd', p: { t0: q.a, e: w === 0 ? -1 : 1 } }; const i = q.k === 'end1' ? (oshi >= 0 && Math.floor(oshi / 11) === w ? oshi : ace(w)) : ace(w); return q.k === 'end1' ? { n: 'orbit', p: { i, an: 1.2, t0: q.a, w: .3, d: 7, ww: 6 } } : { n: 'tvt', p: {} }; }
    }
    return { n: P ? 'up' : 'tv', p: { team: me } };
  }
  // ふだんの中継：引いた絵を軸に、ときどき変わった場所からはさむ
  function base() {
    const P = port(), b = CAM.ball(t, .5, {}), o = ownAt(t), r = hs(t * 1.31, 5), main = P ? 'up' : 'tv', last = cur && cur.n; if (mode !== 'auto') return fixed();
    let car = o >= 0; for (let u = .35; u < 2.2 && car; u += .35) if (ownAt(t + u) !== o) car = false;
    const tm = o >= 0 ? Math.floor(o / 11) : -1, d = tm >= 0 ? goalSide(t, tm) : 1, adv = b.x * d, dead = (REC.hudAt(S, t) || {}).d;
    const rok = () => { for (let u = 0; u < 3.3; u += .4) { const a = CAM.man(22, t + u, .05, {}), c = CAM.ball(t + u, .1, {}); if (Math.hypot(a.x - c.x, a.z - c.z) < 6.5) return 0; } return 1; };   // 主審の目線は、ボールが近すぎない時だけ
    const near = reqs.some(q => !q.used && q.a > t && q.a < t + 2.4 && q.pri > 60); let n = main, len = 5.5 + r * 4.5;
    if ((last === main || !last) && !near && !dead && cur && t - lastX > 2.5) {
      const L = P ? [['spider', adv > -25 ? 2 : .6], ['tvt', .9], ['ref', (Math.abs(b.x) < 36 ? 1 : .2) * rok()], ['chase', car && adv > -15 ? 3 : 0], ['oshi', oshi >= 0 ? 1.2 : 0], [main, 3]] : [['tvt', adv > 8 ? 2.6 : 1.4], ['rail', b.z > 1 && Math.abs(b.x) < 44 ? 1.7 : .3], ['spider', adv > -25 ? 1.4 : .5], ['ref', (Math.abs(b.x) < 36 ? .9 : .2) * rok()], ['chase', car && adv > -15 ? 2.6 : 0], ['oshi', oshi >= 0 ? 1.1 : 0], [main, 2.6]];
      n = pick(L.filter(e => !hist.includes(e[0]) || e[0] === main), hs(t, 9)); if (n !== main) len = n === 'tvt' ? 4.5 + r * 2 : n === 'ref' ? 3.2 : n === 'chase' ? 2.6 : 3.2 + r * 1.2;
    }
    if (n !== main) { hist.push(n); if (hist.length > 2) hist.shift(); lastX = t; }
    return { n, p: n === 'chase' ? { i: o, s: r < .5 ? 1 : -1 } : n === 'oshi' ? { i: oshi } : n === 'up' ? { team: me } : { dir: d }, a: t, b: t + len, pri: 0 };
  }
  function fixed() { const d = goalSide(t, me), o = ownAt(t); if (mode === 'me') return oshi < 0 ? { n: 'tv', p: {}, a: t, b: t + 1e6, pri: 0 } : { n: 'eye', p: { i: oshi }, a: t, b: t + 25, pri: 0 }; return { n: mode === 'oshi' && oshi < 0 ? 'tv' : mode, p: mode === 'up' ? { team: me } : mode === 'oshi' ? { i: oshi } : mode === 'goal' ? { g: CAM.ball(t, .5, {}).x > 0 ? 1 : -1, s: 1 } : { dir: d }, a: t, b: t + 1e6, pri: 0 }; }
  function take(c, q) {
    const p = cur; cur = Object.assign({ a: t, b: q ? q.b : t + 6, pri: q ? q.pri : 0, q, port: port() }, c); if (q) q.used = true;
    bl = p && GLIDE[p.n + ' ' + cur.n] && !(q && q.k === 'shot') && p.port === cur.port && (p.n[0] === 't' || goalSide(t, me) === (cur.p.dir || p.p.dir || 0)) ? { c: p, k: 0 } : null; if (!bl && p && hk.cut) hk.cut(cur);
  }
  // 技の寄りは、いつも撮ると目が回るので、間をおいて
  function okay(q) {
    if (q.k === 'skill') { if (cur && cur.q && cur.q.k === 'skill' && cur.q.f.i === q.f.i) return false; const lv = q.f.lv, my = q.f.i === oshi || q.f.spark; if (my || lv >= 4) return t - lastX > .3; return lv >= 3 ? t - lastX > 3.5 : lv === 2 ? t - lastX > 6 && hs(q.T, 1) < .72 : t - lastX > 9 && hs(q.T, 1) < .3; }
    if (q.k === 'cross') return !reqs.some(r => r.k === 'acro' && r.a > t - .1 && r.a < q.a + 1.5);
    if (q.k === 'slide') return t - lastX > 7 && hs(q.T, 1) < .5; return true;
  }
  let t0f = 0; const leap = (i, c) => { const a = CAM.man(i, c - .02, .001, {}), b = CAM.man(i, c + .02, .001, {}); return Math.hypot(a.x - b.x, a.z - b.z) > 1; };   // その選手も置き直されたか
  function direct() {
    let jumpCut = false; if (cur && cur.port !== port()) cur = null; if (cur && cur.n === 'kick' && cur.q && !cur.p.t) cur.p.t = kickT(cur.q.f);
    let q = null; for (let i = 0; i < reqs.length; i++) { const r = reqs[i]; if (r.b < t - 8 || r.used && r.b < t) { reqs.splice(i--, 1); continue; } if (r.used || t < r.a || t >= r.b) continue; if (r.late && t > r.late) { r.used = true; continue; } if (!q || r.pri > q.pri) q = r; }
    const cutT = S.tl.bcut.find(c => c > t0f && c <= t);   // ボールが置き直された：同じ場所からは続けて撮らない
    if (cutT != null && cur && (FAR[cur.n] || NEARB[cur.n] || cur.p.i != null && leap(cur.p.i, cutT)) && t - cur.a > .2) { cur.b = t; bl = null; jumpCut = true; }
    if (cur && t >= cur.b && !jumpCut) { const z = S.tl.bcut.find(c => c > t && c < t + .3); if (z) cur.b = z + .002; }   // すぐあとに置き直されるなら、そこで切る
    if (q && q.b - t < 1.05 && !q.used) { q.used = true; q = null; }
    if (q && q.pri < 80 && reqs.some(r => !r.used && r.pri >= 80 && r.a > t && r.a < t + .9)) q = null;   // すぐに大事な場面が来るなら、細かく切らない
    if (q && (mode === 'auto' || q.pri >= 80) && (!cur || !cur.q || q.pri > cur.pri || t >= cur.b) && (!cur || t - cur.a >= (q.pri >= 80 ? .3 : 1.05))) { if (okay(q)) return take(open(q), q); q.used = true; }
    if (cur && t >= cur.b && mode === 'auto' && !jumpCut) { const w = reqs.find(r => !r.used && r.a > t && r.a < t + 1.5 && r.b - r.a > 1.05); if (w && !(cur.q && /^(card|cel2|crowd)$/.test(cur.q.k))) { cur.b = w.a + .02; } }
    if (!cur || t >= cur.b) { const w = mode === 'auto' && reqs.find(r => !r.used && r.a > t && r.a < t + .8 && r.pri >= 60 && r.b - t > 1.3 && okay(r)); take(w ? open(w) : base(), w || null); if (jumpCut) bl = null; }
    else if (!cur.q && cur.n === 'chase' && ownAt(t) !== cur.p.i && t - cur.a > 1.2 && ownAt(t + .4) !== cur.p.i) take(base(), null);
  }

  /* ---------- リプレイ：場面を、別の角度と速さで組み立てる ---------- */
  function cuts(k, f) {
    const P = port(), L = [], r = hs(f.T, 3); let T0 = f.T, sh = null; const add = (n, p, a, b, rt, tx) => { if (b - a > .15) L.push({ n, p, a: Math.max(0, a), b, r: rt, tx }); };
    if (k !== 'skill') { sh = lastEv(f.T, 4.5, e => e.t === 'shot' && (f.t === 'goal' && f.og || !f.p || e.p === f.p)) || lastEv(f.T, 4.5, e => e.t === 'shot'); if (sh) T0 = sh.T; }
    const g = f.bx > 52.5 ? 1 : -1, i = sh ? sh.i : f.i;
    if (k === 'skill') {
      const s = lastEv(f.T, 3.5, e => e.t === 'skill' && e.i === f.i) || f, t0 = s.T - .3, t1 = s.T + (s.dur || .8) + .4, d = duel(t0, t1, s.i, s.j == null ? -1 : s.j, P ? 5 : 5.2, true);
      add(d.n, d.p, t0, t1, .38, s.name); if (r < .45) add('eye', { i: s.i }, s.T - .35, t1 + .1, .45, '本人の目線'); else if (s.lv >= 4 || r < .75) add('feet', { i: s.i, an: CAM.angle(t0, t1, s.i, s.j, CAM.head(s.i, s.T, .4) + (P ? .7 : 1.2), [0, .4, -.4, .8, -.8], 3), t0 }, s.T - .1, t1 - .25, .28, s.name); return L;
    }
    const kd = !f.og && k === 'goal' && (lastEv(T0, 6.5, e => e.t === 'skillEnd' && e.ok && e.i === i) || lastEv(T0, 6, e => e.t === 'skillEnd' && e.ok && e.lv >= 2 && (e.i < 11 ? 0 : 1) === f.team));   // 本人の技。なければ、道を作った味方の技
    if (kd) { const s = lastEv(kd.T, 3, e => e.t === 'skill' && e.i === kd.i) || kd, t1 = Math.min(s.T + (s.dur || .8) + .35, T0 - .05), d = duel(s.T - .3, t1, kd.i, s.j == null ? -1 : s.j, P ? 5 : 5.2, true); add(d.n, d.p, s.T - .3, t1, .45, s.name); }
    if (sh && (sh.fk || sh.pk)) { const b = CAM.ball(T0 - .1, .02, {}); add('kick', { g, i, bx: b.x, bz: b.z, t0: T0 - 1, t: T0 + .05, d: 5.4 }, T0 - .7, f.T + .5, .55); add('keeper', { i: gk(f.t === 'goal' ? 1 - f.team : 1 - (f.p ? f.p.team : 0)), g, s: r < .5 ? 1 : -1, t: T0 - .1 }, T0 - .2, f.T + .45, .45); return L; }
    if (k === 'goal' && !kd) add(P ? 'spider' : 'rail', { dir: g, z: P ? null : -36.3 }, T0 - 1.7, f.T + .35, .8);
    if (sh && BIG.test(sh.style)) add('acro', acro(sh, r < .5 ? 1 : -1).p, T0 - .85, T0 + .45, .30, sh.name);
    else { const h = CAM.head(i, T0, .3), an = CAM.angle(T0 - .5, T0 + .2, i, -1, h + (P ? .75 : 1.25) * (r < .5 ? 1 : -1), [0, .35, -.35, .8, -.8, 1.6, -1.6], 4.4); add('duel', { i, j: -1, an, t0: T0 - .5, d: 4.4, h: .7, w: .12 }, T0 - .5, T0 + .24, .30, sh && sh.name || (sh && sh.style === 'head' ? 'ヘディング' : sh ? 'シュート' : '')); }
    if (k === 'acro') { const e = REC.find(S, T0, T0 + 3, z => /^(saved|goal|miss|post|block)$/.test(z.t)); add('fly', { t: T0, g, e: endOf(T0) }, T0 - .3, (e ? e.T : T0 + .8) + .45, .5); return L; }
    if (k === 'save') { const o = gk(f.gk.team), G = f.gk.team === 0 ? -goalSide(f.T, 0) : -goalSide(f.T, 1), q = CAM.angle(f.T - .4, f.T + .4, o, -1, (G > 0 ? PI : 0) + (r < .5 ? .9 : -.9), [0, .3, -.3, .6, -.6], 5.4); add('orbit', { i: o, an: q, t0: f.T - .4, w: .15, d: 5.4, h: .9, ww: 5.4 }, f.T - .55, f.T + .6, .38); return L; }
    const D = CAM.man(i, T0, .1, {}), far = Math.hypot(g * 52.5 - D.x, D.z), o = far > 20 ? (r < .6 ? 'fly' : 'keeper') : r < .3 ? 'net' : r < .55 ? 'keeper' : r < .82 ? 'eye' : 'bar';
    if (k === 'near') add('fly', { t: T0, g, e: endOf(T0) }, T0 - .35, f.T + .4, .5); else add(o, o === 'fly' ? { t: T0, g, e: endOf(T0) } : o === 'net' ? { g, z: f.by - 34 > 0 ? -2.6 : 2.6 } : o === 'keeper' ? { i: gk(1 - f.team), g, s: r < .4 ? 1 : -1, t: T0 - .1 } : o === 'eye' ? { i: gk(1 - f.team), gk: 1 } : { g }, Math.max(T0 - .4, f.T - 1.5), f.T + .45, .46);
    return L;
  }
  function startRp(q, after) { const L = cuts(q.k, q.f); if (!L.length) { if (after) after(); return; } rp = { L, k: -1, u: 0, q, after }; nRp++; lastRp = t; nextCut(); if (hk.replay) hk.replay(true, q); }
  function nextCut() { rp.k++; if (rp.k >= rp.L.length) return endRp(); const c = rp.L[rp.k]; rp.u = c.a; rp.e = REC.evFrom(S, c.a); if (hk.cut) hk.cut(c, 1); }
  function endRp() { const q = rp; rp = null; bl = null; if (q.q.k === 'goal' && !reel) { const c = S.tl.cut.find(c => c > q.q.T); if (c && c - t < 3.5) { t = c + .03; t0f = t; fire(false); } } if (hk.replay) hk.replay(false, q.q); if (q.after) q.after(); }
  const skipRp = () => { if (rp) endRp(); else if (reel) nextReel(); };
  // リプレイを出すところ：ゴールは必ず。ほかは、ボールが止まった時に
  function maybeRp() {
    for (let i = 0; i < rpQ.length; i++) { const q = rpQ[i]; if (t < q.T) continue; if (q.k === 'goal') { rpQ.splice(i, 1); if (sp === 'auto' || sp <= 2) startRp(q); return; } if (t > q.T + 9 || sp !== 'auto' && sp > 1) { rpQ.splice(i--, 1); continue; }
      if (cur && cur.q && t < cur.b - .1) continue; const h = REC.hudAt(S, t), later = reqs.some(r => !r.used && r.a > t - .1 && r.a < t + 1.5 && r.pri >= 70); if (h && h.d && !later && q.w >= 40 && t - lastRp > 14 && nRp < 14) { rpQ.splice(i, 1); startRp(q); return; } }
  }

  /* ---------- 速さ ---------- */
  function speed() {
    if (sp !== 'auto') return sp; const u = t; let k = 1; if (t < 6.3) return 1;
    const hot = reqs.some(q => q.a < u + 1.0 && q.b > u - .2 && q.pri > 40 && !(q.used && cur && cur.q !== q && q.k !== 'shot')), b = CAM.ball(u + .6, .4, {}), dead = (REC.hudAt(S, u) || {}).d;
    if (!hot) { const o = ownAt(u), tm = o >= 0 ? Math.floor(o / 11) : -1, adv = tm >= 0 ? b.x * goalSide(u, tm) : Math.abs(b.x); k = dead ? 2.6 : adv < 6 ? 2.1 : adv < 24 ? 1.35 : 1; if (cur && !FAR[cur.n]) k = Math.min(k, 1.15); const e = CAM.ball(u + .5, .1, {}), z = CAM.ball(u + .1, .1, {}); if (!dead && Math.hypot(e.x - z.x, e.z - z.z) > 6.5) k = Math.min(k, 1.25); }
    if (cur && cur.q) { const q = cur.q, f = q.f; if (q.k === 'skill' && (cur.n === 'duel' || cur.n === 'chase')) { if (u > f.T - .05 && u < f.T + f.dur * .8) k = f.lv >= 3 ? .42 : .55; } if (q.k === 'acro' && u > f.T - .42 && u < f.T + .2) k = .3; if (q.k === 'shot' || q.k === 'skill') { const s = q.k === 'shot' ? f : REC.find(S, u - .3, u + .3, e => e.t === 'shot' && e.i === f.i); if (s && u > s.T - .12 && u < s.T + .10) k = .4; } }
    return k;
  }

  /* ---------- 熱気 ---------- */
  function mood(dt) {
    const b = CAM.ball(t, .3, {}), o = ownAt(t), tg = [.14, .14]; if (o >= 0) { const tm = Math.floor(o / 11), adv = b.x * goalSide(t, tm); tg[tm] = .16 + cl((adv - 4) / 46, 0, 1) * .42; }
    for (let i = REC.evFrom(S, t - 9); i < S.ev.length && S.ev[i].T <= t; i++) { const f = S.ev[i], u = t - f.T; if (f.t === 'goal') { const k = cl(1.15 - u * .07, 0, 1); tg[f.team] = Math.max(tg[f.team], k); tg[1 - f.team] = .02; } else if (f.t === 'shot') { const q = sideOf(f); tg[q] = Math.max(tg[q], .85 * Math.exp(-u * .9)); } else if (f.t === 'saved') { const q = f.gk.team; tg[q] = Math.max(tg[q], (f.big ? .85 : .55) * Math.exp(-u * .7)); } else if (f.t === 'skillEnd' && f.ok) { const q = sideOf(f); tg[q] = Math.max(tg[q], (.25 + f.lv * .11) * Math.exp(-u * .8)); } else if (f.t === 'whistle' && f.k === 'end') { const s = REC.scoreAt(S, t); tg[0] = s[0] >= s[1] ? .9 : .05; tg[1] = s[1] >= s[0] ? .9 : .05; } }
    for (const k of [0, 1]) ex[k] += (tg[k] - ex[k]) * (1 - Math.exp(-dt * (tg[k] > ex[k] ? 5 : 1.1))); heat = Math.max(ex[0], ex[1]);
    const g = lastEv(t, 7.2, e => e.t === 'goal'); conf = g && !g.og ? { t: t - g.T - .25, team: g.team, x: (g.bx - 52.5) * .8 } : null; if (conf && conf.t < 0) conf = null; const w = lastEv(t, 9, e => e.t === 'whistle' && e.k === 'end'); if (w && !conf) { const s = REC.scoreAt(S, t); if (s[0] !== s[1]) conf = { t: t - w.T, team: s[0] > s[1] ? 0 : 1, x: 0 }; }
    const fk = reqs.some(q => q.k === 'fk' && t > q.a && t < q.b) || g; flash += ((fk ? .8 : heat > .55 ? .35 : .05) - flash) * Math.min(1, dt * 2);
  }

  /* ---------- 1こま ---------- */
  function cam(c, u, O) { CAM.at(c.n, u, c.p, asp(), O); return O; }
  function paint(u, c, k) {
    cam(c, u, C); if (k != null && bl) { cam(bl.c, u, C2); const q = sm(bl.k); for (const z of ['px', 'py', 'pz', 'lx', 'ly', 'lz', 'fov', 'blur', 'roll']) C[z] = C2[z] + (C[z] - C2[z]) * q; }
    const far = FAR[c.n] && c.n !== 'tvt'; VIEW.draw(u, C, { ex, conf: rp && !/run|orbit/.test(c.n) ? null : conf, flash, ring: far && oshi >= 0 && !clean ? oshi : -1 }); if (hk.draw) hk.draw(u, C, c, !!rp || !!reel);
  }
  function frame(dt) {
    if (!S || !VIEW.ok) return; dt = Math.min(dt, .1);
    if (seek) return seeking();
    if (rp || reel) { if (pause) { paint(rp ? rp.u : t, rp ? rp.L[rp.k] : cur || { n: 'tv', p: {} }); return; } if (rp) return stepRp(dt); }
    if (!pause) {
      REC.advance(S, t + LEAD, 9); scan(); const now = TL.now(S.tl), g = speed(); rate += (g - rate) * (1 - Math.exp(-dt * (g < rate ? 16 : 6)));
      const lim = S.done || S.stop != null && now >= S.stop - .02 ? now : now - .06; t = Math.min(t + dt * rate, Math.max(t, lim)); fire(false); if (hold) { const h = hold; hold = null; h(); if (seek || !S) return; } maybeRp(); if (rp) return stepRp(0);
    }
    direct(); t0f = t; if (bl) { bl.k += dt / .85; if (bl.k >= 1) bl = null; } mood(pause ? 0 : dt); paint(t, cur, bl ? bl.k : null);
    if (!pause && S.done && t >= TL.now(S.tl) - .03 && hk.end) { const e = hk.end; hk.end = null; e(); }
  }
  function stepRp(dt) {
    const c = rp.L[rp.k]; rp.u += dt * c.r; const E = S.ev; while (rp.e < E.length && E[rp.e].T <= rp.u) { if (hk.rev) hk.rev(E[rp.e], c); rp.e++; }
    if (rp.u >= c.b) { nextCut(); if (!rp) { if (reel || seek || !S) return; cur = null; direct(); paint(t, cur); return; } } mood(0); paint(rp.u, rp.L[rp.k]);
  }
  // t までのできごとと実況を、画面の人に知らせる（quick：とばした分）
  function fire(quick) {
    const E = S.ev, G = S.m.events; while (li < G.length && G[li].T <= t) { if (hk.log) hk.log(G[li], quick); li++; } while (ei < E.length && E[ei].T <= t) { const f = E[ei++]; if (hk.ev) hk.ev(f, quick); }
  }
  function jump(to) { t = Math.max(0, Math.min(to, TL.now(S.tl))); reqs.forEach(q => { if (q.a < t - .4) q.used = true; }); rpQ = rpQ.filter(q => q.T > t); cur = null; bl = null; rp = null; rate = 1; lastX = -99; fire(true); }
  // 先を計算する：next＝次の見どころ、end＝終わりまで
  function seeking() {
    const a = performance.now(), R0 = seek.k === 'resume'; do {
      if (S.stop != null && !(R0 && S.m.T < S.stop)) { if (seek.k === 'next' && halt) { const z = S.stop; seek = null; jump(Math.max(seek0 + .2, z - 2.6)); if (hk.seek) hk.seek(null); return; } if (R0 && halt && !S.h2 && !S.todo.length && seek.to < S.stop + .3) return land(Math.min(seek.to - 4, S.stop - 2.6)); S.stop = null; }
      REC.advance(S, TL.now(S.tl) + 2, 0); scan(); if (!S.same || S.done && S.todo.length) { seek = null; if (hk.seek) hk.seek(null); if (hk.back) hk.back(false); return; } if (R0 && !S.todo.length && (S.done || TL.now(S.tl) > seek.to + 1)) return land(seek.to - 4);
      if (seek.k === 'next') { const h = hl.find(x => x.a > seek.from + .5 && x.w >= seek.w && x.T < TL.now(S.tl) - 2.4); if (h) { seek = null; jump(h.a); if (hk.seek) hk.seek(null); return; } } } while (!S.done && performance.now() - a < (R0 ? 40 : 26));
    if (hk.seek) hk.seek(seek.k, cl(TL.now(S.tl) / (R0 ? Math.max(seek.to + 1, (S.todo.length ? S.todo[S.todo.length - 1][0] : 0) / TL.HZ) : 372), 0, .99)); if (S.done) { const k = seek.k; seek = null; if (hk.seek) hk.seek(null); jump(k === 'end' ? TL.now(S.tl) : S.endT - 2); if (k === 'end' && hk.end) { const e = hk.end; hk.end = null; e(); } }
  }
  // 続きから：前に見ていた to 秒の所まで計算しなおして、少し手前から見せる
  function resume(to) { if (S) seek = { k: 'resume', to }; }
  function land(to) { if (S.flipT != null && (S.h2 || seek.to > S.flipT)) to = Math.max(to, S.flipT + .05); seek = null; jump(Math.max(0, to)); if (hk.seek) hk.seek(null); if (hk.back) hk.back(true); }
  function next() { if (!S || reel) return; if (rp) endRp(); const h = hl.find(x => x.a > t + 1.5 && x.w >= 40 && x.T < TL.now(S.tl) - 2.4); if (h) return jump(h.a); seek = { k: 'next', from: t + 1, w: 40 }; seek0 = t; }
  function go() { if (!S) return; S.stop = null; REC.advance(S, t + 1.4, 60); const c = S.tl.bcut.find(c => c > t && c < t + 1.3); if (c) t = t0f = c + .01; cur = null; bl = null; }   // ハーフタイムを終えて、後半へ（選手が並び終えたところから）
  function toEnd() { if (!S) return; rp = null; reel = null; seek = { k: 'end' }; }

  /* ---------- 名場面集 ---------- */
  function best(n) { const L = hl.slice().sort((a, b) => b.w - a.w).slice(0, n || 6); return L.sort((a, b) => a.T - b.T); }
  function reelCuts(h) {
    const P = port(), f = h.f, L = []; const a = Math.max(h.a, h.T - 5), b = h.ic === 'G' ? h.T + 1.1 : Math.min(h.b, h.T + 1.2), d = f.p ? goalSide(h.T, f.t === 'saved' ? 1 - f.gk.team : f.p.team) : 1;
    L.push({ n: P ? 'up' : 'tvt', p: P ? { team: me } : { dir: d }, a, b, r: 1 }); const k = h.ic === 'G' ? 'goal' : h.ic === 'S' ? 'save' : h.ic === 'A' ? 'acro' : h.ic === 'P' || h.ic === 'M' ? 'near' : h.ic === 'D' ? 'skill' : ''; if (k) cuts(k, f).forEach(c => L.push(c)); if (h.ic === 'G' && !f.og) L.push({ n: 'run', p: { i: f.i, an: .3 }, a: h.T + 1.4, b: h.T + 3.4, r: 1 }); return L;
  }
  function playReel(L, done) { if (!L.length) { if (done) done(); return; } reel = { L, k: -1, done }; nextReel(); }
  function nextReel() { rp = null; reel.k++; if (reel.k >= reel.L.length) { const d = reel.done; reel = null; if (d) d(); return; } const h = reel.L[reel.k]; rp = { L: reelCuts(h), k: -1, u: 0, q: { k: 'reel', f: h.f, h }, after: nextReel }; nextCut(); if (hk.reel) hk.reel(h, reel.k, reel.L.length); }
  function stopReel() { rp = null; reel = null; }

  return { load, frame, jump, next, go, toEnd, resume, skipRp, best, playReel, nextReel, stopReel, NAMES, cuts, C, slotOf,
    get t() { return t; }, get S() { return S; }, get hl() { return hl; }, get cur() { return rp ? rp.L[rp.k] : cur; }, get rp() { return rp; }, get reel() { return reel; }, get heat() { return heat; }, get ex() { return ex; }, get rate() { return rp ? rp.L[rp.k].r : rate; }, get seeking() { return !!seek; }, get reqs() { return reqs; },
    get speed() { return sp; }, set speed(v) { sp = v; }, get mode() { return mode; }, set mode(v) { mode = v; if (!cur || !cur.q || cur.pri < 80) { const c = cur; if (S) { take(mode === 'auto' ? { n: port() ? 'up' : 'tv', p: { team: me }, b: t + 4 } : fixed(), null); if (!c) bl = null; } } },
    get pause() { return pause; }, set pause(v) { pause = !!v; }, get oshi() { return oshi; }, set oshi(i) { oshi = i; if (cur && cur.n === 'oshi') cur.b = t; }, set hold(f) { hold = f; }, set clean(v) { clean = v; }, set halt(v) { halt = v; }, set hk(v) { hk = v || {}; }, own: () => ownAt(rp ? rp.u : t), get at() { return rp ? rp.u : t; }, get me() { return me; } };
})();

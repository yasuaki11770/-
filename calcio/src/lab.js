// ===== 技の実験室 =====
// 図鑑で見せる「お手本」。試合と同じしくみ（時間の帯）に、攻める選手と守る選手の動きを書きこむ
const LAB = (function () {
  const D = Math.PI / 180, DT = TL.DT;
  // 相手がだまされた時の体の動き（前後・左右の速さ）。s は相手から見て釣られた側
  function foolV(ty, d, dur) { const q = d / dur; switch (ty) { case 'lean': return [-.6, q < .45 ? 1.7 : .3]; case 'poke': return [q < .35 ? 1.1 : .1, .1]; case 'legs': return [q < .3 ? .4 : -.2, 0]; case 'freeze': return [-.25, 0]; case 'block': return [q < .4 ? 1.3 : .2, .2]; case 'spin': return [-1.0, .7]; case 'over': return [-.5, 0]; case 'slip': return [-1.5 * (1 - q), .5]; } return [0, 0]; }
  function demo(name, side, o) {
    o = o || {}; const S = SKILLS[name], s = side || 1, tl = TL.make(2), v = o.v || S.vm * .95, lead = o.lead == null ? 1.3 : o.lead, tail = o.tail == null ? 1.3 : o.tail, back = S.cat === '背負って';
    const a = { x: 45, y: 34, face: 0, en: 1 }, near = S.near || (back ? -.62 : 2.25), b = { x: 45 + v * lead + near - (back ? .35 : .55) * v * lead * (back ? 2.8 : 1), y: 34 + .05 * s, face: back ? 0 : Math.PI, en: 1 }, ball = { x: 45.5, y: 34, z: 0 };
    const k = { n: name, s, t: 0, dur: S.dur, hd: 0, v0: v }, t0 = lead, t1 = lead + S.dur, T2 = t1 + tail, ds = -s, tch = (v > 3 ? .46 : .58); let end = null, fool = 0;
    TL.act(tl, 0, { k: 'skill', n: name, s, t0, t1, dur: S.dur, hd: 0 });
    const fo = S.df, tf = t0 + fo[1] * S.dur, fs = back ? s : (fo[0] === 'poke' ? (s > 0 ? -1 : 1) : fo[0] === 'lean' ? s : ds);
    // 相手は攻める側の「逆」へ釣られる（向かい合っているので左右は逆に見える）
    TL.act(tl, 1, { k: 'react', ty: fo[0], s: fs, t0: tf, dur: fo[2] });
    if (back) TL.act(tl, 1, { k: 'gest', ty: 'push', t0: 0, dur: tf }); if (back) TL.act(tl, 0, { k: 'gest', ty: 'post', t0: 0, dur: t0 + .1 });
    const nT = Math.max(1, Math.round(lead / tch)), per = lead / nT; for (let i = 0; i < nT; i++) if (!back) TL.act(tl, 0, { k: 'touch', t0: i * per, t: i * per, dir: 0, ft: i % 2 ? -1 : 1 });
    for (let n = 0, N = Math.round(T2 / DT); n <= N; n++) {
      const T = n * DT;
      if (T < t0) { const q = (T % per) / per; if (n) a.x += v * DT; a.face = 0; const r = back ? .45 : .5 + 4 * (.16 + .05 * v) * q * (1 - q); ball.x = a.x + r; ball.y = a.y + S.bl[0][2] * s * T / t0; ball.z = 0; }
      else if (T <= t1 + 1e-6) { skillMove(k, Math.min(DT, t1 - (t0 + k.t))); a.x += k.vx * DT; a.y += k.vy * DT; a.face = k.face; ball.x = a.x + k.bx; ball.y = a.y + k.by; ball.z = k.bz; }
      else {
        if (!end) { const h = k.hd + s * S.ang * D, sp = Math.max(3.2, Math.hypot(k.vx, k.vy)); end = { h, sp, f: k.bx * Math.cos(h) + k.by * Math.sin(h), l: -k.bx * Math.sin(h) + k.by * Math.cos(h), f0: k.face }; let q = 0; for (let i = 0; i < 4; i++) TL.act(tl, 0, { k: 'touch', t0: t1 + .28 + i * .5, t: t1 + .28 + i * .5, dir: h, ft: i % 2 ? -s : s }); }
        const d = T - t1, sp = end.sp + Math.min(1.6, d * 2.4), q = Math.min(1, d / .28); a.x += Math.cos(end.h) * sp * DT; a.y += Math.sin(end.h) * sp * DT; a.face = end.f0 + TL.wrap(end.h - end.f0) * Math.min(1, d * 6); let r, l = end.l * (1 - q); if (d < .28) r = end.f + (.5 - end.f) * q; else { const w = ((d - .28) % .5) / .5; r = .5 + 4 * .42 * w * (1 - w); } ball.x = a.x + Math.cos(end.h) * r - Math.sin(end.h) * l; ball.y = a.y + Math.sin(end.h) * r + Math.cos(end.h) * l; ball.z = Math.max(0, ball.z - 3 * DT);
      }
      // 相手
      const bf = back ? 0 : Math.atan2(a.y - b.y, a.x - b.x);
      if (T < tf) { if (n) b.x += back ? v * DT : v * .55 * DT; b.face = back ? 0 : bf; b.y += (a.y - b.y) * .02; }
      else { const d = T - tf; if (d < fo[2]) { const [vf, vl] = foolV(fo[0], d, fo[2]), f = b.f0 = b.f0 == null ? b.face : b.f0; b.x += (Math.cos(f) * vf - Math.sin(f) * vl * fs) * DT; b.y += (Math.sin(f) * vf + Math.cos(f) * vl * fs) * DT; if (/spin|legs|over/.test(fo[0]) && d > fo[2] * .4) b.face = f + TL.wrap(Math.atan2(ball.y - b.y, ball.x - b.x) - f) * Math.min(1, (d - fo[2] * .4) / (fo[2] * .55)); fool = b.face; } else { const d2 = d - fo[2], tx = Math.atan2(ball.y - b.y, ball.x - b.x), sp = Math.min(4.6, d2 * 5); b.face = fool = fool + Math.max(-9 * DT, Math.min(9 * DT, TL.wrap(tx - fool))); b.x += Math.cos(b.face) * sp * DT; b.y += Math.sin(b.face) * sp * DT; } }
      TL.rec(tl, [a, b], ball, 0);
    }
    return { tl, t0, t1, end: T2, S, s };
  }
  return { demo, foolV };
})();

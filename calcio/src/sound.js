// ===== 音 =====
/* すべてその場で合成する。歓声（低い雑音）＋どよめき、笛、キック、応援の太鼓、ファンファーレ、読み上げの実況。
   スローの間は、水の中にいるように音をこもらせる */
const AU = (function () {
  let ctx = null, master = null, lp = null, crowdG = null, roarG = null, on = true, vo = true, voice = null, lastSay = 0, drumT = 0, slowOn = false, heartT = 0;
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
    get on() { return on; }, set on(v) { on = !!v; if (master) master.gain.value = on ? 0.9 : 0; if (!on && window.speechSynthesis) speechSynthesis.cancel(); }, get voice() { return vo; }, set voice(v) { vo = !!v; if (!vo && window.speechSynthesis) speechSynthesis.cancel(); },
    init() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { ctx = new AC(); } catch (e) { return; }
      master = ctx.createGain(); master.gain.value = on ? 0.9 : 0;
      const comp = ctx.createDynamicsCompressor(); lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 19000; lp.Q.value = .4; master.connect(lp); lp.connect(comp); comp.connect(ctx.destination);
      const base = ctx.createBufferSource(); base.buffer = noiseBuf(5, 'brown'); base.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.6;
      crowdG = ctx.createGain(); crowdG.gain.value = 0.16; base.connect(bp); bp.connect(crowdG); crowdG.connect(master); base.start();
      const wn = ctx.createBufferSource(); wn.buffer = noiseBuf(4, 'white'); wn.loop = true;
      const bp2 = ctx.createBiquadFilter(); bp2.type = 'bandpass'; bp2.frequency.value = 1400; bp2.Q.value = 0.9;
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.35; lg.gain.value = 500; lfo.connect(lg); lg.connect(bp2.frequency); lfo.start();
      roarG = ctx.createGain(); roarG.gain.value = 0; wn.connect(bp2); bp2.connect(roarG); roarG.connect(master); wn.start();
      pickVoice(); if (window.speechSynthesis) speechSynthesis.onvoiceschanged = pickVoice;
    },
    level(l) { if (crowdG) crowdG.gain.setTargetAtTime(0.13 + l * 0.18, now(), 0.5); },
    roar(level, dur) {
      if (!ctx) return; const t = now(), g = roarG.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0.5 * level, t + 0.25); g.linearRampToValueAtTime(0.02, t + 0.25 + dur);
    },
    // キック：ボールが速いほど大きく・鋭く（p=0〜1）
    kick(p) { if (!ctx) return; const t = now(); tone('sine', 130 + 40 * p, 50, 0.08 + 0.07 * p, 0.1 + 0.62 * p, t); burst(0.03 + 0.02 * p, 'highpass', 1200 + 900 * p, 0.7, 0.03 + 0.22 * p, t); },
    // トラップ：小さめで柔らかい音。速いボールを止めたときだけ少し強く（v=ボールの速さ m/s）
    trap(v) { if (!ctx) return; const t = now(), k = Math.min(1, Math.max(0, (v - 3) / 22)); tone('sine', 105 + 25 * k, 55, 0.06 + 0.04 * k, 0.05 + 0.17 * k, t); if (k > 0.35) burst(0.025, 'lowpass', 700, 0.7, 0.03 + 0.05 * k, t); },
    // スロー：高い音を消して、こもらせる
    slow(v) { if (!ctx || v === slowOn) return; slowOn = v; lp.frequency.setTargetAtTime(v ? 520 : 19000, now(), v ? .04 : .10); if (v) { const t = now(); tone('sine', 72, 34, .5, .30, t); } },
    // 心臓の音：PK・フリーキックを待つ間
    heart(dt, gap) { if (!ctx) return; heartT -= dt; if (heartT > 0) return; heartT = gap || .95; const t = now(); tone('sine', 62, 38, .13, .55, t); tone('sine', 56, 34, .16, .42, t + .19); },
    // 画面の切りかわり
    whoosh() { if (!ctx) return; const t = now(), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf(.5, 'white'); f.type = 'bandpass'; f.Q.value = .9; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3200, t + .22); f.frequency.exponentialRampToValueAtTime(500, t + .45); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .2); g.gain.exponentialRampToValueAtTime(.0001, t + .46); s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + .5); },
    // ひらめき
    spark() { if (!ctx) return; const t = now(); [1046.5, 1318.5, 1568, 2093].forEach((f, i) => { tone('triangle', f, f * 1.002, .5 + i * .12, .13, t + i * .065); tone('sine', f * 2, f * 2, .25, .04, t + i * .065); }); },
    chime() { if (!ctx) return; const t = now(); [784, 1175].forEach((f, i) => tone('triangle', f, f, .35, .09, t + i * .09)); },
    // 応援の太鼓と手拍子：攻めている間だけ、太鼓のあとに手拍子が追いかける
    cheer(dt, heat) {
      if (!ctx || slowOn) return; drumT -= dt; if (drumT > 0) return; if (heat < .27) { drumT = .6; return; } const t = now() + .05, v = Math.min(1, (heat - .2) * 1.6), R0 = Math.random(), P = R0 < .5 ? [0, .42, .84, 1.05, 1.26] : R0 < .8 ? [0, .28, .56, .98, 1.26] : [0, .21, .42, .63, .84, 1.26];
      P.forEach(b => { tone('sine', 118, 58, .20, .20 * v, t + b); burst(.03, 'lowpass', 900, .6, .05 * v, t + b); }); P.forEach(b => { for (let k = 0; k < 3; k++) burst(.045, 'bandpass', 1300 + k * 420, 1.1, .045 * v, t + 1.68 + b + k * .011); }); drumT = 3.36 * (heat > .5 ? 1 : 1 + (Math.random() * 2 | 0)) + (heat > .5 ? 0 : 1.7);
    },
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
      if (!on || !vo || !window.speechSynthesis || (!important && SHOW.speed >= 4)) return;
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

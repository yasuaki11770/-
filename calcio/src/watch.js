// ===== 観戦 =====
/* 試合を、画面いっぱいの中継として見せる。カメラは SHOW（監督）、言葉は TALK（実況）、音は AU が受け持つ。
   ここは、その上に重ねる表示（点数・技の札・名前・ひらめき・ゴール）と、見る人のボタン */
const ICO = { cam: 'M3 7h11v10H3zM14 11l7-4v10l-7-4z', speed: 'M4 17a8 8 0 1 1 16 0M12 17l4.5-6', sign: 'M4 10v4h4l8 5V5l-8 5zM19.5 9v6', next: 'M5 5l9 7-9 7zM18 5v14', pause: 'M8 5v14M16 5v14', play: 'M7 5l12 7-12 7z', menu: 'M4 7h16M4 12h16M4 17h16', star: 'M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z', x: 'M6 6l12 12M18 6L6 18' };
const ico = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICO[k]}"/></svg>`;
const stars = n => `<span class="stars" aria-label="むずかしさ ${n}">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`;
const WATCH = (function () {
  const $s = q => $('#stage').querySelector(q), H0 = {}, cl = TL.cl; let E = null;
  const TQ = [], CALM = /^(tv|tvt|up|spider|rail|plan)$/; let on = false, S3 = null, m = null, fix = null, my = -1, X = null, o = {}, state = 'off', uiT = 0, dg = 0, cheers = 3, pop = '', res = null, seekK = null, T0 = {}, lastHud = '', trained = {}, spk = {}, crowdT = 0, talkK = -1, subSel = null, pend = [], reelK = '', Qz = null, tipN = 0, om = null, keepOn = false, keepT = 0, L0t = null;
  const OPT = () => (S.opt = Object.assign({ snd: 1, vo: 1, cap: 1, tag: 1, q: 'auto', view: 'full' }, S.opt));

  function els() {
    if (E) return E; const g = id => $('#' + id); E = { st: g('stage'), gl: g('gl'), score: g('score'), bar: g('tbar'), oshi: g('oshiC'), rp: g('rpM'), big: g('big'), tech: g('tech'), low: g('lower'), cap: g('cap'), ctl: g('ctl'), pop: g('pop'), panel: g('panel'), toast: g('toast'), fl: g('flashFx'), a: g('tagA'), d: g('tagD'), o: g('tagO'), sk: g('seekM') };
    E.st.addEventListener('click', e => { if (e.target.closest('button,.panel,.pop')) return; if (pop) return openPop(''); if (state === 'live') wake(uiT <= 0); }); E.st.addEventListener('mousemove', () => wake(true)); return E;
  }
  /* ---------- はじめる ---------- */
  // cfg: {fix:[ホーム,アウェイ], ex:親善, me:自分のチーム, view:'full'|'digest'|'result', rain, mode:'night'…, live:前に途中まで見た試合, seed:同じ試合を見なおす時の種, done}
  function start(cfg) {
    els(); o = cfg; fix = cfg.fix; const op = OPT(), me = cfg.me == null ? S.my : cfg.me, [h, a] = fix; my = h === me ? 0 : a === me ? 1 : -1; L0t = cfg.live || null; if (!cfg.ex && !L0t) trainAuto();
    // キックオフの時の選手と種を控えておく。これと、声援や指示の記録があれば、同じ試合をいつでも作りなおせる
    const mu0 = !L0t && my >= 0 ? matchup(me, fix[1 - my]) : null, A = L0t ? L0t.a : { fix, me, ex: !!cfg.ex, wk: weekKey(), fin: !cfg.ex && finalPending(), rain: !!cfg.rain, mode: cfg.mode || 'night', seed: cfg.seed ?? newSeed(), T: JSON.stringify([S.teams[h], S.teams[a]]), bo: my >= 0 ? DIFFS[S.diff ?? 1][1] : 0, rv: fix.map((ti, sd) => { const r = !cfg.ex && S.rival && S.rival[ti]; return r && r.t === fix[1 - sd] ? 1 : 0; }), fan: my >= 0 ? fanOf(me).name : '', mu: mu0 && [mu0.a.name, mu0.d.name] };
    const T2 = JSON.parse(A.T), who2 = n => T2.flatMap(allOf).find(d => d.name === n); m = makeMatch(T2[0], T2[1], A.seed); m.ex = A.ex; m.final = A.fin; m.rain = A.rain; m.cpu = [my !== 0, my !== 1]; m.asub = true; if (A.bo) m.players.forEach(p => { if (p.team !== my) p.boost = (p.boost || 0) + A.bo; });
    fix.forEach((ti, sd) => { if (A.rv[sd]) { m.derby = true; if (ti !== me) m.side[sd].forEach(p => { p.boost = (p.boost || 0) + 2; }); } });
    const F = A.fan ? { name: A.fan } : null, fp = F && setFan(m, my, F.name), mu = A.mu && { a: who2(A.mu[0]), d: who2(A.mu[1]) };
    log(m, 'half', -1, `${m.final ? '決勝　' : m.derby ? '因縁の一戦　' : ''}キックオフ　${S.teams[h].name}対${S.teams[a].name}${m.rain ? '　雨の中の一戦' : ''}`);
    X = { S: null, f: fix, my, mu: mu && mu.a && mu.d ? mu : null, vs: {}, seen: {}, told: {}, fan: F ? { p: fp || null, n: F.name, dr: 0, tr: 0, g: 0, sh: 0, tk: 0, as: 0, st: fp ? '' : 'ベンチ' } : null, h2: 0 }; trained = {}; if (!cfg.ex && S.tr) S.tr.log.forEach(r => { if (r.kind !== 'read') trained[r.p] = r.n; });
    S3 = X.S = REC.make(m); S3.run = deed; keepOn = cfg.view !== 'result' || !!L0t; keepT = 0; on = true; state = 'live'; res = null; cheers = 3 - (L0t ? L0t.b.log.filter(r => r[1] === 'cheer').length : 0); pend = []; TQ.length = 0; talkK = -1; spk = {}; T0 = {}; lastHud = ''; dg = 9; seekK = null; tipN = 0; crowdT = 0; om = null; if (!cfg.ex && !m.final) { const q = otherFixture(S.round), k = FLIP; om = makeMatch(S.teams[q[0]], S.teams[q[1]]); FLIP = k; }
    E.st.hidden = false; document.body.classList.add('watching'); E.panel.hidden = true; for (const k of ['rp', 'big', 'tech', 'low', 'cap', 'toast', 'a', 'd', 'o', 'sk']) E[k].hidden = true; openPop('');
    AU.on = !!op.snd; AU.voice = !!op.vo; AU.init(); VIEW.mount(E.gl); quality(op.q); VIEW.load(S3, { keys: [S.teams[h].key, S.teams[a].key], mode: A.mode, rain: m.rain });
    SHOW.speed = 'auto'; SHOW.mode = 'auto'; SHOW.load(S3, { me: Math.max(0, my), hk: { ev, log: null, draw, cut, replay, rev, seek, back, end: ended, reel } }); SHOW.oshi = fp ? SHOW.slotOf(fp) : -1; SHOW.halt = cfg.view !== 'digest'; TALK.reset(op.cap ? E.cap : null, X);
    board(); chip(); controls(); wake(true); try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); } catch (e) {} 
    if (L0t) { const b = L0t.b; S3.todo = b.log.map(r => r.slice()).concat([[b.len, '#', b.fp]]); $('#scN').textContent = b.sc.join(' - '); $('#ckN').textContent = b.c; } else if (keepOn) { LIVE.begin(m.ex, A); keep(1); }
    if (cfg.view === 'result') { state = 'seek'; SHOW.toEnd(); } else if (L0t) SHOW.resume(L0t.b.t); else opening();
  }
  /* ---------- 途中で閉じても、続きから見られるように ---------- */
  // 声援・指示・交代・ハーフタイムの声。続きから見る時も、同じこまでここを通って、同じことがもう一度起きる
  function deed([k, v, w]) {
    if (k === 'cheer') { const p = X.fan && m.side[my].find(q => q.name === X.fan.n); return !!p && cheerFor(m, p); }
    if (k === 'sign') giveSign(m, my, v); else if (k === 'talk') { S3.h2 = 1; talkK = v; if (v >= 0) halfTalk(m, my, v); }
    else if (k === 'sub') { const p = m.side[my].find(q => q.name === v), d = m.bench[my].find(q => q.name === w), q = [p, d]; if (!p || !d) return false; pend.push(q); S3.want.push(() => { pend = pend.filter(z => z !== q); subIn(m, my, p, d); }); }
  }
  const act = (...a) => { if (S3.todo.length) return false; const r = REC.act(S3, a); if (r !== false) keep(1); return r !== false; };
  // いま見ている所を書きとめる（far：0＝端末だけ　1＝クラウドにも　2＝いますぐ）
  function keep(far) { keepT = 0; if (!keepOn || res || !S3 || seekK === 'resume') return; const h = REC.hudAt(S3, SHOW.t) || {}, c = SHOW.t < 6 ? '' : h.c || ''; LIVE.mark(m.ex, { t: SHOW.t, len: S3.tl.len, fp: REC.print(S3), log: S3.log.slice(), sc: sc(), c, min: state === 'half' ? 'ハーフタイム' : c ? `${h.h === 2 ? '後半' : '前半'}${c.replace("'", '分')}` : 'キックオフの前' }, far); }
  // 前に見ていた所まで追いついた（ok でなければ、同じ試合にならなかった：ゲームが新しくなった時など）
  function back(ok) {
    if (ok) { big(`<small>続きから</small><b>${L0t.b.min}</b>`, 1.9, 'mid'); chip(); controls(); wake(true); return; }
    LIVE.end(m.ex); keepOn = false; state = 'live'; SHOW.pause = true; panel(`<h2>続きから見られませんでした</h2><p>ゲームが新しくなり、前と同じ試合を作りなおせませんでした。キックオフからなら、見られます。選手の記録は、そのまま残っています。</p><div class="row"><button type="button" class="btn gold" id="bGo">キックオフから見る</button><button type="button" class="btn ghost" id="bNo">ホームに戻る</button></div>`); $('#bGo').onclick = () => start(Object.assign({}, o, { live: null })); $('#bNo').onclick = () => close(null);
  }
  function quality(k) { const ph = matchMedia('(pointer: coarse)').matches, q = k === 'auto' ? (ph ? 1 : 2) : +k; Qz = { auto: k === 'auto', q, n: 0, s: 0, c: 0, up: 0 }; VIEW.setQuality(q); }
  // 画質「自動」：コマ落ちしたら軽く、余裕があれば きれいに
  function tune(dt, cpu) { if (!Qz || !Qz.auto || dt > .25) return; Qz.n++; Qz.s += dt; Qz.c += cpu; if (Qz.n < 110) return; const a = Qz.s / Qz.n * 1000, c = Qz.c / Qz.n; Qz.n = Qz.s = Qz.c = 0; if (a > 27 && Qz.q > 0) { Qz.q--; Qz.up = 9; VIEW.setQuality(Qz.q); } else if (a < 17.6 && c < 7 && Qz.q < 2 && ++Qz.up === 3) { Qz.q++; VIEW.setQuality(Qz.q); } }

  /* ---------- 大きい表示 ---------- */
  const show = (e, html, cls) => { e.className = (e.dataset.c = e.dataset.c || e.className) + (cls ? ' ' + cls : ''); e.innerHTML = html; e.hidden = false; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); };
  const again = () => { if (E.toast.hidden) return; if (T0.toast > 1.1) TQ.unshift([E.toast.textContent, T0.toast]); T0.toast = 0; E.toast.hidden = true; };   // 出ているお知らせを、あとで出しなおす
  const big = (html, sec, cls) => { again(); show(E.big, html, cls); T0.big = sec; }, lower = (html, sec, cls) => { show(E.low, html, cls); T0.low = sec; }, toast = (tx, sec, now) => { if (TQ.length < 4 || now) TQ.push([tx, sec || 2.6, now]); };   // now：自分が押した結果は、すぐ出す。ほかは、選手の顔をかくさないように、引いた絵になるまで待つ
  const css = ti => VIEW.KIT[S.teams[fix[ti]].key].css, tn = ti => S.teams[fix[ti]].name;
  function opening() { const w = o.ex ? '親善試合' : m.final ? '決勝' : `第${S.season}期　第${S.round + 1}節`; big(`<small>${w}${m.derby ? '　因縁の一戦' : ''}</small><div class="vs"><b style="--c:${css(0)}">${tn(0)}</b><i>対</i><b style="--c:${css(1)}">${tn(1)}</b></div>${X.mu ? `<small>注目　${esc(X.mu.a.name)}と${esc(X.mu.d.name)}</small>` : ''}`, 2.9, 'open'); TALK.say(`${tn(0)}対${tn(1)}。${m.rain ? '雨の中、' : ''}まもなくキックオフです。`, { p: 5, d: 3 }); }
  function who(p, sub) { return `<span class="no" style="--c:${css(p.team)}">${p.num}</span><div><small>${sub}</small><b>${esc(p.name)}</b></div>`; }
  function intro(c) { const i = c.p && c.p.i; if (i == null) return; const p = REC.playerAt(S3, i, SHOW.t), t = p.tech && signTech({ tech: p.tech, name: p.name, pos: p.pos, s: p.s, fav: p.fav }); lower(who(p, `${esc(p.ep || '')}・${tn(p.team)}`) + (t ? `<div class="lt"><small>得意技</small><b>${t.n}</b>${stars(SKILLS[t.n].lv)}</div>` : ''), 1.5); }

  /* ---------- 技の札 ---------- */
  function tech(f, o2) {
    const K = SKILLS[f.name]; if (!K) return; o2 = o2 || {}; const p = f.p, l = f.tl || 1, tr = trained[p.name] === f.name && p.team === my;
    show(E.tech, `<div class="tn"><b>${f.name}</b>${stars(K.lv)}</div><div class="tw"><span class="no" style="--c:${css(p.team)}">${p.num}</span>${esc(p.name)}<em>${f.spark ? '？？？' : TECH_RANK[l]}</em>${tr ? '<em class="tr">特訓の成果</em>' : ''}<strong></strong></div>${o2.d ? `<p>${o2.d}</p>` : ''}`, (f.spark ? 'sp ' : '') + (o2.d ? 'ex' : '')); T0.tech = o2.sec || f.dur / .5 + 1.3; E.tech.dataset.k = f.name + p.name; if (reelK) E.low.hidden = true;
  }
  const stamp = (tx, cls, name, p) => { if (E.tech.hidden || E.tech.dataset.k !== name + p.name) return; const s = E.tech.querySelector('strong'); s.textContent = tx; s.className = cls || ''; T0.tech = Math.max(T0.tech || 0, 1.3); };
  function spark(f, p, sub) { const k = p.name + f.name; if (spk[k]) return; spk[k] = 1; AU.spark(); E.fl.classList.remove('go'); void E.fl.offsetWidth; E.fl.classList.add('go'); const w = sub || '試合が終わると、自分の技になる', on = !E.tech.hidden && E.tech.dataset.k === f.name + p.name; if (on) { E.tech.insertAdjacentHTML('beforeend', `<p>${w}</p>`); T0.tech = Math.max(T0.tech, 3); } big(`<small>${esc(p.name)}がひらめいた</small><b>${f.name}</b>${on ? '' : `<small>${w}</small>`}`, 2.6, 'spark'); }

  /* ---------- できごと ---------- */
  function count(f) {
    const F = X.fan, is = p => F && p && p === F.p, vs = (a, d) => X.vs[vsKey(a.name, d.name)] = X.vs[vsKey(a.name, d.name)] || [0, 0];
    switch (f.t) {
      case 'skill': if (is(f.p)) F.tr++; break; case 'skillEnd': if (f.ok) { X.seen[f.name] = (X.seen[f.name] || 0) + 1; if (is(f.p)) F.dr++; if (f.d) vs(f.p, f.d)[0]++; } break;
      case 'steal': if (is(f.p)) F.tk++; if (f.name && f.o) vs(f.o, f.p)[1]++; break; case 'shot': if (is(f.p)) F.sh++; break;
      case 'goal': if (!f.og && is(f.p)) F.g++; if (f.ast && is(f.ast)) F.as++; mark(f); break;
      case 'sub': if (F && f.p.name === F.n) { F.p = f.p; F.st = ''; SHOW.oshi = SHOW.slotOf(f.p); } else if (is(f.o)) { F.st = '交代'; SHOW.oshi = -1; if (SHOW.mode === 'oshi' || SHOW.mode === 'me') SHOW.mode = 'auto'; } break;
      case 'foul': if (f.card && f.card !== 'yellow' && is(f.f)) { F.st = '退場'; SHOW.oshi = -1; } break;
    }
    if (F) F.dirty = 1;
  }
  function mark(f) { const h = REC.hudAt(S3, f.T), n = parseInt(h && h.c) || 1, i = document.createElement('i'); i.style.left = cl(n / 90 * 100, 1, 99) + '%'; i.style.background = css(f.team); E.bar.append(i); }
  function ev(f, quick) { count(f); if (quick || state === 'full') return; sound(f, 1); if (state === 'live') { TALK.ev(f); fx(f); } }
  function sound(f, k) {
    switch (f.t) {
      case 'kick': AU.kick(cl((f.power || .4) * k, 0, 1)); break; case 'touch': f.soft ? AU.tap() : AU.trap(f.v || 8); break; case 'onetouch': AU.trap(14); break; case 'skill': AU.tap(); break; case 'header': AU.thud(.35 * k); break; case 'bounce': if (f.v > 3) AU.thud(cl(f.v / 26, 0, .4) * k); break;
      case 'net': AU.thud(cl(f.v / 22, .2, 1) * .7); break; case 'catch': case 'save': AU.trap(20); break; case 'punch': AU.thud(.5); break; case 'saved': AU.thud(.55); if (k === 1) AU.roar(f.big ? .75 : .5, 1.3); break; case 'post': AU.post(); if (k === 1) AU.roar(.7, 1.5); break; case 'bump': AU.thud(cl((f.v || 2) / 9, .1, .5)); break; case 'slide': case 'fall': AU.thud(.3); break;
      case 'whistle': if (k === 1) AU.whistle(f.k === 'foul' ? 'kick' : f.k); break; case 'offside': if (k === 1) AU.whistle('kick'); break;
      case 'shot': if (k === 1) AU.roar(.35, .9); break; case 'miss': if (k === 1 && f.close) AU.roar(.6, 1.4); break; case 'skillEnd': if (k === 1 && f.ok) AU.roar(.22 + f.lv * .09, .9); break; case 'ankle': if (k === 1) AU.roar(.7, 1.4); break; case 'goal': if (k === 1) { AU.roar(1, 5); AU.fanfare(); } break;
    }
  }
  function fx(f) {
    const c = SHOW.cur, cover = c && c.q && c.q.f === f, F = X.fan;
    switch (f.t) {
      case 'duel': if (X.mu && f.o.name === X.mu.a.name && f.d.name === X.mu.d.name) { const v = X.vs[vsKey(f.o.name, f.d.name)] || [0, 0]; lower(`<div class="mu"><b style="--c:${css(f.o.team)}">${esc(f.o.name)}</b><i>${v[0]}<span>-</span>${v[1]}</i><b style="--c:${css(f.d.team)}">${esc(f.d.name)}</b><small>注目の一騎打ち</small></div>`, 1.9); } break;
      case 'skill': if (cover || f.lv >= 3 || f.spark || f.p === (F && F.p)) tech(f); if (f.spark) T0.bang = 1.1; break;
      case 'skillEnd': if (f.spark) spark(f, f.p); if (f.ok) stamp(f.combo > 1 ? `${f.combo}人抜き` : '抜いた', 'ok', f.name, f.p); else stamp('大きすぎた', 'ng', f.name, f.p); break;
      case 'steal': if (f.name) { stamp(f.rl ? '見切られた' : '止められた', 'ng', f.name, f.o); if (f.o && f.o.sparkN === f.name) spark(f, f.o, '止められたけれど、体がおぼえた'); if (f.rl && f.p.team === my) lower(who(f.p, `「${f.name}」を見切った`), 2.2); } break;
      case 'goal': goal(f); break;
      case 'whistle': if (f.k === 'half') { T0.half = 2.2; if (o.view !== 'digest') T0.halfP = 1; } else if (f.k === 'end') { finish(); big(`<b>試合終了</b><div class="sc">${sc().join(' - ')}</div>`, 3.6, 'end'); T0.full = 4.4; AU.roar(.8, 4); } break;
      case 'foul': lower(who(f.f, f.card ? `<i class="cd ${f.card === 'yellow' ? 'y' : 'r'}"></i>${f.card === 'yellow' ? 'イエローカード' : f.card === 'red2' ? '二枚目　退場' : 'レッドカード　退場'}` : 'ファウル'), f.card ? 3 : 1.9); break;
      case 'offside': lower(who(f.p, 'オフサイド'), 1.8); break; case 'pkcall': big(`<b>PK</b><small>${tn(f.team)}</small>`, 2, 'mid'); AU.roar(.8, 2.4); break;
      case 'pkready': lower(who(f.p, 'PKキッカー') + `<div class="lt"><small>ゴールキーパー</small><b>${esc(f.gk.name)}</b></div>`, 3); break; case 'fkready': lower(who(f.p, '直接フリーキック'), 2.2); break; case 'ckready': lower(who(f.p, 'コーナーキック'), 1.9); break;
      case 'sub': lower(who(f.p, `交代　${esc(f.o.name)}に代わって`), 2.6); break; case 'addtime': big(`<small>アディショナルタイム</small><b>${f.n}分</b>`, 1.9, 'mid'); break;
      case 'sign': if (f.team === my) lower(`<div class="qt"><small>監督の声</small><b>「${SIGNS[f.plan]}」</b></div>`, 1.9); break;
      case 'kcard': if (f.team === my) toast(`課題カード「${f.card}」を手に入れた（${f.p.name}）`, 2.8); break;
    }
  }
  function goal(f) {
    const mine = f.team === my, s = REC.scoreAt(S3, SHOW.t); show(E.big, `<div class="gb" style="--c:${css(f.team)}"><i></i><i></i><i></i></div><b>${f.og ? 'オウンゴール' : 'ゴール'}</b><div class="gn"><span class="no" style="--c:${css(f.team)}">${f.p.num}</span>${esc(f.p.name)}<small>${(REC.hudAt(S3, SHOW.t) || {}).c || ''}</small></div>`, 'goal' + (mine ? ' mine' : '')); T0.big = 1.8; STAGE.drawAds(f.og ? '' : 'GOAL!!', css(f.team)); T0.ads = 7; E.low.hidden = true; E.tech.hidden = true; T0.low2 = 1.95; T0.gf = f; keep(1);
  }
  const sc = () => REC.scoreAt(S3, SHOW.t);

  /* ---------- 表示の更新 ---------- */
  function board() { E.score.innerHTML = [0, 1].map(k => `<span class="tk" style="--c:${css(k)}">${tn(k)}</span>`).join('<b class="num" id="scN">0 - 0</b>') + '<span class="ck num" id="ckN"></span>'; E.bar.innerHTML = '<u></u>'; lastHud = ''; }
  function hud() { if (seekK === 'resume') return; const h = REC.hudAt(S3, SHOW.t), s = sc(), k = s.join('-') + ' ' + (h ? h.c + h.h : '') + (SHOW.t < 6); if (k === lastHud) return; const up = lastHud && lastHud.split(' ')[0] !== k.split(' ')[0]; lastHud = k; $('#scN').textContent = s.join(' - '); $('#ckN').textContent = SHOW.t < 6 ? 'まもなく' : h ? h.c : ''; E.bar.firstChild.style.width = cl((parseInt(h && h.c) || 0) / 90 * 100, 0, 100) + '%'; if (up) { E.score.classList.remove('up'); void E.score.offsetWidth; E.score.classList.add('up'); } VIEW.board(tn(0), tn(1), s, h ? h.c : '', state === 'half' ? 'ハーフタイム' : ''); }
  // 推しの札
  function chip() {
    const F = X.fan; if (!F) { E.oshi.hidden = true; return; } E.oshi.hidden = false; const p = F.p; if (p) { p.en = p.energy / 100; } const en = p && !F.st ? Math.round(p.energy) : 0, L = F.g ? `${F.g}ゴール` : F.as ? `${F.as}アシスト` : F.dr ? `突破 ${F.dr}回` : F.tk > 1 ? `奪取 ${F.tk}回` : F.sh ? `シュート ${F.sh}` : '';
    const k = [F.n, F.st, en, L, cheers].join(); if (k === F.k) return; F.k = k; E.oshi.innerHTML = `<div class="oshn"><small>${F.st || L || '推し'}</small><b>${esc(F.n)}</b><u><i style="width:${en}%"></i></u></div><button type="button" id="cheerB" ${cheers > 0 && p && !F.st && state === 'live' ? '' : 'disabled'} aria-label="声援を送る のこり${cheers}回">声援<small>${cheers}</small></button>`; $('#cheerB').onclick = cheer;
  }
  function cheer() { const F = X.fan; if (!F || !F.p || cheers <= 0 || state !== 'live' || !act('cheer')) return; cheers--; crowdT = 5; AU.roar(.75, 2.6); AU.chime(); toast(`スタンドから「${F.n}」の声`, 2.2, 1); TALK.say(`スタンドから、${F.n}の名前を呼ぶ声が聞こえます！`, { p: 6 }); F.k = ''; chip(); }
  // 名札：遠い絵ではボールを持つ人と推し、一騎打ちでは向かい合う二人
  function tag(e, i, tx, cls) { if (i == null || i < 0) { e.hidden = true; return; } const p = VIEW.headOf(i, SHOW.at, H0); if (!p.ok || p.y < 60) { e.hidden = true; return; } if (e.dataset.t !== tx) { e.dataset.t = tx; e.textContent = tx; } e.hidden = false; e.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`; }
  const nmAt = i => (REC.playerAt(S3, i, SHOW.at) || {}).name || '';
  function draw(t, C, c, isRp) {
    if (state === 'half' || state === 'full' || !OPT().tag || !E.big.hidden && !(T0.bang > 0)) { E.a.hidden = E.d.hidden = E.o.hidden = true; return; } const far = /^(tv|tvt|up|spider|plan|rail|goal|bar)$/.test(c.n), F = SHOW.oshi, own = SHOW.own();
    if (c.n === 'duel' && c.p.j >= 0) { tag(E.a, c.p.i, nmAt(c.p.i)); tag(E.d, c.p.j, nmAt(c.p.j)); E.o.hidden = true; } else if (far && !isRp) { tag(E.a, own !== F ? own : -1, own >= 0 ? nmAt(own) : ''); tag(E.o, F, F >= 0 ? nmAt(F) : ''); E.d.hidden = true; } else E.a.hidden = E.d.hidden = E.o.hidden = true;
    if (T0.bang > 0) { const f = SHOW.cur && SHOW.cur.q && SHOW.cur.q.f; if (f && f.spark) { tag(E.a, f.i, '！'); E.a.classList.add('bang'); } } else E.a.classList.remove('bang');
  }

  /* ---------- 監督からの知らせ ---------- */
  let rpK = '', lostT = 0;
  function cut(c, isRp) { if (!isRp && c.q && /^intro[AB]$/.test(c.q.k)) intro(c); if (isRp) { const q = SHOW.rp && SHOW.rp.q, k = c.tx && SKILLS[c.tx] ? c.tx : q ? q.k : ''; if (!reelK && q && k !== rpK) { rpK = k; TALK.rp(SKILLS[k] ? { k: 'skill', f: { name: k } } : q); } E.rp.querySelector('span').textContent = c.tx && SKILLS[c.tx] ? SHOW.NAMES[c.n] || '' : c.tx || SHOW.NAMES[c.n] || ''; AU.whoosh(); } }
  function replay(is, q) { if (reelK) return; E.rp.hidden = !is; E.st.classList.toggle('rp', !!is); if (is) { again(); E.low.hidden = E.big.hidden = E.tech.hidden = true; E.rp.querySelector('b').textContent = 'リプレイ'; } else { rpK = ''; AU.slow(false); E.tech.hidden = true; } }
  function rev(f, c) { sound(f, .7); if (f.t === 'skill') tech(f, { d: SKILLS[f.name] && SKILLS[f.name].d, sec: 9 }); }
  function seek(k, p) { seekK = k; E.sk.hidden = !k; if (k) { E.low.hidden = E.big.hidden = E.tech.hidden = true; E.sk.querySelector('b').textContent = k === 'end' ? '結果まで進めています' : k === 'resume' ? '続きの場面まで進めています' : '次の見どころへ'; E.sk.querySelector('i').style.width = Math.round((p || 0) * 100) + '%'; } }
  function ended() { finish(); if (state !== 'full') { state = 'live'; panelFull(); } }
  function reel(h, k, n) { reelK = k + 1 + '/' + n; E.rp.hidden = false; E.rp.querySelector('b').textContent = `名場面 ${k + 1}/${n}`; E.tech.hidden = true; lower(`<div class="qt"><small>${h.min || ''}</small><b>${esc(h.ti)}</b></div>`, 4); }

  /* ---------- 試合のあとしまつ（1回だけ） ---------- */
  function finish() {
    if (res) return res; const best = SHOW.best(8), vs = X.vs; res = settle(m, fix, om); om = null; res.m = m; res.fix = fix; res.my = my; res.ex = m.ex; res.fan = X.fan; res.mu = X.mu; res.vs = X.mu ? vs[vsKey(X.mu.a.name, X.mu.d.name)] || [0, 0] : null; res.best = best;
    if (!m.ex) { addVs(vs); S.seen = S.seen || {}; for (const k in X.seen) S.seen[k] = (S.seen[k] || 0) + X.seen[k]; S.album = S.album || []; const b = best.filter(h => h.team === my || my < 0).sort((a, c) => c.w - a.w)[0]; if (b) S.album.push({ s: S.season, r: res.kind === 'final' ? '決勝' : S.round, t: b.ti, m: b.min }); if (S.album.length > 60) S.album.splice(0, S.album.length - 60); keepRep(res, b); save(); } LIVE.end(m.ex); return res;
  }

  /* ---------- 見る人のボタン ---------- */
  const CAMS = [['auto', 'おまかせ', '監督が切りかえる'], ['oshi', '推しを追う', ''], ['me', '推しの目線', ''], ['tv', '中継', ''], ['up', 'スタンドの上', ''], ['spider', '空を飛ぶ', ''], ['rail', 'タッチライン', ''], ['goal', 'ゴール裏', ''], ['ref', '主審の目線', ''], ['plan', '真上', '']], SPD = [['auto', '自動'], [1, '×1'], [2, '×2'], [4, '×4']];
  function controls() {
    const b = (k, i, l, dis) => `<button type="button" data-c="${k}" ${dis ? 'disabled' : ''} aria-pressed="${pop === k}">${ico(i)}<span>${l}</span></button>`; E.ctl.innerHTML = b('cam', 'cam', 'カメラ') + b('speed', 'speed', SHOW.speed === 'auto' ? 'はやさ' : '×' + SHOW.speed) + b('sign', 'sign', '指示', my < 0) + b('next', 'next', '見どころ') + b('pause', SHOW.pause ? 'play' : 'pause', SHOW.pause ? '再開' : '止める') + b('menu', 'menu', 'メニュー');
    E.ctl.querySelectorAll('button').forEach(e => e.onclick = () => { const k = e.dataset.c; wake(true); if (k === 'next') { openPop(''); go(); } else if (k === 'pause') { SHOW.pause = !SHOW.pause; if (SHOW.pause) keep(1); openPop(''); controls(); } else openPop(pop === k ? '' : k); });
  }
  function go() { if (seekK || state !== 'live') return; if (SHOW.pause) { SHOW.pause = false; controls(); } AU.whoosh(); T0.tech = T0.big = T0.low = 0; SHOW.next(); }
  function wake(v) { uiT = v ? 4.2 : 0; E.st.classList.toggle('idle', !v); }
  function openPop(k) {
    pop = k; if (!E) return; E.pop.hidden = !k; E.ctl.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === k)); if (!k) return; const no = SHOW.oshi < 0, op = OPT(), sg = my >= 0 && m.sign && m.sign[my] && m.t < m.sign[my].until ? m.sign[my].plan : '';
    const B = (d, v, l, onx, dis) => `<button type="button" data-${d}="${v}" aria-pressed="${!!onx}" ${dis ? 'disabled' : ''}>${l}</button>`;
    E.pop.innerHTML = k === 'cam' ? `<h4>カメラ</h4><div class="g2">${CAMS.map(c => B('cam', c[0], c[1], SHOW.mode === c[0], no && /oshi|me/.test(c[0]))).join('')}</div>` : k === 'speed' ? `<h4>はやさ</h4><div class="g4">${SPD.map(s => B('spd', s[0], s[1], SHOW.speed === s[0])).join('')}</div><p>自動は、見どころをゆっくり、静かな所を速く見せる。</p>` : k === 'sign' ? `<h4>ベンチからの声</h4><div class="g2">${Object.entries(SIGNS).map(([v, l]) => B('sign', v, l, sg === v)).join('')}</div><button type="button" class="wide" data-sub="1" ${m.subs[my] < MAX_SUBS && m.bench[my].length ? '' : 'disabled'}>選手を交代する（のこり${MAX_SUBS - m.subs[my]}人）</button><p>声は数分だけ効く。何もしなくても、選手は自分で考えて動く。</p>`
      : `<h4>メニュー</h4><div class="g2">${B('tg', 'snd', `音　${op.snd ? 'あり' : 'なし'}`, op.snd)}${B('tg', 'vo', `実況の声　${op.vo ? 'あり' : 'なし'}`, op.vo)}${B('tg', 'cap', `字幕　${op.cap ? 'あり' : 'なし'}`, op.cap)}${B('tg', 'tag', `名札　${op.tag ? 'あり' : 'なし'}`, op.tag)}</div><h4>画質</h4><div class="g4">${[['auto', '自動'], [0, '軽い'], [1, 'ふつう'], [2, 'きれい']].map(q => B('q', q[0], q[1], String(op.q) === String(q[0]))).join('')}</div>${SHOW.hl.filter(h => h.T < SHOW.t).length ? '<button type="button" class="wide" data-again="1">ここまでの名場面を見る</button>' : ''}<button type="button" class="wide" data-end="1">結果まで進める</button><button type="button" class="wide dim" data-quit="1">ホームに戻る（続きは、あとで見られる）</button>`;
    const on1 = (a, f) => E.pop.querySelectorAll(`[data-${a}]`).forEach(b => b.onclick = () => { wake(true); f(b.dataset[a]); });
    on1('cam', v => { SHOW.mode = v; openPop(''); }); on1('spd', v => { SHOW.speed = v === 'auto' ? v : +v; openPop(''); controls(); }); on1('sign', v => { act('sign', v); openPop(''); }); on1('sub', () => { openPop(''); subs(); }); on1('q', v => { op.q = v === 'auto' ? v : +v; quality(op.q); save(); openPop('menu'); });
    on1('tg', v => { op[v] = op[v] ? 0 : 1; AU.on = !!op.snd; AU.voice = !!op.vo; if (v === 'cap') { E.cap.hidden = true; TALK.reset(op.cap ? E.cap : null, X); } save(); openPop('menu'); }); on1('again', () => { openPop(''); reels(SHOW.hl.filter(h => h.T < SHOW.t).sort((a, b) => b.w - a.w).slice(0, 5).sort((a, b) => a.T - b.T), () => {}); }); on1('end', () => { openPop(''); toEnd(); }); on1('quit', () => { openPop(''); quit(); });
  }
  function toEnd() { if (state !== 'live' && state !== 'half') return; keep(1); E.panel.hidden = true; state = 'seek'; SHOW.pause = false; SHOW.toEnd(); }
  function quit() { keep(2); close(null); }
  function panel(html, cls) { E.panel.className = 'panel' + (cls ? ' ' + cls : ''); E.panel.innerHTML = `<div class="in">${html}</div>`; E.panel.hidden = false; E.panel.scrollTop = 0; }

  /* ---------- 交代 ---------- */
  function subs(back) {
    const was = SHOW.pause; SHOW.pause = true; const left = MAX_SUBS - m.subs[my] - pend.length, L = m.side[my].filter(p => !p.off && !pend.some(q => q[0] === p)).sort((a, b) => a.energy - b.energy), Bn = m.bench[my].filter(d => !pend.some(q => q[1] === d));
    panel(`<h2>選手の交代</h2><p>${left <= 0 ? '交代の枠は使いきりました。' : subSel ? `${esc(subSel.name)}と替わる選手をえらぶ` : '下げる選手をえらぶ（バーは残りの体力）'}</p><div class="sl">${L.map(p => `<button type="button" data-o="${esc(p.name)}" aria-pressed="${subSel === p}" ${left > 0 ? '' : 'disabled'}><b>${esc(p.name)}</b><span>${p.pos}</span><u><i style="width:${Math.round(p.energy)}%"></i></u></button>`).join('')}</div><h3>控え</h3><div class="sl">${Bn.map(d => { const t = signTech(d); return `<button type="button" data-n="${esc(d.name)}" ${subSel && left > 0 ? '' : 'disabled'}><b>${esc(d.name)}</b><span>${d.pos}・${overall(d)}</span><small>${t ? t.n : ''}</small></button>`; }).join('') || '<p>控えはもういません。</p>'}</div>${pend.length ? `<p>次にプレーが止まったら交代：${pend.map(q => `${esc(q[0].name)} → ${esc(q[1].name)}`).join('、')}</p>` : ''}<div class="row"><button type="button" class="btn gold" id="sBack">${back ? 'もどる' : '試合にもどる'}</button></div>`, 'sub');
    E.panel.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { const p = L.find(q => q.name === b.dataset.o); subSel = subSel === p ? null : p; const y = E.panel.scrollTop; subs(back); E.panel.scrollTop = y; SHOW.pause = true; });
    E.panel.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { const d = Bn.find(q => q.name === b.dataset.n), p = subSel; subSel = null; act('sub', p.name, d.name); subs(back); });
    $('#sBack').onclick = () => { subSel = null; E.panel.hidden = true; if (back) back(); else { SHOW.pause = false; if (pend.length) toast('次にプレーが止まったら、交代します', 2.6, 1); controls(); } };
  }

  /* ---------- ハーフタイム ---------- */
  const row = (a, l, b) => { const s = (parseFloat(a) || 0) + (parseFloat(b) || 0) || 1; return `<div class="sr"><b class="num">${a}</b><span>${l}</span><b class="num">${b}</b><u><i style="width:${(parseFloat(a) || 0) / s * 100}%;background:${css(0)}"></i><i style="background:${css(1)}"></i></u></div>`; };
  function stats() { const h = REC.hudAt(S3, SHOW.t) || S3.hud[S3.hud.length - 1], p = h.ps[0] + h.ps[1] || 1, k = Math.round(h.ps[0] / p * 100), sk = [0, 1].map(t => { let a = 0, b = 0; for (const f of S3.ev) if (f.T <= SHOW.t && f.p && f.p.team === t) { if (f.t === 'skill') b++; if (f.t === 'skillEnd' && f.ok) a++; } return [a, b]; }); return `<div class="st2">${row(h.sh[0], 'シュート', h.sh[1])}${row(h.on[0], '枠内', h.on[1])}${row(k + '%', 'ボールを持った時間', 100 - k + '%')}${row(sk[0][0], '技で抜いた', sk[1][0])}${row(h.fo[0], 'ファウル', h.fo[1])}</div>`; }
  const scoreHead = s => `<div class="hs"><b style="--c:${css(0)}">${tn(0)}</b><span class="num">${s[0]} - ${s[1]}</span><b style="--c:${css(1)}">${tn(1)}</b></div>`;
  function goals() { const L = [[], []]; for (const f of S3.ev) if (f.t === 'goal' && f.T <= SHOW.t) L[f.team].push(`${esc(f.p.name)}${f.og ? '（オウン）' : ''} ${(REC.hudAt(S3, f.T) || {}).c || ''}`); return L[0].length + L[1].length ? `<div class="gl2"><span>${L[0].join('<br>')}</span><span>${L[1].join('<br>')}</span></div>` : ''; }
  function half() {
    state = 'half'; keep(1); wake(false); openPop(''); E.cap.hidden = true; const F = X.fan, hl = SHOW.hl.filter(h => h.T < SHOW.t);
    panel(`<small class="lbl">ハーフタイム</small>${scoreHead(sc())}${goals()}${stats()}${F ? `<p class="fan">推しの<b>${esc(F.n)}</b>は、${F.st ? F.st : F.g ? `${F.g}ゴールの大活躍。` : F.dr ? `${F.tr}回仕掛けて、${F.dr}回抜いた。` : F.tr ? `${F.tr}回仕掛けたが、まだ抜けていない。` : F.sh ? `シュートを${F.sh}本打った。` : F.tk ? `${F.tk}回ボールを奪った。` : 'まだ静か。後半に期待したい。'}</p>` : ''}
      ${my >= 0 ? `<h3>声をかける</h3><div class="tk4">${TALKS.map((q, i) => `<button type="button" data-t="${i}" aria-pressed="${talkK === i}"><b>${q.n}</b><small>${q.d}</small></button>`).join('')}</div>` : ''}
      <div class="row"><button type="button" class="btn gold" id="hGo">後半へ</button>${my >= 0 && m.bench[my].length && m.subs[my] < MAX_SUBS ? '<button type="button" class="btn ghost" id="hSub">交代</button>' : ''}${hl.length ? '<button type="button" class="btn ghost" id="hReel">前半の名場面</button>' : ''}</div>`, 'half');
    E.panel.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { talkK = +b.dataset.t; E.panel.querySelectorAll('[data-t]').forEach(e => e.setAttribute('aria-pressed', e === b)); AU.chime(); });
    $('#hGo').onclick = () => { E.panel.hidden = true; state = 'live'; act('talk', talkK); if (talkK >= 0) toast(`「${TALKS[talkK].q}」`, 3.4, 1); T0.half = 0; SHOW.pause = false; SHOW.go(); controls(); wake(true); }; const s = $('#hSub'); if (s) s.onclick = () => subs(half); const r = $('#hReel'); if (r) r.onclick = () => { E.panel.hidden = true; reels(hl.sort((a, b) => b.w - a.w).slice(0, 4).sort((a, b) => a.T - b.T), half); };
  }
  function reels(L, done) { const st0 = state; if (!L.length) return done(); reelK = '1'; TALK.reset(OPT().cap ? E.cap : null, X); try { speechSynthesis.cancel(); } catch (e) {} state = 'reel'; SHOW.pause = false; E.st.classList.add('rp', 'reel'); SHOW.clean = true; SHOW.playReel(L, () => { reelK = ''; E.rp.hidden = true; E.low.hidden = E.tech.hidden = true; E.st.classList.remove('rp', 'reel'); SHOW.clean = false; AU.slow(false); state = st0; done(); }); }

  /* ---------- 試合終了 ---------- */
  function panelFull() {
    state = 'full'; openPop(''); wake(false); for (const k of ['big', 'low', 'tech', 'cap', 'rp', 'sk']) E[k].hidden = true; const s = m.score, d = my < 0 ? 0 : s[my] - s[1 - my], mv = matchMvp(m), F = X.fan, L = res.best.slice().sort((a, b) => b.w - a.w).slice(0, 6).sort((a, b) => a.T - b.T);
    const w = res.pk ? `PK戦 ${res.pk.score.join(' - ')}　${S.teams[res.winner].name}の優勝` : m.final ? `${S.teams[res.winner].name}の優勝` : my < 0 ? '試合終了' : d > 0 ? '勝利' : d < 0 ? '敗戦' : '引き分け';
    panel(`<small class="lbl">試合終了</small><div class="wd ${d > 0 ? 'w' : ''}">${w}</div>${scoreHead(s)}${goals()}<div class="mv">${mv ? `<div><small>MVP</small><b>${esc(mv.name)}</b><span>${tn(mv.team)}</span></div>` : ''}${F ? `<div><small>推し</small><b>${esc(F.n)}</b><span>${F.st === 'ベンチ' ? '出番なし' : [F.g && `${F.g}ゴール`, F.as && `${F.as}アシスト`, `ドリブル${F.dr}/${F.tr}`].filter(Boolean).join('・')}</span></div>` : ''}</div>${stats()}
      <div class="row">${L.length ? `<button type="button" class="btn gold" id="fReel">名場面を見る（${L.length}）</button>` : ''}<button type="button" class="btn ${L.length ? 'ghost' : 'gold'}" id="fGo">${m.ex ? '戻る' : '育成レポートへ'}</button></div>`, 'full'); if (d > 0) AU.fanfare();
    const r = $('#fReel'); if (r) r.onclick = () => { E.panel.hidden = true; reels(L, panelFull); }; $('#fGo').onclick = () => close(res);
  }
  function close(r) { on = false; state = 'off'; AU.slow(false); AU.level(0); try { speechSynthesis.cancel(); } catch (e) {} SHOW.stopReel(); SHOW.hk = {}; SHOW.pause = false; E.st.hidden = true; E.st.classList.remove('rp', 'idle', 'reel'); reelK = ''; document.body.classList.remove('watching'); STAGE.drawAds(''); if (o.done) o.done(r); }

  /* ---------- 1こま ---------- */
  function due(k, dt) { if (!(T0[k] > 0)) return false; T0[k] -= dt; return T0[k] <= 0; }
  // 同じ節のもう1試合を、裏で少しずつ進める（試合終了の時に待たせない）
  function other() { if (!om || om.over || SHOW.t < 12) return; const k = FLIP, r = RAIN, a = performance.now(); om.mv = null; do { step(om, 1 / 30); om.fx.length = 0; } while (!om.over && performance.now() - a < 2); FLIP = k; RAIN = r; }
  function frame(dt) {
    if (!on) return; if (VIEW.lost && (lostT += dt) < 8) return; if (!VIEW.lost) lostT = 0; if (state === 'live') other(); const t0 = performance.now(), p0 = SHOW.pause; crowdT += p0 || state === 'half' || state === 'full' ? dt : 0; VIEW.idle = crowdT; VIEW.lift = VIEW.aspect < 1 ? .07 : 0; VIEW.side = 0; SHOW.frame(dt); if (!on) return; const cpu = performance.now() - t0; tune(dt, cpu);
    const live = state === 'live' && !seekK, d = p0 ? 0 : dt; hud(); if (live && !SHOW.rp) { AU.slow(SHOW.rate < .62); } else if (SHOW.rp) AU.slow(SHOW.rate < .7);
    AU.level(cl(SHOW.heat, 0, 1)); if (live && !p0) { AU.cheer(dt, SHOW.heat); const w = SHOW.cur && SHOW.cur.q && SHOW.cur.q.k === 'fk' && SHOW.reqs.some(q => q.k === 'fk' && q.used && SHOW.t < q.T + 1.2); if (w) AU.heart(dt); }
    TALK.tick(d); if (live) TALK.small(d, !SHOW.rp && SHOW.t > 9);
    if (due('big', d)) E.big.hidden = true; if (T0.big < .62 && E.big.classList.contains('goal')) E.big.classList.add('late'); if (due('low', d)) E.low.hidden = true; if (due('tech', SHOW.rp || SHOW.rate > .9 ? d : d * .8)) E.tech.hidden = true; if (due('toast', dt)) E.toast.hidden = true; if (TQ.length && E.toast.hidden && E.big.hidden && !SHOW.rp && !reelK) { const k = SHOW.mode !== 'auto' || CALM.test(SHOW.cur && SHOW.cur.n) ? 0 : TQ.findIndex(q => q[2]); if (k >= 0) { const q = TQ.splice(k, 1)[0]; show(E.toast, esc(q[0])); T0.toast = q[1]; } } if (due('ads', d)) STAGE.drawAds(''); due('bang', d);
    if (due('low2', d) && T0.gf) { const f = T0.gf; T0.gf = null; if (!f.og) { const n = m.goals.filter(g => g.name === f.p.name && g.team === f.team).length; lower(who(f.p, [n > 1 ? `この試合 ${n}点目` : '', f.pk ? 'PK' : f.fk ? '直接フリーキック' : f.header ? 'ヘディング' : f.name || ''].filter(Boolean).join('　') || esc(f.p.ep || '')) + (f.ast ? `<div class="lt"><small>アシスト</small><b>${esc(f.ast.name)}</b></div>` : ''), 3.4); } }
    if (live && !p0 && (keepT += dt) > 4) keep(0); if (uiT > 0 && !pop && state === 'live' && !p0) { uiT -= dt; if (uiT <= 0) wake(false); } if ((tipN += dt) > .5) { tipN = 0; chip(); }
    if (live && T0.half > 0) { T0.half -= d; if (T0.half <= 0) { T0.half = 0; if (o.view !== 'digest') half(); } } if (state === 'live' && due('full', d)) panelFull();
    if (o.view === 'digest' && live && !SHOW.rp && !p0 && !(T0.full > 0) && SHOW.t > dg) { const h = SHOW.hl.find(x => x.w >= 40 && x.a < SHOW.t + 1.6 && x.b > SHOW.t + .3); if (h) dg = h.b + (h.ic === 'G' ? 2.1 : .3); else { dg = SHOW.t + 1; go(); } }
  }
  const leave = () => { if (!on) return; if (state === 'live' && !SHOW.pause) { SHOW.pause = true; AU.level(0); controls(); wake(true); } keep(2); }; addEventListener('visibilitychange', () => { if (document.hidden) leave(); }); addEventListener('pagehide', leave);
  let tabbed = false; addEventListener('pointerdown', () => { tabbed = false; }, true);   // Tab で選んだボタンは、スペースでそのまま押せる
  addEventListener('keydown', e => { if (e.key === 'Tab') tabbed = true; if (!on || state !== 'live' && state !== 'reel' || e.target.closest && e.target.closest('input')) return; if (e.code === 'Space') { if (tabbed && e.target.closest && e.target.closest('button')) return; e.preventDefault(); if (SHOW.rp) SHOW.skipRp(); else { SHOW.pause = !SHOW.pause; controls(); wake(true); } } else if (e.code === 'ArrowRight' || e.key === 'n') go(); else if (e.key === 'c') { const L = CAMS.map(c => c[0]).filter(c => SHOW.oshi >= 0 || !/oshi|me/.test(c)); SHOW.mode = L[(L.indexOf(SHOW.mode) + 1) % L.length]; toast(CAMS.find(c => c[0] === SHOW.mode)[1], 1.2, 1); } else if (e.key === 'Escape') openPop(pop ? '' : 'menu'); });
  function skip() { if (SHOW.rp || SHOW.reel) { AU.slow(false); SHOW.skipRp(); } }
  function stopReel() { if (state !== 'reel') return; const r = SHOW.reel; if (!r) return; const d = r.done; SHOW.stopReel(); d(); }
  return { start, frame, skip, stopReel, close, get on() { return on; }, get state() { return state; }, get m() { return m; }, get S3() { return S3; }, get X() { return X; }, get res() { return res; }, get crowdT() { return crowdT; } };
})();

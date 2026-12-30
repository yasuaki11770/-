// ===== お手本（3D）・技図鑑・選手のページ・特訓 =====
/* 図鑑のお手本は、試合とまったく同じ動きのしくみ（LAB → VIEW）で見せる。
   だから、ここで見た技は、試合でもそのままの形で出てくる */
const DEMO = (function () {
  const PI = Math.PI, C = {}, cl = TL.cl; let on = false, S3 = null, t = 0, o = null, L = [], li = -1, D = null, sig = '', c = null, held = false, wait = 0;
  const plate = (d, ti, key) => ({ name: d.name, num: d.num || 9, pos: d.pos, role: d.pos === 'GK' ? 'GK' : 'MF', s: d.s, team: ti, key });
  const ANG = { yoko: '横', mae: '正面', ushiro: 'うしろ', ue: '真上', ashi: '足もと', me: '本人の目' };
  // cfg: {el, shots:[{n:技, a:選手, ka, b:相手, kb, side, ang, rate}], mode, hud(shot,t)}   shots は順に、くり返し流す
  function start(cfg) { if (!VIEW.ok) return false; o = cfg; L = cfg.shots; li = -1; on = true; held = false; sig = ''; VIEW.mount(cfg.el); if (cfg.q != null) VIEW.setQuality(cfg.q); next(); return true; }
  function next(k) {
    li = k != null ? k : (li + 1) % L.length; const s = L[li], K = SKILLS[s.n]; if (!K) return; D = LAB.demo(s.n, s.side || 1, { lead: s.lead || 1.25, tail: s.tail || 1.25 }); const g = [s.a.name, s.ka, s.b.name, s.kb, o.mode].join(); const slot = [[{ T: 0, p: plate(s.a, 0, s.ka) }], [{ T: 0, p: plate(s.b, 1, s.kb) }]];
    if (g !== sig) { sig = g; S3 = { n: 2, slot, tl: D.tl, ev: [] }; VIEW.load(S3, { keys: [s.ka, s.kb], mode: o.mode || 'night', trail: 0 }); } else S3.tl = D.tl; CAM.use(S3); STAGE.drawAds(''); t = s.from == null ? .02 : s.from; wait = 0; angle(s.ang || 'yoko'); if (o.shot) o.shot(s, li);
  }
  function angle(k) {
    const s = L[li], P = VIEW.aspect < 1, a = t; s.ang = k; const m = (D.t0 + D.t1) / 2, h = CAM.head(0, m, .5); CAM.use(S3);
    c = k === 'mae' ? { n: 'duel', p: { i: 0, j: -1, an: h - .42 * (s.side || 1), t0: m, d: 5.6, w: .05, hh: o.hh || 2.8 } } : k === 'ushiro' ? { n: 'chase', p: { i: 0, s: -(s.side || 1), d: P ? 4.2 : 3.6 } } : k === 'ue' ? { n: 'top', p: { i: 0 } } : k === 'ashi' ? { n: 'feet', p: { i: 0, an: h + 1.15 * (s.side || 1), t0: m, w: .12 } } : k === 'me' ? { n: 'eye', p: { i: 0 } } : { n: 'duel', p: { i: 0, j: 1, an: h + PI / 2 + (s.dan || .18), t0: m, d: 5.8, w: s.w == null ? .10 : s.w, hh: o.hh || 2.75 } }; t = a;
  }
  function frame(dt) {
    if (!on || !D) return; const s = L[li], r = s.rate || 1, mid = t > D.t0 - .15 && t < D.t1 + .15; if (!held) { t += dt * (s.slow ? (mid ? s.slow : 1) : r); if (t >= D.end - .03) { t = D.end - .03; wait += dt; if (wait > (s.wait || .35)) next(o.loop1 ? li : null); } }
    const ta = cl(t, 0, D.end - .03); CAM.at(c.n, ta, c.p, VIEW.aspect, C); VIEW.lift = (o.lift || 0) + (c.n === 'chase' && o.hh > 5.2 ? .045 : 0); VIEW.side = o.x || 0; VIEW.draw(ta, C, { ex: [.2, .2], flash: .05 }); if (o.hud) o.hud(ta, D);
  }
  return { start, frame, next, angle, ANG, stop() { on = false; }, play() { on = true; }, seek(k) { if (D) t = cl(k, 0, 1) * (D.end - .03); }, get pos() { return D ? t / (D.end - .03) : 0; }, get span() { return D ? [D.t0 / D.end, D.t1 / D.end] : [0, 1]; }, set held(v) { held = v; wait = 0; }, get held() { return held; }, get on() { return on; }, get cfg() { return o; }, get shot() { return L[li]; }, get t() { return t; } };
})();

const TEAM_OF = d => S.teams.findIndex(t => t.players.includes(d) || (t.bench || []).includes(d));
const lvBar = (x, add) => { const b = techBar(x), c = add ? techBar(x + add) : null, k = b.l >= 5 ? 1 : b.k, k2 = !c ? 0 : c.l > b.l ? 1 : c.k; return `<span class="lvb" data-l="${b.l}"><i style="width:${(k * 100).toFixed(1)}%"></i>${c && b.l < 5 ? `<i class="ad" style="left:${(k * 100).toFixed(1)}%;width:${(Math.max(0, k2 - k) * 100).toFixed(1)}%"></i>` : ''}</span>`; };
const lvName = l => `<em class="lv l${l}">${TECH_RANK[l] || '未習得'}</em>`;

/* ---------- 下から出るページ ---------- */
const SHEET = (function () {
  let onClose = null, from = null; const e = () => $('#sheet');
  function open(html, cls, done) { const s = e(); if (s.hidden) from = document.activeElement; $('.app').inert = true; s.className = 'sheet' + (cls ? ' ' + cls : ''); s.innerHTML = `<div class="shin" tabindex="-1"><button type="button" class="shx" id="shX">${ico('x')}<span>とじる</span></button>${html}</div>`; s.hidden = false; s.firstChild.scrollTop = 0; document.body.classList.add('sheeting'); onClose = done || null; s.firstChild.focus({ preventScroll: true }); $('#shX').onclick = close; s.onclick = v => { if (v.target === s) close(); }; }
  function close() {
    const s = e(); if (s.hidden) return; s.hidden = true; s.innerHTML = ''; $('.app').inert = false; document.body.classList.remove('sheeting'); DEMO.stop(); const f = onClose; onClose = null; if (f) f();
    // 開く前にいた所へ戻す（画面を作りなおした時は、同じ選手のボタンへ）
    const k = from && from.dataset, q = k && (k.p ? ['p', k.p] : k.z ? ['z', k.z] : null), b = from && from.isConnected ? from : q && document.querySelector(`main > section:not([hidden]) [data-${q[0]}="${CSS.escape(q[1])}"]`); from = null; if (b && b.focus) b.focus({ preventScroll: true });
  }
  addEventListener('keydown', v => { if (v.key === 'Escape' && !e().hidden) close(); });
  return { open, close, get on() { return !e().hidden; } };
})();

/* ---------- お手本の操作（角度・はやさ・左右・つまみ） ---------- */
const RATES = [[1, 'ふつう'], [.4, 'スロー'], [.18, 'もっとゆっくり']];
function demoBox(id) { return `<div class="demo" id="${id}"><div class="nogl">この端末では3Dのお手本を表示できません。</div><div class="dcap"></div></div><div class="dctl"><input type="range" min="0" max="1000" value="0" id="${id}R" aria-label="お手本の場面"><div class="scroll dbt" id="${id}A">${Object.entries(DEMO.ANG).map(([k, n]) => `<button type="button" data-a="${k}">${n}</button>`).join('')}</div><div class="dbt" id="${id}S">${RATES.map(r => `<button type="button" data-r="${r[0]}">${r[1]}</button>`).join('')}<button type="button" data-lr="1">左右</button></div></div>`; }
function demoBind(id, shot, cap) {
  const el = $('#' + id), R0 = $('#' + id + 'R'), op = G.dm = G.dm || { ang: 'yoko', rate: .4, side: 1 }; const s = Object.assign({ side: op.side, ang: op.ang, rate: op.rate }, shot), sy = () => { document.querySelectorAll(`#${id}A button`).forEach(b => b.setAttribute('aria-pressed', b.dataset.a === op.ang)); document.querySelectorAll(`#${id}S [data-r]`).forEach(b => b.setAttribute('aria-pressed', +b.dataset.r === op.rate)); };
  el.classList.toggle('no3d', !DEMO.start({ el, loop1: true, shots: [s], lift: .06, q: phone() ? 1 : 2, hud: () => { if (!DEMO.held) R0.value = DEMO.pos * 1000; } })); el.querySelector('.dcap').innerHTML = cap || ''; const [p, q] = DEMO.span; R0.style.setProperty('--a', p * 100 + '%'); R0.style.setProperty('--b', q * 100 + '%'); sy();
  R0.oninput = () => { DEMO.held = true; DEMO.seek(R0.value / 1000); }; R0.onchange = () => { DEMO.held = false; };
  document.querySelectorAll(`#${id}A button`).forEach(b => b.onclick = () => { op.ang = b.dataset.a; DEMO.angle(op.ang); sy(); }); document.querySelectorAll(`#${id}S button`).forEach(b => b.onclick = () => { if (b.dataset.lr) { op.side = -op.side; s.side = op.side; DEMO.next(0); } else { op.rate = +b.dataset.r; s.rate = op.rate; } sy(); });
}
const phone = () => matchMedia('(pointer: coarse)').matches;
// お手本の相手役：見せたい選手と向かい合う、ほかのチームの守備の選手
const foil = ti => { const o = S.teams[(ti + 1) % 4], op = oppOf(), t = op != null && op !== ti ? S.teams[op] : o; return { d: t.players.find(d => d.pos === 'CB') || t.players[1], key: t.key }; };

/* ---------- 技図鑑 ---------- */
const usersOf = n => S.teams.flatMap((t, ti) => allOf(t).map(d => ({ d, ti, x: techOf(d)[n] || 0 }))).filter(q => techLv(q.x)).sort((a, b) => b.x - a.x);
function renderZukan() {
  const mine = allOf(S.teams[S.my]), seen = S.seen || {}, n0 = SK_NAMES.filter(n => mine.some(d => techLv(techOf(d)[n]))).length;
  $('#v-zukan').innerHTML = `<div class="vh"><h2>技図鑑</h2><p>どれも、ほんとうにある技です。えらぶと、3Dのお手本を好きな角度と速さで見られます。${S.teams[S.my].name}で使える技は <b class="num">${n0}</b> / ${SK_NAMES.length}。</p></div>${SK_CATS.map(c => `<h3 class="sec">${c}</h3><div class="zk">${SK_NAMES.filter(n => SKILLS[n].cat === c).map(n => { const U = mine.filter(d => techLv(techOf(d)[n])), b = U.slice().sort((x, y) => techOf(y)[n] - techOf(x)[n])[0]; return `<button type="button" data-z="${n}" class="${U.length ? '' : 'un'}"><b>${n}</b>${stars(SKILLS[n].lv)}<small>${b ? `${esc(b.name)}${U.length > 1 ? `ほか${U.length - 1}人` : ''}` : 'まだ使える選手がいない'}</small><small class="sn">${seen[n] ? `試合で見た ${seen[n]}回` : ''}</small></button>`; }).join('')}</div>`).join('')}`;
  $('#v-zukan').querySelectorAll('[data-z]').forEach(b => b.onclick = () => openTech(b.dataset.z));
}
function openTech(n) {
  const K = SKILLS[n], U = usersOf(n), best = U[0], ti = best ? best.ti : S.my, d = best ? best.d : fanOf(), f = foil(ti), i = SK_NAMES.indexOf(n), pre = (TECH_PRE[n] || []), nx = SK_NAMES.filter(k => TECH_PRE[k].some(p => p[0] === n)), seen = (S.seen || {})[n] || 0, link = k => `<button type="button" class="ch" data-z="${k}">${k}${stars(SKILLS[k].lv)}</button>`;
  SHEET.open(`${demoBox('dm')}<div class="shb"><div class="zh"><h2>${n}</h2>${stars(K.lv)}</div><p class="lead">${K.d}</p><p><b>こつ</b>　${K.tip}</p>
    <div class="two"><div><h3>つながり</h3>${pre.length ? `<small>どれかがこの段階になると、覚えられる</small><div class="chs">${pre.map(([k, l]) => `<span>${link(k)}<small>${TECH_RANK[l]}</small></span>`).join('')}</div>` : '<small>はじめから誰でも練習できる、土台の技</small>'}${nx.length ? `<small>この技の先にある技</small><div class="chs">${nx.map(link).join('')}</div>` : ''}</div>
    <div><h3>四国の使い手</h3>${U.length ? `<div class="us">${U.slice(0, 5).map(q => `<button type="button" data-p="${esc(q.d.name)}" class="t-${S.teams[q.ti].key}"><span class="kj">${S.teams[q.ti].name}</span><b>${esc(q.d.name)}</b>${lvName(techLv(q.x))}</button>`).join('')}</div>` : '<small>まだ誰も使えない。最初のひとりを育てられます。</small>'}${seen ? `<small>試合で ${seen}回 見た</small>` : ''}</div></div>
    <div class="row"><button type="button" class="btn ghost" data-z="${SK_NAMES[(i + SK_NAMES.length - 1) % SK_NAMES.length]}">前の技</button><button type="button" class="btn ghost" data-z="${SK_NAMES[(i + 1) % SK_NAMES.length]}">次の技</button></div></div>`, 'tpage', refresh);
  demoBind('dm', { n, a: d, ka: S.teams[ti].key, b: f.d, kb: f.key }, `<b>${n}</b><small>お手本　${esc(d.name)}（${S.teams[ti].name}）</small>`); bindLinks();
}
function bindLinks() { const s = $('#sheet'); s.querySelectorAll('[data-z]').forEach(b => b.onclick = () => openTech(b.dataset.z)); s.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const q = findP(b.dataset.p); if (q) openPlayer(q); }); }
const findP = n => { for (const t of S.teams) for (const d of allOf(t)) if (d.name === n) return d; return null; };

/* ---------- 選手のページ（特訓もここで） ---------- */
function openPlayer(d, sel) {
  ensureTech(d); const ti = TEAM_OF(d), own = ti === S.my, t = S.teams[ti], fan = own && fanOf() === d, w = week(), done = w.log.find(r => r.p === d.name), op = oppOf(), O = trainOptions(d, op), sg = signTech(d), g = G.ptab || 'up', can = own && w.left > 0 && !done && (!seasonOver() || finalPending());
  const Lu = O.filter(x => x.kind === 'up').sort((a, b) => b.x - a.x), Ln = O.filter(x => x.kind === 'new').sort((a, b) => (b.koto / b.need) - (a.koto / a.need) || SKILLS[a.n].lv - SKILLS[b.n].lv), Lr = O.filter(x => x.kind === 'read').sort((a, b) => (b.hot || 0) - (a.hot || 0) || b.x - a.x), gk = d.pos === 'GK', cur = sel || (sg && sg.n) || 'ボディフェイント';
  const row = x => { const r = x.kind === 'read', q = done && done.n === x.n && (done.kind === 'read') === r; return `<div class="tr ${cur === x.n && !r ? 'on' : ''} ${q ? 'did' : ''}" data-k="${x.kind}" data-n="${x.n}"><button type="button" class="tb" data-v="${x.n}" ${SKILLS[x.n] ? '' : 'disabled'}><b>${x.n === SHOT_READ ? 'シュートの読み' : x.n}</b>${SKILLS[x.n] ? stars(SKILLS[x.n].lv) : ''}${r ? `<em class="lv l${x.l}">${READ_RANK[x.l] || 'まだ引っかかる'}</em>` : x.kind === 'up' ? lvName(x.l) : '<em class="lv l0">練習中</em>'}${r ? `<span class="lvb" data-l="${x.l + 1}"><i style="width:${x.x / 4 * 100}%"></i>${x.full ? '' : `<i class="ad" style="left:${x.x / 4 * 100}%;width:${Math.min(25, 100 - x.x / 4 * 100)}%"></i>`}</span>` : x.kind === 'up' ? lvBar(x.x, can && !x.full ? x.gain : 0) : `<span class="lvb" data-l="0"><i style="width:${x.koto / x.need * 100}%"></i>${can ? `<i class="ad" style="left:${x.koto / x.need * 100}%;width:${Math.min(100 - x.koto / x.need * 100, x.gain / x.need * 100)}%"></i>` : ''}</span>`}${x.hot ? '<small class="hot">次の相手の得意技</small>' : ''}</button>${own ? `<button type="button" class="go" data-go="${x.kind}" ${can && !x.full ? '' : 'disabled'}>${q ? 'すんだ' : x.full ? '完成' : '特訓'}</button>` : ''}</div>`; };
  const L = g === 'read' || gk ? Lr : g === 'new' ? Ln : Lu, ex = Object.entries(d.rec || {}).filter(([k, v]) => v && { g: 1, a: 1, dr: 1, tk: 1, sv: 1 }[k]).map(([k, v]) => `${{ g: 'ゴール', a: 'アシスト', dr: '突破', tk: '奪取', sv: 'セーブ' }[k]} <b class="num">${v}</b>`).join('　');
  SHEET.open(`${demoBox('dm')}<div class="shb t-${t.key}"><div class="ph"><span class="no">${d.num || ''}</span><div><small>${esc(d.ep || '')}・${t.name}</small><h2>${esc(d.name)}</h2><small>${POSJ[d.pos] || d.pos}・${d.age}歳・${footOf(d) < 0 ? '左' : '右'}きき・${condOf(d)[0]}</small></div><div class="ov"><small>総合</small><b class="num">${overall(d)}</b></div></div>
    ${own ? `<div class="row l"><button type="button" class="btn ${fan ? 'gold' : 'ghost'}" id="pFan" aria-pressed="${fan}">${ico('star')}${fan ? '推し選手' : '推しにする'}</button>${sg && techLv(techOf(d)[cur]) && favOf(d) !== cur && !gk ? `<button type="button" class="btn ghost" id="pFav">「${cur}」を十八番にする</button>` : ''}</div>` : ''}
    ${own ? `<div class="wk"><b>今週の特訓</b><span>${done ? (done.auto ? 'おまかせで済みました' : 'この選手はもう特訓しました') : w.left > 0 ? `あと${w.left}人` : '今週の枠は使いきりました'}</span></div>` : ''}
    ${gk ? '' : `<div class="seg full" role="group" aria-label="技の一覧">${[['up', `使える技 ${Lu.length}`], ['new', `覚えられる技 ${Ln.length}`], ['read', '見切り']].map(([k, l]) => `<button type="button" data-g="${k}" aria-pressed="${g === k}">${l}</button>`).join('')}</div>`}
    <p class="hint">${gk ? '相手のシュートのくせを研究すると、止めやすくなる。' : g === 'up' ? '試合で使うか、特訓すると上がる。上がるほど速く鋭くなり、決まりやすい。' : g === 'new' ? '特訓でコツをつかむと覚える。練習中の技は、試合でひらめきやすい。' : '相手の技を研究しておくと、守る時に引っかかりにくい。同じ技を何度も受けても覚える。'}</p>
    <div class="trs">${L.map(row).join('') || '<p class="muted">いまは、ありません。使える技の段階が上がると、ここに出てきます。</p>'}</div>
    <h3>能力</h3><div class="bars">${STAT_KEYS.map(k => `<span class="lb">${STAT_NAME[k]}</span><span class="bar"><i style="width:${d.s[k]}%"></i></span><span class="num">${d.s[k]}</span>${rk(d.s[k])}`).join('')}</div><p class="small muted">伸びしろ ${potRank(d)[1]}。${esc(roleComment(d) || '')}</p>${traitChips(d)}
    ${ex ? `<h3>通算</h3><p>${ex}</p>` : ''}${(d.diary || []).length ? `<h3>歩み</h3><ul class="dia">${d.diary.slice().reverse().map(x => `<li><small>第${x.s}期 ${x.r < 6 ? `第${x.r + 1}節` : '終盤'}</small>${esc(x.t)}</li>`).join('')}</ul>` : ''}</div>`, 'player', refresh);
  const f = foil(ti); demoBind('dm', { n: cur, a: d, ka: t.key, b: f.d, kb: f.key }, `<b>${cur}</b><small>${SKILLS[cur].d}</small>`);
  const s = $('#sheet'), keep = fn => { const y = s.firstChild.scrollTop; fn(); s.firstChild.scrollTop = y; };
  s.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { G.ptab = b.dataset.g; keep(() => openPlayer(d, cur)); }); s.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { s.querySelectorAll('.tr').forEach(r => r.classList.toggle('on', r.contains(b))); demoBind('dm', { n: b.dataset.v, a: d, ka: t.key, b: f.d, kb: f.key }, `<b>${b.dataset.v}</b><small>${SKILLS[b.dataset.v].d}</small>`); s.firstChild.scrollTo({ top: 0, behavior: 'smooth' }); });
  const pf = $('#pFan'); if (pf) pf.onclick = () => { S.oshi = S.oshi || {}; S.oshi[t.key] = d.name; save(); AU.init(); AU.chime(); keep(() => openPlayer(d, cur)); }; const pv = $('#pFav'); if (pv) pv.onclick = () => { d.fav = cur; save(); AU.chime(); keep(() => openPlayer(d, cur)); };
  s.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { const r0 = b.closest('.tr'), n = r0.dataset.n, k = b.dataset.go; AU.init(); const r = trainOne(d, k === 'read' ? 'read' : 'up', n); if (!r) return; trainShow(r, d, r0, () => keep(() => openPlayer(d, SKILLS[n] ? n : cur))); });
}
// 特訓の結果を、その場で見せる
function trainShow(r, d, row, done) {
  row.querySelectorAll('.lvb i').forEach(i => { if (i.classList.contains('ad')) i.classList.add('fill'); }); const up = r.b > r.a; if (r.got || up) AU.spark(); else AU.chime();
  const m = r.got ? `新しい技「${r.n}」をおぼえた！` : r.kind === 'new' ? `コツをつかみかけている（${r.x1}/${r.need}）` : r.kind === 'read' ? (up ? `「${r.n}」${READ_RANK[r.b]}` : `「${r.n}」の研究が進んだ`) : up ? `「${r.n}」が「${TECH_RANK[r.b]}」になった！` : `「${r.n}」次の段階まで あと${techBar(r.x1).left}`;
  const e = document.createElement('div'); e.className = 'trn' + (r.got || up ? ' up' : ''); e.innerHTML = `<b>${esc(d.name)}</b>${m}`; row.append(e); setTimeout(done, r.got || up ? 1700 : 1000);
}

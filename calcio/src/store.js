// ===== 記録をなくさない =====
/* 記録（選手の成長・順位）と、見ている途中の試合を、2つの場所に残す
     端末     … このページの localStorage。すぐ書ける。ただ、アプリや端末のつごうで、まとめて消されることがある
     クラウド … claude.ai が持つ、見ている本人だけの場所（data/users/本人/…）。端末から消えても、ほかの端末で開いても残る
                （claude.ai の外、たとえば GitHub Pages で開いた時は、端末だけになる）
   開いた時に両方を見くらべる。片方にしかなければそれを、両方にあれば進んだほうを使う。
   べつべつに進めてしまって、どちらが正しいか決められない時だけ、本人にえらんでもらう。えらばなかったほうも「控え」に残す。
   守ること：クラウドを読み終えるまでは、クラウドに書かない（まだ読めていないだけなのに、空の記録で上書きしないように） */
const STORE = (function () {
  const SYNC = 'shikoku-calcio-sync', BK = 'shikoku-calcio-bk', NB = 5;   // NB：クラウドに残す控えの数
  const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8), jp = s => { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } };
  const lget = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, lset = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  // dev：この端末の名前　base：クラウドと最後に合わせた記録　sent：ここから送った記録（返事が届く前に閉じても、自分が送ったものだとわかるように）　wk：最後に控えを取った節
  const me = Object.assign({ dev: rid(), base: '', wk: '', sent: [] }, jp(lget(SYNC))), note = () => lset(SYNC, JSON.stringify(me));
  /* 記録には、札（sv）を付けておく。g：どのゲームか　n：何回目の保存か　at：いつ　d：どの端末で　b：控えを取った回数 */
  const key = v => v ? `${v.g}.${v.n}.${v.at}` : '', weekOf = j => `${j.sv.g}-${j.season}-${j.round}`;
  const blank = j => !j || j.season === 1 && !j.round && !(j.tr && j.tr.log && j.tr.log.length) && !(j.history || []).length && !(j.results || []).length && !(j.album || []).length;   // まだ何も進めていない
  const raw = () => { const v = S.sv; delete S.sv; const j = JSON.stringify(S); S.sv = v; return j; };
  let hook = {}, loc = null, last = '', cl = 'off', db = null, uid = null, srv = null, both = null, later = false, busy = false, lost = false, full = false, fails = 0, tm = 0, due = 0, lt = 0, un = null, W = [];
  const Q = new Map(), ref = n => db.doc(`data/users/${uid}/${n}`), show = () => { if (hook.draw) hook.draw(); };

  /* ---------- 端末 ---------- */
  // 記録が変わるたびに呼ばれる（league.js の save）。端末にはすぐ、クラウドには少し待ってまとめて書く
  function put() {
    if (!S) return; const j = raw(); if (j === last && S.sv && S.sv.n) return; last = j; const v = S.sv || { g: rid(), n: 0 };
    S.sv = { g: v.g, n: v.n + 1, at: Date.now(), d: me.dev, b: v.b || 0 }; week(); local(); send(1200); show();
  }
  function local() { const j = JSON.stringify(S); loc = lset(SAVE_KEY, j) || lset(BK, null) && lset(SAVE_KEY, j); }
  // 節が進むたびに、その時の記録を控えに取る（同じ時の書きこみが、すべて済んでから）
  function week() { if (blank(S)) return; const w = weekOf(S); if (me.wk === w) return; me.wk = w; note(); setTimeout(() => { if (S && S.sv && weekOf(S) === w) backup(S); }, 250); }
  function backup(o, why) {
    const v = o.sv || {}, it = { k: key(v), se: o.season, ro: o.round, my: o.teams[o.my].name, at: v.at || 0, why: why || '', j: JSON.stringify(o) };
    lset(BK, JSON.stringify([it, ...(jp(lget(BK)) || []).filter(x => x.k !== it.k)].slice(0, 3))); S.sv.b = (S.sv.b || 0) + 1; queue('bk' + S.sv.b % NB, () => Object.assign({ kind: 'bk' }, it), 3000);
  }

  /* ---------- クラウドに書く（1つずつ、変わった時だけ） ---------- */
  function queue(n, f, ms) { if (cl === 'off' || cl === 'no') return; Q.delete(n); Q.set(n, f); plan(ms); }
  function plan(ms) { const t = Date.now() + ms; if (tm && due <= t) return; clearTimeout(tm); due = t; tm = setTimeout(pump, ms); }
  const send = ms => { if (!blank(S)) queue('save', () => key(S.sv) === me.base || blank(S) ? null : { kind: 'save', sv: Object.assign({}, S.sv), se: S.season, ro: S.round, my: S.teams[S.my].name, j: JSON.stringify(S) }, ms); };
  async function pump() {
    clearTimeout(tm); tm = 0; if (busy || cl !== 'on') return; busy = true; let bad = '', n; const next = () => Q.has('save') && !both ? 'save' : [...Q.keys()].find(k => k !== 'save');   // 今の記録がいちばん先
    while (!bad && (n = next())) {
      const f = Q.get(n), d = f(); Q.delete(n); if (!d) continue; if (n === 'save') { me.sent = [key(d.sv), ...me.sent].slice(0, 6); note(); } show(); const w = setTimeout(() => { lost = true; show(); }, 12000);   // 12秒たっても返事がない：つながっていない
      try { await ref(n).set(d); if (n === 'save') { me.base = key(d.sv); note(); } fails = 0; lost = full = false; }
      catch (e) { bad = e && e.code || 'unavailable'; if (/invalid_argument|transform_error/.test(bad) && n !== 'save') { bad = ''; continue; } if (!Q.has(n)) Q.set(n, f); } finally { clearTimeout(w); }
    }
    busy = false; if (bad) fail(bad); show();
  }
  const GONE = /revoked|not_granted|capability|invalid_argument|transform_error/;   // このページを開いているあいだは、もう使えない
  function fail(c) { fails++; if (GONE.test(c)) { cl = 'no'; Q.clear(); return; } full = c === 'quota_exceeded'; lost = full || fails > 1; plan((full ? 120000 : c === 'unavailable' && fails < 2 ? 1200 : Math.min(60000, 8000 * fails)) + Math.random() * 1500); }

  /* ---------- クラウドを読む ---------- */
  const done = () => { const w = W; W = []; w.forEach(f => f(!!srv)); };
  async function link() {
    const C = window.claude; if (!C || typeof C.use !== 'function') return done(); cl = 'link'; show(); lt = setTimeout(() => { if (cl === 'link') { lost = true; show(); } }, 10000);
    let u = null; try { [db, u] = await Promise.all([C.use('db'), C.use('user')]); uid = u && await u.id(); } catch (e) {} if (!db || !uid) { cl = 'no'; show(); return done(); } listen();
  }
  function listen() { un = null; try { un = ref('save').onSnapshot(heard, e => { un = null; if (GONE.test(e && e.code)) cl = 'no'; else { lost = true; setTimeout(listen, 15000 + Math.random() * 5000); } show(); if (cl === 'no') done(); }); } catch (e) { cl = 'no'; show(); done(); } }
  function heard(sn) {
    const q = sn.metadata || {}; if (q.fromCache || q.hasPendingWrites) return; clearTimeout(lt);   // クラウドがはっきり答えたものだけを信じる
    const d = sn.exists ? sn.data() : null, j = d && migrate(jp(d.j)), first = cl !== 'on'; cl = 'on'; lost = false; srv = j ? { sv: Object.assign({}, d.sv), j: d.j, s: j } : null; done(); judge(); if (first && hook.linked) hook.linked(); pump();
  }
  // どちらを使うか：same（同じ）・up（この端末が進んでいる）・down（クラウドが進んでいる）・ask（決められない）
  function weigh() {
    if (!srv) return 'up'; const a = key(S.sv), b = key(srv.sv), x = blank(S), y = blank(srv.s); if (a === b) return 'same'; if (x !== y) return x ? 'down' : 'up'; if (x) return S.sv.at > srv.sv.at ? 'up' : 'down';
    if (b === me.base || me.sent.includes(b)) return 'up'; return a === me.base ? 'down' : 'ask';
  }
  function judge() {
    if (cl !== 'on' || !S) return false; const r = weigh(); if (r === 'same') { both = null; if (srv) { me.base = key(srv.sv); note(); } } else if (r === 'up') { both = null; send(300); } else if (hook.busy && hook.busy()) { later = true; return false; } else if (r === 'down') { take(); return true; } else { both = srv; if (hook.ask) hook.ask(); } show(); return false;
  }
  // クラウドの記録に合わせる
  const copy = v => { const j = migrate(jp(v.j)); j.sv = Object.assign({}, v.sv); return j; };
  function take() { const v = srv, j = copy(v); both = null; later = false; me.base = key(v.sv); me.sent = []; me.wk = weekOf(j); note(); hook.adopt(j, true); last = raw(); local(); show(); }
  function choose(k) {
    const v = both; if (!v) return; both = null; const old = S.sv; if (k === 'srv') { backup(S, 'えらばなかった記録'); const b = S.sv.b; srv = v; take(); S.sv.b = Math.max(b, S.sv.b || 0); local(); return; }
    backup(Object.assign({}, v.s, { sv: v.sv }), 'えらばなかった記録'); me.base = key(v.sv); note(); S.sv = { g: old.g, n: Math.max(old.n, v.sv.n) + 1, at: Date.now(), d: me.dev, b: Math.max(S.sv.b || 0, v.sv.b || 0) }; local(); send(0); show();
  }

  /* ---------- 控え ---------- */
  async function list() {
    const L = jp(lget(BK)) || []; if (cl === 'on') { try { const q = await db.collection('data/users/' + uid).where('kind', '==', 'bk').get(); q.docs.forEach(s => { const x = s.data(); if (!L.some(y => y.k === x.k)) L.push(x); }); } catch (e) {} }
    // 中身が同じもの（いまの記録とも）は、1つにまとめる
    const body = j => { if (!j) return ''; const o = Object.assign({}, j); delete o.sv; delete o.rep; delete o.opt; return JSON.stringify(o); }, seen = [body(S)]; return L.sort((a, b) => (b.why ? 1 : 0) - (a.why ? 1 : 0) || b.at - a.at).filter(x => { const b = body(jp(x.j)); if (!b || seen.includes(b)) return false; seen.push(b); return true; }).sort((a, b) => b.at - a.at).slice(0, 8);
  }
  function back(it) { const j = migrate(jp(it.j)); if (!j) return false; const o = S.sv; backup(S, '戻す前の記録'); const b = S.sv.b; hook.adopt(j, true); last = raw(); S.sv = { g: S.sv && S.sv.g || o.g, n: Math.max(o.n, S.sv && S.sv.n || 0) + 1, at: Date.now(), d: me.dev, b }; me.wk = weekOf(S); note(); local(); send(0); show(); return true; }

  // いまの様子（画面に出すことば）
  function status() {
    const on = cl === 'on' && !lost, wait = S && S.sv && !blank(S) && key(S.sv) !== me.base; if (both) return { k: 'ask', t: '記録が2つあります', c: 'えらぶまで、クラウドには送りません' };
    if (on) return wait ? { k: 'busy', t: '保存しています', c: 'クラウドに送っています' } : { k: 'ok', t: '保存ずみ', c: S && blank(S) ? 'クラウドにつながっています' : 'クラウドに保存ずみ' }; if (cl === 'link' && !lost) return { k: 'busy', t: '保存先を見ています', c: 'クラウドにつないでいます' };
    if (cl === 'on' || cl === 'link') return { k: 'wait', t: loc === false ? 'まだ保存できていません' : 'この端末に保存ずみ', c: full ? 'クラウドがいっぱいで、保存できません' : 'クラウドにつながりません。つながりしだい送ります' };
    return loc === false ? { k: 'ng', t: '保存できません', c: cl === 'no' ? 'クラウドを使えません' : '' } : { k: 'dev', t: 'この端末に保存ずみ', c: cl === 'no' ? 'クラウドを使えないので、この端末だけです' : '' };
  }
  const flush = () => { if (Q.size) pump(); };
  addEventListener('visibilitychange', () => { if (document.hidden) flush(); else if (lost) { fails = 0; pump(); } }); addEventListener('pagehide', flush); addEventListener('online', () => { fails = 0; pump(); });

  return { put, link, take, choose, list, back, status, flush, queue, blank, key, rid, jp, lget, lset, ref, judge,
    cloud: () => srv && copy(srv),
    // はじめの記録が決まったら呼ぶ（c：クラウドから取った時）。前の版の記録には、ここで札を付ける
    ready(c) { loc = note(); last = raw(); if (c) { me.base = key(S.sv); me.wk = weekOf(S); note(); local(); } else { if (!S.sv) { S.sv = { g: rid(), n: blank(S) ? 0 : 1, at: 0, d: me.dev, b: 0 }; if (!blank(S)) local(); } week(); } show(); judge(); },
    set hook(h) { hook = h; }, calm() { if (!later) return false; later = false; return judge(); }, first: ms => cl === 'off' || cl === 'no' ? Promise.resolve(false) : cl === 'on' ? Promise.resolve(!!srv) : new Promise(f => { W.push(f); setTimeout(() => f(false), ms); }), local: () => migrate(jp(lget(SAVE_KEY))),
    get can() { return !!(window.claude && typeof window.claude.use === 'function'); }, get on() { return cl === 'on'; }, get cl() { return cl; }, get loc() { return loc; }, get both() { return both; }, get srv() { return srv; }, get sync() { return Object.assign({}, me); }, set sync(v) { if (v && v.dev) { Object.assign(me, v); note(); } } };
})();

/* ---------- 見ている途中の試合 ---------- */
/* 残すのは、キックオフの時の選手と種（a）と、どこまで見たか・声援や指示の記録（b）だけ。
   同じ種から同じ試合を作りなおせるので（dmath.js・rec.js）、映像を残さなくても続きから見られる。
   リーグ戦（n）と親善試合（x）を、1つずつ残せる */
const LIVE = (function () {
  const { lget, lset, jp } = STORE, L = k => 'shikoku-calcio-live-' + k, C = k => 'live-' + k, R = { n: null, x: null }, D = { n: 0, x: 0 }, of = ex => ex ? 'x' : 'n';   // D：見終えた時刻
  function init(hot) { for (const k of ['n', 'x']) { const a = jp(lget(L(k))), b = jp(lget(L(k) + 't')), h = hot && hot[k]; R[k] = a && b && !b.over && a.id === b.id ? { a, b } : null; D[k] = b && b.over ? b.at : 0; if (h && h.a && h.b && !R[k] && h.b.at > D[k]) R[k] = h; } }
  const sendA = k => { const r = R[k]; if (r) STORE.queue(C(k), () => ({ kind: 'live', id: r.a.id, at: r.a.at, j: JSON.stringify(r.a) }), 800); }, sendB = (k, ms) => STORE.queue(C(k) + 't', () => { const r = R[k]; return r ? r.b ? { kind: 'livet', id: r.a.id, at: r.b.at, over: 0, j: JSON.stringify(r.b) } : null : { kind: 'livet', id: '', at: D[k], over: 1, j: '' }; }, ms);
  function begin(ex, a) { const k = of(ex); a.id = STORE.rid(); a.at = Date.now(); a.g = S.sv && S.sv.g; R[k] = { a, b: null }; lset(L(k), JSON.stringify(a)); lset(L(k) + 't', null); sendA(k); }
  // far：クラウドにも送るか（0＝端末だけ　1＝少し待ってまとめて　2＝すぐ）
  function mark(ex, b, far) { const k = of(ex), r = R[k]; if (!r) return; b.id = r.a.id; b.at = Date.now(); r.b = b; lset(L(k) + 't', JSON.stringify(b)); if (far) sendB(k, far > 1 ? 0 : 2500); if (far > 1) STORE.flush(); }
  function end(ex) { const k = of(ex), b = { id: '', at: Date.now(), over: 1 }; if (!R[k]) return; R[k] = null; D[k] = b.at; lset(L(k), null); lset(L(k) + 't', JSON.stringify(b)); sendB(k, 600); }
  // クラウドにある途中の試合を見る。新しいほうを残す
  async function pull() {
    if (!STORE.on) return false; const g = n => STORE.ref(n).get().then(s => s.exists ? s.data() : null).catch(() => null), got = await Promise.all(['n', 'x'].map(k => Promise.all([g(C(k)), g(C(k) + 't')]))); let ch = false; if (WATCH.on) return false;
    ['n', 'x'].forEach((k, i) => {
      const [ca, cb] = got[i], r = R[k], t0 = Math.max(r ? (r.b || r.a).at : 0, D[k]), t1 = Math.max(ca ? ca.at : 0, cb ? cb.at : 0); if (t1 === t0) return; if (t1 < t0) { sendA(k); sendB(k, 900); return; }
      const a = ca && jp(ca.j), b = a && cb && !cb.over && cb.id === a.id ? jp(cb.j) : null; if (!b && !(cb && cb.over && cb.at > t0)) return;   // ほかの端末で始まったばかり（まだ書きかけ）
      if (!b && !r) { D[k] = t1; return; } R[k] = b ? { a, b } : null; D[k] = b ? 0 : t1; lset(L(k), b ? JSON.stringify(a) : null); lset(L(k) + 't', JSON.stringify(b || { id: '', at: t1, over: 1 })); ch = true;
    }); return ch;
  }
  // この組み合わせの、続きがあれば返す
  function find(F) { const r = F && VIEW.ok && R[of(F.ex)]; return r && r.b && r.a.g === (S.sv && S.sv.g) && r.a.me === F.me && r.a.fix[0] === F.fix[0] && r.a.fix[1] === F.fix[1] && (F.ex || r.a.wk === weekKey()) ? r : null; }
  // 親善試合のほうが新しければ、その組み合わせを返す（開いた時に、続きがすぐ見えるように）
  function friendly() { const x = R.x, n = R.n; if (!x || !x.b || x.a.g !== (S.sv && S.sv.g) || n && n.b && n.b.at > x.b.at) return null; const F = { ex: true, me: x.a.me, fix: x.a.fix }; return find(F) ? { me: x.a.me, op: x.a.fix[0] === x.a.me ? x.a.fix[1] : x.a.fix[0] } : null; }
  return { init, begin, mark, end, pull, find, friendly, now: () => ({ n: R.n, x: R.x }) };
})();

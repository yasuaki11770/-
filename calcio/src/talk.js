// ===== 実況と解説 =====
/* 画面に映っているできごと（SHOW が知らせてくる）を言葉にする。字幕に出し、音声でも読み上げる。
   大事な言葉ほど優先して割りこみ、静かな時間には、数字や選手の話をはさむ */
const TALK = (function () {
  let cur = null, until = 0, now = 0, lastT = -9, used = {}, idle = 0, el = null, X = null;
  const rnd = a => a[(Math.random() * a.length) | 0];
  // 同じ場面で、同じ言い回しが続かないように選ぶ
  function vary(k, a) { let i = (Math.random() * a.length) | 0; if (a.length > 1 && used[k] === i) i = (i + 1) % a.length; used[k] = i; return a[i]; }
  function say(tx, o) {
    o = o || {}; const p = o.p == null ? 3 : o.p; if (!tx || cur && now < until && p < cur.p && until - now > .15) return false; if (cur && now < until && p === cur.p && p < 6 && until - now > .9) return false;
    cur = { tx, p, who: o.who }; until = now + (o.d || Math.min(5.2, 1.25 + tx.length * .082)); lastT = now; idle = 0; if (el) { el.innerHTML = `<b class="${o.who ? 'k' : ''}">${o.who || '実況'}</b><span>${esc(tx)}</span>`; el.hidden = false; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); }
    if (o.v !== false) AU.say(tx, p >= 7, o.who ? 1.22 : p >= 8 ? 1.2 : 1.32); return true;
  }
  const com = (tx, o) => say(tx, Object.assign({ who: '解説', p: 4 }, o));
  function tick(dt) { now += dt; if (cur && now >= until) { cur = null; if (el) el.hidden = true; } }
  function reset(e, ctx) { el = e; X = ctx; cur = null; until = now = 0; lastT = -9; idle = 0; used = {}; if (el) el.hidden = true; }

  /* ---------- 技が決まった時 ---------- */
  const OK = {
    'ボディフェイント': (p, d) => [`行くと見せて、逆！ ${d}が置いていかれた！`, `肩ひとつで${d}の逆をとった！`], '切り返し': (p, d) => [`切り返した！ ${d}が止まれない！`, `急ブレーキからの切り返し！`], 'アウトサイドカット': (p, d) => [`アウトで外へ！ 速い！`, `足の外側で、すっと抜けた！`],
    '足裏ロール': (p, d) => [`足の裏で転がした！ ${d}の足が空を切る！`, `ボールがすっと横へ！`], 'ドラッグバック': (p, d) => [`引いて、まわった！ うまい！`, `足の裏で引いて、${d}をかわした！`], 'ストップ&ゴー': (p, d) => [`止まった……と思ったら、もういない！`, `止まって、一気に加速！ ${d}を置いていった！`],
    'スピード突破': (p, d) => [`前に出して、足で勝負！ 勝った！`, `速い速い！ ${d}をぶっちぎった！`], 'シザース': (p, d) => [`またいだ！ ${d}の重心が傾いた！`, `シザース！ 逆へ抜けた！`], 'ダブルタッチ': (p, d) => [`トン、トン！ ${d}と入れかわった！`, `ダブルタッチ！ 足の間合いの外へ！`],
    'キックフェイント': (p, d) => [`打つ……と見せて、かわした！`, `シュートじゃない！ ${d}がつられた！`], 'Vターン': (p, d) => [`引いて、ななめ前へ！ Vの字だ！`, `せまい所を抜けた！`], '反転ターン': (p, d) => [`背負って、くるりと前を向いた！`, `${d}を背中で感じて、反転！`],
    'マシューズ': (p, d) => [`中へ、と見せて外！ わかっていても止まらない！`, `マシューズ！ 古典の名人芸だ！`], 'クライフターン': (p, d) => [`クライフターン！ 軸足の後ろを通した！`, `蹴ると見せて、後ろへ！ お見事！`], 'ダブルシザース': (p, d) => [`またいで、またいで、抜けた！`, `二回またいだ！ ${d}の足がそろった！`],
    '股抜き': (p, d) => [`股の下！ 通した！`, `股を抜いた！ スタンドがどよめく！`], 'チョップ': (p, d) => [`跳んで切り返した！ 直角だ！`, `チョップ！ ${d}が滑っていく！`], '裏街道': (p, d) => [`ボールと体が別々の道！ 裏街道！`, `${d}をはさんで、向こう側で落ち合った！`],
    'エラシコ': (p, d) => [`エラシコ！ ボールがゴムのように戻った！`, `外、中！ 一瞬のエラシコ！`], 'ルーレット': (p, d) => [`くるりと一回転！ ルーレット！`, `回った！ ${d}を背中で消した！`], 'シャペウ': (p, d) => [`浮かせた！ ${d}の頭を越えた！ シャペウ！`, `帽子をかぶせた！ なんという技！`], 'ヒールリフト': (p, d) => [`かかとで虹をかけた！ ヒールリフト！`, `二人の頭を越えた！ 信じられない！`],
  };
  const NG = d => [`${d}が読んでいた！`, `${d}、足を出した！ 止めた！`, `だまされない、${d}！`, `${d}、いい守備！`];
  /* ---------- 解説：リプレイの間に話す ---------- */
  const STY = { curl: ['内側でこすって、外から巻いてきましたね。キーパーからは遠ざかる軌道です。', '足の内側で回転をかけています。ポストの外から戻ってくる、いやな球です。'], lace: ['足の甲の真ん中です。軸足がボールの真横にありますね。', '上体がかぶっています。だから、ふかさない。'], toe: ['つま先です。振りかぶらないぶん、キーパーが間に合わない。'], lob: ['キーパーが前にいるのを、見ていましたね。'], in: ['力を抜いて、面で合わせました。落ち着いています。'], head: ['一番高いところでとらえました。首を振って、たたきつけています。', '相手より先に跳んでいますね。空中で待っていました。'], dive: ['頭から飛びこみました。足では届かない球です。'], volley: ['落ちてくる球を、足の面で待つ。簡単に見えて、難しいんです。'], bike: ['ゴールに背中を向けたまま、ですよ。空中で自転車をこぐように足を入れかえます。'] };
  function goalTalk(f) {
    if (f.og) return '責められません。足を出さなければ、後ろで決められていました。'; if (f.pk) return rnd(['キーパーが動くのを、最後まで待っていました。', '助走を変えていません。迷いがなかった。']); if (f.fk) return '壁の上を越えて、落ちる。壁に入った選手には、消えたように見えたはずです。';
    if (f.header) return rnd(STY[f.style === 'dive' ? 'dive' : 'head']); return rnd(STY[f.style] || ['コースしかない所を、通しましたね。']);
  }

  /* ---------- できごと → 言葉 ---------- */
  const NM = p => p ? p.name : '';
  function ev(f) {
    const n = NM(f.p), mine = f.p && f.p.team === X.my, close = SHOW.cur && SHOW.cur.q && SHOW.cur.q.k === 'skill';
    switch (f.t) {
      case 'whistle': if (f.k === 'kick') { const h = REC.hudAt(X.S, SHOW.t); if (SHOW.t < 9) say(vary('ko', ['さあ、キックオフです！', '笛が鳴った！ キックオフ！', '長い笛。試合が始まりました！']), { p: 8 }); else if (h && h.h === 2 && !X.h2) { X.h2 = 1; say(vary('ko2', ['後半が始まりました！', 'エンドが変わって、後半です！']), { p: 8 }); } } else if (f.k === 'half') say(vary('ht', ['前半終了！', '前半が終わりました！', 'ここで前半終了の笛！']), { p: 9 }); else if (f.k === 'end') { const s = REC.scoreAt(X.S, SHOW.t), d = s[X.my] - s[1 - X.my]; say(X.my < 0 ? '試合終了！' : d > 0 ? vary('ft', ['試合終了！ 勝ちました！', '笛が鳴った！ 勝利です！']) : d < 0 ? '試合終了……。あと一歩、届きませんでした。' : '試合終了！ 勝ち点を分け合いました。', { p: 9 }); } break;
      case 'duel': { const a = f.o, d = f.d, v = X.mu && X.mu.a.name === a.name && X.mu.d.name === d.name; say(v ? vary('mu', [`来た、注目の対決！ ${a.name}と${d.name}！`, `${a.name}対${d.name}、もう一度！`]) : vary('duel', [`${a.name}、仕掛ける！`, `${a.name}、${d.name}と一対一！`, `${d.name}が前に立つ。${a.name}、どうする！`, `さあ${a.name}、行くか！`, `${a.name}、間合いをはかる……`]), { p: v ? 6 : a.fan || SKILLS[f.n] && SKILLS[f.n].lv >= 3 ? 4 : 2, d: 1.7 }); break; }
      case 'skill': if (f.spark) say(vary('sp0', ['お……？ この動きは！', 'なんだ、この動きは！']), { p: 7, d: 1.6 }); break;
      case 'skillEnd': if (f.spark) { say(`ひらめいた！ ${n}、「${f.name}」！`, { p: 9 }); break; } if (f.ok) { const L = (OK[f.name] || ((p, d) => [`${f.name}で抜いた！`]))(n, NM(f.d)); if (f.combo > 1) say(vary('combo', [`${f.combo}人目！ 止まらない！`, `まだ行く！ ${f.combo}人抜き！`, `${n}、${f.combo}人かわした！`]), { p: 8 }); else say(vary(f.name, L), { p: f.lv >= 4 ? 8 : f.lv === 3 || f.p.fan ? 7 : 5 }); } else say(vary('heavy', ['タッチが大きい！', '抜いたが、ボールが足を離れた！']), { p: 5, d: 1.5 }); break;
      case 'steal': if (f.name && f.rl) say(vary('rl', [`${n}、見切った！`, `その「${f.name}」は、もう通じない！`]), { p: 7 }); else if (f.name) say(vary('ng', NG(n)), { p: 5 }); else if (Math.random() < .35) say(vary('st', [`${n}が奪った！`, `${n}、ボールを刈り取った！`, `取った、${n}！`]), { p: 2, d: 1.5 }); break;
      case 'ankle': say(vary('an', [`${NM(f.d)}が尻もちをついた！`, `${NM(f.d)}、立っていられない！`]), { p: 8 }); break;
      case 'shot': { const s = f.style, L = f.pk ? [`${n}、蹴った！`] : f.fk ? [`${n}、直接ねらう！`] : s === 'bike' ? [`${n}、オーバーヘッド！`] : s === 'volley' ? [`${n}、ダイレクトで！`] : s === 'dive' ? [`${n}、飛びこんだ！`] : s === 'head' ? [`${n}、頭で！`, `${n}、ヘディング！`] : s === 'lob' ? [`${n}、浮かせた！`] : f.d > 23 ? [`${n}、遠目から！`, `${n}、打った！ ロングシュート！`] : f.big ? [`${n}、シュート！`, `決めるか、${n}！`] : [`${n}、シュート！`, `${n}、打った！`, `${n}、ねらった！`]; say(vary('sh', L), { p: 6, d: 1.5 }); break; }
      case 'goal': { const g = f.og ? [`オウンゴール！ ${n}、足に当たってしまった！`] : f.pk ? [`決めた！ ${n}、PK成功！`] : f.fk ? [`決まったー！ ${n}の直接フリーキック！`] : f.header ? [`ゴール！ ${n}、頭で決めた！`, `入ったー！ ${n}の打点の高いヘディング！`] : [`ゴール！ ゴール！ ${n}！`, `決めたー！ ${n}！`, `入ったー！ ${n}、やりました！`, `ネットが揺れた！ ${n}のゴール！`]; say(vary('gl', g), { p: 10, d: 3 }); break; }
      case 'saved': say(vary('sv', f.big ? [`${f.gk.name}、止めた！ ビッグセーブ！`, `防いだ！ ${f.gk.name}、信じられない反応！`] : f.hard ? [`${f.gk.name}、はじき出した！`, `${f.gk.name}、好セーブ！`] : [`${f.gk.name}、がっちり。`, `正面、${f.gk.name}がつかんだ。`]), { p: f.big ? 9 : f.hard ? 7 : 4 }); break;
      case 'miss': if (f.close) say(vary('ms', ['おしい！ わずかに外れた！', 'あー！ 枠の外！', 'ポストのすぐ横！']), { p: 7 }); else say(vary('ms2', ['大きく外れました。', '枠をとらえられない。']), { p: 3 }); break;
      case 'post': say(f.bar ? 'クロスバー！ 跳ね返った！' : 'ポストだ！ 入らない！', { p: 9 }); break;
      case 'block': say(vary('bl', [`${n}が体で止めた！`, `ブロック！ ${n}！`]), { p: 6, d: 1.5 }); break;
      case 'roundgk': say(`${n}、キーパーをかわした！`, { p: 8 }); break;
      case 'play': if (f.name === 'ワンツー') say(vary('12', ['ワンツー！', '壁を使って、抜け出した！']), { p: 5, d: 1.3 }); else if (f.name === 'クロス' || f.name === '低いクロス') say(vary('cr', [`${n}、クロスを上げる！`, `中へ入れてきた！`, `${n}から、クロス！`]), { p: 4, d: 1.4 }); else if (f.name === 'カットバック') say('折り返した！', { p: 5, d: 1.3 }); else if (f.name === 'スルーパス' && Math.random() < .5) say(vary('th', [`${n}、裏へ通す！`, `縦パス！`, `${NM(f.q)}が走る！`]), { p: 3, d: 1.4 }); else if (f.name === 'サイドチェンジ') say(vary('sc', ['大きく逆サイドへ！', 'サイドを変えた！']), { p: 4, d: 1.4 }); break;
      case 'layoff': say(vary('lo', ['落とした！', '背負って、味方に落とす！']), { p: 3, d: 1.2 }); break;
      case 'foul': { const c = f.card; say(c === 'yellow' ? `${f.f.name}にイエローカード！` : c === 'red2' ? `${f.f.name}、二枚目のイエロー！ 退場です！` : c ? `レッドカード！ ${f.f.name}、一発退場！` : vary('fo', [`笛が鳴った。${f.f.name}のファウル。`, `${f.v.name}が倒れた！ ファウルです。`]), { p: c ? 9 : 6 }); break; }
      case 'advantage': say('流した！ アドバンテージ！', { p: 6 }); break;
      case 'offside': say(vary('of', ['旗が上がった！ オフサイド。', `${n}、一歩早かった。オフサイドです。`]), { p: 7 }); break;
      case 'pkcall': say('主審がスポットを指した！ PKだ！', { p: 10 }); break;
      case 'pkready': say(`キッカーは${n}。対するは${f.gk.name}。`, { p: 7, d: 3 }); break;
      case 'fkready': say(vary('fk', [`${n}がボールを置いた。ここから、ねらえます。`, `直接フリーキック。キッカーは${n}。`]), { p: 6 }); break;
      case 'ckready': say(vary('ck', [`コーナーキック。${n}が蹴ります。`, `${n}のコーナー。中には大きな選手がそろう。`]), { p: 5 }); break;
      case 'sub': say(`選手交代。${f.o.name}に代わって、${n}。`, { p: 7 }); break;
      case 'sign': say(`${teamCode(X.f[f.team])}ベンチから声が飛ぶ。「${SIGNS[f.plan]}」`, { p: 6 }); break;
      case 'addtime': say(`アディショナルタイムは、${f.n}分。`, { p: 7 }); break;
      case 'trait': { const L = { 神速: `${n}、速い！`, 天空: `${n}、高い！`, 鉄人: `${n}、この時間でもまだ走る！`, 剛力: `${n}、はじき飛ばした！`, 軽業: `${n}、ひらりとかわす！`, 剛脚: `${n}の足から、火の出るような球！`, 強靭: `${n}、倒れない！`, 跳躍: `${n}、競り勝った！` }[f.name]; if (L) say(L, { p: 4, d: 1.5 }); break; }
    }
  }
  // リプレイが始まった時の解説
  const ACRO = { bike: ['反対の足を先に振り上げて、その勢いで打つんです。', '背中から落ちるので、先に手をついて体を守ります。', 'ゴールに背を向けたまま、よく合わせました。'], dive: ['足では届かない高さです。体ごと飛びこみました。', '最後までボールから目を離していませんね。'], volley: ['落とさずに、そのまま振りぬきました。', '軸足がぶれないから、浮いたボールに合わせられるんです。'] };
  function rp(q) { const f = q.f; if (q.k === 'goal') com(goalTalk(f), { p: 9, d: 5 }); else if (q.k === 'skill') { const K = SKILLS[f.name]; if (K) com(rnd([`${f.name}です。`, `いまの${f.name}。`, '']) + K.tip.split('。')[0] + '。', { p: 9, d: 5 }); } else if (q.k === 'acro' || f.t !== 'goal' && ACRO[f.style]) com(rnd(ACRO[f.style] || ACRO.volley), { p: 9, d: 5 }); else if (q.k === 'save') com(rnd(['一歩目が速かったですね。', '最後は指先です。', 'シュートの前に、もう半歩動いていました。']), { p: 9, d: 4 }); else com(rnd(['ほんの数センチです。', '体が開いてしまいましたね。', 'ねらいは良かったんですが。']), { p: 9, d: 4 }); }

  /* ---------- 静かな時間の話 ---------- */
  function small(dt, live) {
    idle += dt; if (!live || idle < 6.5 || cur) return; const h = REC.hudAt(X.S, SHOW.t); if (!h || h.d) return; idle = 0; const s = REC.scoreAt(X.S, SHOW.t), T = X.f.map(teamCode), pt = h.ps[0] + h.ps[1] || 1, L = [], own = SHOW.own(), p = own >= 0 ? REC.playerAt(X.S, own, SHOW.t) : null, add = (w, tx, k) => { if (!X.told[tx]) L.push([w, tx, k]); };
    if (p) { add(3, vary('q1', [`${p.name}が持つ。`, `${p.name}、落ち着いて運ぶ。`, `${p.name}が顔を上げた。`, `${T[p.team]}、ていねいにつなぎます。`])); if (p.ep) add(1.4, `${p.name}、${p.age ? p.age + '歳。' : ''}「${p.ep}」と呼ばれています。`); const g = signTechOf(p); if (g) add(1.8, `${p.name}には「${g}」があります。守る側は、いやでしょうね。`, 1); }
    if (h.sh[0] + h.sh[1] > 3) add(1.5, `シュートは、${T[0]}が${h.sh[0]}本、${T[1]}が${h.sh[1]}本。`); const q = h.ps[0] / pt; if (pt > 50 && Math.abs(q - .5) > .07) add(1.3, `ボールを持つ時間は、${T[q > .5 ? 0 : 1]}のほうが長いですね。`, 1);
    if (s[0] === s[1]) add(1, s[0] ? `${s[0]}対${s[0]}。どちらも譲りません。` : 'まだ点は入っていません。先に取った方が、ぐっと楽になります。', 1); else { const w = s[0] > s[1] ? 0 : 1; add(1, `${T[w]}が${s[w]}対${s[1 - w]}でリードしています。`); if (h.h === 2) add(1.2, `${T[1 - w]}は、前に出るしかありません。後ろが空きますよ。`, 1); }
    const F = X.fan; if (F && F.p) { if (F.dr) add(2, `${F.p.name}、ここまで${F.dr}回抜いています。今日は乗っていますね。`, 1); if (F.p.en != null && F.p.en < .3) add(1.6, `${F.p.name}の足が重くなってきました。`, 1); }
    if (X.mu) { const v = X.vs[vsKey(X.mu.a.name, X.mu.d.name)]; if (v && v[0] + v[1]) add(1.8, `${X.mu.a.name}と${X.mu.d.name}の対決は、今日は${v[0]}勝${v[1]}敗。`); }
    if (!L.length) return; let r = Math.random() * L.reduce((a, e) => a + e[0], 0); for (const e of L) { r -= e[0]; if (r <= 0) { X.told[e[1]] = 1; say(e[1], { p: 1, who: e[2] ? '解説' : undefined }); return; } }
  }
  const signTechOf = p => { const f = p.fav && techLv(p.tech && p.tech[p.fav]) >= 2 ? p.fav : null; return f; };
  return { say, com, ev, rp, tick, small, reset, get cur() { return cur; } };
})();

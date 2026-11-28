'use strict';
/* 古代図書館 ― 進行エンジン（贈り物の仕組みに、案内役の切りかえを足したもの。kodai/build_from_all.py で生成）
   案内役：名作のなかへ の作品は ミネル先生、午後の書斎・贈り物の作品は マスター（ep.guide。index.html で読みこむときに付ける）
   流れ：書斎（作品の紹介）→ 作品の世界（名場面を主人公として体験）→ 名作のわけ（マスターの話）
        → 問いかけ「この名作から、改めたいことは」→ 自分の栞
   （以前あった問いかけ「いまのあなたは、こんな自分になっていないか」は、栞の問いかけと重なるのでやめた。
     ep.mirror のデータは、それに答えた古い記録を本のページで見せるためだけに残している）
   エピソードは ep_*.js で window.EPS に登録する。
   シーン: {world:'lib'|'book', place, lines:[[話者,本文],...], choices:[...], next, nextLabel, set}
   話者: '' 地の文 / '心' 心の声 / '!' 強調 / TEACHER 先生 / それ以外は登場人物（ep.chars で色指定）
   選択肢: {t, to} または {t, miss:'先生の一言'}（原作の主人公とちがう選択。ページが波打ち、選び直す） */

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt = s => esc(s).replace(/\*\*([\s\S]+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');   // 太字は改行をまたいでもよい（詩の二行など）
const val = (v, ...a) => typeof v === 'function' ? v(...a) : v;
const NUM = ['一','二','三','四','五','六'];
/* 大人向けに書いているので、adult.js は使わない */
let GD = '';   // いま開いている作品の案内役（startEp・openBook・cardText で切りかえる）
const A = s => (window.adult && GD === 'ミネル' ? window.adult(s) : s);   // 大人向けの言いかえ（adult.js）は、ミネル先生の言葉にだけ
/* TEACHER（先生の話者名）は index.html で定義 */

const OWL_M = `<svg viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="50" cy="60" rx="34" ry="36" fill="#8a6a4a"/><ellipse cx="50" cy="68" rx="22" ry="24" fill="#e9d7b5"/><path d="M38 70q12 6 24 0M40 79q10 5 20 0" stroke="#b89a70" stroke-width="2" fill="none"/><path d="M18 32l14 12M82 32l-14 12" stroke="#6b4f33" stroke-width="7" stroke-linecap="round"/><circle cx="36" cy="46" r="13" fill="#fff"/><circle cx="64" cy="46" r="13" fill="#fff"/><circle cx="36" cy="47" r="6" fill="#2b1d10"/><circle cx="64" cy="47" r="6" fill="#2b1d10"/><circle cx="38" cy="45" r="2" fill="#fff"/><circle cx="66" cy="45" r="2" fill="#fff"/><circle cx="36" cy="46" r="15" fill="none" stroke="#d9a441" stroke-width="2.5"/><circle cx="64" cy="46" r="15" fill="none" stroke="#d9a441" stroke-width="2.5"/><path d="M51 46h-2" stroke="#d9a441" stroke-width="2.5"/><path d="M50 52l-5 7h10z" fill="#e0a03a"/><path d="M30 95l6-8 6 8M58 95l6-8 6 8" stroke="#e0a03a" stroke-width="3" fill="none"/></svg>`;   // ミネル先生（名作のなかへ）
const OWL = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M16 100Q18 74 50 71Q82 74 84 100Z" fill="#3b2a21"/><path d="M41 72L50 94L59 72Z" fill="#f4efe6"/><path d="M39 76L50 81L39 86ZM61 76L50 81L61 86Z" fill="#b0362c"/><circle cx="50" cy="81" r="2.6" fill="#8a2a22"/><rect x="44" y="62" width="12" height="10" fill="#d9b08a"/><ellipse cx="29.5" cy="47" rx="3.5" ry="5.5" fill="#dcb48e"/><ellipse cx="70.5" cy="47" rx="3.5" ry="5.5" fill="#dcb48e"/><ellipse cx="50" cy="45" rx="20" ry="23" fill="#e8c4a0"/><path d="M29 46Q26 20 50 19Q74 20 71 46Q68 30 58 28Q50 34 42 28Q32 30 29 46Z" fill="#dcd6cc"/><circle cx="42" cy="47" r="6.2" fill="none" stroke="#3b2a21" stroke-width="2"/><circle cx="58" cy="47" r="6.2" fill="none" stroke="#3b2a21" stroke-width="2"/><path d="M48.2 46.5H51.8" stroke="#3b2a21" stroke-width="2"/><circle cx="42" cy="47.5" r="1.7" fill="#2b1d10"/><circle cx="58" cy="47.5" r="1.7" fill="#2b1d10"/><path d="M39 58Q44.5 54 50 57Q55.5 54 61 58Q55.5 62.5 50 59.5Q44.5 62.5 39 58Z" fill="#cfc8bd"/><path d="M44 63.5Q50 66.5 56 63.5" stroke="#a8745a" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`;   // 案内役：書斎のマスター

/* 本棚の並びを、一覧（books.js）の順にそろえる */
EPS.sort((a, b) => BOOKS.findIndex(x => x[0] === a.title) - BOOKS.findIndex(x => x[0] === b.title));

let REC = {};
try { REC = JSON.parse(localStorage.getItem('kodai_rec') || '{}') || {}; } catch (e) {}
/* 古代図書館：まだ記録がないうちは、同じブラウザに残っている三つのサイトの記録を引きつぐ（名作のなかへ の『君たちはどう生きるか』は別の版なので除く） */
if (localStorage.getItem('kodai_rec') === null) for (const k of ['yrt_rec2', 'gogo_rec', 'okuri_rec']) {
  try { const o = JSON.parse(localStorage.getItem(k) || '{}') || {}; for (const id in o) if (o[id] && !(k === 'yrt_rec2' && id === 'kimitachi') && (!REC[id] || (!REC[id].date && o[id].date))) REC[id] = o[id]; } catch (e) {}
}
const save = () => { try { localStorage.setItem('kodai_rec', JSON.stringify(REC)); } catch (e) {} };
const rec = id => REC[id] || (REC[id] = {date:null, mirror:[], resolve:[], note:'', reads:0});

let EP = null, S = null, SC = null, LINES = [], LI = 0, PREV = '';

function show(id) {
  document.querySelectorAll('.screen').forEach(e => e.classList.toggle('on', e.id === id));
  if (id !== 'play') document.body.dataset.world = 'menu';
  window.scrollTo(0, 0);
}
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2400);
}

const GUIDES = {'ミネル': {icon: OWL_M, name: 'ミネル先生'}, 'マスター': {icon: OWL, name: 'マスター'}};

/* ---------- 名作のわけ・問いかけのシーンを、エピソードのデータから組み立てる ---------- */
/* 名作のわけの前置きは、作品の古さに合わせて言い方を変える（百年たっていない作品に「何百年」とは言わない） */
const ageOf = ep => { const b = (window.BOOKS || []).find(x => x[0] === ep.title); return b && typeof b[4] === 'number' ? new Date().getFullYear() - b[4] : 0; };
const WHY_SPAN = a => a >= 1000 ? '千年以上も、人の心に残ってきた' : a >= 200 ? '何百年も、人の心に残ってきた' : a >= 100 ? '百年以上も、人の心に残ってきた' : a >= 30 ? '何十年も、人の心に残ってきた' : 'これほど多くの人の心に届いた';
/* 名作と呼ぶには早い作品（books.js の CHOSEN にある題名）は、「名作のわけ」ではなく「選んだわけ」として語る */
const WHY_SPAN_M = a => a >= 1000 ? '何百年、何千年と読み継がれてきた' : a >= 200 ? '何百年と読み継がれてきた' : a >= 100 ? '百年以上も読み継がれてきた' : a >= 30 ? '何十年と読み継がれてきた' : 'これほど多くの人に読まれている';   // ミネル先生の言い方
const isChosen = ep => (window.CHOSEN || []).includes(ep.title);
const whyName = ep => isChosen(ep) ? '選んだわけ' : '名作のわけ';
function buildTalk(ep) {
  const sc = ep.scenes;
  sc.why = { world:'lib', place:`${whyName(ep)}　『${ep.title}』`, lines: [
    [TEACHER, ep.whyIntro || (ep.guide === 'ミネル' ? (isChosen(ep) ? 'おかえり。……さて、本を閉じる前に、少しだけ話をさせておくれ。なぜ、今のあなたに、わしがこの本を選んだのか。' : `おかえり。……さて、本を閉じる前に、少しだけ話をさせておくれ。この本が、なぜ${WHY_SPAN_M(ageOf(ep))}のか。`) : (isChosen(ep) ? 'おかえりなさい。……幕を下ろす前に、少しだけ話をさせてください。なぜ、今のあなたに、この作品を選んだのか。' : `おかえりなさい。……幕を下ろす前に、少しだけ話をさせてください。この作品が、なぜ${WHY_SPAN(ageOf(ep))}のか。`))],
    ...ep.why.flatMap((w, i) => [['!', `${whyName(ep)}　その${NUM[i]}\n${w.h}`], ...w.lines.map(l => Array.isArray(l) ? l : [TEACHER, l])]),
  ], next:'resolve', nextLabel: ep.guide === 'ミネル' ? '先生の問いかけ ▶' : 'マスターの問いかけ ▶' };
  // 問いかけは、栞の一つだけ。データの導入文「もう一つだけ。…」は、一つめの問いかけがあったころのもの
  const intro = !ep.resolve.intro || /^もう一つだけ/.test(ep.resolve.intro)
    ? (ep.guide === 'ミネル' ? 'では、わしから問いかけじゃ。本を閉じたあと、あなたは、この本から何を持って帰るかの。' : 'では、ひとつだけ伺います。この作品から、あなたは何を持って帰りますか。')
    : ep.resolve.intro;
  sc.resolve = { world:'lib', place:'問いかけ', ask:'resolve', lines: [
    [TEACHER, intro],
    ['!', ep.guide === 'ミネル' ? `『${ep.title}』から学べることで、\n改めたいことはないか？` : `『${ep.title}』から、\nこれからの人生に持って帰りたいものは？`],
    [TEACHER, ep.guide === 'ミネル' ? 'ただし、栞にはさめる言葉は**ひとつだけ**じゃ。たくさんはさむと、どれも読み返さなくなるからの。いちばん胸に残ったものを、ひとつ選びなされ。' : '栞に挟める言葉は、**ひとつだけ**にしましょう。たくさん挟むと、どれも読み返さなくなりますから。一番胸に残ったものを、ひとつ。'],
    ['', '下から**ひとつだけ**選ぶか、「自分の言葉で書く」を選んで書いてください。'],
  ]};
}

/* ---------- play ---------- */
function startEp(ep, from) {
  EP = ep; GD = ep.guide || 'マスター'; TEACHER = GD; buildTalk(ep);
  S = Object.assign({mirror:[], resolve:[]}, ep.init ? ep.init() : {});
  PREV = '';
  show('play');
  go(from || ep.start);
}

function go(id) {
  const sc = EP.scenes[id];
  if (!sc) throw new Error('scene not found: ' + id);
  SC = sc; SC.id = id; SC._missed = new Set();
  if (sc.set) Object.assign(S, val(sc.set, S));
  document.body.dataset.world = sc.world || 'lib';
  $('play').classList.toggle('asking', !!sc.ask);
  $('place').textContent = val(sc.place, S) || '';
  $('log').innerHTML = ''; $('choices').innerHTML = '';
  if (PREV) addLine(['>', PREV]);
  PREV = '';
  $('hud').innerHTML = EP.hud ? (EP.hud(S, SC) || '') : '';
  LINES = val(sc.lines, S) || []; LI = 0;
  if (noChoice()) LINES = cleanLines(LINES);
  $('log').scrollTop = 0;
  step();
}

function step() {
  if (LI < LINES.length) addLine(LINES[LI++]);
  const more = LI < LINES.length;
  $('tap').style.display = more ? '' : 'none';
  if (!more) after();
}
function flush() { while (LI < LINES.length) addLine(LINES[LI++]); step(); }

function addLine([who, text]) {
  const d = document.createElement('div');
  if (who === '') d.className = 'ln nar', d.innerHTML = fmt(text);
  else if (who === '心') d.className = 'ln inner', d.innerHTML = fmt(text);
  else if (who === '!') d.className = 'ln big', d.innerHTML = fmt(text);
  else if (who === '>') d.className = 'ln prev', d.innerHTML = '▷ ' + fmt(text);
  else if (who === '<') d.className = 'ln me', d.innerHTML = `<span class="tx">${fmt(text)}</span>`;
  else if (GUIDES[who]) d.className = 'ln teach', d.innerHTML = `${GUIDES[who].icon}<span class="tx"><span class="who">${GUIDES[who].name}</span>${fmt(who === 'ミネル' && window.adult ? window.adult(text) : text)}</span>`;
  else {
    const c = (EP.chars && EP.chars[who]) || '#777';
    d.className = 'ln say';
    d.innerHTML = `<span class="who" style="background:${c}">${esc(who)}</span><span class="tx">${fmt(text)}</span>`;
  }
  $('log').appendChild(d);
  requestAnimationFrame(() => d.scrollIntoView({block:'end', behavior:'smooth'}));
  return d;
}

function after() {
  if (SC.ask === 'resolve') return askResolve();
  if (SC.choices) return noChoice() ? autoChoose() : renderChoices();
  if (SC.next) nextButton(val(SC.nextLabel, S) || '次へ ▶', () => go(val(SC.next, S)));
}
function nextButton(label, fn) {
  const box = $('choices'); box.innerHTML = '';
  const b = document.createElement('button');
  b.className = 'btn primary ch'; b.textContent = label; b.onclick = fn;
  box.appendChild(b);
  return b;
}

/* 読むときの選択肢「なし」（初期値）：原作の主人公の行動を、そのまま見せて先へ進む */
const noChoice = () => !VIEW.choices;
const CH_RE = [
  [/そして時々、\*\*詩の言葉\*\*を選んでもらう。/, ''],
  [/時々選択を迫られる。/, ''],
  [/今夜は、思いきり間違えてよいぞ。むしろ、間違えるのが原作どおりじゃ。/, ''],
  [/今夜は、ちょっとかっこ悪い選択が、原作どおりになることが多いぞ。/, ''],
  [/[^。]*違う(?:道|言葉|もの)を選ぶと、ページが波打つから、(?:そのときは)?選び直しなされ。/, ''],
  [/さっき野原で「立ち上がる」を選んだら、ページが波打ったじゃろう。/, 'さっき野原で、メロスは、立ち上がらずに、ねころんでしまったじゃろう。'],
  [/もし[^。]*と違う道を選んだら、ページが波打ちます。そのときは、選び直してください。/, ''],
];
function cleanLines(lines) {
  return lines.map(l => {
    if (!Array.isArray(l) || l[0] !== TEACHER || typeof l[1] !== 'string') return l;
    let t = l[1]; CH_RE.forEach(([r, w]) => { t = t.replace(r, w); });
    return [l[0], t.trim()];
  }).filter(l => !Array.isArray(l) || l[1] !== '');
}
function autoChoose() {
  const ch = val(SC.choices, S) || [];
  if (ch.length <= 1) return renderChoices();   // 「本の中へ入る」のようなボタンは、そのまま
  const c = ch.find(x => x.to) || ch[0];
  addLine(['<', c.t]);
  nextButton('次へ ▶', () => go(val(c.to, S)));
}

function renderChoices() {
  const box = $('choices'); box.innerHTML = '';
  const list = val(SC.choices, S) || [];
  list.forEach((c, i) => {
    const b = document.createElement('button');
    // 道が一つだけ（「本の中へ入る」など）のときは、明るい「進む」ボタンにする
    b.className = 'btn ch' + (list.length === 1 && !c.miss ? ' primary' : '') + (SC._missed.has(i) ? ' crossed' : '');
    b.disabled = SC._missed.has(i);
    b.style.animationDelay = (i * 60) + 'ms';
    b.innerHTML = fmt(c.t);
    b.onclick = () => choose(c, i);
    box.appendChild(b);
  });
}

function choose(c, i) {
  if (c.miss) {               // 原作の主人公と違う選択をした
    SC._missed.add(i);
    $('choices').innerHTML = '';
    addLine(['<', c.t]);
    addLine(['!', 'ページが、ざわりと波打った。']);
    $('log').classList.remove('tear'); void $('log').offsetWidth; $('log').classList.add('tear');
    [].concat(c.miss).forEach(m => addLine(Array.isArray(m) ? m : [TEACHER, m]));
    setTimeout(renderChoices, 350);
    return;
  }
  PREV = c.t.replace(/\*\*/g, '');
  go(val(c.to, S));
}

/* ---------- 問いかけ ---------- */
/* 選択リスト。multi=true で複数選択、false で一つだけ。選んだ項目は光る */
function checkList(items, picked, multi, onChange) {
  const box = $('choices'); box.innerHTML = '';
  const btns = items.map((it, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn ch pick' + (multi ? '' : ' radio');
    b.style.animationDelay = (i * 50) + 'ms';
    b.innerHTML = `<span class="pt">${fmt(A(it.t))}${it.who ? `<span class="whom">${esc(it.who)}</span>` : ''}</span>`;
    b.onclick = () => {
      const on = !b.classList.contains('on');
      if (!multi) btns.forEach(x => mark(x, false));
      mark(b, multi ? on : true);
      if (onChange) onChange(get());
    };
    box.appendChild(b);
    return b;
  });
  function mark(b, on) {
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  function get() { return btns.map((b, i) => b.classList.contains('on') ? i : -1).filter(i => i >= 0); }
  btns.forEach((b, i) => mark(b, picked.includes(i)));
  return get;
}

function askResolve() {
  const R = EP.resolve, r = rec(EP.id);
  const OWN = R.items.length;                       // 最後の項目＝「自分の言葉で書く」
  const items = R.items.concat([{t: '自分の言葉で書く'}]);
  const ta = document.createElement('textarea');
  ta.id = 'note'; ta.maxLength = 48; ta.rows = 2;
  ta.placeholder = '栞にはさむ言葉を、ひとつだけ';
  ta.value = r.note || '';
  const go2 = document.createElement('button');
  go2.className = 'btn primary ch';
  const update = sel => {
    const own = sel[0] === OWN;
    ta.style.display = own ? '' : 'none';
    go2.textContent = sel.length ? 'この言葉を、栞に書く' : 'ひとつ選んでください';
    go2.disabled = !sel.length;
    if (own) setTimeout(() => ta.focus(), 50);
  };
  const prev = r.note ? [OWN] : (r.resolve || []).slice(0, 1);
  const get = checkList(items, prev, false, update);
  update(get());
  go2.onclick = () => {
    const sel = get();
    if (!sel.length) return;
    if (sel[0] === OWN) {
      const note = ta.value.split('\n').map(x => x.trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, 4).join('\n');
      if (!note) { toast('栞にはさむ言葉を、書いてみてください'); ta.focus(); return; }
      S.resolve = []; S.note = note;
    } else { S.resolve = sel; S.note = ''; }
    finish();
  };
  // 書く欄は「自分の言葉で書く」のすぐ下に出す
  $('choices').lastChild.after(ta);
  $('choices').append(go2);
}

function today() { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()]; }
function cardText(ep, r) { GD = ep.guide || 'マスター'; return r.note || (r.resolve.length ? A(ep.resolve.items[r.resolve[0]].card) : ep.resolve.quote); }

function finish() {
  const r = rec(EP.id), first = !r.date;
  if (first) r.n = doneCount() + 1;        // 何冊目の栞か（栞のデザインと、節目のごほうびに使う）
  r.date = r.date || today();
  r.resolve = S.resolve; r.note = S.note || '';      // r.mirror は、以前の問いかけの答え（そのまま残す）
  r.reads = (r.reads || 0) + 1;
  save();
  if (first) askPersist();                 // 記録ができたので、消さずに残すよう、ブラウザにお願いする
  const ms = first && milestones().includes(r.n);
  $('lessonBox').innerHTML = `
    ${ms ? `<div class="msbox">${OWL}<p><span class="mst">${r.n >= BOOKS.length ? '全作読了' : r.n + '作目の節目'}</span>${A(msMessage(r.n))}</p></div>` : ''}
    <div class="head">あなたの栞${r.n ? `<small>（${r.n}枚目）</small>` : ''}</div>
    ${cardHTML(EP, r)}
    ${r.resolve.length ? `<ul>${r.resolve.map(i => `<li>${fmt(A(EP.resolve.items[i].t))}</li>`).join('')}</ul>` : ''}
    <p class="quote">${fmt(EP.resolve.quote)}<span>――『${esc(EP.title)}』より</span></p>
    <button class="btn primary" id="lessonOk">この栞を、作品に挟む</button>`;
  const ov = $('lessonOv');
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  ov.classList.add('on');
  // 栞の画面は、必ず一番上から見せる（iPhone では、直前に押したボタンや入力欄の位置に引っぱられて、下にずれることがある）
  const top = () => { ov.scrollTop = 0; window.scrollTo(0, 0); };
  top(); requestAnimationFrame(top); setTimeout(top, 80); setTimeout(top, 350);
  wireLike($('lessonBox'), EP.id);
  if ($('ovMemo')) $('ovMemo').oninput = () => { rec(EP.id).memo = $('ovMemo').value; save(); };
  $('lessonOk').onclick = () => { $('lessonOv').classList.remove('on'); openBook(EP, true); };
}
function cardHTML(ep, r, small) {
  const lines = cardText(ep, r).split('\n'), t = tierOf(r.n);
  // 栞の縦の長さは、一番長い行の文字数で決める（長すぎる行は14字で折り返す）。幅は行の数で決まる
  const L = Math.max(4, Math.min(14, Math.max(...lines.map(x => [...x].length))));
  return `<div class="card t${t}${small ? ' sm' : ''}" style="--L:${L}"><div class="v">${lines.map(x => `<span>${esc(x)}</span>`).join('')}</div><div class="src">『${esc(ep.title)}』から</div>${t === 'all' ? `<span class="crest">${OWL}</span>` : ''}</div>`;
}

/* ---------- 節目のごほうび（10・50・100・150冊、その先は50冊ごと、そして全刊） ---------- */
function milestones() {
  const T = BOOKS.length, a = [];
  for (const x of [10, 30, 50, 100, 150, 200]) if (x < T) a.push(x);
  a.push(T);
  return a;
}
const doneCount = () => EPS.filter(e => REC[e.id] && REC[e.id].date).length;
function tierOf(n) {
  if (!n) return 0;
  if (n >= BOOKS.length) return 'all';
  return Math.min(4, milestones().filter(x => x < BOOKS.length && n >= x).length);
}
const TIER_NAME = ['', '若葉', '藍', '金', '星空'];
function msMessage(n) {
  const T = BOOKS.length;
  if (n >= T) return `……${T}の物語、すべてに栞が挟まりました。<br>この図書館の書庫を、端から端まで歩きとおしたことになります。最後の栞は、金の地に、図書館の紋を入れておきました。`;
  if (n === 10) return '十作目の栞です。……十の人生を通ってきた人の顔に、少しなってきました。<b>ここからの栞は、若葉の色になります。</b>';
  if (n === 30) return '三十作目。……作品と作品が、頭の中でつながりはじめるころです。<b>ここからの栞は、藍の色になります。</b>';
  if (n === 50) return '五十作目。……ミネル先生の棚とマスターの書斎を、行き来するのにも、慣れてきたころでしょう。<b>ここからの栞は、金の色になります。</b>';
  if (n === 100) return '百作目。……百の人生を通りぬけた人は、もう、立派な図書館の住人です。<b>ここからの栞は、星空の色になります。</b>';
  return `${n}作目の栞です。……よく、ここまで来ましたね。`;
}
function nextMilestone() { const d = doneCount(); return milestones().find(x => x > d); }

/* 古い記録に「何枚目の栞か」をつける（読了日の順） */
(() => {
  const key = r => r.date ? r.date[0] * 10000 + r.date[1] * 100 + r.date[2] : 0;
  const need = Object.entries(REC).filter(([, r]) => r && r.date && !r.n);
  if (!need.length) return;
  let max = Math.max(0, ...Object.values(REC).map(r => (r && r.n) || 0));
  need.sort((a, b) => key(a[1]) - key(b[1])).forEach(([, r]) => { r.n = ++max; });
  save();
})();

/* ---------- 好き度（5段階）・感想・本で読んだ日 ---------- */
const likeOf = t => { const e = EPT(t); return (e && REC[e.id] && REC[e.id].like) || 0; };
const likeHTML = id => { const v = (REC[id] && REC[id].like) || 0; return `<span class="like" role="group" aria-label="好き度">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-v="${i}" class="${i <= v ? 'on' : ''}" aria-label="${i}">♥</button>`).join('')}</span>`; };
function wireLike(root, id) {
  root.querySelectorAll('.like button').forEach(b => b.onclick = () => {
    const r = rec(id), v = +b.dataset.v;
    r.like = r.like === v ? 0 : v; save();
    root.querySelectorAll('.like button').forEach(x => x.classList.toggle('on', +x.dataset.v <= r.like));
  });
}
const ymd = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? `${+m[1]}年${+m[2]}月${+m[3]}日` : ''; };
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/* ---------- 本棚 ---------- */
/* ---------- 作品の種類と、持っている作品 ---------- */
let OWN = {};
try { OWN = JSON.parse(localStorage.getItem('kodai_own') || '{}') || {}; } catch (e) {}
if (localStorage.getItem('kodai_own') === null) for (const k of ['yrt_own', 'gogo_own', 'okuri_own']) { try { Object.assign(OWN, JSON.parse(localStorage.getItem(k) || '{}') || {}); } catch (e) {} }
const saveOwn = () => { try { localStorage.setItem('kodai_own', JSON.stringify(OWN)); } catch (e) {} };
let VIEW = {mode: 'rack', filter: 'all', sort: 'aiu', choices: false, fsz: 'l'};
try { Object.assign(VIEW, JSON.parse(localStorage.getItem('kodai_view') || '{}')); } catch (e) {}
if ((VIEW.v || 0) < 2) { VIEW.sort = 'no'; VIEW.v = 2; }   // はじめは、書庫の順で
if (VIEW.v < 3) { VIEW.choices = false; VIEW.v = 3; }        // 読むときの選択肢は、初期値「なし」
if (VIEW.v < 4) { VIEW.fsz = 'l'; VIEW.v = 4; }             // 本文の文字の大きさは、初期値「大」
const saveView = () => { try { localStorage.setItem('kodai_view', JSON.stringify(VIEW)); } catch (e) {} };
/* 本文の文字の大きさ（小・中・大） */
const FSZ = {s: ['小', .9], m: ['中', 1], l: ['大', 1.15], xl: ['特大', 1.3]};
const applyFsz = () => document.documentElement.style.setProperty('--rs', (FSZ[VIEW.fsz] || FSZ.l)[1]);
applyFsz();
let QUERY = '';

/* ---------- 書斎のオルゴール（オリジナル曲。dokusho/tools/orgel.py・orgel2.py で楽譜から合成） ----------
   初期値は「なし」。オンにすると、本棚でも本の中でも流れ続ける。ほかのアプリに切りかえると止まる。
   曲は、オリジナルの2曲と、保護期間の過ぎた名曲をオルゴールに編曲した4曲（tools/orgel_pd.py）、それに「順番に」から選べる。
   この SONGS を増やせば、ほかの三つのサイトにも、そのまま増える（mp3 は dokusho/ に置く）。 */
const SONGS = {
  tooi:   {src: '../dokusho/orgel2.mp3?v=1', title: '遠い日の図書館', note: '映画音楽のような、なつかしくて切ない曲'},
  shiori: {src: '../dokusho/orgel.mp3?v=1',  title: '栞のワルツ',     note: '3拍子の、やさしいワルツ'},
  canon:  {src: '../dokusho/orgel3.mp3?v=1', title: 'カノン',         note: 'パッヘルベルの名曲を、オルゴールで'},
  elise:  {src: '../dokusho/orgel4.mp3?v=1', title: 'エリーゼのために', note: 'ベートーヴェンの、小さなピアノ曲'},
  green:  {src: '../dokusho/orgel5.mp3?v=1', title: 'グリーンスリーブス', note: 'イギリスの、古い民謡'},
  joy:    {src: '../dokusho/orgel6.mp3?v=1', title: '歓喜の歌',       note: 'ベートーヴェンの「第九」から'},
};
const BGM = $('bgm');
let bgmFade = 0, bgmWait = false, bgmAlt = 'tooi';
if (!VIEW.song || (VIEW.song !== 'alt' && !SONGS[VIEW.song])) VIEW.song = 'tooi';
const SONG_KEYS = Object.keys(SONGS);
const otherSong = k => SONG_KEYS[(SONG_KEYS.indexOf(k) + 1) % SONG_KEYS.length];   // 次の曲
const bgmKey = () => VIEW.song === 'alt' ? bgmAlt : VIEW.song;
function bgmFadeTo(v, done) {
  clearInterval(bgmFade);
  let n = 0;
  bgmFade = setInterval(() => {
    const before = BGM.volume, d = v - before, s = Math.sign(d) * Math.min(Math.abs(d), .06);
    try { BGM.volume = Math.max(0, Math.min(1, before + s)); } catch (e) {}
    /* iPhone などでは、ページから音量を変えられない（いつも 1 のまま）。そのときや、時間がかかりすぎたときは、待たずに先へ進む */
    if (Math.abs(v - BGM.volume) < .01 || (s && BGM.volume === before) || ++n > 30) { clearInterval(bgmFade); if (done) done(); }
  }, 60);
}
/* 選んでいる曲を、オーディオに入れる（入れかえたときは true） */
function bgmLoad() {
  const k = bgmKey();
  BGM.loop = VIEW.song !== 'alt';
  if (BGM.dataset.k === k) return false;
  BGM.dataset.k = k; BGM.src = SONGS[k].src;
  if ('mediaSession' in navigator && window.MediaMetadata) {
    try { navigator.mediaSession.metadata = new MediaMetadata({title: SONGS[k].title, artist: '古代図書館', album: '書斎のオルゴール'}); } catch (e) {}
  }
  bgmUI();
  return true;
}
function bgmPlay() {
  if (!VIEW.bgm || !BGM) return;
  bgmLoad();
  if (!BGM.paused) return bgmFadeTo(.8);
  try { BGM.volume = 0; } catch (e) {}
  const p = BGM.play();
  if (p && p.then) p.then(() => bgmFadeTo(.8), bgmTap); else bgmFadeTo(.8);
}
/* 音は、画面にふれたあとでないと鳴らせない（ブラウザの決まり）。次にふれたときに始める */
function bgmTap() {
  if (bgmWait) return; bgmWait = true;
  const go = () => { bgmWait = false; ['pointerdown', 'keydown'].forEach(t => document.removeEventListener(t, go, true)); bgmPlay(); };
  ['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, go, true));
}
function bgmStop() { if (BGM && !BGM.paused) bgmFadeTo(0, () => BGM.pause()); }
/* 曲を変えたとき：その場で、次の曲へ */
function bgmSwitch() {
  /* 押したその場で切り替える（スマホでは、押した瞬間でないと、次の曲を鳴らせないことがあるため） */
  if (BGM.dataset.k !== bgmKey()) { clearInterval(bgmFade); BGM.pause(); }
  bgmLoad(); bgmPlay();
}
function bgmUI() {
  const b = $('bgmBtn'); if (!b) return;
  b.setAttribute('aria-pressed', VIEW.bgm ? 'true' : 'false');
  $('bgmTx').textContent = VIEW.bgm ? SONGS[bgmKey()].title : 'オルゴール　オフ';
  $('bgmSw').hidden = !VIEW.bgm;
}
function setBgm(on) {
  VIEW.bgm = on; saveView(); bgmUI();
  if (on) bgmPlay(); else bgmStop();
  if ($('settings').innerHTML) renderSettings();
}
function setSong(k) {
  if (k === 'alt') bgmAlt = VIEW.song === 'alt' ? bgmAlt : (SONGS[VIEW.song] ? VIEW.song : 'tooi');
  VIEW.song = k;
  if (!VIEW.bgm) VIEW.bgm = true;   // 曲を押したら、その曲が流れる（音楽が「なし」のときも、「あり」にする）
  saveView(); bgmSwitch(); bgmUI();
  if ($('settings').innerHTML) renderSettings();
}
if (BGM) {
  $('bgmBtn').onclick = e => { e.stopPropagation(); setBgm(!VIEW.bgm); toast(VIEW.bgm ? `♪ ${SONGS[bgmKey()].title}（音量は、端末の音量ボタンで）` : 'オルゴールを止めました'); };
  /* 本棚の「曲を変える」：次の曲へ（順番にのときも、次の曲へ） */
  $('bgmSw').onclick = e => {
    e.stopPropagation();
    if (VIEW.song === 'alt') { bgmAlt = otherSong(bgmAlt); bgmSwitch(); bgmUI(); } else setSong(otherSong(VIEW.song));
    toast(`♪ ${SONGS[bgmKey()].title}`);
  };
  BGM.addEventListener('ended', () => { if (VIEW.song === 'alt') { bgmAlt = otherSong(bgmAlt); bgmPlay(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!BGM.paused) BGM.pause(); } else bgmPlay(); });
  bgmLoad(); bgmUI();
  if (VIEW.bgm) bgmPlay();
}

const BOOK = t => BOOKS.find(b => b[0] === t);
/* 作品の種類：books.js の [2]。バッジの色は 本＝青・映画＝赤・そのほか＝金 */
const KIND = {'本': ['本', 'j'], '小説': ['小', 'j'], '古典': ['古', 'j'], '映画': ['映', 'h'], '記録映画': ['記', 'h'], '漫画': ['漫', 'both'], '詩集': ['詩', 'both']};
const kindOf = b => KIND[b[2]] ? b[2] : '本';
const badge = (b, long) => { const k = kindOf(b); return `<span class="bd bd-${KIND[k][1]}">${long ? k : KIND[k][0]}</span>`; };
const isFilm = b => /映画/.test(b[2]);
const seen = b => isFilm(b) ? '観た' : '読んだ';
const fmtLists = l => `No.${l}`;
const liveMap = () => Object.fromEntries(EPS.map(e => [e.title, e.id]));
const EPT = t => EPS.find(e => e.title === t);
const recT = t => { const e = EPT(t); return (e && REC[e.id]) || {}; };
const appDone = t => !!recT(t).date;      // アプリで読了（栞を挟んだ）
const paperRead = t => !!recT(t).paper;   // 紙の本で読んだ
function toggleOwn(t) { if (OWN[t]) delete OWN[t]; else OWN[t] = 1; saveOwn(); return !!OWN[t]; }
const ownLabel = on => on ? '✓　持っている' : '□　この作品を持っている';
/* 読了のハンコ：アプリで読了だけ＝青、アプリと本の両方＝赤、本で読んだだけ＝緑。表紙に押し、本棚の背表紙は同じ色で縁どる */
const STAMP = {app: ['#2456b8', 'アプリ', 'アプリで読了'], both: ['#c62a1f', 'アプリ・実物', 'アプリと実物の両方で読了'], paper: ['#23804a', '実物', '実物で読んだ・観た']};
const stampOf = t => appDone(t) ? (paperRead(t) ? 'both' : 'app') : paperRead(t) ? 'paper' : '';
const p2 = n => String(n).padStart(2, '0');
function stampDate(t) {
  const r = recT(t);
  if (r.paper) { const m = /^\d\d(\d\d)-(\d\d)-(\d\d)$/.exec(r.paper); if (m) return `${m[1]}.${m[2]}.${m[3]}`; }
  return r.date ? `${String(r.date[0]).slice(2)}.${p2(r.date[1])}.${p2(r.date[2])}` : '';
}
function stampSVG(t) {
  const k = stampOf(t); if (!k) return '';
  const [c, lab, alt] = STAMP[k], small = [...lab].length > 3;
  return `<svg class="stamp st-${k}" viewBox="0 0 100 100" role="img" aria-label="${alt}"><circle cx="50" cy="50" r="47" fill="#fffaf0" fill-opacity=".72"/>`
    + `<g filter="url(#inkf)"><g fill="none" stroke="${c}"><circle cx="50" cy="50" r="44" stroke-width="5"/><circle cx="50" cy="50" r="37.5" stroke-width="1.6"/><path d="M13 37.5H87M13 62.5H87" stroke-width="2"/></g>`
    + `<g fill="${c}" text-anchor="middle" font-weight="900" style="font-family:var(--mincho)"><text x="50" y="32" font-size="22" letter-spacing="1">読了</text><text x="50" y="55.5" font-size="13.5" style="font-family:var(--gothic)">${stampDate(t)}</text><text x="50" y="80" font-size="${small ? 10.5 : 14}">${lab}</text></g></g></svg>`;
}
const stampMini = t => { const k = stampOf(t); return k ? `<i class="smini st-${k}">${STAMP[k][2]}</i>` : ''; };
/* しおり：持っている本は外枠だけ、本で読んだ本は塗りつぶし */
const bmState = t => paperRead(t) ? 'read' : OWN[t] ? 'own' : '';
const ribbon = st => st ? `<svg class="rb ${st}" viewBox="0 0 12 22" aria-label="${st === 'read' ? '読んだ・観た' : '持っている'}"><path d="M1.5 1H10.5V20L6 15.5L1.5 20Z"/></svg>` : '';
/* 本棚でだけ、古い本ほど使い古した感じを出す（書かれた年で5段階） */
/* 本の素材：1950年以降は紙の本、1900年代前半は布張り、それより古い本は革装（背に「バンド」と金箔の題） */
const matOf = b => { if (b && /映画/.test(b[2])) return 'film'; const y = b ? b[4] : 2000; return y >= 1950 ? 'pb' : y >= 1900 ? 'cl' : 'lt'; };
const hashN = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 1000003; return h; };
const hexes = ep => (ep && ep.cover[0].match(/#[0-9a-fA-F]{6}/g)) || ['#3a3f55'];
const lum = hex => { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (r * 299 + g * 587 + b * 114) / 255000; };
/* 文字と地のコントラスト（WCAG の比）。読みにくい組みあわせなら、生成りか濃い茶のうち、くっきり見えるほうに替える */
const wLum = hex => { const n = parseInt(String(hex).slice(1, 7), 16), f = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return .2126 * f(n >> 16) + .7152 * f((n >> 8) & 255) + .0722 * f(n & 255); };
const cRatio = (a, b) => { const x = wLum(a), y = wLum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const shade = (hex, k = .42) => '#' + [16, 8, 0].map(s => Math.round(((parseInt(String(hex).slice(1, 7), 16) >> s) & 255) * k).toString(16).padStart(2, '0')).join('');
const readable = (tc, bg) => !/^#[0-9a-fA-F]{6}/.test(tc) || cRatio(tc, bg) >= 4.5 ? tc : cRatio('#fbf6ea', bg) >= cRatio('#1e1408', bg) ? '#fbf6ea' : '#1e1408';
/* 背表紙の色・文字色・高さ・厚み */
function spineVars(b, e) {
  const m = matOf(b), hx = hexes(e), c = hx[1] || hx[0], h = hashN(b[0]);
  const light = lum(c) > .58;
  const lbl = ['#5a1a14', '#1e1a16', '#2a3a24', '#3a1a2a'][h % 4];
  const tc0 = m === 'pb' || m === 'film' ? (e ? e.cover[1] : '#fff') : light ? '#3a2412' : '#e9c869';
  const fk = m === 'film' ? (b[4] < 1990 ? 'vhs' : b[4] >= 2006 ? 'bd' : 'dvd') : '';
  let fl = '';
  if (m === 'film') { fl = ['plain', 'panel', 'band', 'black'][(h >> 2) % 4]; if (fk === 'vhs' && fl === 'black') fl = 'band'; }
  else if (m === 'pb') fl = ['plain', 'plain', 'panel', 'band'][(h >> 2) % 4];
  const bg = fl === 'panel' ? '#f2ecdf' : fl === 'band' ? shade(c) : fl === 'black' ? '#1c1c22' : m === 'lt' ? lbl : c;
  const tc = readable(fl === 'panel' ? '#1e1408' : tc0, bg);
  const base = {pb: 154, cl: 162, lt: 168, film: 150}[m] + (h % 13) + (fk === 'vhs' ? 6 : fk === 'bd' ? -14 : 0);
  const thick = .78 + ((LEN_RANK[b[6]] || 4) - 1) * .09 + (h % 7) * .012;
  /* 題名の文字：1列で11px以上にできなければ、2列に分けて大きく見せる */
  const n = [...b[0]].length, avail = base - (m === 'lt' ? 64 : 52) - (fk === 'vhs' || fk === 'bd' ? 10 : 0) - (fl === 'panel' || fl === 'band' ? 14 : 0);
  let r = n, fs = Math.min(14, avail / (n * 1.06)), c2 = null;
  if (fs < 11) { c2 = twoCols(b[0]); r = c2.r; fs = Math.min(12.5, avail / (r * 1.06)); }
  const tk = (c2 ? Math.max(thick, 1.22) : thick) * (fk === 'vhs' ? 1.25 : fk === 'bd' ? .92 : 1);
  return {m, c2, cls: (fk ? ' f-' + fk : '') + (fl ? ' fl-' + fl : ''), style: `--c:${c};--c3:${shade(c)};--tc:${tc};--lbl:${lbl};--fs:${fs.toFixed(1)}px;--r:${r};height:${base}px;flex-grow:${tk.toFixed(3)}`};
}
const wearOf = b => { const y = b ? b[4] : 2000; return y >= 1950 ? 0 : y >= 1900 ? 1 : y >= 1800 ? 2 : y >= 1600 ? 3 : 4; };

/* 評価：[4]年 [5]年の表示 [6]長さ [7]おすすめ [8]読みやすさ [9]有名度 [10]学び度 [11]読後感(1さわやか〜5ずっしり) [12]よみ */
const MOOD = ['', 'さわやか', 'あたたかい', 'しみじみ', 'ほろ苦い', 'ずっしり'];
const LEN_RANK = {K: 1, S: 1, P: 2, F: 2, D: 2, M: 2, DR: 2, B: 3, E: 3, E2: 3, NF: 3, N: 4, L: 4, G: 4, L2: 5, C: 6, XL: 6};
const stars = n => `<span class="stars" aria-label="5段階中${n}">${'★'.repeat(n)}<span class="off">${'★'.repeat(5 - n)}</span></span>`;
const moodMeter = m => `<span class="mood"><small>明るい</small>${[1, 2, 3, 4, 5].map(i => `<i class="${i === m ? 'on' : ''}"></i>`).join('')}<small>重い</small><b>${MOOD[m]}</b></span>`;
function ratesHTML(b) {
  if (!b || b.length < 12) return '';
  return `<div class="rates">
    <div class="rt"><span>おすすめ度</span>${stars(b[7])}</div>
    <div class="rt"><span>入りやすさ</span>${stars(b[8])}</div>
    <div class="rt"><span>有名度</span>${stars(b[9])}</div>
    <div class="rt"><span>学び度</span>${stars(b[10])}</div>
    <div class="rt"><span>読後感</span>${moodMeter(b[11])}</div>
    <div class="rt"><span>発表された年</span><span>${esc(b[5])}</span></div>
    <div class="rt"><span>長さ</span><span>${esc(BOOK_LEN[b[6]] || '')}</span></div>
  </div>`;
}
const ratesMini = b => b.length < 12 ? '' : `<small class="rmini">おすすめ★${b[7]}・入りやすさ★${b[8]}・有名★${b[9]}・学び★${b[10]}・${MOOD[b[11]]}・${esc(b[5].replace(/（.*$/, ''))}・${esc((BOOK_LEN[b[6]] || '').split('・')[0])}</small>`;
const yomi = b => b[12] || b[0];
const SORTS = [
  ['aiu', 'あいうえお順', (a, b) => yomi(a).localeCompare(yomi(b), 'ja')],
  ['no', '棚の順', null],
  ['like', '好きな順', (a, b) => likeOf(b[0]) - likeOf(a[0])],
  ['rec', 'おすすめ順', (a, b) => b[7] - a[7]],
  ['easy', '入りやすい順', (a, b) => b[8] - a[8]],
  ['fame', '有名な順', (a, b) => b[9] - a[9]],
  ['learn', '学び度の高い順', (a, b) => b[10] - a[10]],
  ['light', '読後感が明るい順', (a, b) => a[11] - b[11]],
  ['heavy', '読後感が重い順', (a, b) => b[11] - a[11]],
  ['new', '新しい順', (a, b) => b[4] - a[4]],
  ['old', '古い順', (a, b) => a[4] - b[4]],
  ['short', '短い順', (a, b) => (LEN_RANK[a[6]] || 9) - (LEN_RANK[b[6]] || 9)],
];
/* あいうえお順のときは「あ行・か行…」、番号順のときは「日本・海外」に分けて並べる */
const GYO = ['あいうえおゔぁぃぅぇぉ', 'かきくけこがぎぐげご', 'さしすせそざじずぜぞ', 'たちつてとだぢづでどっ', 'なにぬねの', 'はひふへほばびぶべぼぱぴぷぺぽ', 'まみむめも', 'やゆよゃゅょ', 'らりるれろ', 'わをん'];
const gyoOf = b => { const c = yomi(b)[0], k = GYO.findIndex(g => g.includes(c)); return k < 0 ? 'その他' : GYO[k][0] + '行'; };
function groupsOf(list) {
  const themeOf = b => { let t = null; (window.THEMES || []).forEach(x => { if (+b[3] >= x[0]) t = x[1]; }); return t; };
  /* 古代図書館の分け方：「オリジナル」タブだけ、もとの三つのサイトの棚（THEMES）。ほかのタブは、図書館の書庫（CATS）ごと */
  const catIx = b => { const i = (window.CAT || {})[b[0]]; return i == null ? 99 : i; };
  const catOf = b => (window.CATS || [])[catIx(b)] || 'そのほか';
  const byCat = VIEW.sort === 'no' && VIEW.filter !== 'orig' && window.CATS;
  const key = VIEW.sort === 'aiu' ? gyoOf : VIEW.sort === 'no' ? (byCat ? catOf : themeOf) : null;
  if (!key) return [[null, list]];
  if (byCat) list = list.slice().sort((a, b) => catIx(a) - catIx(b));   // 書庫の順に（書庫の中は、もとの順のまま）
  const g = new Map();
  list.forEach(b => { const k = key(b); if (!g.has(k)) g.set(k, []); g.get(k).push(b); });
  return [...g.entries()];
}
const hira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
const matchQ = (b, q) => { if (!q) return true; const n = x => hira(String(x || '')).replace(/[\s・　]/g, '').toLowerCase(); const k = n(q); return n(b[0]).includes(k) || n(b[1]).includes(k) || n(yomi(b)).includes(k); };

/* ---------- 表紙：絵、または、自分の本の写真 ---------- */
const PH = {};   // 書名 → 写真のURL（IndexedDB にしまった写真）
let CPREF = {};  // 書名 → 'art'（絵）／'photo'（写真）
try { CPREF = JSON.parse(localStorage.getItem('kodai_cover') || '{}') || {}; } catch (e) {}
const saveCpref = () => { try { localStorage.setItem('kodai_cover', JSON.stringify(CPREF)); } catch (e) {} };
const usePhoto = t => !!(OWN[t] && PH[t] && CPREF[t] !== 'art');
function idb() {
  return new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error('no idb'));
    const r = indexedDB.open('kodai', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function phLoadAll() {
  try {
    const db = await idb();
    await new Promise(res => {
      const c = db.transaction('photos').objectStore('photos').openCursor();
      c.onsuccess = () => { const cur = c.result; if (!cur) return res(); PH[cur.key] = URL.createObjectURL(cur.value); cur.continue(); };
      c.onerror = () => res();
    });
  } catch (e) {}
}
async function phPut(t, blob) {
  const db = await idb();
  await new Promise((res, rej) => { const tx = db.transaction('photos', 'readwrite'); tx.objectStore('photos').put(blob, t); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
  if (PH[t]) URL.revokeObjectURL(PH[t]);
  PH[t] = URL.createObjectURL(blob);
}
async function phDel(t) {
  const db = await idb();
  await new Promise(res => { const tx = db.transaction('photos', 'readwrite'); tx.objectStore('photos').delete(t); tx.oncomplete = res; tx.onerror = res; });
  if (PH[t]) URL.revokeObjectURL(PH[t]);
  delete PH[t];
}
/* 写真を、表紙の形（たて2：よこ3）に切りぬいて小さくする */
function toCoverBlob(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const W = 480, H = 720, c = document.createElement('canvas'); c.width = W; c.height = H;
      const s = Math.max(W / img.naturalWidth, H / img.naturalHeight), w = img.naturalWidth * s, h = img.naturalHeight * s;
      c.getContext('2d').drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
      URL.revokeObjectURL(url);
      c.toBlob(b => b ? res(b) : rej(new Error('blob')), 'image/jpeg', .85);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('img')); };
    img.src = url;
  });
}
function pickPhoto(t, done) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = async () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    try { await phPut(t, await toCoverBlob(f)); CPREF[t] = 'photo'; saveCpref(); toast('表紙を、あなたの本の写真にしました'); }
    catch (e) { toast('写真を読みこめませんでした'); }
    if (done) done();
  };
  inp.click();
}

/* 長い題を2列に分けるときは、「の」「・」などの切れ目で、なるべく半分ずつに分ける */
const BRK = 'のにとをはがへ・　 ）」';
function split2(t) {
  const ch = [...t], n = ch.length, mid = Math.ceil(n / 2);
  let best = mid, score = 1e9;
  const kata = c => /[ァ-ヴー]/.test(c), kanji = c => /[一-龥]/.test(c), latin = c => /[A-Za-z]/.test(c);
  for (let i = 2; i <= n - 2; i++) {
    const x = ch[i - 1], y = ch[i];
    const sc = Math.max(i, n - i) + (BRK.includes(x) ? 0 : 1.6) + (/[ー・、）」ァィゥェォャュョッ]/.test(y) ? 3 : 0)
      + (kata(x) && kata(y) ? 5 : 0) + (kanji(x) && kanji(y) ? 1.2 : 0) + (latin(x) && latin(y) ? 8 : 0) + (y === '（' ? -1 : 0);   // 英語の単語の途中では分けない
    if (sc < score) { score = sc; best = i; }
  }
  return [ch.slice(0, best).join('').trim(), ch.slice(best).join('').trim()];
}
const twoCols = t => { const [a, b] = split2(t); return {html: `${esc(a)}<br>${esc(b)}`, r: Math.max([...a].length, [...b].length)}; };
/* 表紙の題簽：長い題は2列に分けて、読みやすい大きさにする */
function titleSlip(t) {
  const n = [...t].length;
  if (n <= 8) return `<span class="ct${n <= 6 ? '' : ' m'}" style="--r:${n}">${esc(t)}</span>`;
  const c = twoCols(t);
  return `<span class="ct l" style="--r:${c.r}">${c.html}</span>`;
}
function coverHTML(ep, tag, onShelf) {
  const bk = BOOK(ep.title), t = ep.title;
  const photo = usePhoto(t), w = onShelf && !photo ? wearOf(bk) : 0;
  const st = stampOf(t);
  return `<${tag} class="cover m-${matOf(bk)}${photo ? ' photo' : ''}${st ? ' st-' + st : ''}${w ? ' w' + w : ''}" data-ep="${ep.id}" style="background:${ep.cover[0]};color:${ep.cover[1]}">
    ${photo ? `<img class="ph" src="${PH[t]}" alt="">` : (window.coverArt ? coverArt(ep) : '')}
    <span class="tex"></span>
    ${w ? '<span class="wear"></span>' : ''}
    ${photo ? '' : titleSlip(t)}
    ${ribbon(bmState(t))}
    ${stampSVG(t)}
    <span class="cfoot"><span class="ca">${photo ? '' : esc(ep.author)}</span>${bk ? badge(bk) : ''}</span></${tag}>`;
}

/* ---------- マスターのおすすめ：次の一作（入りやすい順）と、今夜の一作（日がわり） ---------- */
let NEXTI = 0;
function nextList() {
  const L = BOOKS.filter(b => !appDone(b[0]) && EPT(b[0]));
  const score = b => [(LEN_RANK[b[6]] || 9), -b[8], -b[7]];
  return L.map((b, i) => [b, i]).sort((x, y) => { const a = score(x[0]), c = score(y[0]); for (let k = 0; k < 3; k++) if (a[k] !== c[k]) return a[k] - c[k]; return x[1] - y[1]; }).map(x => x[0]);
}
function todayPick() {
  const L = BOOKS.filter(b => !appDone(b[0]) && EPT(b[0]));
  const pool = L.length ? L : BOOKS.filter(b => EPT(b[0]));
  const d = todayISO().replace(/-/g, ''); let h = 0;
  for (const c of d) h = (h * 31 + c.charCodeAt(0)) % 100003;
  return pool[h % pool.length];
}
function picksHTML() {
  const nl = nextList(); if (NEXTI >= nl.length) NEXTI = 0;
  const nx = nl[NEXTI], td = todayPick();
  const one = (b, label, why, id) => b ? `<div class="pick" data-t="${esc(b[0])}" id="${id}">
      ${coverHTML(EPT(b[0]), 'div')}<div class="pi"><small>${label}</small><b>${esc(b[0])}</b><span>${why}</span></div></div>` : '';
  const len = b => (BOOK_LEN[b[6]] || '').split('・')[0];
  return `<div class="picks">
      ${one(nx, '次の一作', nx ? `${esc(len(nx))}・入りやすさ★${nx[8]}<br><button type="button" class="more" id="pkMore">ほかの作品</button>` : '', 'pkNext')}
      ${one(td, '今夜の一作', '日がわりで、マスターが選んだ一作', 'pkToday')}
    </div>
    <button class="btn shbtn" id="toCho">栞帳を開く<small>（${doneCount()}枚）</small></button>`;
}
function wirePicks() {
  document.querySelectorAll('#picksBox .pick').forEach(p => p.onclick = e => {
    if (e.target.closest('#pkMore')) { NEXTI++; $('picksBox').innerHTML = picksHTML(); wirePicks(); return; }
    openBook(EPT(p.dataset.t));
  });
  $('toCho').onclick = openCho;
}

function openShelf() {
  show('shelf');
  const done = doneCount();
  $('cnt').textContent = done;
  $('papc').textContent = BOOKS.filter(b => paperRead(b[0])).length;
  let msg;
  const all = EPS.length >= BOOKS.length;
  if (done >= EPS.length) msg = '……すべての作品に、栞が挟まりました。<br>ここからは、栞を挟んだ作品を、<b>今度は実物で</b>読んで、観てください。同じ作品が、きっと違う顔を見せます。';
  else if (done) {
    const nm = nextMilestone();
    msg = 'おかえりなさい。挟んだ栞は、<b>栞帳</b>で、いつでも読み返せます。' + (nm ? `<br>次の節目（${nm}作）まで、あと<b>${nm - done}作</b>です。` : '');
    const last = localStorage.getItem('kodai_bk');
    if (done >= 5 && (!last || Date.now() - new Date(last).getTime() > 30 * 864e5)) msg += '<br>そうそう、<b>記録のバックアップ</b>も、ときどき取っておいてください（一番下の「記録と設定」から）。';
  } else msg = 'ようこそ、古代図書館へ。<br>ここには、<b>270の物語</b>が眠っています。中高生のころに出会いたい名作は、フクロウの<b>ミネル先生</b>の棚に。人生の午後に味わいたい作品と、川村さんへの贈り物は、書斎の<b>マスター</b>の棚に。<b>読まなくても、観なくてもいい。中に入って、主人公になってみてください。</b>迷ったら、下の「次の一作」からどうぞ。';
  $('shelfMsg').innerHTML = OWL + `<p>${msg}</p>`;
  $('picksBox').innerHTML = picksHTML(); wirePicks();
  $('rackNote').innerHTML = '270の物語を、十の書庫に分けて並べました。「オリジナル」を選ぶと、もとの三つのサイトの棚のまま並びます。古い時代の作品ほど、使いこまれた姿で並んでいます。映画は、ケースの姿で。<br>背表紙をタップすると、その作品のページが開きます。「持っている」「読んだ・観た」の記録や、表紙の写真の設定も、そこでできます。';
  renderSettings();
  renderRacks();
  renderHomeTip();
}

const MODES = [['rack', '背表紙'], ['cover', '表紙'], ['list', 'リスト'], ['mine', 'わたしの本']];
function setMode(m, dir) {
  if (m === VIEW.mode) return;
  const i = MODES.findIndex(x => x[0] === VIEW.mode), j = MODES.findIndex(x => x[0] === m);
  VIEW.mode = m; saveView(); renderRacks();
  const el = $('racks'); el.classList.remove('sw-l', 'sw-r'); void el.offsetWidth;
  el.classList.add((dir || (j > i ? 'l' : 'r')) === 'l' ? 'sw-l' : 'sw-r');
}
// 本棚の上を左右にスワイプすると、背表紙・表紙・リストを切り替える
(() => {
  let x0 = 0, y0 = 0, t0 = 0, on = false;
  const el = $('racks');
  el.addEventListener('animationend', () => el.classList.remove('sw-l', 'sw-r'));
  el.addEventListener('touchstart', e => { if (e.touches.length !== 1) { on = false; return; } on = true; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); }, {passive: true});
  el.addEventListener('touchend', e => {
    if (!on) return; on = false;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.8 || Date.now() - t0 > 800) return;
    const i = MODES.findIndex(x => x[0] === VIEW.mode), j = i + (dx < 0 ? 1 : -1);
    if (j < 0 || j >= MODES.length) return;
    setMode(MODES[j][0], dx < 0 ? 'l' : 'r');
  }, {passive: true});
})();

function renderRacks() {
  const live = liveMap();
  $('ownc').textContent = BOOKS.filter(b => OWN[b[0]]).length;
  const FILTERS = [
    ['all', 'すべて', () => true],
    ['orig', 'オリジナル', () => true],   // もとの三つのサイトの棚のまま
    ['book', '本', b => /本|小説|古典/.test(b[2])],
    ['film', '映画', b => /映画/.test(b[2])],
    ['other', '漫画・詩', b => /漫画|詩集/.test(b[2])],
    ['done', 'アプリで読了', b => appDone(b[0])],
    ['own', '持っている', b => OWN[b[0]]],
    ['notown', '持っていない', b => !OWN[b[0]]],
    ['paper', '読んだ・観た', b => paperRead(b[0])],
  ];
  if (!FILTERS.some(f => f[0] === VIEW.filter)) VIEW.filter = 'all';
  if (!MODES.some(m => m[0] === VIEW.mode)) VIEW.mode = 'rack';
  $('tabs').innerHTML = MODES.map(([k, t]) => `<button data-v="${k}" class="${VIEW.mode === k ? 'on' : ''}">${t}</button>`).join('');
  $('chips').innerHTML = FILTERS.map(([k, t, f]) => `<button data-f="${k}" class="${VIEW.filter === k ? 'on' : ''}">${t} ${BOOKS.filter(f).length}</button>`).join('');
  $('tabs').querySelectorAll('button').forEach(b => b.onclick = () => setMode(b.dataset.v));
  $('chips').querySelectorAll('button').forEach(b => b.onclick = () => { VIEW.filter = b.dataset.f; saveView(); renderRacks(); });
  if (!SORTS.some(x => x[0] === VIEW.sort)) VIEW.sort = 'aiu';
  $('sort').innerHTML = SORTS.map(([k, t]) => `<option value="${k}"${VIEW.sort === k ? ' selected' : ''}>${t}</option>`).join('');
  $('sort').onchange = () => { VIEW.sort = $('sort').value; saveView(); renderRacks(); };
  const mine = VIEW.mode === 'mine';
  const list = BOOKS.filter(FILTERS.find(f => f[0] === VIEW.filter)[2]).filter(b => matchQ(b, QUERY)).filter(b => !mine || OWN[b[0]]);
  const cmp = SORTS.find(x => x[0] === VIEW.sort)[2];
  if (cmp) list.sort(cmp);   // 同じ評価のときは、もとの番号順のまま
  if (!list.length) {
    $('racks').innerHTML = `<p class="small" style="opacity:.6;text-align:center;padding:20px 0">${QUERY ? 'その言葉にあてはまる作品は、見つかりませんでした。' : mine ? '「持っている」にした作品が、ここに並びます。<br>作品のページの「わたしの記録」で、持っている作品にチェックしてください。' : 'あてはまる本は、まだありません。'}</p>`;
    return;
  }
  const head = (g, l) => g ? `<h3>${esc(g)}<small>（${l.length}作）</small></h3>` : '';
  const groups = groupsOf(list);
  if (VIEW.mode === 'cover' || mine) {
    const nph = list.filter(b => PH[b[0]]).length;
    $('racks').innerHTML = (mine ? `<p class="mineh">わたしの本　${list.length}冊<small>（写真の表紙 ${nph}冊）</small>${list.length > nph ? '<br><span>表紙をタップして、本のページから、自分の本の写真を撮れます。</span>' : ''}</p>` : '')
      + groups.map(([g, l]) => head(g, l) + `<div class="feat">${l.map(b => live[b[0]] ? coverHTML(EPS.find(e => e.id === live[b[0]]), 'button', true) : '').join('')}</div>`).join('');
    $('racks').querySelectorAll('.cover').forEach(b => b.onclick = () => openBook(EPS.find(e => e.id === b.dataset.ep)));
  } else if (VIEW.mode === 'rack') {
    const spine = b => {
      const e = EPT(b[0]), w = wearOf(b), v = spineVars(b, e);
      const st = stampOf(b[0]);
      return `<button class="spine m-${v.m}${v.cls || ''}${v.c2 ? ' c2' : ''}${st ? ' st-' + st : ''}${w ? ' w' + w : ''}" data-t="${esc(b[0])}" title="${esc(b[0])}／${esc(b[1] || '')}" style="${v.style}"><span class="tex"></span>${w ? '<span class="wear"></span>' : ''}${ribbon(bmState(b[0]))}<span class="st">${v.c2 ? v.c2.html : esc(b[0])}</span>${badge(b)}</button>`;
    };
    const rows = l => { const out = []; for (let k = 0; k < l.length; k += 10) out.push(l.slice(k, k + 10)); return out; };
    $('racks').innerHTML = groups.map(([g, l]) => head(g, l) + rows(l).map(r => `<div class="shelfrow">${r.map(spine).join('')}${r.length < 10 ? '<span class="bookend"></span>' : ''}</div>`).join('')).join('');
    // 背表紙をタップしても、表紙と同じく本のページを開く（物語がまだない本だけ、小さなカードを出す）
    $('racks').querySelectorAll('.spine').forEach(s => s.onclick = () => { const e = EPT(s.dataset.t); if (e) openBook(e); else openSheet(s.dataset.t); });
  } else {
    // 左の□は「持っている」の印。何の印か分かるように、□の下に小さく書き、リストの上にも一行で案内する
    $('racks').innerHTML = '<p class="lhint">左の□をタップすると、「持っている」の印がつきます（もう一度タップで外れます）。</p>' + groups.map(([g, l]) => head(g, l) + `<div class="llist">${l.map(b => `
      <div class="lrow${OWN[b[0]] ? ' own' : ''}" data-t="${esc(b[0])}" role="button" aria-pressed="${OWN[b[0]] ? 'true' : 'false'}">
        <span class="ckw"><span class="ck">${OWN[b[0]] ? '✓' : ''}</span><small>持って<br>いる</small></span>
        <span class="lt"><b>${esc(b[0])}${stampMini(b[0])}${likeOf(b[0]) ? `<i class="lkm">${'♥'.repeat(likeOf(b[0]))}</i>` : ''}</b><small>${esc(b[1] || '―')}　${esc(fmtLists(b[3]))}</small>${ratesMini(b)}</span>
        ${badge(b)}${live[b[0]] ? `<button class="go" data-ep="${live[b[0]]}">ひらく</button>` : ''}
      </div>`).join('')}</div>`).join('');
    $('racks').querySelectorAll('.lrow').forEach(r => r.onclick = e => {
      if (e.target.closest('.go')) { openBook(EPS.find(x => x.id === e.target.closest('.go').dataset.ep)); return; }
      const on = toggleOwn(r.dataset.t);
      r.classList.toggle('own', on); r.setAttribute('aria-pressed', on);
      r.querySelector('.ck').textContent = on ? '✓' : '';
      $('ownc').textContent = BOOKS.filter(b => OWN[b[0]]).length;
    });
  }
}

/* 本で読んだ日の記録（本のページと、背表紙のカードで使う） */
function paperHTML(id) {
  const v = (REC[id] && REC[id].paper) || '';
  return `<div class="paper"><span class="pl">📖 実物で読んだ・観た日</span>
    <input type="date" value="${v}" max="${todayISO()}" aria-label="実物で読んだ・観た日">
    <button type="button" class="pt">${v ? '消す' : '今日'}</button></div>`;
}
function wirePaper(root, id, onChange) {
  const box = root.querySelector('.paper'); if (!box) return;
  const inp = box.querySelector('input'), bt = box.querySelector('.pt');
  const set = v => { const r = rec(id); if (v) r.paper = v; else delete r.paper; save(); inp.value = v || ''; bt.textContent = v ? '消す' : '今日'; if (onChange) onChange(); };
  inp.onchange = () => set(inp.value);
  bt.onclick = () => set(inp.value ? '' : todayISO());
}

/* 背表紙をタップしたときの小さなカード */
function openSheet(title) {
  const b = BOOK(title), id = liveMap()[title], ep = EPT(title);
  const draw = () => {
    $('sheet').innerHTML = `
      <div class="shtop">${ep ? coverHTML(ep, 'div') : ''}<div>
        <span class="small mute">${esc(b[2])}</span>
        <h3>${esc(b[0])}</h3>
        <p>${esc(b[1] || '作者不詳')}</p>
        <p>${badge(b, true)} ${stampMini(title)}</p>
        <p class="small">${esc(fmtLists(b[3]))}</p></div></div>
      ${ratesHTML(b)}
      <button class="btn owntg${OWN[title] ? ' on' : ''}" id="shOwn">${ownLabel(OWN[title])}</button>
      ${id ? paperHTML(id) : ''}
      ${OWN[title] ? `<button class="btn" id="shPh" style="text-align:center">📷　${PH[title] ? '表紙の写真を撮りなおす' : '表紙を、自分の持っている本・ディスクの写真にする'}</button>` : ''}
      ${id ? '<button class="btn primary" id="shGo">この作品の扉を開く</button>' : '<p class="small mute">この作品の物語は、まだ準備中です。</p>'}
      <button class="btn ghost" id="shClose">とじる</button>`;
    $('shOwn').onclick = () => { toggleOwn(title); draw(); };
    if (id) wirePaper($('sheet'), id, draw);
    if ($('shPh')) $('shPh').onclick = () => pickPhoto(title, draw);
    $('shClose').onclick = closeSheet;
    if (id) $('shGo').onclick = () => { closeSheet(); openBook(EPS.find(e => e.id === id)); };
  };
  draw();
  $('sheetOv').classList.add('on');
}
function closeSheet() { $('sheetOv').classList.remove('on'); if ($('shelf').classList.contains('on')) openShelfKeep(); }
/* 本棚の表示を、スクロール位置を保ったまま描きなおす */
function openShelfKeep() { const y = window.scrollY; openShelf(); window.scrollTo(0, y); }

/* 本のページの「表紙」：絵か、自分の本の写真か */
function covSelHTML(ep) {
  const t = ep.title;
  if (!OWN[t]) return `<p class="small mute" style="margin:0">この本を「持っている」にすると、表紙を、あなたの本の写真にできます。</p>`;
  const ph = !!PH[t], cur = usePhoto(t) ? 'photo' : 'art';
  return `<div class="seg"><button data-c="art" class="${cur === 'art' ? 'on' : ''}">絵の表紙</button><button data-c="photo" class="${cur === 'photo' ? 'on' : ''}"${ph ? '' : ' disabled'}>写真の表紙</button></div>
    <button class="btn" id="phTake" style="text-align:center">📷　${ph ? '写真を撮りなおす・選びなおす' : '自分の本の写真を撮る・選ぶ'}</button>
    ${ph ? '<button class="btn ghost" id="phDel">写真を消す</button>' : ''}
    <p class="small mute" style="margin:0">写真は、この端末の中だけにしまわれます（「記録と設定」で書き出せます）。</p>`;
}
function wireCovSel(ep) {
  const t = ep.title, box = $('covsel'); if (!box) return;
  const redraw = () => { box.innerHTML = covSelHTML(ep); $('bkCover').innerHTML = coverHTML(ep, 'div'); wireCovSel(ep); };
  box.querySelectorAll('.seg button').forEach(b => b.onclick = () => { CPREF[t] = b.dataset.c; saveCpref(); redraw(); });
  if ($('phTake')) $('phTake').onclick = () => pickPhoto(t, redraw);
  if ($('phDel')) $('phDel').onclick = async () => { if (!confirm('この本の表紙の写真を消しますか？')) return; await phDel(t); delete CPREF[t]; saveCpref(); redraw(); };
}

let SHELF_Y = null;   // 本棚から本のページを開いたときの、本棚のスクロール位置
function openBook(ep, justDone) {
  GD = ep.guide || 'マスター';
  SHELF_Y = !justDone && $('shelf').classList.contains('on') ? window.scrollY : null;
  const r = rec(ep.id), d = r.date, bk = BOOK(ep.title), own = !!OWN[ep.title];
  const el = $('book');
  /* たたんでおける欄（見出しをタップすると開く） */
  const covFold = () => fold('fCov', '表紙', '絵か、持っている本・ディスクの写真か', `<div id="covsel" class="covsel">${covSelHTML(ep)}</div>`);
  const fold = (id, title, sub, body, open) => `<details class="fold" id="${id}"${open ? ' open' : ''}><summary>${title}${sub ? `<small>${sub}</small>` : ''}</summary><div class="fb">${body}</div></details>`;
  const recSubOf = () => [OWN[ep.title] ? '持っている' : '', r.paper ? `読んだ・観た ${ymd(r.paper)}` : '', r.like ? '♥'.repeat(r.like) : '', r.memo ? '感想あり' : ''].filter(Boolean).join('・') || '持っている・読んだ／観た日・好き度・感想';
  const recSub = recSubOf();
  const top = `
    <div class="bk-top">
      <div id="bkCover">${coverHTML(ep, 'div')}</div>
      <div class="bk-meta">
        <span>${bk ? badge(bk, true) : ''}</span>
        <span class="small mute">${bk ? esc(fmtLists(bk[3])) : esc(ep.lists)}</span>
        <h2>${esc(ep.title)}</h2>
        <span>${esc(ep.author)}（${esc(ep.year)}）</span>
        <span class="small">${esc(ep.blurb)}</span>
        <span class="small mute">アプリで　約${ep.minutes}分</span>
        ${d ? `<div class="done"><span class="dl">アプリで読了　<b>${d[0]}</b>年<b>${d[1]}</b>月<b>${d[2]}</b>日</span></div>` : ''}
      </div>
    </div>`;
  /* 操作は上に。読了したばかりのときは出さない（下の「本棚へ戻る」だけ）。「持っている」は、背表紙のカードとリストで */
  const acts = justDone ? '' : `
    <div class="bk-act">
      <button class="btn primary" id="bkStart">${d ? 'もう一度、作品の中へ' : 'この作品の扉を開く'}</button>
      ${d ? `<button class="btn" id="bkAsk" style="text-align:center">問いかけに、もう一度答える</button>` : ''}
    </div>`;
  /* この本のめやす：たたまずに、操作のすぐ下に */
  const rates = bk && bk.length >= 12 ? `<div class="sec"><h3>この作品のめやす</h3>${ratesHTML(bk)}</div>` : '';
  const myrec = fold('fRec', 'わたしの記録', recSub, `<div class="myrec">
      <button class="btn owntg${own ? ' on' : ''}" id="bkOwn">${ownLabel(own)}</button>
      ${paperHTML(ep.id)}
      <div class="lk"><span>この作品、好き？</span>${likeHTML(ep.id)}</div>
      <textarea id="bkMemo" rows="4" placeholder="感想を、自由に。">${esc(r.memo || '')}</textarea>
    </div>`, justDone);
  const mine = d ? `
    <div class="sec mine"><h3>あなたの栞${r.n ? `<small>${r.n}枚目</small>` : ''}</h3>${cardHTML(ep, r, true)}
      ${r.resolve.length ? `<p class="small">持って帰りたいもの</p><ul>${r.resolve.map(i => `<li>${fmt(A(ep.resolve.items[i].t))}</li>`).join('')}</ul>` : ''}
      ${r.mirror && r.mirror.length ? `<p class="small">読んだときの自分</p><ul>${r.mirror.map(i => `<li>${fmt(A(ep.mirror.items[i].t))}</li>`).join('')}</ul>` : ''}
    </div>` : '';
  const foldWhy = d ? fold('fWhy', whyName(ep), '四つの話', ep.why.map((w, i) => `<p><b>その${NUM[i]}　${esc(w.h)}</b><br>${fmt(A(w.short))}</p>`).join('')) : '';
  const foldSum = d ? fold('fSum', `3分でわかる『${esc(ep.title)}』`, '結末まで書いてあります', ep.summary.map(p => `<p>${fmt(p)}</p>`).join('')) : '';
  // 「本物を読んでみるなら」：読了したばかりのときは、栞のすぐ下に開いた状態で。ふだんは、たたんだ欄の中に
  const readF = d ? fold('fRead', '本物にふれるなら', '', `<p>${fmt(A(ep.read))}</p>`, justDone) : '';
  const covF = own ? covFold() : '';
  const bottom = justDone ? `<div class="donebar"><button class="btn primary" id="bkBack">本棚へ戻る</button></div>`
    : `<button class="btn bkback" id="bkBack">本棚へ戻る</button>`;
  // 並び：表紙と題 → 操作（扉を開く・問いかけにもう一度）→ めやす → 栞 → たたんだ欄 → わたしの記録 → 本棚へ戻る（一番下）
  // 読了したばかりのときは、栞を先に（操作は出さず、下に「本棚へ戻る」）
  // 読了したばかりのときは、名作のわけと3分でわかるは出さない（いま聞いたばかりなので）
  el.innerHTML = top + acts + (justDone ? mine + readF + rates : rates + mine + foldWhy + foldSum + readF) + covF + myrec + bottom;
  show('book');
  if ($('covsel')) wireCovSel(ep);
  wirePaper(el, ep.id, () => { $('bkCover').innerHTML = coverHTML(ep, 'div'); });
  wireLike(el.querySelector('.myrec'), ep.id);
  $('bkMemo').oninput = () => { rec(ep.id).memo = $('bkMemo').value; save(); };
  if ($('bkStart')) $('bkStart').onclick = () => startEp(ep);
  if ($('bkAsk')) $('bkAsk').onclick = () => startEp(ep, 'resolve');
  $('bkBack').onclick = () => { const y = SHELF_Y; openShelf(); if (y != null) window.scrollTo(0, y); };   // 開いたときの本棚の位置に戻る
  // 「持っている」（わたしの記録の中）：表紙の欄は、持っている本のときだけ出す
  $('bkOwn').onclick = () => {
    const on = toggleOwn(ep.title);
    $('bkOwn').classList.toggle('on', on); $('bkOwn').textContent = ownLabel(on);
    $('bkCover').innerHTML = coverHTML(ep, 'div');
    if (on && !$('fCov')) { $('fRec').insertAdjacentHTML('beforebegin', covFold()); wireCovSel(ep); }
    if (!on && $('fCov')) $('fCov').remove();
    $('fRec').querySelector('summary small').textContent = recSubOf();
  };
}

/* ---------- 栞帳：これまでにはさんだ栞の一覧 ---------- */
function openCho() {
  const list = EPS.filter(e => REC[e.id] && REC[e.id].date).sort((a, b) => (REC[a.id].n || 0) - (REC[b.id].n || 0));
  const nm = nextMilestone();
  const el = $('cho');
  el.innerHTML = `
    <div class="shead"><h2>栞帳</h2><div class="count">栞 <b>${list.length}</b> 枚<br><small>${nm ? `次の節目 ${nm}作まで あと${nm - list.length}作` : '全作読了'}</small></div></div>
    <p class="small" style="opacity:.75;margin:0;line-height:1.8">これまでに挟んだ栞です。栞の言葉と、感想を見返せます。5作・10作…と節目をこえるごとに、栞の色が変わります。</p>
    ${list.length ? list.map(ep => {
      const r = REC[ep.id], d = r.date;
      return `<div class="choRow" data-ep="${ep.id}">${cardHTML(ep, r, true)}
        <div class="choI"><small>${r.n || ''}枚目${r.n && tierOf(r.n) ? `・${tierOf(r.n) === 'all' ? '全作' : TIER_NAME[tierOf(r.n)]}の栞` : ''}</small>
          <b>${esc(ep.title)}</b><span>${esc(ep.author)}</span>
          <span>アプリ　${d[0]}年${d[1]}月${d[2]}日${r.paper ? `<br>読んだ・観た　${ymd(r.paper)}` : ''}</span>
          ${r.like ? `<span class="lkm">${'♥'.repeat(r.like)}</span>` : ''}
          ${r.memo ? `<p class="memo">${esc(r.memo).replace(/\n/g, '<br>')}</p>` : ''}
        </div></div>`;
    }).join('') : '<p class="small" style="opacity:.6;text-align:center;padding:30px 0">まだ、栞はありません。<br>作品を一つ終えると、ここに栞がたまっていきます。</p>'}
    <button class="btn ghost" id="choBack">本棚へ戻る</button>`;
  show('cho');
  el.querySelectorAll('.choRow').forEach(x => x.onclick = () => openBook(EPS.find(e => e.id === x.dataset.ep)));
  $('choBack').onclick = openShelf;
}

/* ---------- 記録と設定：読むときの選択肢、バックアップ ---------- */
function renderSettings() {
  const last = localStorage.getItem('kodai_bk');
  $('settings').innerHTML = `
    <h3>記録と設定</h3>
    <div class="setrow"><span>読むときの選択肢</span><div class="seg dark"><button data-ch="0" class="${VIEW.choices ? '' : 'on'}">なし</button><button data-ch="1" class="${VIEW.choices ? 'on' : ''}">あり</button></div></div>
    <p class="small">なし：原作の流れのまま進み、選ぶのは、終わったあとのマスターとの対話だけ。<br>あり：作品の中でも、主人公の行動を自分で選ぶ（原作と違うと、ページが波打つ）。</p>
    <div class="setrow"><span>本文の文字の大きさ</span><div class="seg dark">${Object.entries(FSZ).map(([k, [t]]) => `<button data-fz="${k}" class="${(VIEW.fsz || 'l') === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    <p class="small fzs" style="font-family:var(--udm);font-size:calc(17.5px * var(--rs));line-height:2;opacity:.9">あなたは、本の中に入った。――この大きさで、物語が表示されます。</p>
    <div class="setrow"><span>オルゴールの音楽</span><div class="seg dark"><button data-bgm="0" class="${VIEW.bgm ? '' : 'on'}">なし</button><button data-bgm="1" class="${VIEW.bgm ? 'on' : ''}">あり</button></div></div>
    <div class="songs">${[...Object.entries(SONGS), ['alt', {title: '順番に', note: 'ぜんぶの曲を、順番に'}]].map(([k, x]) => `<button data-song="${k}" class="${VIEW.song === k ? 'on' : ''}"><b>♪ ${x.title}</b><small>${x.note}</small></button>`).join('')}</div>
    <p class="small">書斎に、オルゴールの曲が静かに流れます。作品の中でも流れ続け、ほかのアプリに切りかえると止まります。音量は端末の音量ボタンで。</p>
    ${protectHTML()}
    <div class="setrow"><button class="btn" id="bkExport">記録を書き出す</button><button class="btn" id="bkImport">記録を読みこむ</button></div>
    <p class="small">読了・栞・感想・好き度・読んだ／観た日・持っている作品・表紙の写真を、一つのファイルにまとめて書き出します。機種変更のときや、別の端末で続けるときは、そのファイルを読みこんでください。<br>最後に書き出した日：${last ? ymd(last.slice(0, 10)) : 'まだ書き出していません'}</p>`;
  $('settings').querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { VIEW.choices = b.dataset.ch === '1'; saveView(); renderSettings(); toast(VIEW.choices ? '本の中でも、選びながら読みます' : '原作の流れのまま、読み進めます'); });
  $('settings').querySelectorAll('[data-fz]').forEach(b => b.onclick = () => { VIEW.fsz = b.dataset.fz; saveView(); applyFsz(); renderSettings(); });
  $('settings').querySelectorAll('[data-bgm]').forEach(b => b.onclick = () => setBgm(b.dataset.bgm === '1'));
  $('settings').querySelectorAll('[data-song]').forEach(b => b.onclick = () => { setSong(b.dataset.song); toast(`♪ ${SONGS[bgmKey()].title}`); });
  $('bkExport').onclick = exportData;
  $('bkImport').onclick = importData;
}
const blobToURL = b => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(f.result); f.onerror = rej; f.readAsDataURL(b); });
async function exportData() {
  const photos = {};
  try {
    const db = await idb();
    const all = await new Promise(res => { const out = []; const c = db.transaction('photos').objectStore('photos').openCursor(); c.onsuccess = () => { const cur = c.result; if (!cur) return res(out); out.push([cur.key, cur.value]); cur.continue(); }; c.onerror = () => res(out); });
    for (const [k, v] of all) photos[k] = await blobToURL(v);
  } catch (e) {}
  const data = {app: 'kodai', v: 1, at: new Date().toISOString(), rec: REC, own: OWN, cover: CPREF, view: VIEW, photos};
  const d = todayISO().replace(/-/g, ''), name = `kodai-kiroku-${d}.json`;
  const blob = new Blob([JSON.stringify(data)], {type: 'application/json'});
  const mark = () => { try { localStorage.setItem('kodai_bk', new Date().toISOString().slice(0, 10)); } catch (e) {} renderSettings(); };
  try {
    const file = new File([blob], name, {type: 'application/json'});
    if (navigator.canShare && navigator.canShare({files: [file]})) {
      await navigator.share({files: [file], title: '古代図書館　記録'});
      mark(); toast('記録を書き出しました'); return;
    }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  mark(); toast('記録を書き出しました（' + name + '）');
}
function importData() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = async () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    let data;
    try { data = JSON.parse(await f.text()); } catch (e) { toast('ファイルを読み込めませんでした'); return; }
    if (!data || data.app !== 'kodai' || typeof data.rec !== 'object') { toast('「古代図書館」の記録ファイルではないようです'); return; }
    const nd = Object.values(data.rec).filter(r => r && r.date).length, no = Object.keys(data.own || {}).length, np = Object.keys(data.photos || {}).length;
    if (!confirm(`${ymd(String(data.at || '').slice(0, 10)) || '日付不明'}に書き出した記録です。\nアプリで読了 ${nd}冊・持っている ${no}冊・写真 ${np}枚\n\nこの端末のいまの記録は、この記録に置きかわります。よろしいですか？`)) return;
    REC = data.rec || {}; save();
    OWN = data.own || {}; saveOwn();
    CPREF = data.cover || {}; saveCpref();
    if (data.view) { Object.assign(VIEW, data.view); saveView(); }
    try {
      const db = await idb();
      await new Promise(res => { const tx = db.transaction('photos', 'readwrite'); tx.objectStore('photos').clear(); tx.oncomplete = res; tx.onerror = res; });
      Object.keys(PH).forEach(k => { URL.revokeObjectURL(PH[k]); delete PH[k]; });
      for (const [k, u] of Object.entries(data.photos || {})) { const b = await (await fetch(u)).blob(); await phPut(k, b); }
    } catch (e) {}
    toast('記録を読みこみました'); askPersist(); openShelf();
  };
  inp.click();
}

/* ---------- 記録を守る：ホーム画面に追加の案内と、消えにくい保存（persist）のお願い ----------
   記録（localStorage）と表紙の写真（IndexedDB）は、この端末のブラウザの中にしかない。
   iPhone・iPad の Safari は、しばらく開かなかったサイトの記録を消すことがある（ホーム画面から開くアプリは別あつかいで、消えにくい）。
   そこで、iPhone・iPad のブラウザで開いている人には、本棚の上と「記録と設定」で「ホーム画面に追加」を案内する。
   ホーム画面から開くと記録は Safari とは別になるので、記録がある人には「書き出す→読みこむ」で移す方法も添える。
   消えにくい保存（navigator.storage.persist）は、記録ができたとき（読了・読みこみ）にお願いする。
   ホーム画面のアイコンと manifest.webmanifest は tools/icons/make_icons.js で作る */
const IS_IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const IS_HOME = navigator.standalone === true || !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches);
const HOW_HOME = '共有ボタン（□に↑）→「ホーム画面に追加」';
const HOW_SHARE = '共有ボタンが見えないときは、「…」→「共有」から。';   // iOS 26 の Safari は、共有ボタンが「…」の中にある
let PERSIST = null;   // true：このブラウザは、記録を消さずに残す（persist が通った）
function askPersist() {
  try {
    if (!navigator.storage || !navigator.storage.persist) return;
    navigator.storage.persisted()
      .then(p => p || navigator.storage.persist())
      .then(p => { PERSIST = !!p; if ($('shelf').classList.contains('on')) renderSettings(); })
      .catch(() => {});
  } catch (e) {}
}
function protectHTML() {
  const has = doneCount() > 0 || Object.keys(OWN).length > 0;
  let st;
  // iPhone・iPad のブラウザ（Safari も Chrome も中身は同じ）は、Safari を使った日で数えて7日（iOS 18 からは、たいてい30日）、
  // 開いて画面を押すことがなかったサイトの記録を消す。ホーム画面から開くアプリは、この削除の対象外（記録は Safari とは別）
  if (IS_HOME) st = '✓ ホーム画面から開いています。記録は、この端末の中に、消えにくい形で残ります。<br>※ホーム画面のアイコンを削除すると、記録もいっしょに消えることがあります。';
  else if (IS_IOS) st = `iPhone・iPad のブラウザ（Safari など）は、しばらく開かなかったサイトの記録を、消してしまうことがあります。<b>${HOW_HOME}</b>をして、ホーム画面のアイコンから開くと、記録が消えにくくなります（${HOW_SHARE}）。<br>このままブラウザで読むときは、週に一度は開いて、画面のどこかを押してください。`
    + (has ? '<br>※ホーム画面から開くと、記録は Safari とは別になります。いまの記録は、先に下の「記録を書き出す」でファイルにしてから、ホーム画面から開いて「記録を読みこむ」で移してください。' : '');
  else if (PERSIST) st = '✓ このブラウザは、記録を消さずに残す設定になっています。';
  else st = '記録は、このブラウザの中だけにあります。ブラウザの履歴やサイトのデータを消すと、いっしょに消えます。';
  return `<div class="protect" id="protect"><b>記録を守る</b><p>${st}<br>念のため、ときどき「記録を書き出す」で、ファイルにして残しておくと安心です。</p></div>`;
}
/* 本棚の上の案内（「わかった」を押すと、もう出さない）
   ・iPhone・iPad のブラウザで開いている人：「ホーム画面に追加」を勧める
   ・iPhone・iPad のホーム画面から、記録がまだない状態で開いた人：ブラウザで読んだ記録を持ってくる方法（ホーム画面のアプリは記録が別なので） */
function renderHomeTip() {
  let el = $('homeTip');
  if (!el) { el = document.createElement('div'); el.id = 'homeTip'; el.className = 'hometip'; $('shelfMsg').after(el); }
  let off = false;
  try { off = !!localStorage.getItem('kodai_home'); } catch (e) {}
  const has = doneCount() > 0 || Object.keys(OWN).length > 0;
  const mode = off || !IS_IOS ? '' : !IS_HOME ? 'browser' : has ? '' : 'home';
  el.hidden = !mode;
  if (!mode) return;
  el.innerHTML = mode === 'browser' ? `<b>iPhone・iPad でお使いの方へ</b>
    <p>読んだ記録が消えないように、<b>${HOW_HOME}</b>をして、次からはホーム画面のアイコンから開いてください。<br><small>${HOW_SHARE}</small></p>
    <div class="row"><button class="btn" id="homeMore">くわしく</button><button class="btn" id="homeOk">わかった</button></div>`
    : `<b>ホーム画面から開きました</b>
    <p>ここでの記録は、消えにくい形で残ります。Safari などのブラウザで読んだ記録があるときは、ブラウザで開いて「記録を書き出す」をしてから、ここで「記録を読みこむ」を押すと、続きから読めます。</p>
    <div class="row"><button class="btn" id="homeMore">記録を読みこむ</button><button class="btn" id="homeOk">わかった</button></div>`;
  $('homeMore').onclick = mode === 'browser' ? () => $('protect').scrollIntoView({behavior: 'smooth', block: 'start'}) : importData;
  $('homeOk').onclick = () => { try { localStorage.setItem('kodai_home', todayISO()); } catch (e) {} el.hidden = true; };
}

/* ---------- wiring ---------- */
try { if (navigator.storage && navigator.storage.persisted) navigator.storage.persisted().then(p => { PERSIST = p; }).catch(() => {}); } catch (e) {}
$('titleOwl').innerHTML = OWL_M.replace('<svg', '<svg class="owl"') + OWL.replace('<svg', '<svg class="owl"');
$('enter').onclick = openShelf;
$('titleNote').textContent = `収録：${EPS.length}作（本・映画・漫画・詩集／1作 15〜25分）`;
$('sheetOv').onclick = e => { if (e.target.id === 'sheetOv') closeSheet(); };
$('q').oninput = () => { QUERY = $('q').value.trim(); renderRacks(); };
phLoadAll().then(() => { if (Object.keys(PH).length && $('shelf').classList.contains('on')) renderRacks(); });
$('log').onclick = () => { if (LI < LINES.length) step(); };
$('tap').onclick = e => { if (e.target.id !== 'skip' && LI < LINES.length) step(); };
$('skip').onclick = flush;
$('quit').onclick = () => { if (confirm('本棚へ戻りますか？（この作品は最初からになります）')) openShelf(); };

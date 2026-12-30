#!/usr/bin/env node
/* 四国カルチョの点検（calcio/src を直したら、build.py のあとに走らせる）
     node calcio/tools/check.mjs                 全部（数字 → カメラ → 画面）。4コアで2分ほど
     node calcio/tools/check.mjs suuji 24        試合を24回まわして、得点・シュート・技の成功率などの平均を出す
     node calcio/tools/check.mjs camera 6        監督（show.js・cam.js）だけを6試合走らせて、短すぎるカットやカメラの飛びを数える
     node calcio/tools/check.mjs gamen 置き場     iPhone の画面で、全ページ・22の技・1試合・1期を通す。置き場を書くと写真も残す
   不具合があれば終了コード 1。画面の点検は Playwright と、npm の three@0.128.0（tools/check/.cache/）を使う */
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import vm from 'node:vm';
import { createRequire } from 'node:module'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, '..', 'src'), ROOT = path.join(HERE, '..'), CACHE = path.join(HERE, '..', '..', 'tools', 'check', '.cache');
const [what = 'all', arg] = process.argv.slice(2), NG = [];
const ng = s => { NG.push(s); console.log('  ★ ' + s); };

/* 同じ種なら、同じ試合になる乱数 */
const RND = `(() => { let s = __SEED__ * 7919 + 13; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })()`;
/* ブラウザを使わずに、部品だけを読みこむ */
function load(seed, files, out, aspect) {
  const ctx = vm.createContext({ console, performance });
  vm.runInContext(`Math.random = ${RND.replace('__SEED__', seed)}; globalThis.window = {}; globalThis.VIEW = { ok: true, aspect: ${aspect || 1}, draw() {} };`, ctx);
  vm.runInContext('(function () {\n' + files.map(f => fs.readFileSync(path.join(SRC, f + '.js'), 'utf8')).join('\n') + `\n;globalThis.__E = { ${out} };\n})()`, ctx);
  return ctx.__E;
}
const CALC = ['data', 'skills', 'engine', 'play', 'grow', 'league'];

/* ---------- 試合の数字 ---------- */
function suuji(n) {
  const T = {}, add = (k, v) => { T[k] = (T[k] || 0) + v; }; let nan = 0;
  for (let i = 0; i < n; i++) {
    const E = load(i + 1, CALC, 'makeMatch, step, freshState'), S = E.freshState(), a = i % 4, b = (a + 1 + (i >> 2) % 3) % 4, m = E.makeMatch(S.teams[a], S.teams[b]); let k = 0;
    while (!m.over && k++ < 60000) {
      E.step(m, 1 / 60); if (!isFinite(m.ball.x) || m.players.some(p => !isFinite(p.x + p.y))) { nan++; break; }
      for (const f of m.fx) if (f.t === 'shot') add('シュート', 1); m.fx.length = 0;
    }
    if (!m.over) ng(`種${i + 1}：試合が終わらない`);
    add('得点', m.score[0] + m.score[1]); for (const p of m.players.concat(...m.outs)) for (const q of Object.values(p.techUse || {})) { add('技をしかけた', q[0]); add('技で抜いた', q[1]); }
  }
  console.log(`試合の数字（${n}試合の平均）\n  ` + Object.entries(T).map(([k, v]) => `${k} ${(v / n).toFixed(2)}`).join('　'));
  if (nan) ng(`数字がこわれた試合が ${nan}`); const g = T.得点 / n; if (n >= 12 && (g < 1.8 || g > 5)) ng(`得点が ${g.toFixed(2)}（めやすは 2.5〜4）`);
}

/* ---------- 監督とカメラ ---------- */
function camera(n) {
  console.log('カメラ（1試合ずつ）');
  for (let i = 0; i < n; i++) {
    const seed = 100 + i, asp = i % 2 ? 2.1 : .46, E = load(seed, ['data', 'timeline', 'skills', 'engine', 'play', 'grow', 'league', 'rec', 'cam', 'show'], 'makeMatch, freshState, REC, SHOW', asp), st = E.freshState();
    const mk = t => ({ name: t.name, form: t.form || '4-4-2', players: t.players.slice(0, 11), bench: t.players.slice(11), plan: t.plan }), S = E.REC.make(E.makeMatch(mk(st.teams[i % 4]), mk(st.teams[(i + 1) % 4]))), SH = E.SHOW, DT = 1 / 30;
    let end = false, last = null, at = 0, real = 0, cuts = 0, prev = null; const short = [], jump = [], bad = []; SH.load(S, { me: 0, hk: { end() { end = true; } } });
    for (let k = 0; k < 40000 && !end; k++) {
      SH.frame(DT); if (S.stop != null && SH.t > S.stop - .08) SH.go(); real += DT; const c = SH.cur, C = SH.C;
      if (c && c !== last) { if (last && real - at < .9) short.push(`${last.n} ${SH.t.toFixed(1)}`); last = c; at = real; cuts++; prev = null; }
      if (['px', 'py', 'pz', 'lx', 'ly', 'lz', 'fov'].some(q => !isFinite(C[q]))) { bad.push(`${c.n} ${SH.t.toFixed(1)}`); prev = null; continue; }
      const v = Math.hypot(C.lx - C.px, C.ly - C.py, C.lz - C.pz), q = [C.px, C.py, C.pz, (C.lx - C.px) / v, (C.ly - C.py) / v, (C.lz - C.pz) / v];
      if (prev && (Math.hypot(q[0] - prev[0], q[1] - prev[1], q[2] - prev[2]) > 1.6 || Math.hypot(q[3] - prev[3], q[4] - prev[4], q[5] - prev[5]) > .16)) jump.push(`${c.n} ${SH.t.toFixed(1)}`); prev = q;
    }
    console.log(`  種${seed} ${asp < 1 ? 'たて' : 'よこ'}：見る時間 ${(real / 60).toFixed(1)}分　${S.m.score.join('-')}　カット ${cuts}（平均 ${(real / cuts).toFixed(1)}秒）　短いカット ${short.length}　飛び ${jump.length}`);
    if (!end) ng(`種${seed}：試合の終わりまで行かない`); if (bad.length) ng(`種${seed}：カメラの数字がこわれた ${bad.slice(0, 3)}`); if (jump.length > 2) ng(`種${seed}：カメラが飛ぶ ${jump.slice(0, 4)}`); if (short.length > 2) ng(`種${seed}：短すぎるカット ${short.slice(0, 4)}`);
  }
}

/* ---------- 画面 ---------- */
function three() {
  const f = path.join(CACHE, 'three-0.128.0', 'build', 'three.min.js'); if (fs.existsSync(f)) return fs.readFileSync(f);
  console.log('  three@0.128.0 を npm から取ってきます（tools/check/.cache/）'); fs.mkdirSync(CACHE, { recursive: true });
  execFileSync('npm', ['pack', 'three@0.128.0', '--silent'], { cwd: CACHE, stdio: 'ignore' }); execFileSync('tar', ['xzf', 'three-0.128.0.tgz'], { cwd: CACHE }); fs.renameSync(path.join(CACHE, 'package'), path.join(CACHE, 'three-0.128.0')); fs.rmSync(path.join(CACHE, 'three-0.128.0.tgz'), { force: true });
  return fs.readFileSync(f);
}
async function gamen(out) {
  console.log('画面（iPhone 13・たて）'); const { chromium, devices } = createRequire(import.meta.url)('playwright'), lib = three(); if (out) fs.mkdirSync(out, { recursive: true });
  const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(fs.readFileSync(path.join(ROOT, 'index.html'))); }); await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const br = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] }), cx = await br.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 }), p = await cx.newPage();
  await cx.route(/^https:\/\//, r => /three\.min\.js/.test(r.request().url()) ? r.fulfill({ contentType: 'application/javascript', body: lib }) : r.fulfill({ status: 204, body: '' }));
  p.on('pageerror', e => ng('エラー：' + e.message)); p.on('console', m => { if (m.type() === 'error') ng('エラー：' + m.text().slice(0, 200)); });
  // 時計を手で進める。絵は、写真を撮る時だけ描く
  await p.addInitScript(`Math.random = ${RND.replace('__SEED__', 7)}; let now = 1000, cb = null; window.requestAnimationFrame = f => { cb = f; return 1; }; window.__tick = d => { now += d * 1000; const f = cb; cb = null; if (f) f(now); };
    window.__until = (src, max, d) => { const f = new Function('return (' + src + ')'), draw = VIEW.draw; VIEW.draw = () => {}; let t = 0, ok = false; try { while (t < max && !ok) { window.__tick(d); t += d; ok = !!f(); } } finally { VIEW.draw = draw; } window.__tick(.02); return ok; };`);
  await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction(() => document.querySelector('#ko')); let n = 0;
  const until = async (src, max, d = 1 / 20) => { if (!await p.evaluate(([s, m, d]) => window.__until(s, m, d), [src, max, d])) ng(`待っても来ない：${src}`); }, click = q => p.evaluate(q => { const e = document.querySelector(q); if (!e) throw new Error('ボタンがない ' + q); e.click(); window.__tick(.02); }, q);
  const see = async name => {
    await p.evaluate(() => { for (let i = 0; i < 6; i++) window.__tick(.03); }); n++; if (out) await p.screenshot({ path: path.join(out, String(n).padStart(2, '0') + '_' + name + '.png') });
    // 見えている部品を1つずつ見る：横へのはみ出し・13px より小さい字・低いボタン・表示にまざった undefined など
    const r = await p.evaluate(() => {
      const W = document.documentElement.clientWidth, out = new Set(), inside = e => { for (let q = e.parentElement; q; q = q.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(q).overflowX)) return true; return false; };
      for (const e of document.querySelectorAll('body *')) {
        if (e.closest('[hidden]') || !e.getClientRects().length) continue; const c = getComputedStyle(e), b = e.getBoundingClientRect(), tx = (e.textContent || '').replace(/\s+/g, ' ').trim(), nm = `${e.tagName.toLowerCase()} ${tx.slice(0, 12)}`; if (c.visibility === 'hidden' || +c.opacity < .05 || b.width < 1 || b.height < 1) continue;
        if ((b.right > W + 1 || b.left < -1) && !inside(e)) out.add('はみ出し ' + nm); if (e.tagName === 'BUTTON' && b.height < 35.5) out.add('低いボタン ' + nm); if (!e.children.length && tx && parseFloat(c.fontSize) < 12.5) out.add('小さい字 ' + nm);
      }
      const w = (document.body.innerText.match(/.{0,12}(undefined|NaN|\[object|null|Infinity).{0,8}/) || [])[0]; if (w) out.add('変な文字 ' + w); if (document.documentElement.scrollWidth > W) out.add('横にスクロールしてしまう'); return [...out].slice(0, 4);
    }); if (r.length) ng(`${name}：${r.join('／')}`);
  };
  await see('ホーム'); for (const [k, v] of [['train', '育成'], ['zukan', '技図鑑'], ['lineup', 'スタメン'], ['table', '順位']]) { await click(`[data-tab=${k}]`); await see(v); }
  await click('[data-tab=train]'); const P = await p.evaluate(() => [...new Set([...document.querySelectorAll('#v-train [data-p]')].map(b => b.dataset.p))]); for (const d of [P[0], P[5], P[P.length - 1]]) { await click(`#v-train [data-p="${d}"]`); await see('選手_' + d); await p.keyboard.press('Escape'); }
  await click('[data-tab=zukan]'); const Z = await p.evaluate(() => [...document.querySelectorAll('#v-zukan [data-z]')].map(b => b.dataset.z)); for (const z of Z) { await click(`#v-zukan [data-z="${z}"]`); await see('技_' + z); await p.keyboard.press('Escape'); } console.log(`  ページ ${n}枚（技 ${Z.length}）`); if (Z.length !== 22) ng(`技の数が ${Z.length}`);
  await click('[data-tab=home]'); await click('#ko'); await until('SHOW.t > 8', 20); await see('試合');
  await p.evaluate(() => { window.__up = 0; const c = document.querySelector('.score').classList, add = c.add; c.add = function (...a) { if (a.includes('up')) window.__up++; return add.apply(this, a); }; });   // 点数の字が光った回数
  await until("WATCH.state === 'half'", 500); await see('ハーフタイム'); await click('#hGo'); await until("WATCH.state === 'full'", 600); await see('試合終了'); const U = await p.evaluate(() => [window.__up, WATCH.m.score[0] + WATCH.m.score[1]]); if (U[0] !== U[1]) ng(`${U[1]}点なのに、点数の字が ${U[0]}回光った`); await click('#fGo'); await see('レポート'); await click('#repGo');
  console.log('  1試合を最後まで ' + await p.evaluate(() => JSON.stringify(S.round))); await p.evaluate(() => { S.opt.view = 'result'; });
  for (let i = 0; i < 9 && !await p.evaluate(() => !!document.querySelector('#newS')); i++) { await click('#ko'); await until("WATCH.state === 'full'", 900); await click('#fGo'); await see('レポート' + (i + 2)); await click('#repGo'); }
  await see('期の終わり'); await click('#newS'); await see('次の期'); const s = await p.evaluate(() => ({ s: S.season, z: localStorage.getItem(SAVE_KEY).length })); console.log(`  第${s.s}期まで進んだ。セーブは ${s.z} 文字`); if (s.s !== 2) ng('次の期へ進めない');
  await br.close(); srv.close();
}

const all = what === 'all'; if (!all && !/^(suuji|camera|gamen)$/.test(what)) { console.log('使い方は、このファイルのはじめを見てください'); process.exit(2); }
if (all || what === 'suuji') suuji(+arg || 12); if (all || what === 'camera') camera(+arg || 4); if (all || what === 'gamen') await gamen(all ? null : arg);
console.log(NG.length ? `不具合 ${NG.length}件` : '不具合なし'); process.exit(NG.length ? 1 : 0);

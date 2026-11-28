#!/usr/bin/env node
/* 全作品の自動点検（スモークテスト）
   使い方:  node tools/check/smoke.mjs [サイト名 ...] [--quick] [--no-choices] [--no-perf] [--json 結果.json] [--shots 画像の置き場] [--game-seconds 20] [--headed]
   サイト名: dokusho gogo okurimono kodai kyukyu magic leo bushou（省略すると全部）
   ・リポジトリのルートを、自前の小さなサーバー（HTTP/2＋gzip。GitHub Pages に近い形）で配信して、iPhone 13 の画面で開く
   ・読書の4サイト：データの整合性 → 1冊を指でタップして最後まで → 全冊を「選択肢なし」で最後まで（＋「選択肢あり」で最初の選択肢・最後の選択肢）
     → 本棚の全表示・栞帳・記録の書き出しと読みこみ
   ・救急ゲーム：17症例を、最善・最初・最後の選択肢で結末まで
   ・3D迷宮の3作：タイトル → はじめから → 探索を20秒ほど操作し、3Dが描けているか
   ・読みこみの速さ（そのまま／CPU 4倍遅く＋約9Mbps・170ms）と、保存されるデータ（localStorage・IndexedDB）
   不具合があれば終了コード 1。 */
import { createRequire } from 'node:module';
import http from 'node:http';
import http2 from 'node:http2';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let PW;
try { PW = require('playwright'); } catch (e) {
  try { PW = require('@playwright/test'); } catch (e2) {
    console.error('Playwright が見つかりません。  npm i -D playwright && npx playwright install chromium  を実行してください。');
    process.exit(2);
  }
}
const { chromium, devices } = PW;

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const CACHE = path.join(HERE, '.cache');
const THREE_DIR = path.join(CACHE, 'three-0.128.0');

const SITES = {
  dokusho:   {kind: 'read',   dir: 'dokusho/',   name: '名作のなかへ'},
  gogo:      {kind: 'read',   dir: 'gogo/',      name: '午後の書斎'},
  okurimono: {kind: 'read',   dir: 'okurimono/', name: '川村さんへの贈り物'},
  kodai:     {kind: 'read',   dir: 'kodai/',     name: '古代図書館'},
  kyukyu:    {kind: 'kyukyu', dir: 'kyukyu/',    name: 'その瞬間、あなたは'},
  magic:     {kind: 'game',   dir: '',           name: 'マジックシティ地下迷宮'},
  leo:       {kind: 'game',   dir: 'leo/',       name: '地下迷宮 ヤスとレオ'},
  bushou:    {kind: 'game',   dir: 'bushou/',    name: '武将迷宮 ヤスとレオ'},
};

/* ---------------- 引数 ---------------- */
const argv = process.argv.slice(2);
const opt = {quick: false, choices: true, perf: true, json: null, shots: null, gameSec: 20, headed: false, only: null};
const picked = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--quick') opt.quick = true;
  else if (a === '--no-choices') opt.choices = false;
  else if (a === '--no-perf') opt.perf = false;
  else if (a === '--perf-only') opt.only = 'perf';
  else if (a === '--json') opt.json = argv[++i];
  else if (a === '--shots') opt.shots = argv[++i];
  else if (a === '--game-seconds') opt.gameSec = +argv[++i] || 20;
  else if (a === '--headed') opt.headed = true;
  else if (a === '-h' || a === '--help') { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0]); process.exit(0); }
  else if (SITES[a]) picked.push(a);
  else { console.error('知らない引数: ' + a + '（サイト名は ' + Object.keys(SITES).join(' ') + '）'); process.exit(2); }
}
const RUN = picked.length ? picked : Object.keys(SITES);
if (opt.shots) fs.mkdirSync(opt.shots, {recursive: true});

const log = (...a) => console.log(...a);
const now = () => Date.now();
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------------- 配信（HTTP/2＋gzip。openssl が無ければ HTTP/1.1 のまま） ---------------- */
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.pdf': 'application/pdf'};
const FILES = new Map();   // 絶対パス → {raw, gz, mtime}
const NOTFOUND = [];       // サーバーが 404 を返したパス
function fileEntry(f) {
  const st = fs.statSync(f), c = FILES.get(f);
  if (c && c.mtime === st.mtimeMs) return c;
  const raw = fs.readFileSync(f), e = {raw, gz: null, mtime: st.mtimeMs};
  FILES.set(f, e);
  return e;
}
const gzOf = e => e.gz || (e.gz = zlib.gzipSync(e.raw, {level: 6}));
function handler(req, res) {
  let rel;
  try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { res.writeHead(400); res.end(); return; }
  let f = path.join(ROOT, rel);
  if (!f.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); } catch (e) {}
  if (!fs.existsSync(f)) { NOTFOUND.push(rel); res.writeHead(404, {'content-type': 'text/plain; charset=utf-8'}); res.end('404 ' + rel); return; }
  const type = TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream';
  const ent = fileEntry(f);
  const headers = {'content-type': type, 'cache-control': 'no-cache', 'accept-ranges': 'bytes'};
  const zipOK = /text|javascript|json|svg|xml|manifest|markdown/.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  if (zipOK) {
    const gz = gzOf(ent);
    headers['content-encoding'] = 'gzip'; headers['content-length'] = gz.length;
    res.writeHead(200, headers); res.end(req.method === 'HEAD' ? undefined : gz); return;
  }
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (range) {
    const size = ent.raw.length; let a = range[1] === '' ? size - +range[2] : +range[1], b = range[1] !== '' && range[2] !== '' ? +range[2] : size - 1;
    a = Math.max(0, a); b = Math.min(size - 1, b);
    headers['content-range'] = `bytes ${a}-${b}/${size}`; headers['content-length'] = b - a + 1;
    res.writeHead(206, headers); res.end(req.method === 'HEAD' ? undefined : ent.raw.subarray(a, b + 1)); return;
  }
  headers['content-length'] = ent.raw.length;
  res.writeHead(200, headers); res.end(req.method === 'HEAD' ? undefined : ent.raw);
}
function tlsPair() {
  const key = path.join(CACHE, 'key.pem'), cert = path.join(CACHE, 'cert.pem');
  if (!fs.existsSync(key) || !fs.existsSync(cert)) {
    fs.mkdirSync(CACHE, {recursive: true});
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '3650', '-subj', '/CN=localhost'], {stdio: 'ignore'});
  }
  return {key: fs.readFileSync(key), cert: fs.readFileSync(cert)};
}
async function startServer() {
  let srv, proto = 'https', h2 = true;
  try { srv = http2.createSecureServer({...tlsPair(), allowHTTP1: true}, handler); }
  catch (e) { srv = http.createServer(handler); proto = 'http'; h2 = false; }
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  return {srv, base: `${proto}://localhost:${srv.address().port}/`, h2};
}

/* ---------------- three.js（3D迷宮が CDN から読む r128）。CDN に届かない環境では、npm の同じ版で代わりに配る ---------------- */
const THREE_RE = /^https:\/\/(cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/|cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/)/;
let THREE_MODE = null;   // 'cdn' | 'local' | 'none'
async function decideThree(browser) {
  if (THREE_MODE) return THREE_MODE;
  const ctx = await browser.newContext(), p = await ctx.newPage();
  let ok = false;
  try { const r = await p.goto('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', {timeout: 10000}); ok = !!(r && r.ok()); } catch (e) {}
  await ctx.close();
  if (ok) return (THREE_MODE = 'cdn');
  try {
    if (!fs.existsSync(path.join(THREE_DIR, 'build', 'three.min.js'))) {
      fs.mkdirSync(CACHE, {recursive: true});
      log('  three.js の CDN に届かないので、npm から three@0.128.0 を取ってきます（tools/check/.cache/）');
      const sh = process.platform === 'win32';
      execFileSync(sh ? 'npm.cmd' : 'npm', ['pack', 'three@0.128.0', '--silent'], {cwd: CACHE, stdio: 'ignore', shell: sh});
      fs.rmSync(path.join(CACHE, 'package'), {recursive: true, force: true});
      execFileSync('tar', ['xzf', 'three-0.128.0.tgz'], {cwd: CACHE, stdio: 'ignore'});
      fs.renameSync(path.join(CACHE, 'package'), THREE_DIR);
      fs.rmSync(path.join(CACHE, 'three-0.128.0.tgz'), {force: true});
    }
    return (THREE_MODE = 'local');
  } catch (e) { log('  three.js を用意できませんでした: ' + e.message); return (THREE_MODE = 'none'); }
}
async function routeThree(ctx) {
  if (THREE_MODE !== 'local') return;
  await ctx.route(THREE_RE, route => {
    const u = new URL(route.request().url());
    const rel = u.hostname === 'cdnjs.cloudflare.com' ? path.join('build', path.basename(u.pathname)) : u.pathname.replace('/npm/three@0.128.0/', '');
    const f = path.join(THREE_DIR, rel);
    if (!f.startsWith(THREE_DIR) || !fs.existsSync(f)) return route.fulfill({status: 404, body: 'not in the local three.js copy'});
    return route.fulfill({status: 200, contentType: 'application/javascript; charset=utf-8', body: fs.readFileSync(f), headers: {'access-control-allow-origin': '*'}});
  });
}

/* ---------------- 結果 ---------------- */
const RESULTS = {};
function result(site) {
  return RESULTS[site] || (RESULTS[site] = {site, name: SITES[site].name, bugs: [], warns: [], info: {}, perf: {}, storage: null, books: null});
}
const bug = (site, what, detail) => { result(site).bugs.push({what, ...(detail || {})}); };
const warn = (site, what, detail) => { result(site).warns.push({what, ...(detail || {})}); };

/* ページのエラーを集める。外のサーバー（Google Fonts など）に届かないのは、この環境のせいなので別扱い */
function watch(page, base) {
  const errs = [];
  page.on('pageerror', e => errs.push({type: 'pageerror', msg: e.message, stack: String(e.stack || '').split('\n').slice(1, 3).map(s => s.trim()).join(' / ')}));
  page.on('console', m => { if (m.type() === 'error') errs.push({type: 'console', msg: m.text(), at: m.location() && m.location().url ? `${m.location().url}:${m.location().lineNumber}` : ''}); });
  page.on('requestfailed', r => {
    const u = r.url(), t = (r.failure() && r.failure().errorText) || '';
    if (/ERR_ABORTED/.test(t) && /\.(mp3|m4a|ogg|wav)(\?|$)/.test(u)) return;   // 音の読みこみの中断（曲の切りかえ）は不具合ではない
    errs.push({type: u.startsWith(base) ? 'requestfailed' : 'external-failed', url: u, msg: t});
  });
  page.on('response', r => { if (r.status() >= 400) errs.push({type: r.url().startsWith(base) ? 'http' + r.status() : 'external-http' + r.status(), url: r.url()}); });
  return errs;
}
const INIT = () => {
  window.__errs = []; window.__cur = '';
  addEventListener('error', e => { window.__errs.push({cur: window.__cur, msg: e.message, at: `${e.filename || ''}:${e.lineno || ''}:${e.colno || ''}`}); });
  addEventListener('unhandledrejection', e => { const r = e.reason; window.__errs.push({cur: window.__cur, msg: 'unhandledrejection: ' + (r && (r.stack || r.message) || r)}); });
};
function sortErrs(site, errs, where) {
  const seen = new Set();
  for (const e of errs) {
    const k = e.type + (e.msg || '') + (e.url || '');
    if (seen.has(k)) continue; seen.add(k);
    if (e.type.startsWith('external')) { warn(site, `外部への接続に失敗（${where}）`, {url: e.url, msg: e.msg}); continue; }
    if (e.type === 'console' && /Failed to load resource/.test(e.msg)) continue;   // http4xx として別に記録している
    bug(site, `${e.type}（${where}）`, {msg: e.msg, url: e.url, at: e.at || e.stack});
  }
  errs.length = 0;
}

/* ---------------- 画像（PNG）を読む：3D が描けているかを見るため ---------------- */
function pngStats(buf) {
  let p = 8, w = 0, h = 0, ct = 0, bd = 8; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); bd = data[8]; ct = data[9]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  const bpp = ({2: 3, 6: 4, 0: 1, 4: 2})[ct] || 4;
  if (bd !== 8) return null;
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp, out = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), cur = out.subarray(y * stride, (y + 1) * stride), prev = y ? out.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, b = prev ? prev[x] : 0, c = prev && x >= bpp ? prev[x - bpp] : 0;
      let v = src[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      cur[x] = v & 255;
    }
  }
  let n = 0, sum = 0, sum2 = 0; const colors = new Set();
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
    const i = y * stride + x * bpp, r = out[i], g = out[i + 1] ?? r, b = out[i + 2] ?? r, L = .2126 * r + .7152 * g + .0722 * b;
    n++; sum += L; sum2 += L * L; colors.add((r >> 4) << 8 | (g >> 4) << 4 | (b >> 4));
  }
  const mean = sum / n;
  return {w, h, mean: +mean.toFixed(1), sd: +Math.sqrt(Math.max(0, sum2 / n - mean * mean)).toFixed(1), colors: colors.size};
}

/* ---------------- 読書の4サイト ---------------- */
/* ページの中で、データの整合性を調べる */
const STATIC_CHECK = site => {
  const out = {books: BOOKS.length, eps: EPS.length, problems: [], warnings: []};
  const P = (what, d) => out.problems.push(Object.assign({what}, d || {}));
  const W = (what, d) => out.warnings.push(Object.assign({what}, d || {}));
  const bt = BOOKS.map(b => b[0]);
  const dupT = bt.filter((t, i) => bt.indexOf(t) !== i); if (dupT.length) P('books.js に同じ題名が二つ', {titles: [...new Set(dupT)]});
  const ids = EPS.map(e => e.id), dupI = ids.filter((x, i) => ids.indexOf(x) !== i); if (dupI.length) P('同じ id の物語が二つ', {ids: [...new Set(dupI)]});
  const et = EPS.map(e => e.title), dupE = et.filter((x, i) => et.indexOf(x) !== i); if (dupE.length) P('同じ題名の物語が二つ', {titles: [...new Set(dupE)]});
  const noEp = bt.filter(t => !et.includes(t)); if (noEp.length) P('本棚にあるのに物語がない', {titles: noEp});
  const noBk = et.filter(t => !bt.includes(t)); if (noBk.length) P('物語があるのに本棚にない', {titles: noBk});
  if (window.CAT) {
    const miss = bt.filter(t => !(t in CAT)); if (miss.length) P('categories.json（CAT）にない題名', {titles: miss});
    const extra = Object.keys(CAT).filter(t => !bt.includes(t)); if (extra.length) W('CAT にあるが本棚にない題名', {titles: extra});
    const badIdx = Object.entries(CAT).filter(([, i]) => !(i >= 0 && i < (window.CATS || []).length)); if (badIdx.length) P('CAT の書庫番号がおかしい', {titles: badIdx.map(x => x[0])});
  }
  if (window.CHOSEN) { const x = CHOSEN.filter(t => !bt.includes(t)); if (x.length) W('CHOSEN にあるが本棚にない題名', {titles: x}); }
  const guideNames = new Set(['', '心', '!', '>', '<', typeof TEACHER !== 'undefined' ? TEACHER : '', 'ミネル', 'マスター']);
  for (const ep of EPS) {
    const where = `${ep.id}『${ep.title}』`;
    for (const k of ['id', 'title', 'author', 'year', 'blurb', 'start', 'read']) if (typeof ep[k] !== 'string' || !ep[k].trim()) P('必要な項目がない・空', {ep: where, field: k});
    if (typeof ep.minutes !== 'number') P('minutes が数字でない', {ep: where});
    if (!ep.scenes || typeof ep.scenes !== 'object') { P('scenes がない', {ep: where}); continue; }
    if (!ep.scenes[ep.start]) P('start の場面がない', {ep: where, start: ep.start});
    if (!Array.isArray(ep.why) || !ep.why.length) P('why（名作のわけ）がない', {ep: where});
    else ep.why.forEach((w, i) => { if (!w || !w.h || !w.short || !Array.isArray(w.lines)) P('why の項目が欠けている', {ep: where, i, keys: Object.keys(w || {})}); });
    if (!Array.isArray(ep.summary) || !ep.summary.length || ep.summary.some(s => typeof s !== 'string' || !s.trim())) P('summary（3分でわかる）がない・空', {ep: where});
    if (!ep.resolve || !Array.isArray(ep.resolve.items) || !ep.resolve.items.length) P('resolve.items（問いかけの項目）がない', {ep: where});
    else { if (!ep.resolve.quote) P('resolve.quote がない', {ep: where}); ep.resolve.items.forEach((it, i) => { if (!it.t || !it.card) P('問いかけの項目に t か card がない', {ep: where, i}); }); }
    if (ep.cover && !Array.isArray(ep.cover)) W('cover の形が違う', {ep: where});
    // 場面のつながり（関数のものは、初期の状態で一度だけ計算してみる）
    let S0 = {mirror: [], resolve: []};
    try { if (ep.init) S0 = Object.assign(S0, ep.init()); } catch (e) { P('init() で例外', {ep: where, msg: e.message}); }
    const tg = (v) => { try { return typeof v === 'function' ? v(S0) : v; } catch (e) { return undefined; } };
    const ok = id => id === 'why' || id === 'resolve' || !!ep.scenes[id];
    const reach = new Set([ep.start]), q = [ep.start], noColor = new Set();
    while (q.length) {
      const id = q.shift(), sc = ep.scenes[id]; if (!sc) continue;
      const outs = [];
      if (sc.next !== undefined) outs.push(tg(sc.next));
      const ch = tg(sc.choices);
      if (sc.choices !== undefined && !Array.isArray(ch)) P('choices が配列でない', {ep: where, scene: id});
      (Array.isArray(ch) ? ch : []).forEach(c => { if (!c || typeof c.t !== 'string') P('選択肢に t がない', {ep: where, scene: id}); if (c && c.to !== undefined) outs.push(tg(c.to)); else if (c && !c.miss) P('選択肢に to も miss もない', {ep: where, scene: id, t: c.t}); });
      if (sc.next === undefined && !Array.isArray(ch) && !sc.ask) P('行き止まりの場面（next も choices もない）', {ep: where, scene: id});
      for (const t of outs) {
        if (typeof t !== 'string') { if (t !== undefined) P('行き先が文字でない', {ep: where, scene: id}); continue; }
        if (!ok(t)) P('行き先の場面がない', {ep: where, scene: id, to: t});
        else if (!reach.has(t) && ep.scenes[t]) { reach.add(t); q.push(t); }
      }
      const lines = tg(sc.lines);
      if (sc.lines !== undefined && !Array.isArray(lines)) P('lines が配列でない', {ep: where, scene: id});
      (Array.isArray(lines) ? lines : []).forEach((l, i) => {
        if (!Array.isArray(l) || l.length < 2 || typeof l[0] !== 'string' || typeof l[1] !== 'string') { P('台詞の形が違う', {ep: where, scene: id, i, line: JSON.stringify(l).slice(0, 80)}); return; }
        if (!guideNames.has(l[0]) && !(ep.chars && ep.chars[l[0]])) noColor.add(l[0]);
      });
    }
    const unreach = Object.keys(ep.scenes).filter(id => !reach.has(id) && id !== 'why' && id !== 'resolve');
    if (unreach.length) W('どこからも行けない場面', {ep: where, scenes: unreach});
    if (noColor.size) W('色の決まっていない話し手（灰色で出る）', {ep: where, who: [...noColor]});
  }
  return out;
};

/* ページの中で、1冊を最後まで読む（engine.js の画面を、ボタンを押して進める） */
const DRIVER = String.raw`
window.__drive = async function (id, mode, limitMs, askAgain) {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const $ = x => document.getElementById(x);
  const issues = [], seen = new Set();
  const BAD = [/undefined/, /NaN/, /\$\{/, /\*\*/, /\bnull\b/, /\[object Object\]/];
  const scan = (where, el) => {
    if (!el) return;
    const text = el.innerText || '';
    for (const re of BAD) { const m = re.exec(text); if (!m) continue; const k = where + re; if (seen.has(k)) continue; seen.add(k);
      issues.push({type: 'text', where, token: m[0], ctx: text.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\s+/g, ' ')}); }
  };
  const empties = where => $('log').querySelectorAll('.ln').forEach(d => {
    const c = d.cloneNode(true); c.querySelectorAll('.who, svg').forEach(x => x.remove());
    if (!c.textContent.trim()) { const k = 'empty' + where; if (!seen.has(k)) { seen.add(k); issues.push({type: 'empty', where, cls: d.className}); } }
  });
  const ep = EPS.find(e => e.id === id);
  if (!ep) return {id, mode, ok: false, err: 'episode not found', issues};
  window.__cur = id + ':' + mode;
  const t0 = performance.now();
  VIEW.choices = mode !== 'default';
  const res = (ok, err, extra) => Object.assign({id, title: ep.title, mode, ok, err, ms: Math.round(performance.now() - t0), issues}, extra || {});
  try { openBook(ep); } catch (e) { return res(false, 'openBook: ' + e.message); }
  scan('本のページ（読む前）', $('book'));
  const startBtn = $(askAgain ? 'bkAsk' : 'bkStart');
  if (!startBtn) return res(false, 'ボタン #' + (askAgain ? 'bkAsk' : 'bkStart') + ' がない');
  startBtn.click();
  const scenes = []; let steps = 0, idle = 0, last = null;
  while (!$('lessonOv').classList.contains('on')) {
    if (performance.now() - t0 > limitMs) return res(false, 'timeout（場面 ' + (SC && SC.id) + '）', {scenes});
    if (!$('play').classList.contains('on')) return res(false, '読んでいる途中で画面が変わった（場面 ' + (SC && SC.id) + '・画面 ' + ((document.querySelector('.screen.on') || {}).id) + '）', {scenes});
    if (LI < LINES.length) $('skip').click();
    if (SC && SC.id !== last) { last = SC.id; scenes.push(SC.id); }
    const where = '場面 ' + (SC && SC.id);
    scan(where, $('log')); scan(where + ' の選択肢', $('choices')); scan(where + ' の見出し', $('place')); scan(where + ' の HUD', $('hud'));
    empties(where);
    const btns = [...$('choices').querySelectorAll('button')].filter(b => !b.disabled && b.offsetParent !== null);
    if ($('play').classList.contains('asking')) {
      const picks = btns.filter(b => b.classList.contains('pick'));
      if (!picks.length) { if (++idle > 120) return res(false, '問いかけの項目が出ない', {scenes}); await sleep(25); continue; }
      (mode === 'last' ? picks[picks.length - 1] : picks[0]).click();
      if (mode === 'last' && $('note') && $('note').style.display !== 'none') $('note').value = 'テストの栞\n二行目';
      const go2 = [...$('choices').querySelectorAll('button.primary')].pop();
      if (!go2 || go2.disabled) return res(false, '問いかけの「栞に書く」が押せない', {scenes});
      go2.click(); steps++;
      await sleep(0);
      continue;
    }
    if (!btns.length) { if (++idle > 160) return res(false, '行き止まり：押せるボタンがない（場面 ' + (SC && SC.id) + '）', {scenes}); await sleep(25); continue; }
    idle = 0;
    (mode === 'last' ? btns[btns.length - 1] : btns[0]).click(); steps++;
    if (steps > 800) return res(false, '進んでも終わらない（同じ場面を回っている？）', {scenes});
    await sleep(0);
  }
  if (!askAgain && !scenes.includes('why')) issues.push({type: 'flow', where: '流れ', what: '名作のわけ（why）の場面を通らなかった'});
  if (!scenes.includes('resolve')) issues.push({type: 'flow', where: '流れ', what: '問いかけ（resolve）の場面を通らなかった'});
  scan('栞の画面', $('lessonBox'));
  if (!$('lessonBox').querySelector('.card')) issues.push({type: 'missing', where: '栞の画面', what: '栞（.card）が出ない'});
  if (!$('lessonOk')) return res(false, '栞の画面に「この栞を、本に挟む」がない', {scenes});
  $('lessonOk').click();
  if (!$('book').classList.contains('on')) issues.push({type: 'flow', where: '読了直後', what: '本のページに戻らない'});
  scan('本のページ（読了直後）', $('book'));
  if (!askAgain) {
    openBook(ep);
    const isCh = (window.CHOSEN || []).includes(ep.title);
    for (const [fid, name] of [['fWhy', isCh ? '選んだわけ' : '名作のわけ'], ['fSum', '3分でわかる（あらすじ）'], ['fRead', '本物を読んでみるなら']]) {
      const d = $(fid);
      if (!d) { issues.push({type: 'missing', where: '本のページ', what: name + '（#' + fid + '）がない'}); continue; }
      d.open = true;
      const fb = d.querySelector('.fb'), sum = d.querySelector('summary');
      if (!fb || !fb.innerText.trim()) issues.push({type: 'empty', where: '本のページ', what: name + ' が空'});
      if (fid === 'fWhy' && sum && !sum.innerText.includes(isCh ? '選んだわけ' : '名作のわけ')) issues.push({type: 'text', where: '本のページ', token: '見出し', ctx: sum.innerText});
      if (fid === 'fWhy' && fb && fb.querySelectorAll('p').length !== ep.why.length) issues.push({type: 'missing', where: '本のページ', what: '名作のわけの話の数が合わない（' + fb.querySelectorAll('p').length + '/' + ep.why.length + '）'});
      if (fid === 'fSum' && fb && fb.querySelectorAll('p').length !== ep.summary.length) issues.push({type: 'missing', where: '本のページ', what: 'あらすじの段落の数が合わない'});
    }
    scan('本のページ（読了後・ひらいた欄）', $('book'));
  }
  return res(true, null, {scenes: scenes.length, steps});
};
window.__views = function () {
  const $ = x => document.getElementById(x), out = [];
  const BAD = [/undefined/, /NaN/, /\$\{/, /\*\*/, /\bnull\b/, /\[object Object\]/];
  const scan = (where, el) => { if (!el) return; const t = el.innerText || ''; for (const re of BAD) { const m = re.exec(t); if (m) out.push({where, token: m[0], ctx: t.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\s+/g, ' ')}); } };
  openShelf(); scan('本棚（上の欄・設定）', $('shelf'));
  const keep = Object.assign({}, VIEW);
  for (const [m] of MODES) for (const [s] of SORTS) { VIEW.mode = m; VIEW.sort = s; renderRacks(); scan('本棚 ' + m + '・' + s, $('racks')); }
  VIEW.mode = 'rack'; VIEW.sort = keep.sort; renderRacks();
  [...$('chips').querySelectorAll('button[data-f]')].map(b => b.dataset.f).forEach(f => { VIEW.filter = f; renderRacks(); scan('本棚 絞りこみ ' + f, $('racks')); });
  VIEW.filter = 'all'; VIEW.mode = keep.mode; renderRacks();
  openCho(); scan('栞帳', $('cho'));
  const nCards = $('cho').querySelectorAll('.card').length;
  openShelf();
  return {issues: out, choCards: nCards, done: doneCount()};
};
`;

async function readStorage(page) {
  return page.evaluate(async () => {
    const ls = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls[k] = (localStorage.getItem(k) || '').length; }
    let idb = [];
    try { idb = (await indexedDB.databases()).map(d => d.name + ' v' + d.version); } catch (e) { idb = ['（一覧できない: ' + e.message + '）']; }
    let est = null;
    try { const e = await navigator.storage.estimate(); est = e.usage; } catch (e) {}
    let persisted = null;
    try { persisted = await navigator.storage.persisted(); } catch (e) {}
    return {localStorage: ls, indexedDB: idb, usage: est, persisted};
  });
}

async function newPage(browser, base, extra) {
  const ctx = await browser.newContext({...devices['iPhone 13'], ignoreHTTPSErrors: true, acceptDownloads: true, ...(extra || {})});
  await routeThree(ctx);
  const page = await ctx.newPage();
  await page.addInitScript(INIT);
  const errs = watch(page, base);
  return {ctx, page, errs};
}
async function shot(page, name) { if (opt.shots) await page.screenshot({path: path.join(opt.shots, name + '.png'), scale: 'css'}).catch(() => {}); }
/* スマホの幅で、横にはみ出していないか（横スクロールが出ると、指で読むときにずれる） */
async function overflowX(page, site, where) {
  const o = await page.evaluate(() => {
    const W = document.documentElement.clientWidth, sw = document.scrollingElement.scrollWidth;
    if (sw <= W + 1) return null;
    const out = [];
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.width && r.height && r.right > W + 1 && getComputedStyle(el).visibility !== 'hidden') out.push({el: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''), right: Math.round(r.right)});
    }
    out.sort((a, b) => b.right - a.right);
    return {viewport: W, scrollWidth: sw, widest: out.slice(0, 3)};
  }).catch(() => null);
  if (o) bug(site, `横にはみ出している（${where}）`, o);
}

async function testReading(browser, base, site) {
  const R = result(site), url = base + SITES[site].dir;
  const {ctx, page, errs} = await newPage(browser, base);
  page.on('dialog', d => d.accept().catch(() => {}));
  const t0 = now();
  await page.goto(url, {waitUntil: 'load', timeout: 60000});
  await page.waitForSelector('#enter', {state: 'visible', timeout: 20000}).catch(() => bug(site, 'タイトル画面の「入る」ボタンが出ない'));
  R.info.loadMs = now() - t0;
  sortErrs(site, errs, '読みこみ');
  await shot(page, site + '-1-title');

  // データの整合性
  const st = await page.evaluate(STATIC_CHECK, site);
  R.info.books = st.books; R.info.eps = st.eps;
  st.problems.forEach(p => bug(site, 'データ: ' + p.what, p));
  st.warnings.forEach(w => warn(site, 'データ: ' + w.what, w));
  log(`  データ: 本棚 ${st.books}冊・物語 ${st.eps}話・問題 ${st.problems.length}・注意 ${st.warnings.length}`);

  // 1冊を、指でタップして最後まで
  try {
    const tt = now();
    await overflowX(page, site, 'タイトル');
    await page.locator('#enter').tap();
    await page.waitForSelector('#shelf.on', {timeout: 10000});
    await shot(page, site + '-2-shelf');
    await overflowX(page, site, '本棚');
    const spine = page.locator('#racks .spine').first();
    await spine.scrollIntoViewIfNeeded(); await spine.tap();
    await page.waitForSelector('#book.on', {timeout: 10000});
    const title = await page.locator('#book h2').first().innerText();
    await shot(page, site + '-3-book');
    await overflowX(page, site, '本のページ');
    await page.locator('#bkStart').tap();
    await page.waitForSelector('#play.on', {timeout: 10000});
    await overflowX(page, site, '本の中');
    let taps = 0;
    for (; taps < 400; taps++) {
      if (await page.locator('#lessonOv.on').count()) break;
      if (await page.locator('#skip').isVisible()) { await page.locator('#skip').tap(); continue; }
      const asking = await page.locator('#play.asking').count();
      if (asking) {
        await page.locator('#choices button.pick').first().tap();
        await page.locator('#choices button.primary').last().tap();
        continue;
      }
      const b = page.locator('#choices button:not([disabled])').first();
      if (await b.count()) { await b.tap(); continue; }
      await sleep(80);
    }
    if (!(await page.locator('#lessonOv.on').count())) bug(site, '指で1冊読む：栞の画面まで行けない', {title, taps});
    else {
      await shot(page, site + '-4-shiori');
      await overflowX(page, site, '栞の画面');
      await page.locator('#lessonOk').tap();
      await page.waitForSelector('#book.on', {timeout: 10000});
      R.info.tapBook = {title, taps, ms: now() - tt};
      log(`  指で1冊：『${title}』を ${taps}タップ・${((now() - tt) / 1000).toFixed(1)}秒で読了`);
    }
  } catch (e) { bug(site, '指で1冊読む：途中で止まった', {msg: e.message.split('\n')[0]}); }
  sortErrs(site, errs, '指で1冊読む');
  R.storage = await readStorage(page);

  // 全冊
  await page.addScriptTag({content: DRIVER});
  const ids = await page.evaluate(() => EPS.map(e => e.id));
  let list = ids;
  if (opt.quick) list = ids.filter((x, i) => i < 3 || i % 25 === 0);
  const modes = opt.choices ? ['default', 'first', 'last'] : ['default'];
  R.books = {total: ids.length, tested: list.length, modes: {}};
  // 1冊ずつ読む。「選択肢あり」は、原作と違う選択のたびに 0.35 秒待つ作りなので、別のブラウザ（記録も別）4つで手分けする
  const runList = async (pg, ids2, mode) => {
    let pass = 0;
    for (const id of ids2) {
      let r;
      try {
        r = await Promise.race([pg.evaluate(([i, m]) => window.__drive(i, m, 25000, false), [id, mode]), sleep(35000).then(() => ({id, mode, ok: false, err: '35秒たっても終わらない'}))]);
      } catch (e) { r = {id, mode, ok: false, err: 'evaluate: ' + e.message.split('\n')[0], issues: []}; }
      const js = await pg.evaluate(() => { const e = window.__errs.slice(); window.__errs.length = 0; return e; }).catch(() => []);
      js.forEach(e => (r.issues = r.issues || []).push({type: 'js', where: e.cur, msg: e.msg, at: e.at}));
      if (r.ok && !(r.issues || []).length) pass++;
      else {
        if (!r.ok) bug(site, `読めない本（${mode}）`, {id: r.id, title: r.title, err: r.err, scenes: r.scenes});
        (r.issues || []).forEach(x => (x.type === 'js' || x.type === 'text' || x.type === 'empty' || x.type === 'missing' || x.type === 'flow' ? bug : warn)(site, `本の中の表示（${mode}）: ${x.type}`, {id: r.id, title: r.title, ...x}));
      }
      if (/Target closed|crash/i.test(r.err || '')) break;
    }
    return pass;
  };
  for (const mode of modes) {
    const t1 = now(); let pass = 0;
    if (mode === 'default') pass = await runList(page, list, mode);
    else {
      const W = Math.min(4, list.length), parts = Array.from({length: W}, (_, k) => list.filter((_, i) => i % W === k));
      const counts = await Promise.all(parts.map(async part => {
        const w = await newPage(browser, base);
        w.page.on('dialog', d => d.accept().catch(() => {}));
        try {
          await w.page.goto(url, {waitUntil: 'load', timeout: 60000});
          await w.page.waitForSelector('#enter', {state: 'visible', timeout: 20000});
          await w.page.addScriptTag({content: DRIVER});
          const c = await runList(w.page, part, mode);
          sortErrs(site, w.errs, `全冊（${mode}）`);
          return c;
        } catch (e) { bug(site, `「選択肢あり」の点検が途中で止まった（${mode}）`, {msg: e.message.split('\n')[0]}); return 0; }
        finally { await w.ctx.close().catch(() => {}); }
      }));
      pass = counts.reduce((a, b) => a + b, 0);
    }
    R.books.modes[mode] = {pass, of: list.length, sec: +((now() - t1) / 1000).toFixed(1)};
    log(`  全冊（${mode === 'default' ? '選択肢なし' : mode === 'first' ? '選択肢あり・最初の選択肢' : '選択肢あり・最後の選択肢'}）: ${pass}/${list.length} 問題なし・${((now() - t1) / 1000).toFixed(1)}秒`);
    if (mode === 'default') {
      // 「問いかけに、もう一度答える」も、何冊かで
      for (const id of list.slice(0, 5)) {
        const r = await page.evaluate(([i]) => window.__drive(i, 'default', 20000, true), [id]).catch(e => ({ok: false, err: e.message}));
        if (!r.ok || (r.issues || []).length) bug(site, '「問いかけに、もう一度答える」で問題', {id, err: r.err, issues: r.issues});
      }
    }
    sortErrs(site, errs, `全冊（${mode}）`);
  }

  // 本棚のすべての表示・栞帳
  try {
    const v = await page.evaluate(() => window.__views());
    v.issues.forEach(x => bug(site, '本棚の表示: ' + x.token, x));
    R.info.choCards = v.choCards; R.info.doneAfter = v.done;
    if (v.choCards !== v.done) bug(site, '栞帳の栞の数が、読了数と合わない', {cards: v.choCards, done: v.done});
    log(`  本棚の全表示・栞帳: 問題 ${v.issues.length}・栞 ${v.choCards}枚`);
  } catch (e) { bug(site, '本棚の全表示で例外', {msg: e.message.split('\n')[0]}); }
  await shot(page, site + '-5-shelf-after');
  sortErrs(site, errs, '本棚の全表示');
  R.storageAfterAll = await readStorage(page);

  // 記録の書き出し → 別の端末（空のブラウザ）で読みこみ
  try {
    await page.evaluate(() => { openShelf(); window.scrollTo(0, document.body.scrollHeight); });
    const [dl] = await Promise.all([page.waitForEvent('download', {timeout: 15000}), page.locator('#bkExport').tap()]);
    const f = path.join(os.tmpdir(), `smoke-${site}-${process.pid}.json`);
    await dl.saveAs(f);
    const data = JSON.parse(fs.readFileSync(f, 'utf8'));
    const nd = Object.values(data.rec || {}).filter(r => r && r.date).length;
    const p2 = await newPage(browser, base);
    p2.page.on('dialog', d => d.accept().catch(() => {}));
    await p2.page.goto(url, {waitUntil: 'load'});
    await p2.page.locator('#enter').tap();
    await p2.page.waitForSelector('#shelf.on');
    await p2.page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const [fc] = await Promise.all([p2.page.waitForEvent('filechooser', {timeout: 15000}), p2.page.locator('#bkImport').tap()]);
    await fc.setFiles(f);
    await p2.page.waitForFunction(() => /読みこみました/.test(document.getElementById('toast').textContent), null, {timeout: 15000});
    const nd2 = await p2.page.evaluate(() => doneCount());
    R.info.backup = {app: data.app, exported: nd, restored: nd2, bytes: fs.statSync(f).size, name: dl.suggestedFilename()};
    if (nd2 !== nd || !nd) bug(site, '書き出した記録を、別の端末で読みこむと数が合わない', R.info.backup);
    log(`  記録の書き出し→読みこみ: ${nd}冊 → ${nd2}冊（${dl.suggestedFilename()}・${(fs.statSync(f).size / 1024).toFixed(0)}KB）`);
    sortErrs(site, p2.errs, '記録の読みこみ');
    await p2.ctx.close(); fs.rmSync(f, {force: true});
  } catch (e) { bug(site, '記録の書き出し・読みこみで止まった', {msg: e.message.split('\n')[0]}); }
  sortErrs(site, errs, '記録の書き出し');
  await ctx.close();
}

/* ---------------- 救急ゲーム ---------------- */
/* ページの中で、症例のデータを調べる（行き先のないノード、時間切れの選択の入れ忘れなど） */
const KYU_STATIC = () => {
  const P = [], W = [];
  const ids = CASES.map(c => c.id), dup = ids.filter((x, i) => ids.indexOf(x) !== i);
  if (dup.length) P.push({what: '同じ id の症例が二つ', ids: dup});
  CASES.forEach(c => {
    const where = `CASE ${c.no} ${c.title}`;
    if (!c.nodes || !c.nodes[c.start]) P.push({what: 'start のノードがない', case: where});
    if (typeof c.outcome !== 'function') P.push({what: 'outcome（結末）がない', case: where});
    if (!Array.isArray(c.debrief) || !c.debrief.length) P.push({what: 'debrief（解説）がない', case: where});
    if (!c.deep) W.push({what: '医療者向けの補足（deep）がない', case: where});
    const reach = new Set([c.start]), q = [c.start];
    const goes = (from, to, what) => {
      if (to === 'END') return;
      if (to === undefined || !c.nodes[to]) { P.push({what, case: where, node: from, next: to}); return; }
      if (!reach.has(to)) { reach.add(to); q.push(to); }
    };
    while (q.length) {
      const id = q.shift(), n = c.nodes[id]; if (!n) continue;
      if (n.mini === 'cpr') { goes(id, n.next, '胸骨圧迫のあとの行き先がない'); continue; }
      if (!n.choices) continue;   // 選択肢がなければ結末へ
      if (!n.choices.some(x => x.g === 'best')) W.push({what: '最善（best）の選択肢がない', case: where, node: id});
      const all = n.choices.concat(n.tmo ? [n.tmo] : []);
      all.forEach(ch => {
        if (!ch || typeof ch.t !== 'string') { P.push({what: '選択肢に t がない', case: where, node: id}); return; }
        if (!['best', 'ok', 'bad', 'fatal'].includes(ch.g)) P.push({what: '選択肢の評価（g）がおかしい', case: where, node: id, t: ch.t, g: ch.g});
        if (!ch.why) W.push({what: '選択肢の解説（why）がない', case: where, node: id, t: ch.t});
        if (ch.g === 'fatal' || (c.strict && ch.g !== 'best')) return;   // ここで物語が終わる
        goes(id, ch.next, '選んだあとの行き先のノードがない');
      });
      if (n.timer && !n.tmo) P.push({what: '時間制限があるのに、時間切れのときの選択（tmo）がない', case: where, node: id});
    }
    const un = Object.keys(c.nodes).filter(id => !reach.has(id));
    if (un.length) W.push({what: 'どこからも行けないノード', case: where, nodes: un});
  });
  return {P, W, n: CASES.length};
};
const KYU_DRIVER = String.raw`
window.__kyu = async function (i, strat, limitMs) {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const $ = x => document.getElementById(x);
  const issues = [], seen = new Set(), BAD = [/undefined/, /NaN/, /\$\{/, /\bnull\b/, /\[object Object\]/];
  const scan = (where, t) => { t = t || ''; for (const re of BAD) { const m = re.exec(t); if (!m) continue; const k = where + re; if (seen.has(k)) continue; seen.add(k); issues.push({where, token: m[0], ctx: t.slice(Math.max(0, m.index - 40), m.index + 40)}); } };
  window.__cur = 'case' + i + ':' + strat;
  const t0 = performance.now(); let picks = 0, taps = 0, cpr = 0;
  startCase(i);
  const c = CASES[i];
  while (!$('out').classList.contains('on')) {
    if (performance.now() - t0 > limitMs) return {i, no: c.no, title: c.title, strat, ok: false, err: 'timeout（ノード ' + (S && S.node) + '）', issues};
    scan('台詞', $('txt').textContent); scan('名前', $('name').textContent);
    if ($('sheet').classList.contains('on')) {
      if ($('cpr').style.display === 'flex') {
        if ($('cprDone').style.display !== 'block') { const t = performance.now(); window.__cprEnd(Array.from({length: 18}, (_, k) => t + k * 545)); cpr++; }
        scan('胸骨圧迫', $('cprMsg').textContent);
        $('cprDone').click(); await sleep(0); continue;
      }
      const n = C.nodes[S.node], ch = n.choices || [];
      const want = strat === 'best' ? (ch.find(x => x.g === 'best') || ch[0]) : strat === 'first' ? ch[0] : ch[ch.length - 1];
      scan('選択肢', $('sheet').innerText);
      const b = [...$('choices').querySelectorAll('button')].find(x => x.textContent === want.t);
      if (!b) return {i, no: c.no, strat, ok: false, err: '選択肢のボタンが見つからない: ' + want.t, issues};
      b.click(); picks++; await sleep(0); continue;
    }
    if (waiting) { await sleep(20); continue; }
    if (!onDone && !queue.length && !$('sheet').classList.contains('on')) { await sleep(30); if (++taps > 4000) break; continue; }
    $('box').click(); taps++;
    if (taps > 4000) return {i, no: c.no, strat, ok: false, err: '進まない', issues};
    await sleep(0);
  }
  const grade = $('outGrade').textContent, title = $('outTitle').textContent;
  scan('結末', $('out').innerText);
  let deb = '';
  if ($('toDeb') && $('toDeb').offsetParent !== null) { $('toDeb').click(); deb = $('deb').innerText; scan('振り返り', deb); }
  return {i, no: c.no, title: c.title, strat, ok: true, grade, end: title, picks, cpr, ms: Math.round(performance.now() - t0), issues, debLen: deb.length};
};
`;
async function testKyukyu(browser, base, site) {
  const R = result(site), url = base + SITES[site].dir;
  const {ctx, page, errs} = await newPage(browser, base);
  await page.addInitScript(() => { window.__fast = true; window.__notimer = true; });
  const t0 = now();
  await page.goto(url, {waitUntil: 'load'});
  await page.waitForSelector('#toMenu', {state: 'visible', timeout: 20000}).catch(() => bug(site, 'タイトル画面が出ない'));
  R.info.loadMs = now() - t0;
  sortErrs(site, errs, '読みこみ');
  await shot(page, site + '-1-title');
  const st = await page.evaluate(KYU_STATIC).catch(e => ({P: [{what: '症例データを調べられない', msg: e.message}], W: [], n: 0}));
  st.P.forEach(p => bug(site, 'データ: ' + p.what, p));
  st.W.forEach(w => warn(site, 'データ: ' + w.what, w));
  log(`  データ: 症例 ${st.n}・問題 ${st.P.length}・注意 ${st.W.length}`);
  await page.locator('#toMenu').tap();
  await page.waitForSelector('#menu.on', {timeout: 10000}).catch(() => bug(site, '症例一覧が出ない'));
  await overflowX(page, site, '症例一覧');
  const n = await page.locator('#cases .case').count();
  R.info.cases = n;
  await shot(page, site + '-2-menu');
  await page.addScriptTag({content: KYU_DRIVER});
  const cases = opt.quick ? [0, 1, 2] : [...Array(n).keys()];
  const strats = opt.choices ? ['best', 'first', 'last'] : ['best'];
  R.books = {total: n, tested: cases.length, modes: {}, ends: []};
  for (const s of strats) {
    let pass = 0; const t1 = now();
    for (const i of cases) {
      let r;
      try { r = await Promise.race([page.evaluate(([a, b]) => window.__kyu(a, b, 60000), [i, s]), sleep(70000).then(() => ({i, strat: s, ok: false, err: '70秒たっても終わらない', issues: []}))]); }
      catch (e) { r = {i, strat: s, ok: false, err: e.message.split('\n')[0], issues: []}; }
      const js = await page.evaluate(() => { const e = window.__errs.slice(); window.__errs.length = 0; return e; }).catch(() => []);
      js.forEach(e => r.issues.push({where: e.cur, token: 'JSエラー', ctx: e.msg + ' ' + (e.at || '')}));
      if (r.ok && !r.issues.length) pass++;
      if (!r.ok) bug(site, `症例が結末まで行けない（${s}）`, {case: r.no || i, title: r.title, err: r.err});
      r.issues.forEach(x => bug(site, `症例の表示（${s}）: ${x.token}`, {case: r.no || i, ...x}));
      R.books.ends.push({case: r.no, title: r.title, strat: s, grade: r.grade, end: r.end, cpr: r.cpr});
      await page.evaluate(() => { renderMenu(); show('menu'); }).catch(() => {});
    }
    R.books.modes[s] = {pass, of: cases.length, sec: +((now() - t1) / 1000).toFixed(1)};
    log(`  17症例（${s === 'best' ? '最善の選択' : s === 'first' ? '最初の選択肢' : '最後の選択肢'}）: ${pass}/${cases.length} 問題なし・${((now() - t1) / 1000).toFixed(1)}秒`);
    sortErrs(site, errs, `症例（${s}）`);
  }
  R.storage = await readStorage(page);
  await ctx.close();
}

/* ---------------- 3D迷宮 ---------------- */
async function glStats(page) {
  // 描いた直後（同じフレームの中）に、WebGL の画を読む
  return page.evaluate(() => new Promise(res => {
    const cv = document.getElementById('gl');
    const gl = cv && (cv.getContext('webgl2') || cv.getContext('webgl'));
    if (!gl) return res({err: 'WebGL の文脈が取れない'});
    requestAnimationFrame(() => {
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let n = 0, s = 0, s2 = 0; const col = new Set();
      for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) { const i = (y * w + x) * 4, L = .2126 * px[i] + .7152 * px[i + 1] + .0722 * px[i + 2]; n++; s += L; s2 += L * L; col.add((px[i] >> 4) << 8 | (px[i + 1] >> 4) << 4 | (px[i + 2] >> 4)); }
      const m = s / n;
      res({w, h, mean: +m.toFixed(1), sd: +Math.sqrt(Math.max(0, s2 / n - m * m)).toFixed(1), colors: col.size, ctx: (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) ? 'webgl2' : 'webgl'});
    });
  }));
}
async function testGame(browser, base, site) {
  const R = result(site), url = base + SITES[site].dir;
  if (THREE_MODE === 'none') { bug(site, 'three.js が用意できず、点検できない'); return; }
  const {ctx, page, errs} = await newPage(browser, base);
  const t0 = now();
  await page.goto(url, {waitUntil: 'load', timeout: 60000});
  const titleOK = await page.waitForFunction(() => { const t = document.getElementById('title'); return t && !t.hidden && document.getElementById('tNew'); }, null, {timeout: 30000}).then(() => true, () => false);
  R.info.loadMs = now() - t0;
  if (!titleOK) {
    const bootTxt = await page.evaluate(() => (document.getElementById('boot') || {}).textContent || '').catch(() => '');
    bug(site, 'タイトル画面が出ない', {boot: bootTxt});
    sortErrs(site, errs, '読みこみ'); await shot(page, site + '-1-title'); await ctx.close(); return;
  }
  R.info.three = THREE_MODE === 'local' ? 'npm の three@0.128.0（CDN はこの環境から届かない）' : 'CDN';
  sortErrs(site, errs, '読みこみ');
  await shot(page, site + '-1-title');
  await overflowX(page, site, 'タイトル');
  R.info.titleGL = await glStats(page).catch(e => ({err: e.message}));
  // はじめから
  const overlay = async () => {
    const vis = await page.evaluate(() => { const o = document.getElementById('ov'); return !!(o && !o.hidden && o.offsetParent !== null); });
    if (!vis) return false;
    const pri = page.locator('#ov .pb.pri:visible').first();
    if (await pri.count()) { await pri.tap().catch(() => {}); return true; }
    const any = page.locator('#ov button:visible').first();
    if (await any.count()) { await any.tap().catch(() => {}); return true; }
    await page.keyboard.press('Escape'); return true;
  };
  await page.locator('#tNew').tap();
  let explore = false;
  for (let k = 0; k < 60 && !explore; k++) {
    await overlay();
    explore = await page.evaluate(() => { const e = document.getElementById('explore'); return !!(e && !e.hidden); });
    if (!explore) await sleep(250);
  }
  if (!explore) { bug(site, '「はじめから」で探索の画面にならない'); }
  await shot(page, site + '-2-explore');
  const samples = [];
  const keys = ['KeyW', 'KeyW', 'KeyA', 'KeyW', 'KeyD', 'KeyS', 'KeyW', 'KeyQ', 'KeyE', 'Space'];
  const tEnd = now() + opt.gameSec * 1000; let k = 0, ovN = 0;
  while (now() < tEnd) {
    if (await overlay()) { ovN++; await sleep(200); continue; }
    const key = keys[k++ % keys.length];
    if (key === 'Space') await page.keyboard.press('Space');
    else { await page.keyboard.down(key); await sleep(350 + (k % 4) * 150); await page.keyboard.up(key); }
    if (k % 6 === 0) {
      // 画面の下半分を指でなぞる（スティック）
      const vp = page.viewportSize();
      await page.mouse.move(vp.width / 2, vp.height * .75); await page.mouse.down();
      await page.mouse.move(vp.width / 2 + 30, vp.height * .75 - 50, {steps: 6}); await sleep(400); await page.mouse.up();
    }
    if (k % 5 === 0) samples.push(await glStats(page).catch(e => ({err: e.message})));
  }
  samples.push(await glStats(page).catch(e => ({err: e.message})));
  await shot(page, site + '-3-after');
  // 一騎打ち（別の画面＝iframe）も、弱い魔物を相手に一度だけ開いてみる
  try {
    while (await overlay()) await sleep(200);
    const started = await page.evaluate(() => {
      if (typeof openDuel !== 'function' || typeof MODE === 'undefined' || MODE !== 'explore' || !G) return 'skip:' + (typeof MODE !== 'undefined' ? MODE : '?');
      const sp = MON.blob1 ? 'blob1' : Object.keys(MON)[0];
      openDuel({list: [{sp, rank: 0}], first: null, msg: null});
      return 'ok:' + sp;
    });
    if (!started.startsWith('ok')) warn(site, '一騎打ちを開けなかった（点検の都合）', {state: started});
    else {
      const td = now(); let ended = false, sawDuel = false;
      while (now() - td < 90000) {
        const st = await page.evaluate(() => ({mode: MODE, ov: (() => { const o = document.getElementById('ov'); return !!(o && !o.hidden && o.offsetParent !== null); })(), frame: !!(document.getElementById('duelw') && document.getElementById('duelw').className !== 'idle')}));
        if (st.mode === 'duel' && st.frame) sawDuel = true;
        if (sawDuel && st.mode !== 'duel') { ended = true; break; }
        if (st.ov) { await overlay(); continue; }
        // 一騎打ちは、何もしなければ「方針」どおりに自動で戦う。指で押し続けると手動の前進になるので、触らずに待つ
        await sleep(1000);
      }
      await shot(page, site + '-4-duel');
      R.info.duel = {opened: sawDuel, ended, sec: +((now() - td) / 1000).toFixed(1)};
      if (!sawDuel) bug(site, '一騎打ちの画面が開かない');
      else if (!ended) warn(site, '一騎打ちが90秒で終わらなかった', {foe: await page.evaluate(() => { try { return DUEL && DUEL.foes.map(f => f.n + ' HP' + (f.hpNow ?? f.hp) + '/' + f.mhp); } catch (e) { return '?'; } }).catch(() => '?')});
      log(`  一騎打ち: ${sawDuel ? '開いた' : '開かない'}・${ended ? '決着して探索に戻った' : '90秒で決着せず'}（${R.info.duel.sec}秒）`);
    }
  } catch (e) { warn(site, '一騎打ちの点検で例外', {msg: e.message.split('\n')[0]}); }
  const good = samples.filter(s => s && !s.err && s.sd > 3 && s.colors > 8);
  R.info.gl = {samples: samples.length, drawn: good.length, last: samples[samples.length - 1], overlays: ovN, mode: await page.evaluate(() => typeof MODE !== 'undefined' ? MODE : '?').catch(() => '?')};
  if (!good.length) bug(site, '3D が描けていない（画面が真っ黒か一色）', {samples: samples.slice(-3)});
  log(`  3D: ${good.length}/${samples.length} 回の確認で描画あり（${(samples[samples.length - 1] || {}).ctx || '?'}・最後 ${JSON.stringify(samples[samples.length - 1])}）・ふさがった画面 ${ovN}回`);
  sortErrs(site, errs, `探索を${opt.gameSec}秒`);
  R.storage = await readStorage(page);
  await ctx.close();
}

/* ---------------- 読みこみの速さ ---------------- */
async function perfOnce(browser, base, site, throttled) {
  const url = base + SITES[site].dir;
  const ctx = await browser.newContext({...devices['iPhone 13'], ignoreHTTPSErrors: true});
  await routeThree(ctx);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', {cacheDisabled: true});
  if (throttled) {
    await cdp.send('Network.emulateNetworkConditions', {offline: false, latency: 170, downloadThroughput: 9e6 / 8, uploadThroughput: 1.5e6 / 8});
    await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});
  }
  const reqs = new Map(); let bytes = 0;
  cdp.on('Network.requestWillBeSent', e => reqs.set(e.requestId, {url: e.request.url}));
  cdp.on('Network.responseReceived', e => { const r = reqs.get(e.requestId); if (r) { r.proto = e.response.protocol; r.status = e.response.status; } });
  cdp.on('Network.loadingFinished', e => { const r = reqs.get(e.requestId); if (r) r.enc = e.encodedDataLength; bytes += e.encodedDataLength; });
  cdp.on('Network.loadingFailed', e => { const r = reqs.get(e.requestId); if (r) r.failed = e.errorText; });
  const t0 = now();
  await page.goto(url, {waitUntil: 'load', timeout: 180000});
  const loadWall = now() - t0;
  const sel = SITES[site].kind === 'read' ? '#enter' : SITES[site].kind === 'kyukyu' ? '#toMenu' : '#tNew';
  await page.waitForSelector(sel, {state: 'visible', timeout: 120000}).catch(() => {});
  const ready = now() - t0;
  await sleep(300);
  const nav = await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return n ? {dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd)} : {}; });
  // 生のサイズと、gzip にしたときのサイズ（GitHub Pages は gzip で送る）
  let raw = 0, gz = 0, same = 0, ext = 0, extB = 0, fontB = 0, fontN = 0;
  for (const r of reqs.values()) {
    if (!r.url.startsWith(base) && !THREE_RE.test(r.url)) { extB += r.enc || 0; if (/fonts\.(gstatic|googleapis)\.com/.test(r.url)) { fontB += r.enc || 0; fontN++; } }
    if (r.url.startsWith(base)) {
      same++;
      try { let f = path.join(ROOT, decodeURIComponent(new URL(r.url).pathname)); if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); const e = fileEntry(f); raw += e.raw.length; gz += /\.(mp3|png|jpg|webp|woff2)$/i.test(f) ? e.raw.length : gzOf(e).length; } catch (e) {}
    } else if (THREE_RE.test(r.url) && THREE_MODE === 'local') {
      same; ext++;
      const u = new URL(r.url), rel = u.hostname === 'cdnjs.cloudflare.com' ? path.join('build', path.basename(u.pathname)) : u.pathname.replace('/npm/three@0.128.0/', '');
      try { const e = fileEntry(path.join(THREE_DIR, rel)); raw += e.raw.length; gz += gzOf(e).length; } catch (e) {}
    } else ext++;
  }
  await ctx.close();
  return {requests: reqs.size, sameOrigin: same, external: ext, transferKB: Math.round(bytes / 1024), externalKB: Math.round(extB / 1024), fontKB: Math.round(fontB / 1024), fontFiles: fontN, rawKB: Math.round(raw / 1024), gzipKB: Math.round(gz / 1024), dcl: nav.dcl, load: nav.load, loadWall, ready};
}
async function testPerf(browser, base, site) {
  const R = result(site);
  try {
    R.perf.fast = await perfOnce(browser, base, site, false);
    R.perf.slow = await perfOnce(browser, base, site, true);
    const s = R.perf.slow;
    log(`  速さ: そのまま ${R.perf.fast.ready}ms／遅い回線とCPU ${(s.ready / 1000).toFixed(1)}秒（${s.requests}件・自サイト ${s.sameOrigin}件 生${s.rawKB}KB→gzip${s.gzipKB}KB・外部 ${s.external}件 ${s.externalKB}KB うちフォント${s.fontFiles}件 ${s.fontKB}KB）`);
  } catch (e) { warn(site, '速さを測れなかった', {msg: e.message.split('\n')[0]}); }
}

/* ---------------- 実行 ---------------- */
const pad = (s, n) => { s = String(s); const w = [...s].reduce((a, c) => a + (/[　-鿿＀-￯]/.test(c) ? 2 : 1), 0); return s + ' '.repeat(Math.max(0, n - w)); };
(async () => {
  const T0 = now();
  const {srv, base, h2} = await startServer();
  log(`配信: ${base}（${h2 ? 'HTTP/2＋gzip' : 'HTTP/1.1'}）　リポジトリ: ${ROOT}`);
  const browser = await chromium.launch({headless: !opt.headed, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']});
  if (RUN.some(s => SITES[s].kind === 'game')) { await decideThree(browser); log(`three.js: ${THREE_MODE === 'local' ? 'CDN に届かないので npm の同じ版（three@0.128.0）を使う' : THREE_MODE}`); }
  for (const site of RUN) {
    const S = SITES[site], t = now();
    log(`\n■ ${S.name}（${site}）`);
    result(site);
    if (opt.only !== 'perf') {
      try {
        if (S.kind === 'read') await testReading(browser, base, site);
        else if (S.kind === 'kyukyu') await testKyukyu(browser, base, site);
        else await testGame(browser, base, site);
      } catch (e) { bug(site, '点検そのものが途中で止まった', {msg: e.message.split('\n').slice(0, 2).join(' ')}); }
    }
    if (opt.perf) await testPerf(browser, base, site);
    const nf = NOTFOUND.splice(0);
    [...new Set(nf)].forEach(p => bug(site, 'サーバーに無いファイルを読もうとした（404）', {path: p}));
    result(site).sec = +((now() - t) / 1000).toFixed(1);
  }
  await browser.close(); srv.close();

  // まとめの表
  log('\n================ まとめ ================');
  log(pad('サイト', 24) + pad('通った数（読み方ごと）', 24) + pad('問題', 6) + pad('注意', 6) + pad('読みこみ(遅)', 14) + '自サイトの量(gzip)');
  let bad = 0;
  for (const site of RUN) {
    const R = RESULTS[site], m = R.books && R.books.modes ? Object.values(R.books.modes) : [];
    const same = m.length && m.every(x => x.pass === m[0].pass && x.of === m[0].of);
    const books = m.length ? (same ? `${m[0].pass}/${m[0].of}` + (m.length > 1 ? ` ×${m.length}` : '') : m.map(x => `${x.pass}/${x.of}`).join('・'))
      : (R.info.gl ? `3D ${R.info.gl.drawn}/${R.info.gl.samples}` + (R.info.duel ? `・一騎打ち${R.info.duel.ended ? '○' : R.info.duel.opened ? '△' : '×'}` : '') : '-');
    bad += R.bugs.length;
    log(pad(R.name, 24) + pad(books, 24) + pad(R.bugs.length, 6) + pad(R.warns.length, 6) + pad(R.perf.slow ? (R.perf.slow.ready / 1000).toFixed(1) + '秒' : '-', 14) + (R.perf.slow ? R.perf.slow.gzipKB + 'KB' : '-'));
  }
  for (const site of RUN) {
    const R = RESULTS[site];
    if (!R.bugs.length) continue;
    log(`\n▼ ${R.name} の問題（${R.bugs.length}件。先頭20件）`);
    R.bugs.slice(0, 20).forEach(b => log('  - ' + b.what + '  ' + JSON.stringify(Object.fromEntries(Object.entries(b).filter(([k]) => k !== 'what'))).slice(0, 400)));
  }
  log(`\n${bad ? '問題あり' : '問題なし'}・${((now() - T0) / 1000).toFixed(0)}秒`);
  if (opt.json) fs.writeFileSync(opt.json, JSON.stringify({at: new Date().toISOString(), base, h2, three: THREE_MODE, opt, results: RESULTS}, null, 1));
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(3); });

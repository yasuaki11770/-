/* 読書の4サイト（名作のなかへ・午後の書斎・川村さんへの贈り物・古代図書館）の、
   ホーム画面のアイコン（icon-180/192/512.png）と manifest.webmanifest を作る。
   使い方: node tools/icons/make_icons.js   （リポジトリの一番上で。Playwright の Chromium で絵を描く）
   アイコンの絵は、各サイトの表紙と同じ：背景の色、案内役（ミネル先生・マスター）。
   案内役の絵は dokusho/engine.js（ミネル先生）と gogo/engine.js（マスター）の OWL から取りだす。 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..');
const svgOf = f => {
  const m = fs.readFileSync(path.join(ROOT, f), 'utf8').match(/const OWL = `(<svg[\s\S]*?<\/svg>)`/);
  if (!m) throw new Error('案内役の絵が見つかりません: ' + f);
  return m[1];
};
const OWL = svgOf('dokusho/engine.js'), MASTER = svgOf('gogo/engine.js');

// 背景は表紙（#title）と同じ放射グラデーション。night は manifest の background_color にも使う
const SITES = [
  { dir: 'dokusho',   name: '名作のなかへ',       short: '名作のなかへ', hi: '#2b3762', night: '#151c33', who: [OWL] },
  { dir: 'gogo',      name: '午後の書斎',         short: '午後の書斎',   hi: '#4a3424', night: '#1c1511', who: [MASTER] },
  { dir: 'okurimono', name: '川村さんへの贈り物', short: '贈り物の書斎', hi: '#27424a', night: '#10191c', who: [MASTER] },
  { dir: 'kodai',     name: '古代図書館',         short: '古代図書館',   hi: '#3d3550', night: '#15131c', who: [OWL, MASTER] },
];

const page = s => `<!doctype html><meta charset="utf-8"><style>
html,body{margin:0;background:${s.night}}
.i{width:512px;height:512px;position:relative;overflow:hidden;
  background:radial-gradient(ellipse at 50% 34%,${s.hi} 0%,${s.night} 72%)}
.glow{position:absolute;left:50%;top:50%;width:330px;height:330px;transform:translate(-50%,-50%);border-radius:50%;
  background:radial-gradient(circle,#ffcf7a3d 0%,#ffcf7a14 45%,#ffcf7a00 70%)}
.who{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:${s.who.length > 1 ? 0 : 0}px}
.who svg{width:${s.who.length > 1 ? 196 : 300}px;height:${s.who.length > 1 ? 196 : 300}px;filter:drop-shadow(0 0 26px #ffcf7a55)}
.shelf{position:absolute;left:96px;right:96px;bottom:${s.who.length > 1 ? 136 : 92}px;height:5px;border-radius:3px;background:linear-gradient(90deg,#d9a44100,#d9a441cc 20%,#ffcf7a 50%,#d9a441cc 80%,#d9a44100)}
</style><div class="i"><div class="glow"></div><div class="who">${s.who.join('')}</div><div class="shelf"></div></div>`;

(async () => {
  const browser = await chromium.launch();
  for (const s of SITES) {
    const out = path.join(ROOT, s.dir);
    for (const px of [512, 192, 180]) {
      const ctx = await browser.newContext({ viewport: { width: 512, height: 512 }, deviceScaleFactor: px / 512 });
      const p = await ctx.newPage();
      await p.setContent(page(s));
      await p.locator('.i').screenshot({ path: path.join(out, `icon-${px}.png`) });
      await ctx.close();
    }
    const manifest = {
      id: './', name: s.name, short_name: s.short, lang: 'ja',
      start_url: './', scope: './', display: 'standalone',
      background_color: s.night, theme_color: s.night,
      icons: [
        { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    };
    fs.writeFileSync(path.join(out, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2) + '\n');
    console.log(`${s.dir}: icon-180/192/512.png と manifest.webmanifest を作りました`);
  }
  await browser.close();
})();

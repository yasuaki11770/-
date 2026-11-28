"""川村さんへの贈り物に添えるカード ― QR コードを作りなおし、card.html から PDF と PNG を作る
   使い方: python3 okurimono/card/make_card.py
   作るもの: qr.svg（サイトの QR）／kawamura_card.pdf（はがき 100×148mm・表と裏の2ページ）／
            card_a4.pdf（A4 横一枚に「裏｜表」、トンボつき）／card_front.png・card_back.png（見本）
   必要なもの: pip install qrcode（QR を作る）、zxing-cpp（読み取りの確認。なければ確認を飛ばす）、
              node と Playwright の Chromium（このリポジトリの作業環境に入っているもの）
   カードの文や絵を直すときは card.html を直して、これを実行しなおす。 """
import json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
URL = 'https://yasuaki11770.github.io/-/okurimono/'
MM = 72 / 25.4   # PDF の 1mm（ポイント）


def make_qr():
    import qrcode
    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_H, border=4)
    qr.add_data(URL)
    qr.make(fit=True)
    m = qr.get_matrix()          # まわりの余白（4マス）こみ
    n = len(m)
    d = []
    for y, row in enumerate(m):  # 横に続く黒マスを一本の長方形にまとめる
        x = 0
        while x < n:
            if row[x]:
                x0 = x
                while x < n and row[x]:
                    x += 1
                d.append(f'M{x0} {y}h{x - x0}v1h-{x - x0}z')
            else:
                x += 1
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n} {n}" shape-rendering="crispEdges">'
           f'<rect width="{n}" height="{n}" fill="#fff"/><path d="{"".join(d)}" fill="#1f160e"/></svg>\n')
    with open(os.path.join(HERE, 'qr.svg'), 'w') as f:
        f.write(svg)
    print(f'qr.svg: version {qr.version}, {n}×{n} マス（誤り訂正 H）')


RENDER = r"""
const { chromium } = require('playwright');
const path = require('path');
const dir = process.argv[1];
const url = 'file://' + path.join(dir, 'card.html');
const ready = async p => {
  await p.evaluate(async () => {
    await document.fonts.ready;
    const txt = document.body.innerText;
    await Promise.all(["800 27pt 'Shippori Mincho'", "600 10.5pt 'Shippori Mincho'", "700 10.5pt 'Shippori Mincho'",
      "400 10pt 'BIZ UDPMincho'", "700 10pt 'BIZ UDPMincho'", "700 9.5pt 'Zen Maru Gothic'"].map(f => document.fonts.load(f, txt)));
    await Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
  });
  await p.waitForTimeout(400);
  return p.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family).filter((v, i, a) => a.indexOf(v) === i));
};
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ deviceScaleFactor: 2, viewport: { width: 900, height: 1300 } });
  await p.goto(url);
  const fonts = await ready(p);
  await p.pdf({ path: path.join(dir, 'kawamura_card.pdf'), preferCSSPageSize: true, printBackground: true });
  await p.evaluate(() => document.body.classList.add('shot'));
  await p.locator('.side.front').screenshot({ path: path.join(dir, 'card_front.png') });
  await p.locator('.side.back').screenshot({ path: path.join(dir, 'card_back.png') });
  const q = await b.newPage({ viewport: { width: 1200, height: 900 } });
  await q.goto(url + '?a4');
  await ready(q);
  await q.pdf({ path: path.join(dir, 'card_a4.pdf'), preferCSSPageSize: true, printBackground: true });
  await q.screenshot({ path: path.join(dir, '.a4_preview.png'), fullPage: true });
  console.log(JSON.stringify({ fonts }));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
"""


def render():
    r = subprocess.run(['node', '-e', RENDER, HERE], capture_output=True, text=True)
    if r.returncode:
        sys.exit('描画に失敗しました:\n' + r.stderr)
    fonts = json.loads(r.stdout.strip().splitlines()[-1])['fonts']
    print('読みこんだ字体:', '、'.join(fonts))
    for need in ('Shippori Mincho', 'BIZ UDPMincho', 'Zen Maru Gothic'):
        if need not in fonts:
            print(f'  ※ {need} が読みこめませんでした（ネットにつながっているか確かめてください）')


def check():
    try:
        from pypdf import PdfReader
        for name, want in (('kawamura_card.pdf', [(100, 148)] * 2), ('card_a4.pdf', [(297, 210)])):
            pages = PdfReader(os.path.join(HERE, name)).pages
            got = [(round(float(pg.mediabox.width) / MM), round(float(pg.mediabox.height) / MM)) for pg in pages]
            print(f'{name}: {len(pages)}ページ', '・'.join(f'{w}×{h}mm' for w, h in got), '' if got == want else f'  ※ 期待は {want}')
    except ImportError:
        print('（pypdf がないので、PDF の大きさの確認を飛ばしました）')
    try:
        import zxingcpp
        from PIL import Image
    except ImportError:
        print('（zxing-cpp がないので、QR の読み取り確認を飛ばしました）')
        return
    img = Image.open(os.path.join(HERE, 'card_back.png'))
    texts = [r.text for r in zxingcpp.read_barcodes(img)]
    ok = URL in texts
    print('QR の読み取り（裏の見本）:', '○ ' + URL if ok else f'× 読めない（{texts}）')
    if not ok:
        sys.exit(1)


if __name__ == '__main__':
    make_qr()
    render()
    check()
    a4p = os.path.join(HERE, '.a4_preview.png')
    if os.path.exists(a4p) and not os.environ.get('KEEP_PREVIEW'):
        os.remove(a4p)

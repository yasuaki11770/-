"""ヤスの1年目 ポケット英語カード ― card.html と pocket_card_a4.pdf・preview.png を作る
   使い方: python3 make_card.py   （同じフォルダの card.html などを作りなおす。Node と Playwright の Chromium を使う）
   ・台詞はゲームのデータ（yasu1/index.html の <script id="gd">）から、英語の一文をそのまま探して、日本語もそのまま写す（見つからなければ止まる）
   ・A4 横に 8 枚のカード（68×96mm）。トンボに合わせて切る """
import html, json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.environ.get('LEARN_JSON', '')   # 空なら、ゲーム本体（../index.html）の中のデータを読む

# グループ名、色（band）、英語の一文（ゲームの台詞と完全に同じ文）
GROUPS = [
    ('緊急・からだ', 'clay', [
        'Please call 911!',
        "A man collapsed, and he's unconscious.",
        'Are you okay? Is anyone hurt?',
        "I'm not feeling well tonight. Where's the nearest emergency room?",
        'I have a sore throat and a fever.',
        'No drug allergies.',
    ]),
    ('聞き返す・電話', 'pine', [
        'Sorry, please say that again slowly.',
        'Sorry, could you slow down a little?',
        'Could you call me back?',
        'Could you email me the details?',
        "I'd like to reschedule my appointment.",
    ]),
    ('お店・レストラン', 'pine', [
        'Two, please.',
        'Just water for now, thanks.',
        'For here, please. Can I pay with my card?',
        'To go, please.',
        'Could we get the check, please?',
        "I think this isn't what I ordered.",
    ]),
    ('銀行・手続き', 'pine', [
        "I'd like to open a bank account.",
        'Is there a monthly fee?',
        'My card was just declined at a store.',
        'I lost my card. Can you freeze it?',
        'Could I get that in writing, please?',
    ]),
    ('道・交通', 'pine', [
        "Excuse me, I think I'm lost.",
        'Which bus should I take?',
        'How much is the fare?',
        'So, two blocks down and then left?',
        'My phone is about to die.',
    ]),
    ('家・アパート', 'pine', [
        "My AC isn't working.",
        "There's no hot water.",
        'The sink is clogged.',
        "It's okay to go in if I'm not home.",
        'How do I pay my rent?',
    ]),
    ('ラボ・職場', 'pine', [
        'Do you mind if I take notes?',
        'When is the deadline?',
        'Do you need a hand with that?',
        'Is it okay if I use the centrifuge now?',
        "I'm heading out. See you tomorrow.",
    ]),
    ('あいさつ・雑談', 'pine', [
        "How's it going?",
        'Pretty good, thanks. How about you?',
        'Nice meeting you. Have a good day!',
        "No worries. It's fine.",
        "That's very kind of you.",
    ]),
]


def lookup(L):
    """英語の一文 → (日本語, ミッション番号)。ヤスの台詞（keys）を先に、なければ聞き取り（ear）から"""
    idx = {}
    for m in L['m']:
        for k in m['keys']:
            idx.setdefault(k[1], (k[0], m['id']))
    for m in L['m']:
        for e in m['ear']:
            if e[1]:
                idx.setdefault(e[0], (e[1], m['id']))
    return idx


def build():
    L = json.load(open(DATA, encoding='utf-8')) if DATA else json.loads(re.search(r'<script[^>]*id="gd"[^>]*>(.*?)</script>', open(os.path.join(HERE, '..', 'index.html'), encoding='utf-8').read(), re.S).group(1))
    idx = lookup(L)
    cards, missing = [], []
    for name, band, lines in GROUPS:
        rows = []
        for en in lines:
            if en not in idx:
                missing.append(en)
                continue
            rows.append((en, idx[en][0], idx[en][1]))
        cards.append((name, band, rows))
    if missing:
        sys.exit('ゲームのデータに見つからない文: ' + ' / '.join(missing))
    esc = html.escape
    body = ''.join(f'''<section class="card {band}">
  <header><span class="kick">ヤスの1年目　ポケット英語カード</span><h2><b class="no">{i + 1}</b>{esc(name)}</h2></header>
  <ol class="lines">{''.join(f'<li><p class="en">{esc(en)}</p><p class="jp">{esc(jp)}</p></li>' for en, jp, _ in rows)}</ol>
  <footer>台詞はゲーム『ヤスの1年目』から</footer>
</section>''' for i, (name, band, rows) in enumerate(cards))
    page = f'''<!doctype html>
<html lang="ja"><head><meta charset="utf-8">
<title>ヤスの1年目 ポケット英語カード</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Zen+Maru+Gothic:wght@500;700&family=Atkinson+Hyperlegible:wght@400;700&display=block" rel="stylesheet">
<style>
@page{{size:297mm 210mm;margin:0}}
:root{{--paper:#f8faf9;--paper2:#eef3f1;--ink:#1c2926;--ink2:#566561;--line:#c7d2ce;--pine:#2d5c4f;--clay:#b04f2c;--gold:#e3bd45}}
*{{box-sizing:border-box;margin:0;padding:0}}
html,body{{background:#fff}}
.sheet{{width:297mm;height:210mm;position:relative;display:grid;grid-template-columns:repeat(4,68mm);grid-template-rows:repeat(2,96mm);column-gap:4mm;row-gap:4mm;padding:7mm 6.5mm}}
.card{{width:68mm;height:96mm;background:var(--paper);border-radius:2.5mm;overflow:hidden;display:flex;flex-direction:column;position:relative;outline:.2mm solid var(--line);outline-offset:-.1mm}}
.card header{{padding:2.6mm 3.2mm 2.2mm;color:#f6fbf8}}
.card.pine header{{background:var(--pine)}}
.card.clay header{{background:var(--clay)}}
.kick{{display:block;font:500 8pt/1.2 "Zen Maru Gothic",sans-serif;opacity:.92}}
h2{{font:700 12.5pt/1.2 "Zen Maru Gothic",sans-serif;margin-top:1mm;display:flex;align-items:center;gap:2mm}}
.no{{display:inline-grid;place-items:center;width:5.6mm;height:5.6mm;border-radius:50%;background:var(--gold);color:var(--ink);font:800 9pt/1 "Bricolage Grotesque",sans-serif;flex:none}}
.lines{{list-style:none;padding:2mm 3.2mm 0;flex:1;display:flex;flex-direction:column;justify-content:space-evenly;gap:.8mm}}
.lines li{{border-left:.8mm solid var(--line);padding-left:2mm}}
.card.clay .lines li:first-child{{border-left-color:var(--clay)}}
.en{{font:700 var(--en,10pt)/1.22 "Atkinson Hyperlegible",Arial,sans-serif;color:var(--ink)}}
.card.clay li:first-child .en{{font-size:13pt;color:var(--clay)}}
.jp{{font:500 8.2pt/1.3 "Zen Maru Gothic",sans-serif;color:var(--ink2);margin-top:.4mm}}
.card footer{{font:500 8pt/1.2 "Zen Maru Gothic",sans-serif;color:var(--ink2);padding:1.6mm 3.2mm 2.2mm;text-align:right}}
/* トンボ（切る位置の目印）：カードの角の外側に、細い線 */
.mark{{position:absolute;background:#7d8a86}}
</style></head><body>
<div class="sheet" id="sheet">{body}</div>
<script>
// トンボ：各カードの四隅の外側に、長さ3mmの線を描く
(() => {{
  const s = document.getElementById('sheet'), mm = v => v + 'mm';
  const X = [6.5], Y = [7];
  for (let c = 0; c < 4; c++) X.push(6.5 + c * 72, 6.5 + c * 72 + 68);
  for (let r = 0; r < 2; r++) Y.push(7 + r * 100, 7 + r * 100 + 96);
  const xs = [...new Set(X)], ys = [...new Set(Y)], len = 3, gap = .6;
  const add = (l, t, w, h) => {{ const d = document.createElement('i'); d.className = 'mark'; Object.assign(d.style, {{left: mm(l), top: mm(t), width: mm(w), height: mm(h)}}); s.appendChild(d); }};
  for (const x of xs) {{ add(x - .1, 7 - gap - len, .2, len); add(x - .1, 203 + gap, .2, len); }}
  for (const y of ys) {{ add(6.5 - gap - len, y - .1, len, .2); add(290.5 + gap, y - .1, len, .2); }}
}})();
</script>
</body></html>'''
    open(os.path.join(HERE, 'card.html'), 'w', encoding='utf-8').write(page)
    return cards


RENDER = r'''
const { chromium } = require('playwright');
(async () => {
  const dir = process.argv[2];
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1123, height: 794 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  await p.goto('file://' + dir + '/card.html', { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  // あふれ確認：はみ出すカードは英語の文字を少しずつ小さく（8.5pt まで）
  const fit = await p.evaluate(() => {
    const out = [];
    for (const card of document.querySelectorAll('.card')) {
      const ol = card.querySelector('.lines'); let pt = 10;
      const over = () => ol.scrollHeight > ol.clientHeight + 1 || [...card.querySelectorAll('li')].some(li => li.getBoundingClientRect().bottom > card.querySelector('footer').getBoundingClientRect().top + .5);
      while (over() && pt > 8.5) { pt -= .25; card.style.setProperty('--en', pt + 'pt'); }
      out.push({ title: card.querySelector('h2').textContent, pt, over: over() });
    }
    return out;
  });
  console.log(JSON.stringify(fit));
  await p.screenshot({ path: dir + '/preview.png', fullPage: true });
  await p.pdf({ path: dir + '/pocket_card_a4.pdf', preferCSSPageSize: true, printBackground: true });
  await b.close();
})();
'''

if __name__ == '__main__':
    cards = build()
    js = os.path.join(HERE, 'render.cjs')
    open(js, 'w', encoding='utf-8').write(RENDER)
    r = subprocess.run(['node', js, HERE], capture_output=True, text=True)
    print(r.stdout.strip() or r.stderr.strip())
    if r.returncode:
        sys.exit(r.returncode)
    print(f'カード {len(cards)} 枚・台詞 {sum(len(c[2]) for c in cards)} 行 → card.html / pocket_card_a4.pdf / preview.png')

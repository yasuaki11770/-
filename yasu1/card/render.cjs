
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

#!/usr/bin/env python3
"""calcio/src/ の部品をつないで calcio/index.html を作る。
できた1枚は、GitHub Pages でも、Claude のアーティファクトでも、そのまま使える。"""
import pathlib
d = pathlib.Path(__file__).parent
s = d / 'src'
JS = ['data', 'dmath', 'asset', 'timeline', 'skills', 'human', 'motion', 'engine', 'play', 'grow', 'league', 'store', 'cards', 'sound',
      'rec', 'stage', 'view', 'cam', 'show', 'talk', 'lab', 'watch', 'zukan', 'main']
THREE = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'
rd = lambda f: (s / f).read_text(encoding='utf-8').rstrip('\n')
js = '\n'.join(rd(f + '.js') for f in JS)
assert '</script' not in js
out = (rd('head.html') + '\n<style>\n' + rd('style.css') + '\n</style>\n</head>\n<body>\n' + rd('body.html')
       + f'\n<script src="{THREE}"></script>\n<script>\n' + js + '\n</script>\n</body>\n</html>\n')
(d / 'index.html').write_text(out, encoding='utf-8')
print('calcio/index.html', len(out.encode()), 'bytes')

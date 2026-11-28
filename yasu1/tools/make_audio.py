"""ヤスの1年目 ― 英語の台詞の音声を、Kokoro（オープンな音声合成 Kokoro-82M。Apache-2.0）で作る
   使い方:  pip install kokoro-onnx soundfile   （ffmpeg も使う）
            python3 yasu1/tools/make_audio.py              # 全部（4コアで1時間ほど）
            python3 yasu1/tools/make_audio.py e01 ala1     # 束（パック）を選んで作りなおす
   作るもの: yasu1/audio/<束>.mp3（台詞をつないだ mp3）と、yasu1/index.html の音声の索引（<script id="aud">）
   ・台詞の一覧と束の分け方は、index.html の索引と同じ。台詞の元の英文（大文字・小文字）は、ゲームのデータ（gd）から取る
   ・声：ヤスは am_michael。登場人物は、台詞の多い人から順に評価の高い声を割り当て、ほかは名前から決める（同じ人物は、どの日も同じ声）。
     話し方（who.st）に fast があれば少し速く、slow・careful なら少し遅く、british ならイギリス英語の声
   ・音量は台詞ごとにそろえる。索引の時間には前後に少し余白をとる（mp3 の頭の遅れで、言葉の頭や終わりが切れないように）
   ・モデル（kokoro-v1.0.onnx と voices-v1.0.bin）は、なければ GitHub から ~/.cache/kokoro-onnx（KOKORO_DIR）に取ってくる """
import collections, hashlib, json, os, re, subprocess, sys, time, urllib.request
from concurrent.futures import ProcessPoolExecutor, as_completed
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
Y = os.path.dirname(HERE)
PAGE, OUT = os.path.join(Y, 'index.html'), os.path.join(Y, 'audio')
MD = os.environ.get('KOKORO_DIR', os.path.expanduser('~/.cache/kokoro-onnx'))
URL = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'
MODEL, VOICES = 'kokoro-v1.0.onnx', 'voices-v1.0.bin'
SR = 24000
LEAD, GAP, PRE, POST = 0.12, 0.32, 0.08, 0.2   # 束の頭の無音・台詞の間・索引の前の余白・後ろの余白（秒）
QUALITY = os.environ.get('MP3_Q', '5')           # LAME の VBR（0 が最高。5 で話し声はじゅうぶん）

ME = 'am_michael'                                 # ヤス
FEM = ['af_heart', 'af_bella', 'af_nicole', 'af_aoede', 'af_kore', 'af_sarah', 'af_nova', 'af_alloy']   # 評価の高い順
MAL = ['am_fenrir', 'am_puck', 'am_fenrir+am_puck', 'am_eric', 'am_liam', 'am_onyx', 'am_echo', 'am_puck+am_eric']
BRF, BRM = ['bf_emma', 'bf_isabella'], ['bm_george', 'bm_fable']


def norm(t):   # index.html の normKey と同じ
    t = str(t or '').lower().replace('’', "'").replace('‘', "'").replace('“', '"').replace('”', '"')
    return re.sub(r'\s+', ' ', t).strip()


def sentence_case(t):   # 元の英文が見つからない台詞（実行時に組み立てる文）は、文頭と I を大文字に
    t = re.sub(r"(^|[.!?]\s+)([a-z])", lambda m: m.group(1) + m.group(2).upper(), t)
    t = re.sub(r"\bi\b", 'I', t)
    return re.sub(r"\bid (badge|card)\b", r'ID \1', t)


def blk(s, i):
    return re.search(r'(<script[^>]*id="%s"[^>]*>)(.*?)(</script>)' % i, s, re.S)


def h(s):
    return int(hashlib.md5(s.encode()).hexdigest(), 16)


def plan(D, A):
    """索引の鍵（話者|台詞）ごとに、(元の英文, 声, 速さ) を決める"""
    orig = {}

    def walk(x):
        if isinstance(x, str):
            k = norm(x)
            if k and (k not in orig or (orig[k] == orig[k].lower() and x != x.lower())):
                orig[k] = x
        elif isinstance(x, list):
            for y in x: walk(y)
        elif isinstance(x, dict):
            for y in x.values(): walk(y)
    walk(D)
    who = {'n%s' % m['id']: m['who'] for m in D['m']}
    who.update({'x%s' % c['id']: {'n': c['name'], 'g': c['g'], 'st': c.get('role', '')} for c in D['c']})
    who['wf'] = {'n': '(southern woman)', 'g': 'f', 'st': 'southern'}
    who['wm'] = {'n': '(southern man)', 'g': 'm', 'st': 'southern'}
    lines, brit = collections.Counter(), set()
    for k in A['idx']:
        w = who.get(k.split('|', 1)[0])
        if w:
            lines[(w['n'], w['g'])] += 1
            if 'british' in str(w.get('st', '')).lower(): brit.add((w['n'], w['g']))
    voice, used = {}, {'f': 0, 'm': 0}
    for (n, g), _ in lines.most_common():
        if (n, g) in brit:
            pool = BRF if g == 'f' else BRM
            voice[(n, g)] = pool[h(n) % len(pool)]
            continue
        pool = FEM if g == 'f' else MAL
        voice[(n, g)] = pool[used[g]] if used[g] < len(pool) else pool[h(n) % len(pool)]
        used[g] += 1
    out = {}
    for k in A['idx']:
        v, text = k.split('|', 1)
        t = orig.get(text) or sentence_case(text)
        if v == 'me':
            out[k] = (t, ME, 1.0)
            continue
        w = who.get(v, {'n': v, 'g': 'f', 'st': ''})
        st = str(w.get('st', '')).lower()
        sp = 1.08 if 'fast' in st else 0.92 if re.search(r'slow|careful', st) else 0.96 if 'still learning english' in st else 1.0
        out[k] = (t, voice.get((w['n'], w['g']), FEM[0] if w['g'] == 'f' else MAL[0]), sp)
    return out, voice, lines


_K = None


def _init():
    global _K
    import onnxruntime as ort
    from kokoro_onnx import Kokoro
    so = ort.SessionOptions()
    so.intra_op_num_threads, so.inter_op_num_threads = 1, 1
    _K = Kokoro.from_session(ort.InferenceSession(os.path.join(MD, MODEL), so, providers=['CPUExecutionProvider']), os.path.join(MD, VOICES))


def _style(v):
    if '+' in v:
        a, b = v.split('+')
        return ((_K.get_voice_style(a) + _K.get_voice_style(b)) / 2).astype(np.float32)
    return v


def _level(a):   # 声の大きさを台詞ごとにそろえる（RMS を -20dBFS に。山は 0.95 まで）
    v = a[np.abs(a) > 0.02]
    rms = float(np.sqrt(np.mean(v ** 2))) if len(v) else 0.0
    if rms <= 0: return a
    g = min(0.1 / rms, 0.95 / max(float(np.abs(a).max()), 1e-6))
    return (a * g).astype(np.float32)


def make_pack(name, items):
    """items: [(鍵, 英文, 声, 速さ)] → audio/<name>.mp3 を書き、{鍵: [束, 始まり, 長さ]} を返す"""
    sil = lambda s: np.zeros(int(round(s * SR)), np.float32)
    parts, idx, t = [sil(LEAD)], {}, LEAD
    for key, text, v, sp in items:
        a, sr = _K.create(text, voice=_style(v), speed=sp, lang='en-us')
        assert sr == SR
        a = _level(a)
        du = len(a) / SR
        idx[key] = [name, round(max(0.0, t - PRE), 3), round(du + PRE + POST, 3)]
        parts += [a, sil(GAP)]
        t += du + GAP
    audio = np.concatenate(parts)
    p = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', 'pipe:0',
                        '-c:a', 'libmp3lame', '-q:a', QUALITY, '-ar', str(SR), '-ac', '1', os.path.join(OUT, name + '.mp3')],
                       input=audio.astype('<f4').tobytes())
    assert p.returncode == 0, name
    return name, idx, len(audio) / SR


def main():
    only = [a for a in sys.argv[1:] if not a.startswith('-')]
    jobs = int(os.environ.get('JOBS', os.cpu_count() or 2))
    os.makedirs(MD, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    for f in (MODEL, VOICES):
        if not os.path.exists(os.path.join(MD, f)):
            print('モデルを取ってきます:', f)
            urllib.request.urlretrieve(URL + f, os.path.join(MD, f))
    s = open(PAGE, encoding='utf-8').read()
    D, A = json.loads(blk(s, 'gd').group(2)), json.loads(blk(s, 'aud').group(2))
    lines, voice, people = plan(D, A)
    packs = collections.defaultdict(list)
    for k, (pk, st, du) in sorted(A['idx'].items(), key=lambda kv: (kv[1][0], kv[1][1])):
        packs[pk].append((k,) + lines[k])
    todo = [p for p in packs if not only or p in only]
    print(f'束 {len(todo)}／{len(packs)}・台詞 {sum(len(packs[p]) for p in todo)}・{jobs} 並列')
    t0, done, idx, secs = time.time(), 0, dict(A['idx']), 0.0
    with ProcessPoolExecutor(jobs, initializer=_init) as ex:
        fs = [ex.submit(make_pack, p, packs[p]) for p in sorted(todo, key=lambda p: -len(packs[p]))]
        for f in as_completed(fs):
            name, part, dur = f.result()
            idx.update(part)
            done += 1
            secs += dur
            if done % 10 == 0 or done == len(fs):
                print(f'  {done}/{len(fs)} 束・音声 {secs / 60:.1f} 分・{(time.time() - t0) / 60:.1f} 分経過', flush=True)
    A = {'packs': {p: f'audio/{p}.mp3' for p in sorted(packs)}, 'idx': idx}
    m = blk(s, 'aud')
    s = s[:m.start(2)] + json.dumps(A, ensure_ascii=False, separators=(',', ':')) + s[m.end(2):]
    open(PAGE, 'w', encoding='utf-8').write(s)
    print('index.html の音声の索引を書きかえました')
    top = sorted(((c, n, g, voice[(n, g)]) for (n, g), c in people.items()), reverse=True)[:12]
    print('声（台詞の多い人）:', ', '.join(f'{n}={v}' for c, n, g, v in top))


if __name__ == '__main__':
    main()

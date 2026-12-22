"""Frame check for a theme change: every pixel must be the old screen or the new one, never a third colour."""
import glob, json, os, sys
import numpy as np
from PIL import Image, ImageFilter
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
load = lambda p, size=None: np.asarray((Image.open(p).convert('RGB') if size is None else Image.open(p).convert('RGB').resize(size, Image.LANCZOS)).filter(ImageFilter.BoxBlur(1)), dtype=np.int16)
rows = []
for d in sorted(glob.glob(src + '/clip-*')):
    name = os.path.basename(d)[5:]
    frames = sorted(glob.glob(d + '/*.jpg'))
    if not frames or not os.path.exists(f'{src}/A-{name}.png'): continue
    size = Image.open(frames[0]).size
    A, B = (load(f'{src}/{k}-{name}.png', size) for k in 'AB')
    times = json.load(open(d + '/times.json')); t0 = times[0]
    AB = (B - A).astype(np.float32); n2 = (AB ** 2).sum(-1) + 1e-3
    changed = np.abs(B - A).max(-1) > 40
    worst = []
    for f, t in zip(frames, times):
        F = load(f)
        k = np.clip(((F - A) * AB).sum(-1) / n2, 0, 1)
        off = np.abs(F - (A + AB * k[..., None])).max(-1) > 34          # not even a blend of the two
        mid = changed & (np.abs(F - A).max(-1) > 34) & (np.abs(F - B).max(-1) > 34)   # neither old nor new
        done = (np.abs(F - B).max(-1) <= 34)[changed].mean() if changed.any() else 1
        worst.append((off.mean(), mid.mean(), done, t - t0, f))
    o = max(worst, key=lambda w: w[0]); m = max(worst, key=lambda w: w[1])
    start = next((w[3] for w in worst if w[2] > .02), None); end = next((w[3] for w in worst if w[2] > .985), None)
    line = f'{name:42s} frames={len(frames):3d} off={o[0]*100:5.1f}%@{o[3]:.2f}s mid={m[1]*100:5.1f}%@{m[3]:.2f}s change {start if start is None else round(start,2)}..{end if end is None else round(end,2)}'
    fresh = f'{src}/C-{name}.png'
    if os.path.exists(fresh):
        C = load(fresh, size); line += f' fresh-diff={(np.abs(C - B).max(-1) > 30).mean()*100:.1f}%'
    print(line)
    rows.append(line)
    extra = d + '/extra.json'
    if os.path.exists(extra):
        for at, key, val in json.load(open(extra))[:26]: print('     ', at, key, (val or '')[:210])
    pick = sorted({o[4], m[4]} | {w[4] for w in worst if w[2] > .02 and w[2] < .985})
    pick = pick[:: max(1, len(pick) // 7)][:8]
    ims = [Image.open(f'{src}/A-{name}.png').convert('RGB')] + [Image.open(f) for f in pick] + [Image.open(f'{src}/B-{name}.png').convert('RGB')]
    ims = [i.resize((195, int(i.height * 195 / i.width))) for i in ims]
    sheet = Image.new('RGB', (sum(i.width + 6 for i in ims), ims[0].height), (255, 0, 255)); x = 0
    for i in ims: sheet.paste(i, (x, 0)); x += i.width + 6
    sheet.save(f'{out}/sheet-{name}.webp', quality=72)
open(out + '/frames.txt', 'w').write('\n'.join(rows))

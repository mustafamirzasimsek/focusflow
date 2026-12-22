import glob, os, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter
src, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
load = lambda p: np.asarray(Image.open(p).convert('RGB').resize((390, 844)).filter(ImageFilter.BoxBlur(1)), dtype=np.int16)
for v in sorted(glob.glob(src + '/video-*/*.webm')):
    name = os.path.basename(os.path.dirname(v))[6:]
    if not os.path.exists(f'{src}/B-{name}-go.png'): print('no stills', name); continue
    d = f'/tmp/wk-{name}'; os.makedirs(d, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', v, '-r', '25', '-q:v', '2', d + '/%04d.jpg'], check=True)
    A, B = load(f'{src}/A-{name}-go.png'), load(f'{src}/B-{name}-go.png'); ch = np.abs(B - A).max(-1) > 40
    seen = False; bad = []; log = []
    for i, f in enumerate(sorted(glob.glob(d + '/*.jpg'))):
        F = load(f); a = (np.abs(F - A).max(-1) < 36)[ch].mean(); b = (np.abs(F - B).max(-1) < 36)[ch].mean()
        if a > .97 or b > .97: seen = True
        if seen and a < .97 and b < .97: bad.append((1 - a - b, f)); log.append(f'{i}:{a:.2f}/{b:.2f}')
    print(f'webkit {name}: frames in between {len(bad)} (old share/new share)', ' '.join(log[:40]))
    # A frame is clean when, row by row (scan) or as a whole region (bloom), each pixel is old or new: report third colours.
    worst = max(((~((np.abs(load(f) - A).max(-1) < 36) | (np.abs(load(f) - B).max(-1) < 36)))[ch].mean(), f) for _, f in bad) if bad else (0, '')
    print(f'webkit {name}: worst third-colour share {worst[0]*100:.1f}% in {os.path.basename(worst[1])}')
    pick = [f for _, f in bad][:28]
    if pick:
        ims = [Image.open(f).resize((195, 422)) for f in pick]; s = Image.new('RGB', (201 * min(7, len(ims)), 428 * ((len(ims) + 6) // 7)), (255, 0, 255))
        for i, im in enumerate(ims): s.paste(im, (201 * (i % 7), 428 * (i // 7)))
        s.save(f'{out}/webkit-{name}.webp', quality=72)

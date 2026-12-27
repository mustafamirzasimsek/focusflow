"""Render every Butino sound. Needs numpy; same input, same files.

    python3 scripts/render-sound-cues.py            # writes assets/sounds/*.wav
    python3 scripts/render-sound-cues.py out.wav    # also writes all of them in a row, for listening

Two families, one tonality (A major, so any two cues agree when they meet):
  console  a small moulded device: ceramic keys, a watch ratchet, felt, warm mallets
  crystal  Ultra Liquid Glass: the same moments struck on thin glass
Sounds that belong to a movement carry its timing: the start cue ticks along the light on the dial,
the stamp lands 60 ms in, the rewind slows down as the knob comes to rest.
"""
from pathlib import Path
import sys
import wave

import numpy as np

SR = 48000          # short cues
MID_SR = 32000      # cues longer than a tap
CHIME_SR = 24000    # the long timer endings
DEST = Path(__file__).resolve().parents[1] / 'assets' / 'sounds'
A4, B4, CS5, D5, E5, FS5, A5, B5, CS6, E6, FS6, A6, CS7, E7 = (440 * 2 ** (n / 12) for n in (0, 2, 4, 5, 7, 9, 12, 14, 16, 19, 21, 24, 28, 31))


# ---- building blocks -------------------------------------------------------------------------
def secs(n, sr=SR):
    return np.arange(int(round(n * sr))) / sr


def noise(n, lo, hi, seed, sr=SR):
    """Band-limited noise, shaped in the frequency domain with soft edges."""
    spec = np.fft.rfft(np.random.default_rng(seed).standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / sr)
    gain = 1 / (1 + (lo / np.maximum(f, 1)) ** 6) / (1 + (f / hi) ** 6)
    out = np.fft.irfft(spec * gain, n)
    return out / (np.max(np.abs(out)) + 1e-9)


def put(mix, part, at, sr=SR):
    i = int(round(at * sr))
    n = min(len(part), len(mix) - i)
    if n > 0:
        mix[i:i + n] += part[:n]


def hit(modes, length, click=(0., 2500, 9000, .0012), seed=1, rise=.0006, sr=SR):
    """A struck body: decaying modes (Hz, level, seconds to -60 dB) plus the contact itself."""
    t = secs(length, sr)
    rng = np.random.default_rng(seed)
    out = np.zeros(len(t))
    for f, level, ring in modes:
        if f < sr * .45:
            out += level * np.sin(2 * np.pi * f * t + rng.uniform(0, .5)) * np.exp(-6.9 * t / ring)
    level, lo, hi, decay = click
    if level:
        out += level * noise(len(t), lo, hi, seed + 7, sr) * np.exp(-t / decay)
    return out * np.minimum(1, t / rise) ** .5


def ceramic(f, length=.06, weight=1., seed=1, bright=1.):
    """The key of the console: a dry, rounded knock with a little ceramic on top."""
    return weight * hit([(f, .9, .055), (f * .5, .55, .07), (f * 2.02, .30 * bright, .034), (f * 3.17, .16 * bright, .022), (f * 5.1, .07 * bright, .014)],
                        length, (.34 * bright, 2600, 7800, .0011), seed)


def tick(f, length=.026, weight=1., seed=1):
    """One tooth of a watch ratchet."""
    return weight * hit([(f, .8, .013), (f * .52, .62, .018), (f * 1.73, .20, .009), (f * 2.9, .07, .006)], length, (.40, 2600, 8000, .0007), seed, .0003)


def mallet(f, length, weight=1., soft=.004, sr=SR):
    """Felt on a tuned bar: the bar's own 1 : 4 : 9.9 partials, the upper ones gone at once."""
    t = secs(length, sr)
    body = np.sin(2 * np.pi * f * t) * np.exp(-3.1 * t / length)
    warm = .20 * np.sin(2 * np.pi * 2 * f * t + .2) * np.exp(-5.2 * t / length)
    bar = .16 * np.sin(2 * np.pi * 3.98 * f * t) * np.exp(-t / .055)
    top = (.05 * np.sin(2 * np.pi * 9.9 * f * t) * np.exp(-t / .014)) if 9.9 * f < sr * .45 else 0
    felt = .05 * noise(len(t), 400, 2600, int(f), sr) * np.exp(-t / .010)
    tail = np.clip((length - t) / (length * .3), 0, 1)
    return weight * (body + warm + bar + top + felt) * np.minimum(1, t / soft) ** 1.2 * np.sin(tail * np.pi / 2) ** 2


GLASS = ((1., 1., 1.), (2.0, .12, 1.5), (2.756, .30, 2.2), (5.404, .15, 4.4), (8.933, .06, 8.))


def glass(f, length, weight=1., soft=.0012, ring=3.6, sr=SR, bright=1.):
    """Thin struck glass: inharmonic partials and two rims that beat slowly against each other."""
    t = secs(length, sr)
    out = np.zeros(len(t))
    for ratio, level, damp in GLASS:
        g = f * ratio
        if g < sr * .45:
            level = level if ratio == 1 else level * bright
            out += level * np.exp(-ring * damp * t / length) * (np.sin(2 * np.pi * g * t) + .5 * np.sin(2 * np.pi * g * 1.0016 * t + .6)) / 1.5
    out += .10 * bright * noise(len(t), 5000, 14000, int(f), sr) * np.exp(-t / .0016)
    tail = np.clip((length - t) / (length * .3), 0, 1)
    return weight * out * np.sin(np.minimum(1, t / soft) * np.pi / 2) ** 2 * np.sin(tail * np.pi / 2) ** 2


def felt(length, f0, f1, weight, seed, shape=None):
    """Something soft sliding: a narrow band of noise moving from f0 to f1."""
    t = secs(length)
    u = t / length
    env = np.sin(np.pi * np.clip(u, 0, 1) ** .7) ** 1.4 if shape is None else shape(u)
    out = np.zeros(len(t))
    bands = 7
    for i in range(bands):
        centre = i / (bands - 1)
        f = f0 * (f1 / f0) ** centre
        out += noise(len(t), f * .78, f * 1.28, seed + i) * np.exp(-((u - centre) * bands * .62) ** 2)
    return weight * out * env / 1.2


def room(x, amount, length=.5, bright=6500, sr=SR, seed=5, pre=.009):
    """A small, soft room around the device."""
    t = secs(length, sr)
    ir = noise(len(t), 260, bright, seed, sr) * np.exp(-6.9 * t / length) * np.minimum(1, t / .004)
    ir /= np.sqrt(np.sum(ir ** 2))
    n = len(x) + len(ir)
    wet = np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir, n), n)[:len(x)]
    out = x.copy()
    put(out, wet * amount, pre, sr)
    return out


def full(x, drive):
    """More body at the same peak."""
    x = x / np.max(np.abs(x))
    return np.tanh(drive * x) / np.tanh(drive)


def ease(u):
    """The app's own move curve, cubic-bezier(.3, .1, .2, 1): when has the light passed this place?"""
    s = np.linspace(0, 1, 2001)
    x = 3 * (1 - s) ** 2 * s * .3 + 3 * (1 - s) * s ** 2 * .2 + s ** 3
    y = 3 * (1 - s) ** 2 * s * .1 + 3 * (1 - s) * s ** 2 * 1 + s ** 3
    return np.interp(u, y, x)


def blank(length, sr=SR):
    return np.zeros(int(round(length * sr)))


# ---- console ---------------------------------------------------------------------------------
def ui_tap(k):
    return ceramic((E5, E5 * .989, E5 * 1.011)[k], .066, seed=11 + k, bright=(1, .86, 1.08)[k])


def toggle(up):
    x = blank(.12)
    first, second = (CS5, A5) if up else (A5, CS5)
    put(x, ceramic(first, .05, .55, 21, .8), 0)
    put(x, ceramic(second, .076, .95, 22), .040)
    return x


STEPS = (1390., 1500., 1610., 1730., 1860.)      # under 2 kHz: heard hundreds of times a day, so nothing sharp


def dial_tick(k):
    return tick(STEPS[k], seed=31 + k)


def dial_detent(k):
    x = blank(.052)
    put(x, tick(STEPS[k * 2] * .94, .05, .8, 41 + k), 0)
    put(x, ceramic((A4, CS5)[k], .05, .75, 43 + k, .5), .0008)
    return x


def dial_stop():
    x = blank(.095)
    # a phone cannot play the 196 Hz of the knock; the partials above it let the ear add it back
    put(x, hit([(196, .5, .06), (392, .9, .055), (588, .8, .045), (784, .45, .035), (1240, .2, .02)], .09, (.24, 900, 3000, .003), 51), 0)
    return full(x, 2.4)


def focus_start():
    """The mechanism lets go: a latch, the light ticking once around the dial (680 ms), two warm notes as it closes."""
    x = blank(1.26)
    put(x, ceramic(A4, .09, 1.0, 61, .9), 0)
    for i in range(1, 24):
        put(x, tick(1650 + 46 * i, .022, .13 + .10 * np.sin(np.pi * i / 24), 70 + i), ease(i / 24) * .68)
    put(x, mallet(E5, .60, .34), .50)
    put(x, mallet(A5, .60, .46), .65)      # the first slice lights here
    return room(x, .12, .35)


def timer_pause():
    x = blank(.34)
    put(x, ceramic(E5, .06, .7, 91, .7), 0)
    put(x, mallet(E5, .20, .50), .012)
    put(x, mallet(B4, .27, .62), .072)
    return room(x, .08, .22)


def timer_resume():
    x = blank(.34)
    put(x, ceramic(B4, .06, .7, 92, .8), 0)
    put(x, mallet(B4, .20, .48), .012)
    put(x, mallet(E5, .27, .64), .072)
    return room(x, .08, .22)


def rewind(kind):
    """The dial runs back: teeth slow down with the knob, then it seats."""
    x = blank(.56)
    for i in range(8):      # few enough to hear each tooth: closer than 30 ms they turn into a buzz
        at = .40 * ease(i / 8) if i else 0
        f = 1860 - 67 * i
        if kind == 'console':
            put(x, tick(f, .024, .62 - .03 * i, 100 + i), at)
        else:
            put(x, glass(f, .05, .34 - .015 * i), at)
    put(x, ceramic(E5, .09, 1.5, 120, .6) if kind == 'console' else glass(A5, .14, .8), .435)
    return x


NOTES = (A5, CS6, E6)


def check(k):
    x = blank(.22)
    put(x, ceramic(A5, .04, .55, 131 + k), 0)
    put(x, mallet(NOTES[k], .21, .66, .003), .006)
    return x


def complete():
    """The stamp comes down (60 ms), lands with weight, and the ink rings."""
    x = blank(.62)
    put(x, felt(.075, 900, 2600, .16, 141, lambda u: u ** 2), 0)
    put(x, hit([(147, .9, .085), (294, .75, .07), (587, .36, .045), (1240, .16, .022)], .12, (.42, 1500, 6500, .0024), 142), .060)
    put(x, mallet(CS5, .30, .30), .066)
    put(x, mallet(E5, .38, .40), .104)
    put(x, mallet(A5, .46, .48), .150)
    return room(x, .10, .3)


def uncheck():
    x = blank(.11)
    put(x, ceramic(A5, .05, .5, 151, .7), 0)
    put(x, ceramic(CS5, .075, .7, 152, .6), .032)
    return x


def remove():
    """The card leaves: felt sliding away, and the drawer it falls into."""
    x = blank(.36)
    put(x, felt(.25, 2700, 620, .55, 161, lambda u: np.sin(np.pi * u ** .8) ** 1.2), 0)
    put(x, hit([(165, .8, .09), (247, .6, .075), (494, .22, .04)], .12, (.16, 500, 2200, .004), 162), .215)
    return x


def restore():
    x = blank(.34)
    put(x, felt(.20, 700, 2600, .46, 171, lambda u: np.sin(np.pi * u ** .95)), 0)
    put(x, ceramic(E5, .07, .85, 172, .8), .165)
    put(x, ceramic(A5, .06, .30, 173, .6), .222)
    return x


def land(kind):
    """A card settles into the list: one soft contact and a smaller one after it."""
    x = blank(.17)
    if kind == 'console':
        put(x, ceramic(A4, .08, 1., 181, .55), 0)
        put(x, ceramic(A4 * 1.06, .06, .34, 182, .5), .062)
    else:
        put(x, glass(A5, .15, .8, ring=4.6), 0)
        put(x, glass(E6, .10, .22, ring=5), .062)
    return x


def catch(kind):
    """The tab catches a thought: a step up, not the closing step of a finished task."""
    x = blank(.26)
    if kind == 'console':
        put(x, ceramic(CS5, .05, .5, 191, .6), 0)
        put(x, mallet(CS5, .16, .40, .003), .004)
        put(x, mallet(E5, .21, .56, .003), .050)
    else:
        put(x, glass(CS6, .19, .5), 0)
        put(x, glass(E6, .20, .55), .055)
    return x


def theme_scan():
    """Matte themes: a relay, then the picture is drawn line by line (440 ms)."""
    x = blank(.52)
    put(x, ceramic(CS5, .05, .85, 201, .9), 0)
    for i in range(22):
        put(x, tick(3300 - 74 * i, .016, .16 * (1 - .45 * i / 22), 210 + i), .02 + .42 * ease(i / 22))
    put(x, felt(.43, 3600, 900, .15, 202, lambda u: np.sin(np.pi * u ** .6)), .015)
    put(x, ceramic(A4, .06, .5, 203, .5), .440)
    return x


def theme_bloom():
    """Glass themes: light opens from the finger (620 ms)."""
    x = blank(.95)
    put(x, glass(A5, .12, .30), 0)
    for i, f in enumerate((A5, E6, B5 * 2, CS7)):
        put(x, glass(f, .80 - .07 * i, .36 - .05 * i, .16 + .03 * i, 3.0, bright=.5), .02 + .085 * i)
    put(x, felt(.60, 2200, 7200, .10, 221, lambda u: np.sin(np.pi * u ** .8) ** 1.5), .01)
    return room(x, .16, .5, 9000)


def countdown_saved():
    x = blank(.40)
    put(x, ceramic(A4, .06, .6, 231, .6), 0)
    put(x, mallet(A4, .22, .45), .008)
    put(x, mallet(E5, .31, .60), .082)
    return room(x, .08, .25)


def lap_marked():
    """The pusher of a stopwatch: down, and back up."""
    x = blank(.115)
    put(x, ceramic(FS5, .055, .9, 241, 1.1), 0)
    put(x, tick(2300, .03, .50, 242), .052)
    return x


def slide():
    return felt(.085, 1100, 520, .8, 251, lambda u: np.sin(np.pi * u ** .5) ** 1.5) + .4 * hit([(330, .6, .03)], .085, (0, 1, 1, 1), 252)


# ---- crystal ---------------------------------------------------------------------------------
def crystal_tap(k):
    f = (A6, A6 * .989, A6 * 1.011)[k]
    return glass(f, .10, ring=4.4, bright=(1, .85, 1.1)[k])


def crystal_tick(k):
    return hit([(STEPS[k], .9, .034), (STEPS[k] * 2.756, .16, .014), (STEPS[k] * .5, .28, .018)], .040, (.20, 4500, 12000, .0006), 301 + k, .0003)


def crystal_detent(k):
    x = blank(.085)
    put(x, crystal_tick(k * 2) * .8, 0)
    put(x, glass((E6, A6)[k], .084, .62, ring=4.2), .0005)
    return x


def crystal_start():
    """White light goes around (1050 ms) and splits: 24 grains of glass, then an open fifth."""
    x = blank(1.75)
    put(x, glass(A5, .30, .55), 0)
    scale = (A5, B5, CS6, E6, FS6, A6, CS7, E7)
    for i in range(1, 24):
        put(x, glass(scale[min(7, i // 3)] * (1 + .003 * (i % 3)), .16, .10 + .10 * np.sin(np.pi * i / 24), bright=.8), ease(i / 24) * 1.05)
    for f, at, w in ((A4, .30, .40), (CS6, .52, .28), (E5, .78, .36), (A5, 1.03, .42)):
        put(x, glass(f, 1.75 - at, w, .20, 3.1, bright=.35), at)
    return room(x, .20, .7, 9000)


def crystal_pause():
    x = blank(.42)
    put(x, glass(E6, .24, .5), 0)
    put(x, glass(B5, .36, .62), .068)
    return room(x, .10, .3, 9000)


def crystal_resume():
    x = blank(.42)
    put(x, glass(B5, .24, .5), 0)
    put(x, glass(E6, .36, .62), .068)
    return room(x, .10, .3, 9000)


def crystal_check(k):
    return glass(NOTES[k], .24, .8, ring=4) + glass(NOTES[k] * 2, .24, .42, ring=3)


def crystal_complete():
    x = blank(.78)
    put(x, felt(.075, 1800, 6000, .10, 311, lambda u: u ** 2), 0)
    put(x, hit([(220, .5, .06), (440, .42, .05)], .09, (.2, 3000, 9000, .0014), 312), .060)
    for f, at, w in ((CS6, .062, .5), (E6, .110, .5), (A6, .165, .5)):
        put(x, glass(f, .78 - at, w), at)
    return room(x, .14, .45, 9000)


def crystal_uncheck():
    x = blank(.16)
    put(x, glass(A6, .09, .5), 0)
    put(x, glass(CS6, .125, .55), .034)
    return x


# ---- timer endings ---------------------------------------------------------------------------
def chime(notes, length, voice, wet, pad=()):
    x = blank(length, CHIME_SR)
    for at, f, ring, w in notes:
        put(x, voice(f, min(ring, length - at), w, sr=CHIME_SR), at, CHIME_SR)
    for at, f, w in pad:
        t = secs(length - at, CHIME_SR)
        swell = np.minimum(1, t / .5) ** 1.5 * np.clip((length - at - t) / 1.1, 0, 1) ** 1.5
        put(x, w * swell * (np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 1.003 * t)), at, CHIME_SR)
    return room(x, wet, 1.1, 7000, CHIME_SR, pre=.014)


def bar(f, length, w, sr):
    return mallet(f, length, w, .005, sr)


def rim(f, length, w, sr):
    return glass(f, length, w, .003, 3.3, sr, .8)


# The light needs about a second to go around once more; these four notes climb with it.
FOCUS = [(0, A4, 1.1, .74), (.26, CS5, 1.1, .70), (.52, E5, 1.2, .74), (.80, A5, 1.5, .70), (1.62, CS5, 1.6, .40), (1.66, E5, 1.6, .40)]
BREAK = [(0, E5, 1.0, .82), (.30, D5, 1.05, .74), (.62, B4, 1.15, .74), (1.05, A4, 1.6, .82), (1.13, E5, 1.5, .34)]
COUNT = [(0, B4, .8, .80), (.23, FS5, .9, .74), (.46, E5, 1.2, .82), (1.29, B4, .8, .80), (1.55, FS5, .9, .74), (1.82, A5, 1.1, .72), (2.40, E5, 1.42, .62), (2.47, A4, 1.38, .52)]


def up(notes):
    return [(at, f * 2, ring * 1.25, w) for at, f, ring, w in notes]


def focus_seal():
    """The check mark lands on the finished dial: weight below, the chord it was waiting for above."""
    x = blank(1.6)
    put(x, hit([(110, .9, .13), (165, .6, .10), (330, .42, .07), (880, .14, .03)], .2, (.30, 1200, 5000, .0026), 401), 0)
    for f, at, w in ((A4, 0, .44), (CS5, .012, .36), (E5, .024, .36), (A5, .040, .34), (CS6, .075, .16)):
        put(x, mallet(f, 1.6 - at, w, .004), at)
    return room(x, .16, .9)


def crystal_seal():
    x = blank(1.9)
    put(x, hit([(110, .55, .12), (220, .42, .09)], .2, (.16, 3000, 9000, .002), 402), 0)
    for i, f in enumerate((A4, E5, A5, CS6, E6, A6, CS7)):
        put(x, glass(f, 1.9 - i * .021, .40 - .035 * i, .002, 3.4), i * .021)
    return full(room(x, .22, 1.1, 10000), 1.6)


# name: (samples, peak, rate)
def catalogue():
    cues = {}

    def add(name, x, peak, sr=SR):
        cues[name] = (x, peak, sr)

    for k in range(3):
        add(f'ui_tap_{k + 1}', ui_tap(k), .165)
        add(f'crystal_tap_{k + 1}', crystal_tap(k), .125)
        add(f'check_{k + 1}', check(k), .155)
        add(f'crystal_check_{k + 1}', crystal_check(k), .150)
    for k in range(5):
        add(f'dial_tick_{k + 1}', dial_tick(k), .120)
        add(f'crystal_tick_{k + 1}', crystal_tick(k), .100)
    for k in range(2):
        add(f'dial_detent_{k + 1}', dial_detent(k), .170)
        add(f'crystal_detent_{k + 1}', crystal_detent(k), .115)
    add('toggle_on', toggle(True), .165)
    add('toggle_off', toggle(False), .150)
    add('dial_stop', dial_stop(), .225)
    add('focus_start', focus_start(), .290)
    add('timer_pause', timer_pause(), .165)
    add('timer_resume', timer_resume(), .165)
    add('rewind', rewind('console'), .190)
    add('complete', complete(), .300)
    add('uncheck', uncheck(), .140)
    add('remove', remove(), .190)
    add('restore', restore(), .180)
    add('land', land('console'), .290)
    add('catch', catch('console'), .150)
    add('theme_scan', theme_scan(), .150)
    add('theme_bloom', theme_bloom(), .095)
    add('countdown_saved', countdown_saved(), .185)
    add('lap_marked', lap_marked(), .200)
    add('slide', slide(), .070)
    add('focus_seal', focus_seal(), .300)
    add('crystal_start', crystal_start(), .220)
    add('crystal_pause', crystal_pause(), .160)
    add('crystal_resume', crystal_resume(), .145)
    add('crystal_rewind', rewind('crystal'), .150)
    add('crystal_complete', crystal_complete(), .220)
    add('crystal_uncheck', crystal_uncheck(), .075)
    add('crystal_land', land('crystal'), .150)
    add('crystal_catch', catch('crystal'), .125)
    add('crystal_seal', crystal_seal(), .300)
    add('pomodoro_done', chime(FOCUS, 3.3, bar, .20, ((.80, A4 / 2, .10), (.95, E5 / 2, .07))), .350, CHIME_SR)
    add('break_done', chime(BREAK, 2.65, bar, .20, ((.9, A4 / 2, .09),)), .300, CHIME_SR)
    add('countdown_done', chime(COUNT, 3.85, bar, .18), .340, CHIME_SR)
    add('crystal_focus_done', chime(up(FOCUS), 3.3, rim, .26, ((.80, A4 / 2, .08), (.95, E5 / 2, .05))), .330, CHIME_SR)
    add('crystal_break_done', chime(up(BREAK), 2.65, rim, .26, ((.9, A4 / 2, .12),)), .290, CHIME_SR)
    add('crystal_countdown_done', chime(up(COUNT), 3.85, rim, .24), .320, CHIME_SR)
    return cues


def finish(x, peak, sr):
    """Remove the offset, close both ends without a click, set the level."""
    x = x - np.mean(x)
    out = min(int(.25 * len(x)), int(.06 * sr))
    x[-out:] *= np.cos(np.linspace(0, np.pi / 2, out)) ** 2
    x[:12] *= np.linspace(0, 1, 12)
    return x / np.max(np.abs(x)) * peak


def lighter(x, sr):
    """Anything longer than a tap is stored at 32 kHz: nothing audible is lost and the app stays small."""
    if sr != SR or len(x) < .3 * SR:
        return x, sr
    n = int(round(len(x) * MID_SR / SR))
    spec = np.fft.rfft(x)[:n // 2 + 1]
    return np.fft.irfft(spec, n) * MID_SR / SR, MID_SR


def save(path, x, sr):
    with wave.open(str(path), 'wb') as f:
        f.setparams((1, 2, sr, 0, 'NONE', 'not compressed'))
        f.writeframes((np.round(x * 32767)).astype('<i2').tobytes())


def even(cues):
    """Takes of one cue take turns; none may stick out, so they share the loudness of the quietest."""
    loud = {name: np.sqrt(np.mean(x ** 2)) for name, (x, _) in cues.items()}
    stem = lambda name: name[:-2] if name[-2] == '_' and name[-1].isdigit() else name
    floor = {}
    for name in cues:
        floor[stem(name)] = min(floor.get(stem(name), 9), loud[name])
    return {name: (x * floor[stem(name)] / loud[name], sr) for name, (x, sr) in cues.items()}


if __name__ == '__main__':
    row = []
    cues = {}
    for name, (x, peak, sr) in catalogue().items():
        x, sr = lighter(x, sr)
        cues[name] = (finish(x, peak, sr), sr)
    for name, (x, sr) in even(cues).items():
        save(DEST / f'{name}.wav', x, sr)
        row += [np.interp(np.arange(int(len(x) * SR / sr)) * sr / SR, np.arange(len(x)), x), np.zeros(int(.35 * SR))]
    if len(sys.argv) > 1:
        save(Path(sys.argv[1]), np.concatenate(row), SR)

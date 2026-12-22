"""Render original Butino sound cues using only the Python standard library."""
from array import array
from math import exp, pi, sin
from pathlib import Path
import random
import sys
import wave

RATE = 24000
DEST = Path(__file__).resolve().parents[1] / 'assets' / 'sounds'
# Onset seconds, frequency, note length, relative level.
RECIPES = {
    'ui_tap': (0.078, 0.17, [(0, 349.23, .078, 1)]),
    'complete': (0.145, 0.24, [(0, 523.25, .082, 1), (.050, 659.25, .095, .60)]),
    # A bright ascent and a warm, resolved chord for a finished focus block.
    'pomodoro_done': (3.30, 0.36, [(0, 440., .86, .78), (.25, 554.37, .90, .76),
        (.50, 659.25, .92, .83), (.83, 880., 1.04, .74), (1.48, 440., 1.58, .66),
        (1.54, 554.37, 1.55, .54), (1.61, 659.25, 1.65, .53)]),
    # Lower, rounded descending phrase: calm but distinct from Focus.
    'break_done': (2.65, 0.30, [(0, 659.25, .78, .84), (.30, 587.33, .88, .77),
        (.62, 493.88, .96, .74), (1.05, 392., 1.45, .86), (1.13, 587.33, 1.46, .38)]),
    'lap_marked': (0.112, 0.20, [(0, 466.16, .112, 1)]),
    'countdown_saved': (0.182, 0.22, [(0, 392., .115, 1), (.066, 523.25, .116, .68)]),
    # Two clear three-note calls, followed by a short, sweet settling tone.
    'countdown_done': (3.85, 0.34, [(0, 493.88, .62, .84), (.23, 739.99, .69, .78),
        (.46, 659.25, 1.11, .86), (1.29, 493.88, .69, .83), (1.55, 739.99, .80, .75),
        (1.82, 880., .91, .71), (2.40, 659.25, 1.41, .65), (2.47, 440., 1.27, .39)]),
}

# Ultra Liquid Glass set: struck glass with real, inharmonic bell partials and a small bright room.
# Onset seconds, frequency, note length, relative level, attack seconds.
CRYSTAL = {
    'crystal_tap': (0.090, 0.12, [(0, 1567.98, .090, 1, .002)]),
    'crystal_complete': (0.520, 0.20, [(0, 1174.66, .34, .8, .003), (.085, 1760., .43, .7, .003)]),
    'crystal_start': (1.150, 0.20, [(0, 587.33, .95, .62, .16), (.13, 880., .95, .6, .13), (.27, 1318.51, .86, .5, .09)]),
    'crystal_focus_done': (3.300, 0.34, [(0, 440., 3.3, .86, .006), (.22, 880., 2.4, .5, .005), (.44, 1108.73, 2.4, .46, .005),
        (.68, 1318.51, 2.5, .46, .005), (1.18, 1760., 2.0, .3, .02), (1.22, 659.25, 2.08, .5, .05)]),
    'crystal_break_done': (2.650, 0.29, [(0, 1318.51, 1.7, .5, .005), (.26, 987.77, 1.8, .5, .005), (.56, 783.99, 2.0, .56, .005),
        (.94, 392., 1.71, .8, .02)]),
}
# A short, dry click for every minute on the dial; the glass one rings slightly.
CLICKS = {'dial_tick': (0.024, 0.13, 2100., 340.), 'crystal_tick': (0.034, 0.10, 3322., 210.)}
# Ratio to the struck note, level, how much faster it dies away.
PARTIALS = ((1., 1., 1.), (2.0, .16, 1.5), (2.756, .30, 2.3), (5.404, .13, 4.6), (8.933, .05, 8.))


def render_crystal(duration, level, notes):
    samples = [0.0] * round(duration * RATE)
    for onset, freq, length, weight, attack in notes:
        start = round(onset * RATE)
        for i in range(min(round(length * RATE), len(samples) - start)):
            t = i / RATE
            tone = 0.
            for ratio, gain, damp in PARTIALS:
                f = freq * ratio
                if f > RATE * .45:
                    continue
                # Two almost equal rims beat slowly against each other, as a real glass does.
                tone += gain * exp(-3.4 * damp * t / length) * (sin(2 * pi * f * t) + .5 * sin(2 * pi * f * 1.0017 * t + .6)) / 1.5
            rise = sin(min(1., t / attack) * pi / 2) ** 2
            fall = sin(min(1., max(0., (length - t) / (length * .3))) * pi / 2) ** 2
            samples[start + i] += tone * rise * fall * weight
    # A small room: four short echoes, each quieter.
    if duration > .3:
        for seconds, gain in ((.031, .22), (.047, .17), (.071, .12), (.103, .08)):
            lag = round(seconds * RATE)
            for i in range(len(samples) - 1, lag - 1, -1):
                samples[i] += samples[i - lag] * gain
    out = round(.06 * RATE) if duration > .3 else round(.008 * RATE)
    for i in range(out):
        samples[-1 - i] *= sin(i / out * pi / 2) ** 2
    peak = max(map(abs, samples))
    return [int(v * 32767 * level / peak) for v in samples]


def render_click(duration, level, freq, damping):
    noise = random.Random(24)
    samples = []
    for i in range(round(duration * RATE)):
        t = i / RATE
        body = sin(2 * pi * freq * t) + .5 * sin(2 * pi * freq * .51 * t)
        samples.append((body + .5 * noise.uniform(-1, 1) * exp(-1400 * t)) * exp(-damping * t) * min(1., t / .0008))
    peak = max(map(abs, samples))
    return [int(v * 32767 * level / peak) for v in samples]


def render(duration, level, notes, hybrid):
    samples = [0.0] * round(duration * RATE)
    for onset, freq, length, weight in notes:
        noise = random.Random(971 + round(freq))
        prior = 0
        for i in range(round(length * RATE)):
            pos = round(onset * RATE) + i
            if pos >= len(samples):
                break
            t = i / RATE
            x = 2 * pi * freq * t
            # Rounded felt strike, a quiet ceramic overtone, no harsh square wave.
            texture = noise.uniform(-1, 1)
            wood = sin(x) + .14 * exp(-45 * t) * sin(2.77 * x) + .045 * (texture - prior) * exp(-150 * t)
            prior = texture
            glass = .14 * exp(-6 * t) * sin(2 * x + .23) if hybrid else 0
            env = sin(min(1., t / .011) * pi / 2) ** 2 * exp(-4.4 * t / length)
            fade = sin(min(1., max(0., (length - t) / .018)) * pi / 2) ** 2
            if hybrid:
                # Soft electric mallet with a musical sustain and an unclickable release.
                # Keep the same first-chime gain and avoid a sudden peak on chords.
                attack = sin(min(1., t / .022) * pi / 2) ** 2
                sustain = exp(-2.55 * t / length)
                release = sin(min(1., max(0., (length - t) / min(.22, length * .28))) * pi / 2) ** 2
                mallet = sin(x) + .18 * sin(2 * x + .15) * exp(-4.3 * t) + .087 * sin(3.005 * x) * exp(-10.2 * t)
                samples[pos] += mallet * attack * sustain * release * weight
            else:
                samples[pos] += (wood + glass) * env * fade * weight
    peak = max(map(abs, samples))
    return [int(v * 32767 * level / peak) for v in samples]

def save(path, samples):
    data = array('h', samples)
    if sys.byteorder != 'little':
        data.byteswap()
    with wave.open(str(path), 'wb') as stream:
        stream.setparams((1, 2, RATE, 0, 'NONE', 'not compressed'))
        stream.writeframes(data.tobytes())

if __name__ == '__main__':
    preview = []
    for name, (duration, level, notes) in RECIPES.items():
        samples = render(duration, level, notes, hybrid=name in ('pomodoro_done', 'break_done', 'countdown_done'))
        save(DEST / (name + '.wav'), samples)
        if name in ('pomodoro_done', 'break_done', 'countdown_done'):
            preview.extend(samples)
            preview.extend([0] * round(.48 * RATE))
    for name, (duration, level, notes) in CRYSTAL.items():
        save(DEST / (name + '.wav'), render_crystal(duration, level, notes))
    for name, (duration, level, freq, damping) in CLICKS.items():
        save(DEST / (name + '.wav'), render_click(duration, level, freq, damping))
    if len(sys.argv) > 1:
        save(Path(sys.argv[1]), preview)

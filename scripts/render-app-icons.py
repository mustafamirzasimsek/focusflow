"""Draw Butino's logo and render every icon the app and the web version need.

The logo is a letter B that is also a pocket console: a screen on top, a round knob below,
set to 25 minutes (150 degrees). This file is the source; the PNG and SVG files are its output.

Run: python3 scripts/render-app-icons.py   (needs Pillow, NumPy and the system library librsvg)
"""
import ctypes
import ctypes.util
import math
import re
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

ASSETS = Path(__file__).resolve().parent.parent / 'assets'

# ---------------------------------------------------------------- geometry, on a 1024 canvas
LEFT, TOP, BOTTOM, WALL = 228, 132, 868, 96
UPPER, UPPER_R = (562, 296), 164
KNOB, LOWER_R = (584, 632), 236
WAIST_R, CORNER_R, SCREEN_R, RING = 52, 100, 46, 24
WELL_R = LOWER_R - WALL
DEPTH = 24
SMOOTH = 1.3  # how early a corner starts to bend, in radii
EASE = (4 - 8 * (1 - 1 / math.sqrt(2)) / SMOOTH) / 3


def corner(a, p, b):
    c, d = [(q[0] + (p[0] - q[0]) * EASE, q[1] + (p[1] - q[1]) * EASE) for q in (a, b)]
    return f'C{c[0]:.2f} {c[1]:.2f} {d[0]:.2f} {d[1]:.2f} {b[0]:.2f} {b[1]:.2f}'


def rounded(x0, y0, x1, y1, r):
    d = min(r * SMOOTH, (y1 - y0) / 2, (x1 - x0) / 2)
    return (f'M{x0 + d:.2f} {y0:.2f}L{x1 - d:.2f} {y0:.2f}' + corner((x1 - d, y0), (x1, y0), (x1, y0 + d))
            + f'L{x1:.2f} {y1 - d:.2f}' + corner((x1, y1 - d), (x1, y1), (x1 - d, y1))
            + f'L{x0 + d:.2f} {y1:.2f}' + corner((x0 + d, y1), (x0, y1), (x0, y1 - d))
            + f'L{x0:.2f} {y0 + d:.2f}' + corner((x0, y0 + d), (x0, y0), (x0 + d, y0)) + 'Z')


def circle(c, r):
    return f'M{c[0] - r} {c[1]}A{r} {r} 0 1 1 {c[0] + r} {c[1]}A{r} {r} 0 1 1 {c[0] - r} {c[1]}Z'


def outline():
    a, b = UPPER_R + WAIST_R, LOWER_R + WAIST_R
    dx, dy = KNOB[0] - UPPER[0], KNOB[1] - UPPER[1]
    d = math.hypot(dx, dy)
    t = (a * a - b * b + d * d) / (2 * d)
    h = math.sqrt(a * a - t * t)
    waist = (UPPER[0] + (t * dx + h * dy) / d, UPPER[1] + (t * dy - h * dx) / d)
    p = [UPPER[i] + (waist[i] - UPPER[i]) * UPPER_R / a for i in (0, 1)]
    q = [KNOB[i] + (waist[i] - KNOB[i]) * LOWER_R / b for i in (0, 1)]
    e = CORNER_R * SMOOTH
    return (f'M{LEFT + e:.2f} {TOP}L{UPPER[0]} {TOP}A{UPPER_R} {UPPER_R} 0 0 1 {p[0]:.2f} {p[1]:.2f}'
            f'A{WAIST_R} {WAIST_R} 0 0 0 {q[0]:.2f} {q[1]:.2f}A{LOWER_R} {LOWER_R} 0 0 1 {KNOB[0]} {BOTTOM}L{LEFT + e:.2f} {BOTTOM}'
            + corner((LEFT + e, BOTTOM), (LEFT, BOTTOM), (LEFT, BOTTOM - e))
            + f'L{LEFT} {TOP + e:.2f}' + corner((LEFT, TOP + e), (LEFT, TOP), (LEFT + e, TOP)) + 'Z')


BODY = outline()
SCREEN = rounded(LEFT + WALL, TOP + WALL, UPPER[0] + UPPER_R - WALL, KNOB[1] - WELL_R - WALL, SCREEN_R)
WELL = circle(KNOB, WELL_R)
FACE = BODY + SCREEN + WELL

# ---------------------------------------------------------------- colours
AMBER = ('#F0B954', '#E5A93B', '#D08F22')
LIGHT = dict(ground=('#FBFAF7', '#F1EFEA', '#E2DED4'), face=('#4273F2', '#2C5CE6', '#224FD0'), side=('#17378F', '#1C40AE'),
             screen=('#0B1638', '#16296A'), lip='#17378F', ring='#0B1431', knob=AMBER, knob_edge=('#FFE9BC', '#6E4506'),
             edge=('#A9C2FF', .6, '#0F2A7E'), shadow=('#2B2F4A', .30, .34))
DARK = dict(LIGHT, ground=('#2B3B6B', '#222F57', '#1A2544'), face=('#6C95FF', '#4A78F6', '#3461E4'), side=('#1D3FA6', '#2850C4'),
            screen=('#050916', '#0C1738'), lip='#1D3FA6', ring='#060B1C', edge=('#D3E0FF', .7, '#17318A'), shadow=('#02040B', .55, .6))
# iOS colours this one itself, so it only carries light and dark.
TINTED = dict(ground=('#2E2E2E', '#1C1C1C', '#101010'), face=('#FFFFFF', '#EDEDED', '#D6D6D6'), side=('#7E7E7E', '#969696'),
              screen=('#0A0A0A', '#1C1C1C'), lip='#7E7E7E', ring='#0A0A0A', knob=('#C4C4C4', '#B2B2B2', '#9C9C9C'),
              knob_edge=('#F2F2F2', '#4A4A4A'), edge=('#FFFFFF', .8, '#5A5A5A'), shadow=('#000000', .5, .55))


# ---------------------------------------------------------------- drawing
def linear(name, stops, x1, y1, x2, y2, units='userSpaceOnUse'):
    step = 1 / (len(stops) - 1)
    return (f'<linearGradient id="{name}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" gradientUnits="{units}">'
            + ''.join(f'<stop offset="{i * step:g}" stop-color="{c}"/>' for i, c in enumerate(stops)) + '</linearGradient>')


def blur(name, amount):
    return (f'<filter id="{name}" x="-100" y="-100" width="1224" height="1324" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">'
            f'<feGaussianBlur stdDeviation="{amount}"/></filter>')


def bevel(name, light, light_opacity, dark):
    """One light, from the top and slightly left: a bright edge there, a shaded one opposite."""
    layers = [(-3, -9, 5, dark, .2), (-1.2, -3.5, 1.8, dark, .42), (3, 8, 5, light, light_opacity * .45), (1.5, 4, 1.4, light, light_opacity)]
    out = f'<filter id="{name}" x="0" y="0" width="1024" height="1024" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">'
    for i, (dx, dy, soft, colour, opacity) in enumerate(layers):
        out += (f'<feOffset in="SourceAlpha" dx="{dx}" dy="{dy}" result="o{i}"/><feGaussianBlur in="o{i}" stdDeviation="{soft}" result="b{i}"/>'
                f'<feFlood flood-color="{colour}" flood-opacity="{opacity:g}" result="f{i}"/><feComposite in="f{i}" in2="b{i}" operator="out" result="c{i}"/>'
                f'<feComposite in="c{i}" in2="SourceAlpha" operator="in" result="e{i}"/>')
    return out + '<feMerge><feMergeNode in="SourceGraphic"/>' + ''.join(f'<feMergeNode in="e{i}"/>' for i in (2, 0, 1, 3)) + '</feMerge></filter>'


def svg(body, defs='', label=''):
    title = f' role="img" aria-label="{label}"' if label else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1024 1024"{title}>\n'
            + (f'<defs>{defs}</defs>\n' if defs else '') + body + '\n</svg>\n')


def logo(colours, scale=1.0, ground=True, nudge=0, label=''):
    c = colours
    x1, k = KNOB[0] + LOWER_R, WELL_R - RING
    defs = (linear('ground', c['ground'], .3, 0, .7, 1, 'objectBoundingBox') + linear('face', c['face'], LEFT, TOP, LEFT + (x1 - LEFT) * .55, BOTTOM)
            + linear('side', c['side'], 0, TOP, 0, BOTTOM + DEPTH) + linear('screen', c['screen'], 0, TOP + WALL, 0, KNOB[1] - WELL_R - WALL)
            + f'<radialGradient id="knob" cx="{KNOB[0] - 44}" cy="{KNOB[1] - 80}" r="{WELL_R * 1.95:g}" gradientUnits="userSpaceOnUse">'
            + ''.join(f'<stop offset="{o}" stop-color="{s}"/>' for o, s in zip((0, .55, 1), c['knob'])) + '</radialGradient>'
            + bevel('edge', *c['edge']) + bevel('knobEdge', c['knob_edge'][0], .9, c['knob_edge'][1]) + blur('near', 9) + blur('far', 36)
            + f'<path id="body" d="{BODY}"/><clipPath id="screenClip"><path d="{SCREEN}"/></clipPath>')
    around = f'M0 0H1024V1024H0Z{SCREEN}'
    sh, far, near = c['shadow']
    out = f'<rect width="1024" height="1024" fill="url(#ground)"/>\n' if ground else ''
    # The box of the B sits 12 units right of the middle: its left side is the heavy one, so this looks centred.
    out += f'<g transform="translate({512 + nudge} 512) scale({scale:g}) translate(-512 -512)">\n'
    out += (f'<g filter="url(#far)" opacity="{far:g}"><use xlink:href="#body" x="8" y="62" fill="{sh}"/></g>\n'
            f'<g filter="url(#near)" opacity="{near:g}"><use xlink:href="#body" x="3" y="{DEPTH + 9}" fill="{sh}"/></g>\n')
    out += '<g fill="url(#side)">' + ''.join(f'<use xlink:href="#body" y="{y}"/>' for y in range(DEPTH, 0, -2)) + '</g>\n'
    out += (f'<path d="{SCREEN}" fill="url(#screen)"/><g clip-path="url(#screenClip)">'
            f'<path fill-rule="evenodd" d="{around}" transform="translate(5 26)" fill="#050A1C" opacity=".55" filter="url(#near)"/>'
            f'<path fill-rule="evenodd" d="{around}" transform="translate(0 12)" fill="{c["lip"]}"/></g>\n'
            f'<path d="{WELL}" fill="{c["ring"]}"/><path d="{circle(KNOB, k)}" fill="url(#knob)" filter="url(#knobEdge)"/>\n')
    out += f'<rect x="{KNOB[0] - 18}" y="{KNOB[1] - k + 18}" width="36" height="66" rx="18" fill="{c["ring"]}" transform="rotate(150 {KNOB[0]} {KNOB[1]})"/>\n'
    out += f'<path fill-rule="evenodd" d="{FACE}" fill="url(#face)" filter="url(#edge)"/>\n</g>'
    return svg(out, defs, label)


def flat(scale, nudge=0):
    """One colour: the screen and the knob are holes."""
    return svg(f'<path transform="translate({512 + nudge} 512) scale({scale:g}) translate(-512 -500)" fill-rule="evenodd" fill="#FFFFFF" d="{FACE}"/>')


def body_in(x0, y0, x1, y1):
    """The outline stretched into a box, so its straight edges fall on whole pixels of a tiny icon."""
    sx, sy = (x1 - x0) / (KNOB[0] + LOWER_R - LEFT), (y1 - y0) / (BOTTOM - TOP)
    out = ''
    for command, values in re.findall(r'([MLCAZ])([^MLCAZ]*)', BODY):
        n = [float(v) for v in values.split()]
        if command == 'A':
            n = [n[0] * sx, n[1] * sy, *map(int, n[2:5]), x0 + (n[5] - LEFT) * sx, y0 + (n[6] - TOP) * sy]
        else:
            n = [x0 + (v - LEFT) * sx if i % 2 == 0 else y0 + (v - TOP) * sy for i, v in enumerate(n)]
        out += command + ' '.join(f'{v:g}' for v in n)
    return out


def tiny(body):
    return svg(f'<g transform="scale({1024 / 96:g})">{body}</g>')


def favicon():
    """Drawn on a 96 grid for 16, 32 and 48 px: no depth, no pointer, edges on whole pixels."""
    face = linear('face', LIGHT['face'][:2], 0, 6, 0, 90)
    return tiny(f'<defs>{face}</defs><rect width="96" height="96" rx="20" fill="#F1EFEA"/><path d="{body_in(18, 6, 78, 90)}" fill="url(#face)"/>'
                f'<path d="{rounded(30, 18, 60, 36, 4.5)}" fill="#0B1638"/><circle cx="57" cy="63" r="15" fill="#EFB347"/>')


def status_bar():
    """The Android notification icon on its 24 dp grid (4 units each): white, the screen and the knob are holes."""
    return tiny(f'<path fill-rule="evenodd" fill="#FFFFFF" d="{body_in(16, 4, 84, 92)}{rounded(28, 16, 60, 36, 5)}{circle((56, 64), 16)}"/>')


# ---------------------------------------------------------------- SVG to pixels
class Box(ctypes.Structure):
    _fields_ = [(name, ctypes.c_double) for name in ('x', 'y', 'width', 'height')]


def library(name):
    found = ctypes.util.find_library(name)
    if not found:
        raise SystemExit(f'{name} is missing. Install librsvg, for example: apt install librsvg2-2')
    return ctypes.CDLL(found)


def rasterize(source, pixels):
    rsvg, cairo, gobject = library('rsvg-2'), library('cairo'), library('gobject-2.0')
    pointer = ctypes.c_void_p
    rsvg.rsvg_handle_new_from_data.restype = pointer
    rsvg.rsvg_handle_new_from_data.argtypes = [ctypes.c_char_p, ctypes.c_size_t, pointer]
    rsvg.rsvg_handle_render_document.argtypes = [pointer, pointer, ctypes.POINTER(Box), pointer]
    cairo.cairo_image_surface_create.restype = cairo.cairo_create.restype = pointer
    cairo.cairo_image_surface_get_data.restype = ctypes.POINTER(ctypes.c_ubyte)
    for call in (cairo.cairo_create, cairo.cairo_surface_flush, cairo.cairo_image_surface_get_data, cairo.cairo_image_surface_get_stride,
                 cairo.cairo_destroy, cairo.cairo_surface_destroy, gobject.g_object_unref):
        call.argtypes = [pointer]
    data = source.encode()
    handle = rsvg.rsvg_handle_new_from_data(data, len(data), None)
    if not handle:
        raise SystemExit('The drawing is not a valid SVG.')
    surface = cairo.cairo_image_surface_create(0, pixels, pixels)
    context = cairo.cairo_create(surface)
    done = rsvg.rsvg_handle_render_document(handle, context, ctypes.byref(Box(0, 0, pixels, pixels)), None)
    cairo.cairo_surface_flush(surface)
    stride = cairo.cairo_image_surface_get_stride(surface)
    raw = np.ctypeslib.as_array(cairo.cairo_image_surface_get_data(surface), shape=(pixels, stride)).copy()
    cairo.cairo_destroy(context), cairo.cairo_surface_destroy(surface), gobject.g_object_unref(handle)
    if not done:
        raise SystemExit('The drawing could not be rendered.')
    return raw[:, :pixels * 4].reshape(pixels, pixels, 4).astype(np.float64)[..., [2, 1, 0, 3]]  # premultiplied RGBA


def render(source, size, opaque=False):
    """Averages a larger drawing, so edges stay clean at every size."""
    over = 2 if size >= 512 else 4 if size >= 96 else 16
    big = rasterize(source, size * over).reshape(size, over, size, over, 4).mean((1, 3))
    alpha = big[..., 3:]
    rgb = np.where(alpha > 0, big[..., :3] * 255 / np.maximum(alpha, 1e-9), 0)
    pixels = np.concatenate([rgb, alpha], -1).clip(0, 255).round().astype(np.uint8)
    return Image.fromarray(pixels[..., :3].copy() if opaque else pixels)


def write(job):
    name, source, size, kind = job
    image = render(source, size, opaque=kind != 'clear')
    if kind == 'grey':
        image = image.convert('L').convert('RGB')
    image.save(ASSETS / name, optimize=True)


def main():
    master = logo(LIGHT, label='Butino')
    ground = svg('<rect width="1024" height="1024" fill="url(#ground)"/>', linear('ground', LIGHT['ground'], .3, 0, .7, 1, 'objectBoundingBox'))
    (ASSETS / 'web-icons' / 'butino-mark.svg').write_text(master, encoding='utf-8')
    jobs = [
        # iPhone and iPad, and the fallback for everything else. Opaque squares: the system rounds the corners.
        ('icon.png', master, 1024, 'opaque'),
        ('icon-dark.png', logo(DARK), 1024, 'opaque'),
        ('icon-tinted.png', logo(TINTED), 1024, 'grey'),
        # Android: 108 dp layers of which 72 dp show; the mark stays inside the 66 dp circle that no mask cuts.
        ('android-icon-background.png', ground, 1024, 'opaque'),
        ('android-icon-foreground.png', logo(LIGHT, scale=.68, ground=False, nudge=10), 1024, 'clear'),
        ('android-icon-monochrome.png', flat(.68, nudge=10), 1024, 'clear'),
        ('notification-icon.png', status_bar(), 96, 'clear'),
        # Opening screen: app.json gives the ground. Android 12 and later show only a circle of 192 dp.
        ('splash-icon.png', logo(LIGHT, scale=.94, ground=False), 1024, 'clear'),
        ('splash-icon-dark.png', logo(DARK, scale=.94, ground=False), 1024, 'clear'),
        # Browser tab and web app. The 512 one is also the maskable icon: the mark stays inside the inner 80 percent.
        ('favicon.png', favicon(), 96, 'clear'),
        ('web-icons/butino-icon-1024.png', master, 1024, 'opaque'),
        ('web-icons/butino-icon-512.png', logo(LIGHT, scale=.9), 512, 'opaque'),
        ('web-icons/butino-icon-192.png', master, 192, 'opaque'),
        ('web-icons/apple-touch-icon.png', master, 180, 'opaque'),
    ]
    with ProcessPoolExecutor() as pool:
        list(pool.map(write, jobs))


if __name__ == '__main__':
    main()

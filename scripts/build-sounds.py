#!/usr/bin/env python3
"""Builds public/sounds from free recordings. Nothing here is synthesized: every layer is a cut from a real file.

  python3 scripts/build-sounds.py SONIC_PI_SAMPLES KENNEY_INTERFACE FOOTBALL_SOUNDS OUT

Sources and licenses are listed in public/sounds/CREDITS.md. Needs numpy and ffmpeg.
"""
import os, subprocess, sys
import numpy as np
SP, KI, FB, OUT = sys.argv[1:5]
R = 44100
os.makedirs(OUT, exist_ok=True)
cache = {}

def load(ref):
    if ref in cache: return cache[ref]
    kind, name = ref.split(':')
    path = {'sp': f'{SP}/{name}.flac', 'ki': f'{KI}/{name}.wav', 'fb': f'{FB}/{name}.wav'}[kind]
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, dtype='<f4').astype(np.float64)
    cache[ref] = x / max(1e-6, np.abs(x).max())
    return cache[ref]

def band(x, low=None, high=None):
    n = len(x); S = np.fft.rfft(x, n * 2); f = np.fft.rfftfreq(n * 2, 1 / R)
    if low: S *= 1 / np.sqrt(1 + (low / np.maximum(f, 1)) ** 6)
    if high: S *= 1 / np.sqrt(1 + (f / high) ** 6)
    return np.fft.irfft(S)[:n]

def cut(ref, at=0, length=None, rate=1.0, end_rate=None, gain=1.0, low=None, high=None, attack=.002, release=.03, decay=None):
    """A piece of a recording, played at another speed if asked, with soft edges."""
    x = load(ref)[int(at * R):]
    if length is None: length = len(x) / R / rate
    n = int(length * R); speed = np.linspace(rate, end_rate or rate, n); pos = np.cumsum(speed) - speed[0]; pos = pos[pos < len(x) - 1]
    y = np.interp(pos, np.arange(len(x)), x)
    if low or high: y = band(y, low, high)
    y = y / max(1e-6, np.abs(y).max()); t = np.arange(len(y)) / R; total = len(y) / R
    y *= np.minimum(1, t / max(1e-4, attack)) * np.minimum(1, np.maximum(0, total - t) / max(1e-4, release))
    if decay: y *= np.exp(-t / decay)
    return y * gain

def mix(*layers):
    n = max(int(at * R) + len(y) for at, y in layers); out = np.zeros(n)
    for at, y in layers: i = int(at * R); out[i:i + len(y)] += y
    return out

def save(name, x, peak=.89, rate='64k'):
    x = np.tanh(x / max(1e-6, np.abs(x).max()) * 1.15) / np.tanh(1.15) * peak
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f64le', '-ar', str(R), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', rate, '-map_metadata', '-1', f'{OUT}/{name}.mp3'], input=x.astype('<f8').tobytes(), check=True)

crowd = lambda at, length, attack, release, gain=1.0, rate=1.0, high=None: cut('fb:crowd02', at, length, rate, gain=gain, attack=attack, release=release, high=high)
calm = lambda at, length, attack, release, gain=1.0, rate=1.0, high=None: cut('fb:crowd01', at, length, rate, gain=gain, attack=attack, release=release, high=high)

# ---- buttons ----
save('tap', cut('ki:select_001', gain=1)); save('tab', cut('ki:toggle_004')); save('back', cut('ki:back_001'))
save('go', mix((0, cut('ki:confirmation_001', rate=1.12, length=.26)), (0, cut('sp:drum_bass_soft', length=.12, gain=.55, high=500))))
save('on', cut('ki:toggle_001')); save('off', cut('ki:toggle_002', rate=.86)); save('no', cut('ki:error_006', length=.34)); save('coin', cut('sp:perc_till', length=.95, release=.3))
# ---- the ball and the floor ----
for i, (rate, low) in enumerate([(.62, 420), (.66, 480), (.58, 380)], 1):
    save(f'bounce{i}', mix((0, cut('fb:ballsound', .012, .2, rate, high=2200, decay=.075)), (0, cut('sp:drum_bass_soft', length=.16, rate=1.25, gain=.8, high=low, decay=.07))))
for i, (at, a, b, length) in enumerate([(1.0, 3.1, 4.1, .1), (1.6, 3.7, 3.2, .085), (.7, 2.9, 4.4, .13)], 1):
    save(f'squeak{i}', cut('sp:ambi_glass_rub', at, length, a, b, low=1300, attack=.012, release=.03))
save('pass', cut('sp:perc_swoosh', length=.2, rate=1.35, low=500, release=.08)); save('catch', mix((0, cut('fb:ballsound', .012, .09, .95, decay=.03)), (0, cut('sp:perc_snap2', length=.05, gain=.25, low=900))))
save('swish', mix((0, cut('sp:perc_swash', .02, .22, 1.35, low=900, attack=.02, release=.1)), (.03, cut('sp:perc_swoosh', length=.2, rate=1.7, gain=.55, low=2500, release=.1)), (.16, cut('fb:ballsound', .012, .1, .6, gain=.18, high=900, decay=.05))))
save('rim', mix((0, cut('fb:goalpost', length=.42, release=.2)), (0, cut('fb:ballsound', .012, .14, .62, gain=.5, high=1500, decay=.05))))
save('dunk', mix((0, cut('sp:perc_impact1', length=.5, rate=.82, release=.2)), (.012, cut('fb:goalpost', length=.42, rate=.84, gain=.8, release=.2)), (.2, cut('fb:goalpost', .1, .3, 1.1, gain=.25, release=.2)), (.05, crowd(1, 2.0, .3, 1.2, .62))))
save('block', mix((0, cut('sp:perc_impact2', length=.32, rate=.95, release=.15)), (0, cut('fb:ballsound', .012, .16, .8, gain=.8, decay=.06)))); save('steal', mix((0, cut('sp:perc_snap', length=.14)), (0, cut('sp:perc_swoosh', length=.24, rate=1.2, gain=.6, release=.1))))
save('perfect', cut('ki:confirmation_002', length=.5, release=.15))
# ---- the building ----
save('cheer', mix((0, crowd(.4, 2.5, .28, 1.5)), (.1, calm(2, 2.2, .3, 1.2, .5, 1.12)))); save('groan', calm(.5, 1.9, .16, 1.3, rate=.78, high=1500))
save('buzzer', mix(*[(0, cut('sp:bass_trance_c', .02, .95, r, gain=g, attack=.01, release=.06)) for r, g in ((3.35, 1), (3.39, .8), (5.05, .55))])); save('whistle', cut('fb:whistle2', length=.62, release=.25))
save('win', mix((0, cut('sp:drum_tom_lo_hard', length=.3, gain=.8)), (.16, cut('sp:drum_tom_mid_hard', length=.3, gain=.8)), (.32, cut('sp:drum_tom_hi_hard', length=.3, gain=.8)), (.5, cut('sp:drum_cymbal_hard', length=1.4, gain=.7, release=.6)), (.5, cut('sp:drum_bass_hard', length=.4, gain=.9)), (.3, crowd(.2, 4.2, .4, 2.4)), (.6, calm(.2, 3.6, .4, 2.0, .5, 1.15))))
save('lose', mix((0, calm(.5, 2.4, .2, 1.6, rate=.74, high=1300)), (0, cut('sp:drum_tom_lo_soft', length=.7, gain=.6)), (.42, cut('sp:drum_tom_lo_soft', length=.8, rate=.82, gain=.6))))
# ---- packs ----
save('rip', mix((0, cut('ki:scratch_004', length=.3, rate=.9)), (.1, cut('ki:scratch_005', length=.3, rate=.8, gain=.9)), (.2, cut('ki:scratch_002', length=.16, rate=.85)), (.02, cut('sp:vinyl_backspin', .1, .42, 1.2, gain=.35, low=2000, release=.12))))
save('flip', mix((0, cut('ki:scratch_001', length=.13, rate=.95, gain=.7)), (.05, cut('sp:perc_snap2', length=.1, gain=.5)))); save('rare', mix((0, cut('ki:confirmation_004', length=.5)), (.1, cut('sp:perc_bell2', length=1.5, gain=.8, release=.8)), (.2, cut('sp:elec_chime', length=1.3, gain=.35, release=.7))))
save('boom', cut('sp:misc_cineboom', .97, 2.4, release=1.4)); save('galaxy', mix((0, cut('sp:misc_cineboom', .97, 2.8, 1.06, release=1.4)), (.05, cut('sp:ambi_choir', length=1.4, gain=.6, attack=.1, release=.6)), (.12, cut('sp:perc_bell', length=1.8, gain=.35, release=1)), (.3, crowd(.6, 3.0, .5, 1.8, .7))))
save('whoosh', mix((0, cut('sp:ambi_swoosh', .1, .62, 2.1, low=180, attack=.1, release=.25)), (.1, cut('sp:perc_swoosh', length=.4, rate=.9, gain=.7, low=500, attack=.05, release=.2)))); save('match', mix((0, cut('fb:whistle2', length=.3, release=.12, gain=.7)), (.3, cut('sp:drum_bass_hard', length=.3)), (.3, cut('sp:drum_cymbal_soft', length=.8, gain=.5, release=.4)), (.34, crowd(1, 1.6, .2, 1, .6))))
# ---- drums for the openings ----
save('kick', cut('sp:drum_bass_hard', length=.4, release=.15)); save('tom', cut('sp:drum_tom_lo_hard', length=.6, release=.25)); save('snare', cut('sp:drum_snare_hard', length=.4, release=.2)); save('crash', cut('sp:drum_cymbal_hard', length=1.6, release=.9)); save('roll', cut('sp:drum_roll', .3, 1.3, attack=1.0, release=.05))
# ---- a crowd that never ends: six seconds that join up with themselves, with a spare second so any window of six loops ----
x = calm(.05, 6.8, .001, .001); n, f = 6 * R, int(.8 * R); body = x[:n + f].copy(); k = np.linspace(0, np.pi / 2, f); body[:f] = body[:f] * np.sin(k) + body[n:n + f] * np.cos(k); loop = body[:n]
save('crowd', np.concatenate([loop, loop[:R]]), peak=.7, rate='80k')

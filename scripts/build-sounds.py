#!/usr/bin/env python3
"""Builds public/sounds from free recordings. Nothing here is synthesized: every layer is a cut from a real file.

  python3 scripts/build-sounds.py SONIC_PI_SAMPLES KENNEY_INTERFACE FOOTBALL_SOUNDS OUT

The rule for this set: warm, short and easy on the ears. Phone speakers only play the middle and the top, so anything
above about 3 kHz is rolled off, and the buttons are a hand drum instead of clicks.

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

crowd = lambda at, length, attack, release, gain=1.0, rate=1.0, high=2600: cut('fb:crowd02', at, length, rate, gain=gain, attack=attack, release=release, high=high)
calm = lambda at, length, attack, release, gain=1.0, rate=1.0, high=2200: cut('fb:crowd01', at, length, rate, gain=gain, attack=attack, release=release, high=high)
drum = lambda name, rate=1.0, length=.12, gain=1.0, high=1900, decay=.05: cut('sp:tabla_' + name, 0, length, rate, gain=gain, high=high, attack=.003, release=.03, decay=decay)
bell = lambda rate, length=.5, gain=1.0, high=2600: cut('sp:elec_bell', 0, min(length, .27 / rate + .001), rate, gain=gain, high=high, attack=.006, release=.12 / rate)
ball = lambda rate=1.0, length=.12, gain=1.0, high=1700, decay=.05: cut('fb:ballsound', .012, length, rate, gain=gain, high=high, decay=decay)

# ---- buttons: one hand drum, played lightly ----
save('tap', mix((0, drum('te1', 1.9, .07, high=1900, decay=.022)), (0, drum('ke1', 1.3, .04, .35, 1500, .02))), .5); save('tab', drum('te1', 2.4, .055, high=2300, decay=.018), .42); save('back', mix((0, drum('te1', 1.35, .09, high=1500, decay=.03)), (0, drum('ke2', 1, .05, .4, 1100, .03))), .5)
save('go', mix((0, drum('na', .86, .2, high=2100, decay=.06)), (0, drum('ke3', 1.1, .08, .7, 900, .04))), .62)
save('on', mix((0, drum('te1', 1.2, .08, .8, decay=.03)), (.06, drum('te1', 1.6, .1, decay=.04))), .55); save('off', mix((0, drum('te1', 1.5, .08, .8, decay=.03)), (.06, drum('te1', 1.05, .1, decay=.04))), .55)
save('no', mix((0, drum('te1', 1.25, .12, high=1200, decay=.05)), (.12, drum('te1', .95, .17, high=1100, decay=.07))), .6)
save('coin', mix((0, bell(2.1, .2, .8)), (.07, bell(2.8, .2))), .5)
# ---- the ball and the floor ----
for i, (rate, high) in enumerate([(.8, 1100), (.86, 1250), (.75, 1000)], 1):
    save(f'bounce{i}', mix((0, cut('fb:ballsound', .012, .15, rate * 1.12, low=230, high=high, decay=.045)), (0, cut('sp:drum_bass_soft', length=.13, rate=1.9, gain=.4, high=500, decay=.045))), .8)
for i, (at, a, b, length) in enumerate([(1.0, 1.5, 1.9, .09), (1.6, 1.8, 1.5, .08), (.7, 1.4, 1.95, .11)], 1):
    save(f'squeak{i}', cut('sp:ambi_glass_rub', at, length, a, b, low=500, high=1700, attack=.02, release=.04), .5)
save('pass', cut('sp:perc_swoosh', length=.2, rate=.95, high=2100, attack=.03, release=.09), .6); save('catch', cut('fb:ballsound', .012, .08, 1.35, low=280, high=1700, decay=.025), .7)
save('swish', mix((0, cut('sp:perc_swash', .02, .24, 1.15, high=3400, attack=.02, release=.12)), (.03, cut('sp:perc_swoosh', length=.22, rate=1.25, gain=.38, high=3600, attack=.03, release=.12))), .75)
save('rim', mix((0, cut('fb:goalpost', length=.3, rate=.78, high=2000, release=.18, decay=.12)), (0, ball(.7, .12, .5, 1000))), .7)
save('dunk', mix((0, cut('sp:perc_impact1', length=.42, rate=.95, high=2200, release=.2)), (.012, cut('fb:goalpost', length=.32, rate=.7, gain=.5, high=1700, release=.2)), (.06, crowd(1, 2.0, .35, 1.2, .55))), .85)
save('block', mix((0, cut('sp:perc_impact2', length=.24, rate=.8, low=200, high=1600, release=.12, decay=.09)), (0, cut('fb:ballsound', .012, .14, 1, gain=.8, low=220, high=1500, decay=.05))), .8); save('steal', mix((0, drum('na', 1.1, .14, high=2200, decay=.045)), (0, cut('sp:perc_swoosh', length=.2, rate=1, gain=.4, high=2300, attack=.02, release=.1))), .7)
save('perfect', mix((0, bell(2.65, .2, .8)), (.075, bell(3.5, .2, high=3200))), .5)
# ---- the building ----
save('cheer', mix((0, crowd(.4, 2.5, .4, 1.6)), (.1, calm(2, 2.2, .4, 1.2, .5, 1.12))), .8); save('groan', calm(.5, 1.7, .22, 1.2, rate=.78, high=1200), .75)
save('buzzer', mix(*[(0, cut('sp:bass_trance_c', .02, .62, r, gain=g, attack=.05, release=.16, high=850)) for r, g in ((2.5, 1), (2.53, .8), (3.76, .45))]), .7); save('whistle', cut('fb:whistle2', .05, .3, .6, low=900, high=2500, attack=.02, release=.14), .5)
save('win', mix((0, cut('sp:drum_tom_lo_soft', length=.35, rate=1.3, gain=.7)), (.17, cut('sp:drum_tom_mid_soft', length=.35, rate=1.3, gain=.7)), (.34, cut('sp:drum_tom_hi_soft', length=.35, rate=1.3, gain=.8)), (.5, bell(2.1, .3, .35)), (.58, bell(2.65, .3, .35)), (.66, bell(3.15, .3, .4)), (.2, crowd(.2, 4.0, .5, 2.4)), (.6, calm(.2, 3.4, .5, 2.0, .5, 1.1))), .85)
save('lose', mix((0, calm(.5, 2.2, .3, 1.6, rate=.74, high=1100)), (0, cut('sp:drum_tom_lo_soft', length=.7, rate=1.2, gain=.5)), (.42, cut('sp:drum_tom_lo_soft', length=.8, rate=1, gain=.5))), .7)
# ---- packs ----
save('rip', mix((0, cut('ki:scratch_004', length=.3, rate=.62, high=2300)), (.12, cut('ki:scratch_005', length=.3, rate=.58, gain=.9, high=2300)), (.02, cut('sp:perc_swoosh', length=.4, rate=.7, gain=.5, high=2200, attack=.05, release=.15))), .7)
save('flip', mix((0, cut('ki:scratch_001', length=.12, rate=.68, gain=.55, high=1900, attack=.01)), (.05, drum('ke2', 1.3, .06, .8, 1400))), .55)
save('rare', mix((0, bell(2.1, .3, .7)), (.09, bell(2.65, .3, .75)), (.18, bell(3.15, .3, .8)), (.27, bell(4.2, .3, .7, 3300)), (.05, cut('sp:ambi_choir', length=1.2, gain=.3, high=1500, attack=.25, release=.6))), .65)
save('boom', cut('sp:misc_cineboom', .97, 2.2, 1.12, high=1500, attack=.004, release=1.4), .85); save('galaxy', mix((0, cut('sp:misc_cineboom', .97, 2.6, 1.15, high=1500, release=1.4)), (.05, cut('sp:ambi_choir', length=1.4, gain=.55, high=1700, attack=.15, release=.6)), (.3, crowd(.6, 3.0, .5, 1.8, .7))), .85)
save('whoosh', cut('sp:ambi_swoosh', .1, .62, 2.0, low=160, high=2000, attack=.12, release=.28), .6); save('match', mix((0, bell(2.1, .3, .5)), (.12, bell(2.8, .3, .6)), (.24, cut('sp:drum_tom_lo_soft', length=.4, rate=1.3, gain=.8)), (.26, crowd(1, 1.6, .3, 1, .55))), .7)
# ---- drums for the openings ----
save('kick', cut('sp:drum_heavy_kick', length=.3, rate=1.1, high=1200, release=.15), .8); save('tom', cut('sp:drum_tom_lo_soft', length=.55, rate=1.15, high=1500, release=.25), .8); save('snare', cut('sp:drum_snare_soft', length=.3, high=2600, release=.2), .6); save('crash', cut('sp:drum_cymbal_soft', length=1.3, rate=.72, high=3000, attack=.03, release=.9), .5); save('roll', cut('sp:drum_roll', .3, 1.2, high=1800, attack=1.0, release=.06), .7)
# ---- a crowd that never ends: six seconds that join up with themselves, with a spare second so any window of six loops ----
x = calm(.05, 6.8, .001, .001, high=1900); n, f = 6 * R, int(.8 * R); body = x[:n + f].copy(); k = np.linspace(0, np.pi / 2, f); body[:f] = body[:f] * np.sin(k) + body[n:n + f] * np.cos(k); loop = body[:n]
save('crowd', np.concatenate([loop, loop[:R]]), .7, '80k')

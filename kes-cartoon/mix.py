# Narration + score + foley for "Before Nine". Run from the library root: .venv/bin/python <project>/mix.py <project>
# Soft upright piano and vibraphone at 100 bpm; pizzicato and shaker under the walking; a vibraphone note per painted
# character (glockenspiel doubles the green ones). Music ducks ~16 dB under the voice.
import sys, os, json
import numpy as np, soundfile as sf
from scipy.signal import resample_poly
sys.path.insert(0, '.')
from core.audio import sampler as S
from core.audio.sfx import SR, add, limit, lp, hp, bp, noise, brown, t_, env_exp, click, clack, thump, whoosh, ding, step, compress

P = sys.argv[1]
D = json.load(open(os.path.join(P, 'events.json')))
EV, DUR = D['ev'], D['dur']
N = int(round(DUR * SR))
S.seed(7)
ev = lambda kind: [e for e in EV if e['type'] == kind]
BEAT = 0.6

# ---------------- narration ----------------
vo = np.zeros(N, np.float32); act = np.zeros(N, np.float32)
for e in ev('vo'):
    x, sr = sf.read(os.path.join(P, 'voice', e['id'] + '.wav'), dtype='float32')
    if x.ndim > 1: x = x.mean(1)
    if sr != SR: x = resample_poly(x, SR, sr).astype(np.float32)
    a = int(e['t'] * SR); b = min(N, a + len(x)); vo[a:b] += x[:b - a]
    act[int(max(0, e['t'] - .12) * SR):b + int(.05 * SR)] = 1
vo = vo + .22 * hp(vo, 2500).astype(np.float32)
vo = compress(vo / (np.abs(vo).max() + 1e-9), thr=.3, ratio=3.0).astype(np.float32)
vo /= np.abs(vo).max() + 1e-9
k = int(.45 * SR); duck = np.convolve(act, np.ones(k) / k, 'same').clip(0, 1)
mgain = (10 ** (-16 * duck / 20)).astype(np.float32)

# ---------------- score ----------------
sc = []
def n(t, inst, p, d, v, pan=0.0, g=1.0):
    if t < DUR: sc.append((t, inst, p, None if d is None else min(d, DUR - t), v, pan, g))
CH = {'F': (['F2'], ['A3', 'C4', 'F4']), 'Bb': (['Bb1'], ['F3', 'Bb3', 'D4']), 'Dm': (['D2'], ['F3', 'A3', 'D4']),
      'C': (['C2'], ['E3', 'G3', 'C4']), 'Gm': (['G2'], ['F3', 'Bb3', 'D4']), 'Am': (['A1'], ['E3', 'A3', 'C4'])}
PROG = ['F', 'Bb', 'Dm', 'C', 'F', 'Bb', 'Gm', 'C', 'F', 'Am', 'Bb', 'C', 'F']
for i, name in enumerate(PROG):
    t = i * 4 * BEAT
    if t >= 28.2: break
    b, u = CH[name]
    n(t, 'upright', b[0], 2.2, .4, -.1)
    for j, p in enumerate(u): n(t + .03 * j, 'upright', p, 2.0, .26, .1)
    n(t + 2 * BEAT, 'upright', u[1], 1.0, .2, .15)
# the lid lifts: a rising vibraphone arpeggio; it shuts: the same, falling
for j, p in enumerate(['F4', 'A4', 'C5', 'F5', 'A5']): n(1.0 + j * .12, 'vibraphone', p, 1.2, .32, .2)
for j, p in enumerate(['A5', 'F5', 'C5', 'A4', 'F4']): n(27.3 + j * .12, 'vibraphone', p, 1.2, .3, .2)
# final chord on the shut, glockenspiel on top, ringing out
for p in ['F2', 'C3']: n(28.2, 'upright', p, 3.2, .45, -.1)
for j, p in enumerate(['A3', 'C4', 'F4', 'A4']): n(28.2 + .02 * j, 'upright', p, 3.2, .3, .1)
n(28.2, 'glockenspiel', 'F6', 2.5, .35, .2); n(28.5, 'glockenspiel', 'C6', 2.2, .28, .2)
# walking: pizzicato on the eighths, shaker while the team works
WALKP = ['F4', 'A4', 'C5', 'A4', 'G4', 'Bb4', 'D5', 'Bb4']
for e in ev('walk'):
    t = round(e['t'] / (BEAT / 2)) * (BEAT / 2); i = 0
    while t < e['t'] + e['d']:
        n(t, 'violins_pizz', WALKP[i % 8], .3, .26 if i % 2 else .32, -.25)
        if i % 4 == 0: n(t, 'contrabass_pizz', ['F2', 'D2', 'Bb1', 'C2'][(i // 8) % 4], .5, .36, -.05)
        t += BEAT / 2; i += 1
t = 10.0
while t < 20.0: n(t, 'shaker', None, None, .18 if int(t / (BEAT / 2)) % 2 else .26, .3); t += BEAT / 2
# a vibraphone note for every painted character; glockenspiel doubles the green ones
PENTA = ['C5', 'D5', 'F5', 'G5', 'A5', 'C6']
for e in ev('char'):
    p = PENTA[(e['i'] * 2) % len(PENTA)]
    n(e['t'], 'vibraphone', p, .9, .34 if e['big'] else .24, .15)
    if e['acc']: n(e['t'], 'glockenspiel', p, 1.0, .3, .2)
# fun: a glockenspiel sparkle on every finished job and washroom glint, light claps on 2 and 4 while they work
for e in ev('hop'):
    for j, p in enumerate(['C6', 'F6', 'A6']): n(e['t'] + j * .07, 'glockenspiel', p, .8, .32, .25)
for e in ev('glint'): n(e['t'], 'glockenspiel', ['A6', 'C7', 'F6', 'D7', 'G6'][e['i']], .6, .2, .3)
n(12.6, 'glockenspiel', 'F6', .8, .3, -.2)
t = 10.0 + BEAT
while t < 24.6: n(t, 'claps', None, None, .14, -.15); t += 2 * BEAT
S.ensure(sorted({x[1] for x in sc}))
mus = S.render(sc, dur=DUR, master=False)
mus = S.room(mus, size=.35, mix=.14)
mus = (mus * mgain[:, None] * .55).astype(np.float32)

# ---------------- foley and beds ----------------
fx = np.zeros((N, 2), np.float32)
bed = lp(brown(DUR), 400) * .02 + lp(noise(DUR), 900) * .006
fx += np.stack([bed, bed * .96], 1).astype(np.float32)
def swish(d, rate=3.4, v=.5):
    x = bp(noise(d), 900, 4000); env = (0.55 + 0.45 * np.sin(2 * np.pi * rate * t_(d))) * np.minimum(1, t_(d) / .2) * np.minimum(1, (d - t_(d)) / .3)
    return (x * env * v).astype(np.float32)
for e in EV:
    ty, t = e['type'], e['t']
    if ty == 'lid_open': add(fx, whoosh(1.2, .5), t, .5, .1); add(fx, thump(.4, 90), t, .4)
    elif ty == 'whoosh': add(fx, whoosh(.8, .5), t, .4, .2)
    elif ty == 'walls': add(fx, lp(noise(.8), 600).astype(np.float32) * env_exp(.8, .3).astype(np.float32) * .3, t, .6)
    elif ty == 'chime': add(fx, ding(.6), t, .35, .4); add(fx, ding(.5), t + .28, .3, .4)
    elif ty == 'mop': add(fx, swish(e['d'], v=.12), t, 1.0, e.get('pan', -.1))
    elif ty == 'pick': add(fx, clack(.8, .5), t, .4, -.2)
    elif ty == 'bin': add(fx, thump(.6, 120), t, .5, -.3); add(fx, clack(1.2, .5), t + .05, .4, -.3)
    elif ty == 'tap': add(fx, (bp(noise(1.2), 2000, 7000) * env_exp(1.2, .6) * .12).astype(np.float32), t, 1.0, .4)
    elif ty == 'sweep': add(fx, swish(e['d'], 5, .1), t, 1.0, .4)
    elif ty == 'wipe': add(fx, (bp(noise(.35), 1500, 6000) * env_exp(.35, .12) * .15).astype(np.float32), t, 1.0, -.2)
    elif ty == 'sit': add(fx, thump(.35, 100), t, .4, -.2)
    elif ty == 'lid_shut': add(fx, thump(.8, 70), t, .7); add(fx, clack(.7, .6), t + .02, .3)
    elif ty == 'walk':
        for j in range(int(e['d'] / .38)):
            for p in range(e['n']):
                add(fx, step(.25), t + j * .38 + p * .09, .22, -.2 + .13 * p)
    elif ty == 'char': add(fx, click(1.4, .3), t, .12, .1)
    elif ty == 'toss': add(fx, whoosh(.35, .4), t, .35, -.2)
    elif ty == 'pop': add(fx, click(2.0, .5), t, .3, -.2)
    elif ty == 'scrap': add(fx, click(2.6, .25), t, .1, -.1)

mix = mus + fx * np.float32(.9) + np.stack([vo, vo], 1) * np.float32(.85)
fade = np.ones(N, np.float32); fl = int(.6 * SR); fade[-fl:] = np.linspace(1, 0, fl)
mix *= fade[:, None]
mix = limit(mix / (np.abs(mix).max() + 1e-9) * .85, .89)
os.makedirs(os.path.join(P, 'out'), exist_ok=True)
sf.write(os.path.join(P, 'out', 'mix.wav'), mix, SR)
print('mix.wav', mix.shape, 'peak', float(np.abs(mix).max()))

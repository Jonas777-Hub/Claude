# Procedural soundtrack for the showreel — 120 BPM, A minor, 15 s, synced to the cuts.
import numpy as np, wave, sys

SR = 48000
DUR = 15.0
N = int(SR * DUR)
BEAT = 0.5
rng = np.random.default_rng(7)
L = np.zeros(N); R = np.zeros(N)

def add(sig, t0, gain=1.0, pan=0.0):
    i = int(t0 * SR)
    if i >= N: return
    sig = sig[: N - i]
    L[i:i+len(sig)] += sig * gain * (1 - max(0, pan))
    R[i:i+len(sig)] += sig * gain * (1 + min(0, pan))

def env(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)

def lowpass(x, fc):
    # one-pole, fc may be array
    fc = np.broadcast_to(fc, x.shape)
    a = 1 - np.exp(-2 * np.pi * fc / SR)
    y = np.zeros_like(x); s = 0.0
    for i in range(len(x)):
        s += a[i] * (x[i] - s); y[i] = s
    return y

def highpass(x, fc): return x - lowpass(x, fc)

def kick(big=False):
    n = int(SR * (0.9 if big else 0.45)); t = np.arange(n) / SR
    f = 45 + 140 * np.exp(-t * 28)
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-t * (3.5 if big else 7))
    s += 0.4 * np.exp(-t * 300) * rng.standard_normal(n) * 0.3
    return np.tanh(s * 1.8)

def clap():
    n = int(SR * 0.3); t = np.arange(n) / SR
    noise = highpass(rng.standard_normal(n), 900)
    e = np.zeros(n)
    for o in (0, 0.011, 0.022):
        k = int(o * SR); e[k:] += np.exp(-(t[: n-k]) * 60)
    e += 0.5 * np.exp(-t * 14)
    return noise * e * 0.5

def hat(open_=False):
    n = int(SR * (0.25 if open_ else 0.06)); t = np.arange(n) / SR
    s = highpass(rng.standard_normal(n), 7000)
    return s * np.exp(-t * (14 if open_ else 70)) * 0.35

def saw(freq, n, detune=(0,)):
    t = np.arange(n) / SR; out = np.zeros(n)
    for d in detune:
        f = freq * 2 ** (d / 1200)
        out += 2 * ((t * f + rng.random()) % 1) - 1
    return out / len(detune)

def note(m): return 440 * 2 ** ((m - 69) / 12)

def riser(t0, t1, gain=0.5):
    n = int((t1 - t0) * SR); x = np.linspace(0, 1, n)
    s = rng.standard_normal(n)
    s = lowpass(s, 300 + 9000 * x ** 2) * (x ** 2)
    tone = np.sin(2 * np.pi * np.cumsum(200 + 1400 * x ** 2) / SR) * x ** 3 * 0.25
    add((s + tone) * gain, t0, pan=0)

def whoosh(t0, length=0.35, gain=0.6, pan=0.0):
    n = int(length * SR); x = np.linspace(0, 1, n)
    shape = np.sin(np.pi * x) ** 2
    s = lowpass(rng.standard_normal(n), 400 + 5000 * shape)
    add(s * shape * gain, t0 - length * 0.6, pan=pan)

def impact(t0, gain=1.0):
    add(kick(big=True), t0, 1.1 * gain)
    n = int(SR * 2.2); t = np.arange(n) / SR
    crash = highpass(rng.standard_normal(n), 3000) * np.exp(-t * 2.2) * 0.35
    add(crash, t0, gain, pan=-0.3); add(crash[::-1][::-1] * 0.9, t0 + 0.004, gain, pan=0.3)
    sub = np.sin(2 * np.pi * 38 * t) * np.exp(-t * 2.5) * 0.6
    add(sub, t0, gain)

# ---------- arrangement ----------
# Intro drone 0–2
n = int(2.1 * SR); t = np.arange(n) / SR
drone = sum(np.sin(2 * np.pi * note(m) * t + i) for i, m in enumerate([45, 52, 57, 64])) / 4
drone *= np.minimum(1, t / 0.8) * np.exp(-np.maximum(0, t - 1.6) * 6) * 0.25
add(drone, 0)
# blip on dot birth, tick of anticipation
for i, tt in enumerate([0.15, 0.5, 0.625, 0.75, 0.875]):
    nn = int(0.12 * SR); tb = np.arange(nn) / SR
    add(np.sin(2 * np.pi * (note(81 + (i % 3) * 5)) * tb) * np.exp(-tb * 40) * 0.25, tt, pan=(-0.5 if i % 2 else 0.5))
riser(0.4, 1.0, 0.35)
impact(1.0, 0.8)
whoosh(1.85, 0.4, 0.7)

# Groove 2–13
for b in range(int(2.0 / BEAT), int(13.0 / BEAT)):
    tt = b * BEAT
    if 6.0 <= tt < 6.5: continue                 # break before the drop
    if 12.5 <= tt < 13.0: continue               # break before the resolve
    add(kick(), tt, 0.9)
    if b % 2 == 1: add(clap(), tt, 0.8)
    if tt >= 4.0:
        for s16 in range(4):
            add(hat(open_=(s16 == 2)), tt + s16 * BEAT / 4, 0.55 if s16 % 2 else 0.3, pan=0.25)

# Bass 2–12.5: offbeat 8ths, progression Am F C G (one bar = 2 s)
prog = [45, 41, 48, 43]
for e in range(int(2.0 / 0.25), int(12.5 / 0.25)):
    tt = e * 0.25
    if 6.0 <= tt < 6.5: continue
    bar = int(tt / 2.0) % 4
    m = prog[bar] - 12 + (12 if e % 4 == 3 else 0)
    nn = int(0.22 * SR)
    s = saw(note(m), nn, (-8, 0, 8))
    cut = 300 + 2200 * np.exp(-np.arange(nn) / SR * 18) * (1.6 if tt >= 6.5 else 0.8)
    s = lowpass(s, cut) * env(nn, 0.003, 0.12)
    add(s, tt, 0.55 if e % 2 else 0.35)

# Lead arp after the drop 6.5–12.5
arp = [0, 7, 12, 15, 19, 15, 12, 7]
for e in range(int(6.5 / 0.125), int(12.5 / 0.125)):
    tt = e * 0.125
    bar = int(tt / 2.0) % 4
    m = prog[bar] + 24 + arp[e % 8]
    nn = int(0.11 * SR)
    s = lowpass(saw(note(m), nn, (-6, 6)), 3500) * env(nn, 0.002, 0.05)
    add(s, tt, 0.09, pan=(0.6 if e % 2 else -0.6))

# Section transitions
riser(5.0, 6.5, 0.6)
impact(6.5, 1.0)
whoosh(3.9, 0.35, 0.6, 0.4)
whoosh(8.95, 0.5, 0.7)
whoosh(10.0, 0.4, 0.5, -0.4)
whoosh(11.0, 0.3, 0.5, 0.4)
whoosh(12.05, 0.3, 0.6)
# snare roll 12.0–13.0
for k in range(16):
    tt = 12.0 + k * (1.0 / 16) * (1 - 0.15 * k / 16)
    if tt < 12.5: continue
    add(clap(), tt, 0.25 + 0.6 * k / 16)
riser(12.0, 13.0, 0.5)

# Resolve 13–15: impact + pad Am9
impact(13.0, 1.0)
n = int(2.0 * SR); t = np.arange(n) / SR
pad = np.zeros(n)
for m in [45, 52, 57, 60, 64, 71]:
    pad += saw(note(m), n, (-10, 0, 10))
pad = lowpass(pad / 6, 600 + 2500 * np.minimum(1, t / 1.2)) * np.minimum(1, t / 0.08) * np.exp(-t * 0.9)
add(pad, 13.0, 0.35, 0)
# sparkle notes on letters (13.95 + i*0.045) and typewriter
for i in range(6):
    nn = int(0.4 * SR); tb = np.arange(nn) / SR
    add(np.sin(2 * np.pi * note(76 + [0, 3, 7, 10, 12, 15][i]) * tb) * np.exp(-tb * 8) * 0.12, 13.95 + i * 0.045, pan=-0.6 + i * 0.24)
for k in range(36):
    tt = 14.3 + k * (0.55 / 36)
    add(hat() * 0.5, tt, 0.4, pan=0.2)

# ---------- master ----------
mix = np.stack([L, R], 1)
mix /= np.max(np.abs(mix)) + 1e-9
mix = np.tanh(mix * 1.6) / np.tanh(1.6)
fade = np.ones(N); fn = int(0.25 * SR); fade[-fn:] = np.linspace(1, 0, fn)
mix *= fade[:, None] * 0.92
pcm = (mix * 32767).astype(np.int16)
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('ok')

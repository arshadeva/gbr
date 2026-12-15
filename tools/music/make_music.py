# GBL27 — musik lobi orisinal (sintesis numpy): drum stadion, stomp-clap, bass, brass, melodi, chant penonton.
# python3 make_music.py out.wav  → lalu ffmpeg ke mp3. by OSCAR
import numpy as np, sys, wave
SR = 44100; BPM = 124; BEAT = 60 / BPM; BARS = 24
N = int(SR * BEAT * 4 * BARS)
rng = np.random.default_rng(27)
L = np.zeros(N); R = np.zeros(N)
def add(sig, t, pan=0.0, gain=1.0):
    i = int(t * SR); j = min(N, i + len(sig))
    if i >= N: return
    s = sig[: j - i] * gain
    L[i:j] += s * np.sqrt(0.5 * (1 - pan)); R[i:j] += s * np.sqrt(0.5 * (1 + pan))
def env(n, a=0.005, d=0.2):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-t / d)
def note_f(m): return 440 * 2 ** ((m - 69) / 12)
def lp(x, a):  # one-pole lowpass
    y = np.empty_like(x); acc = 0.0
    for i in range(len(x)): acc += a * (x[i] - acc); y[i] = acc
    return y
def kick():
    n = int(0.35 * SR); t = np.arange(n) / SR
    f = 50 + 90 * np.exp(-t * 28)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7) * 1.0
def tom(f0=110):
    n = int(0.4 * SR); t = np.arange(n) / SR
    f = f0 * (1 + 0.5 * np.exp(-t * 20))
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6) + rng.normal(0, 0.15, n) * np.exp(-t * 30)) * 0.7
def clap():
    n = int(0.25 * SR); t = np.arange(n) / SR
    nz = rng.normal(0, 1, n)
    e = sum(np.exp(-np.maximum(0, t - k * 0.011) * 60) * (t >= k * 0.011) for k in range(4)) * 0.6 + np.exp(-t * 14) * 0.4
    x = nz * e
    return np.diff(np.concatenate([[0], x])) * 0.45 + x * 0.25
def stomp():
    n = int(0.3 * SR); t = np.arange(n) / SR
    return (rng.normal(0, 1, n) * np.exp(-t * 25) * 0.3 + np.sin(2 * np.pi * 70 * t) * np.exp(-t * 14)) * 0.8
def hat(open_=False):
    n = int((0.25 if open_ else 0.06) * SR); t = np.arange(n) / SR
    x = rng.normal(0, 1, n); x = np.diff(np.concatenate([[0], x]))
    return x * np.exp(-t * (12 if open_ else 70)) * 0.08
def saw(f, n, det=0.0):
    t = np.arange(n) / SR
    out = np.zeros(n)
    for d in (-det, 0, det):
        ph = (t * f * (1 + d)) % 1.0
        out += 2 * ph - 1
    return out / 3
def brass(m, dur, gain=0.3):
    n = int(dur * SR); t = np.arange(n) / SR
    f = note_f(m) * (1 + 0.004 * np.sin(2 * np.pi * 5.5 * t) * np.minimum(1, t / 0.3))
    ph = np.cumsum(f) / SR
    x = sum((2 * ((ph * k) % 1) - 1) / k ** 1.25 for k in (1,)) + 0.5 * (2 * ((ph * 1.003) % 1) - 1)
    a = np.minimum(1, t / 0.04) * np.minimum(1, (dur - t) / 0.08)
    cut = 0.08 + 0.25 * np.exp(-t * 6)
    y = lp(x * a, 0.12)
    y = lp(y, 0.3)
    return y * gain
def bass(m, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    f = note_f(m)
    x = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) + 0.15 * (2 * ((t * f) % 1) - 1)
    return x * np.minimum(1, t / 0.01) * np.exp(-t * 1.5) * np.minimum(1, (dur - t) / 0.03) * 0.5
def chant(m, dur, voices=14):  # "oooh" penonton: banyak suara saw ber-formant
    n = int(dur * SR); t = np.arange(n) / SR
    out = np.zeros(n)
    for v in range(voices):
        f = note_f(m + rng.choice([0, 0, 0, 12, -12])) * (1 + rng.normal(0, 0.012))
        vib = 1 + 0.006 * np.sin(2 * np.pi * (4 + rng.random()) * t + rng.random() * 6)
        ph = np.cumsum(f * vib) / SR
        x = 2 * (ph % 1) - 1
        st = rng.random() * 0.06
        a = np.clip((t - st) / 0.12, 0, 1) * np.minimum(1, (dur - t) / 0.15)
        out += x * a
    out /= voices
    # formant "o" (~450 Hz, 800 Hz) via resonator sederhana
    def reso(x, fc, q):
        w = 2 * np.pi * fc / SR; r = np.exp(-w / (2 * q))
        y = np.zeros_like(x); y1 = y2 = 0.0; a1 = 2 * r * np.cos(w); a2 = -r * r
        for i in range(len(x)): y0 = x[i] + a1 * y1 + a2 * y2; y[i] = y0; y2, y1 = y1, y0
        return y * (1 - r)
    y = reso(out, 450, 6) * 1.0 + reso(out, 820, 7) * 0.6
    return y * 0.9
bar = BEAT * 4
# progresi akor (D mayor): D  A  Bm  G  |  D  A  G  A
prog = [(62, 'M'), (57, 'M'), (59, 'm'), (55, 'M'), (62, 'M'), (57, 'M'), (55, 'M'), (57, 'M')]
def chord(root, q): return [root, root + (4 if q == 'M' else 3), root + 7]
# melodi orisinal (nada MIDI, panjang ketukan) per 2 bar
mel = [
    [(74, 1), (76, 0.5), (78, 1.5), (76, 1), (74, 1), (73, 1), (71, 2)],
    [(71, 1), (73, 0.5), (74, 1.5), (76, 1), (78, 2), (81, 2)],
    [(83, 1.5), (81, 0.5), (78, 1), (76, 1), (74, 1), (76, 1), (78, 2)],
    [(79, 1), (78, 1), (76, 1), (74, 1), (76, 2), (69, 2)],
]
for b in range(BARS):
    t0 = b * bar
    sec = b // 8  # 0: intro drum+chant, 1: full, 2: full+lead
    root, q = prog[b % 8]
    for k in range(4):
        tb = t0 + k * BEAT
        add(kick(), tb, 0, 0.9 if k in (0, 2) else 0.55)
        if k in (1, 3): add(clap(), tb, 0.1, 0.55); add(stomp(), tb - 0.001, -0.1, 0.5)
        add(hat(), tb + BEAT / 2, 0.35, 1.0)
        if sec >= 1: add(hat(k == 3), tb, -0.35, 0.8)
    if b % 4 == 3:  # fill tom
        for i, f0 in enumerate((180, 150, 120, 95)): add(tom(f0), t0 + 2 * BEAT + i * BEAT / 2, -0.4 + i * 0.25, 0.9)
    # bass
    for k in range(4): add(bass(root - 24 + (12 if k == 3 else 0), BEAT * 0.95), t0 + k * BEAT, 0, 0.9 if sec else 0.6)
    # chant penonton (akar akor), semua bagian
    add(chant(root - 12 + (7 if b % 2 else 0), bar * 0.95), t0, 0, 0.55 if sec == 0 else 0.4)
    if sec >= 1:  # brass stab
        for k, dur in ((0, 0.45), (1.5, 0.3), (2, 0.45), (3, 0.9)):
            for m in chord(root, q): add(brass(m, BEAT * dur), t0 + k * BEAT, (m % 3 - 1) * 0.3, 0.42)
    if sec >= 1 and b % 2 == 0:  # lead melodi
        tt = t0
        for m, d in mel[(b // 2) % 4]:
            x = brass(m, BEAT * d * 0.95, 0.38) + brass(m + 12, BEAT * d * 0.95, 0.08)
            add(x, tt, 0.05, 1.9); tt += BEAT * d
# ambience penonton (desis lembut) sepanjang lagu, loop-able
amb = lp(rng.normal(0, 1, N), 0.05) * 0.5
mod = 0.7 + 0.3 * np.sin(np.arange(N) / SR * 2 * np.pi / (bar * 4))
L += amb * mod * 0.6; R += np.roll(amb, 4410) * mod * 0.6
# crossfade ujung agar loop mulus
fade = int(0.05 * SR)
for X in (L, R): X[:fade] *= np.linspace(0, 1, fade); X[-fade:] *= np.linspace(1, 0, fade)
m = max(np.abs(L).max(), np.abs(R).max())
L = np.tanh(L / m * 1.3) * 0.9; R = np.tanh(R / m * 1.3) * 0.9
pcm = (np.stack([L, R], 1) * 32767).astype(np.int16)
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('ok', N / SR, 's')

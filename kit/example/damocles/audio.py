#!/usr/bin/env python3
"""Synthesizes music.wav and sfx.wav stems for Pedang Damocles (62.03 s @ 48 kHz)."""
import wave, numpy as np

SR = 48000
DUR = 62.03
N = int(round(DUR * SR))
t_all = np.arange(N, dtype=np.float32) / SR
rng = np.random.default_rng(7)

def place(buf, sig, sec, gain=1.0):
    i = int(round(sec * SR))
    if i >= N or i + len(sig) <= 0:
        return
    a = max(0, i)
    b = min(N, i + len(sig))
    buf[a:b] += sig[a - i:b - i] * gain

def lp(x, fc):
    a = 1.0 - np.exp(-2 * np.pi * fc / SR)
    y = np.empty_like(x)
    acc = 0.0
    # simple vectorized chunked fallback using scipy if available
    try:
        from scipy.signal import lfilter
        return lfilter([a], [1.0, -(1.0 - a)], x).astype(np.float32)
    except Exception:
        for k in range(len(x)):
            acc += a * (x[k] - acc)
            y[k] = acc
        return y

def env_ad(n, a=0.008, d=0.25):
    t = np.arange(n, dtype=np.float32) / SR
    return np.clip(t / max(a, 1e-4), 0, 1) * np.exp(-t / max(d, 1e-4))

# ---------- MUSIC STEMS ----------
music = np.zeros(N, dtype=np.float32)

# Ancient Mediterranean mode (D Dorian / Phrygian touch): D3, E3, F3, G3, A3, Bb3, C4, D4
def lyre_note(freq, d=0.55):
    n = int(d * SR)
    t = np.arange(n, dtype=np.float32) / SR
    s = (np.sin(2 * np.pi * freq * t)
         + 0.45 * np.sin(4 * np.pi * freq * t) * np.exp(-t * 5)
         + 0.22 * np.sin(6 * np.pi * freq * t) * np.exp(-t * 9))
    return (s * env_ad(n, 0.006, d * 0.45)).astype(np.float32)

def frame_drum(d=0.18, f0=110):
    n = int(d * SR)
    t = np.arange(n, dtype=np.float32) / SR
    f = f0 * np.exp(-t * 14) + 55
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 16)
    s += lp(rng.standard_normal(n).astype(np.float32), 600) * np.exp(-t * 35) * 0.25
    return s.astype(np.float32)

# 0.0s .. 36.2s: warm courtly lyre groove
scale = [146.83, 164.81, 174.61, 196.00, 220.00, 261.63, 293.66, 329.63]
pattern = [0, 4, 2, 4, 1, 3, 4, 2, 0, 5, 4, 3, 2, 4, 1, 0]
beat = 0.46
k = 0
cur = 0.1
while cur < 36.2:
    # playful lyre pluck
    idx = pattern[k % len(pattern)]
    # slightly grander in feast (22.8..36.2)
    oct_mul = 2.0 if (cur >= 22.8 and k % 2 == 0) else 1.0
    place(music, lyre_note(scale[idx] * oct_mul, 0.6), cur, 0.28)
    if k % 2 == 0:
        place(music, frame_drum(0.22, 105 if (k % 4 == 0) else 145), cur, 0.32 if (k % 4 == 0) else 0.18)
    if k % 4 == 0:
        place(music, lyre_note(scale[0] * 0.5, 1.4), cur, 0.24)
    cur += beat
    k += 1

# 36.2s .. 53.35s: tense low drone + uneasy pulse (sword & hair reveal!)
dn = int((53.35 - 36.2) * SR)
dt = np.arange(dn, dtype=np.float32) / SR
fade_in = np.clip(dt / 1.5, 0, 1)
fade_out = np.clip((dn - np.arange(dn)) / (0.12 * SR), 0, 1)
drone = (np.sin(2 * np.pi * 73.42 * dt) * 0.45
         + np.sin(2 * np.pi * 110.0 * dt) * 0.18
         + np.sin(2 * np.pi * 77.78 * dt) * 0.12 * (0.5 + 0.5 * np.sin(2 * np.pi * 0.35 * dt)))
drone *= (fade_in * fade_out * 0.38).astype(np.float32)
place(music, drone, 36.2, 1.0)

# Stop abruptly at 53.37s (TWIST STING)!
# 58.2s .. 62.0s: wry final low chord
place(music, lyre_note(146.83, 2.2), 58.25, 0.26)
place(music, lyre_note(174.61, 2.0), 58.40, 0.18)
place(music, lyre_note(220.00, 1.8), 58.55, 0.20)

# ---------- SFX STEMS ----------
sfx = np.zeros(N, dtype=np.float32)
F = lambda f: f / 30.0

def whoosh(d=0.45, fc=1200):
    n = int(d * SR)
    t = np.arange(n, dtype=np.float32) / SR
    w = np.sin(np.pi * t / d) ** 1.6
    return (lp(rng.standard_normal(n).astype(np.float32), fc) * w * 0.65).astype(np.float32)

def ting(f=1760, d=0.55):
    n = int(d * SR)
    t = np.arange(n, dtype=np.float32) / SR
    return ((np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 2.4 * t)) * np.exp(-t * 7.5) * 0.35).astype(np.float32)

def scrape(d=0.7):
    n = int(d * SR)
    t = np.arange(n, dtype=np.float32) / SR
    n1 = rng.standard_normal(n).astype(np.float32)
    ring = np.sin(2 * np.pi * (880 + 220 * t) * t) * 0.25 + np.sin(2 * np.pi * (1420 - 180 * t) * t) * 0.18
    env = np.sin(np.pi * t / d)
    return ((lp(n1, 3200) * 0.18 + ring) * env * 0.6).astype(np.float32)

def thunk(f0=95, d=0.35):
    n = int(d * SR)
    t = np.arange(n, dtype=np.float32) / SR
    f = f0 * np.exp(-t * 16) + 38
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 12) * 0.85).astype(np.float32)

def creak_hair(d=0.9):
    n = int(d * SR)
    t = np.arange(n, dtype=np.float32) / SR
    f = 620 + 85 * np.sin(2 * np.pi * 6.5 * t)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.4 + 0.6 * np.sin(np.pi * t / d))
    return (s * np.exp(-t * 1.8) * 0.22).astype(np.float32)

def sting(d=1.2):
    n = int(d * SR)
    t = np.arange(n, dtype=np.float32) / SR
    s = (np.sin(2 * np.pi * 65.4 * t) * 0.65
         + np.sin(2 * np.pi * 92.5 * t) * 0.45
         + np.sin(2 * np.pi * 196.0 * t) * 0.28)
    s += lp(rng.standard_normal(n).astype(np.float32), 1800) * np.exp(-t * 25) * 0.4
    return (s * np.exp(-t * 2.8) * 0.9).astype(np.float32)

# Place SFX cues on exact frames
place(sfx, whoosh(0.55, 1000), F(168), 0.55)
place(sfx, scrape(0.65), F(180), 0.5)
place(sfx, ting(1975, 0.45), F(215), 0.45)
place(sfx, whoosh(0.45, 1400), F(286), 0.45)
place(sfx, ting(1318, 0.5), F(535), 0.4)
place(sfx, whoosh(0.5, 1600), F(686), 0.55)
place(sfx, ting(1760, 0.4), F(692), 0.4)
for ff in [740, 820, 900]:
    place(sfx, whoosh(0.35, 700), F(ff), 0.35)
place(sfx, whoosh(0.55, 1500), F(1088), 0.65)
place(sfx, thunk(140, 0.22), F(1105), 0.65)
place(sfx, scrape(0.8), F(1215), 0.55)
place(sfx, creak_hair(1.0), F(1422), 0.55)
place(sfx, creak_hair(0.8), F(1508), 0.45)
place(sfx, thunk(68, 0.25), F(1460), 0.5)
place(sfx, thunk(68, 0.25), F(1525), 0.5)
place(sfx, sting(1.25), F(1601), 0.95)
place(sfx, thunk(90, 0.3), F(1606), 0.75)
place(sfx, thunk(120, 0.2), F(1662), 0.55)
place(sfx, ting(1046, 0.5), F(1755), 0.32)

def write_wav(path, sig):
    pcm = (np.clip(sig, -1, 1) * 32767).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())

write_wav("music.wav", music)
write_wav("sfx.wav", sfx)
print("Wrote music.wav and sfx.wav", DUR, "s")

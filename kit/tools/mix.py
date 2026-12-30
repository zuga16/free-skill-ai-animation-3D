#!/usr/bin/env python3
"""Mix voice + music + sfx with exact 50% (-6.0 dB) gated-RMS level lock."""
import subprocess, wave, sys, numpy as np

SR = 48000

def load_mono(path):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-ar", str(SR), "-ac", "1", "-f", "f32le", "-"],
        capture_output=True, check=True
    ).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()

def gated_rms(x, win=0.05, thresh_db=-35):
    w = int(SR * win)
    n = len(x) // w
    if n == 0:
        return float(np.sqrt(np.mean(x ** 2)) + 1e-12)
    frames = x[:n * w].reshape(n, w)
    rms = np.sqrt(np.mean(frames ** 2, axis=1))
    gate = max(1e-6, rms.max() * (10 ** (thresh_db / 20)))
    active = rms[rms >= gate]
    if len(active) == 0:
        return float(np.sqrt(np.mean(x ** 2)) + 1e-12)
    return float(np.sqrt(np.mean(active ** 2)))

voice = load_mono(sys.argv[1])
music = load_mono(sys.argv[2])
sfx = load_mono(sys.argv[3])

L = len(voice)
def fit(x):
    if len(x) < L:
        return np.pad(x, (0, L - len(x)))
    return x[:L]

music = fit(music)
sfx = fit(sfx)

v_rms = gated_rms(voice)
v_peak = float(np.max(np.abs(voice)) + 1e-9)
m_rms = gated_rms(music)
s_rms = gated_rms(sfx)

# Music: EXACTLY 50% of voice gated RMS (-6.0 dB)
music_s = music * (0.5 * v_rms / max(m_rms, 1e-9))

# SFX: 48% of voice gated RMS, peaks capped at 0.7x voice peak
sfx_s = sfx * (0.48 * v_rms / max(s_rms, 1e-9))
cap = 0.7 * v_peak
sfx_peak = float(np.max(np.abs(sfx_s)) + 1e-9)
if sfx_peak > cap:
    sfx_s *= (cap / sfx_peak)

mix = voice + music_s + sfx_s
# Single linear gain to leave slight headroom before loudnorm
peak = float(np.max(np.abs(mix)) + 1e-9)
if peak > 0.96:
    mix *= (0.96 / peak)

m_db = 20 * np.log10(gated_rms(music_s) / v_rms)
s_db = 20 * np.log10(gated_rms(sfx_s) / v_rms)
print(f"voice gated RMS={v_rms:.4f} peak={v_peak:.4f}")
print(f"music vs voice: {m_db:+.2f} dB (target -6.0 dB)")
print(f"sfx   vs voice: {s_db:+.2f} dB (peak={np.max(np.abs(sfx_s)):.4f} vs cap {cap:.4f})")

pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
with wave.open("mix_raw.wav", "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print("Wrote mix_raw.wav", len(pcm) / SR, "s")

#!/usr/bin/env python3
"""
tools/mix_b08_audio.py
Builds millisecond-accurate timeline.json + studio-mastered stereo audio track for B08 demo video:
- 9 Qwen3-TTS 6-role Chinese voice tracks (1.15x lively anime comedy pacing, pitch-preserved via ffmpeg atempo)
- Warm Rhodes Lo-Fi chord progression + gentle midnight rain bed (auto sidechain ducking under voices!)
- Crisp physical SFX on exact cue beats (door creak, 403 alert, remote click, sparkle chime, cooker steam, power dip)
- Loudness mastered to -14.5 LUFS stereo WAV
"""
import os, json, math, wave, subprocess
import numpy as np

AUDIO_DIR = "/Volumes/AIGO-Work/Project/漫画X/商单工坊/实验场/B08-深夜推开AI娘休息室/public/assets/audio"
WORK_DIR = "/Users/evan/.gemini/antigravity-cli/brain/06660ca6-e66a-4452-b672-5301656f0041/scratch/video_build"
os.makedirs(WORK_DIR, exist_ok=True)

SR = 48000
TEMPO = 1.15

def load_voice_paced(mp3_name, tempo=TEMPO):
    src = os.path.join(AUDIO_DIR, mp3_name)
    tmp = os.path.join(WORK_DIR, f"tmp_{mp3_name}.wav")
    cmd = [
        "/opt/homebrew/bin/ffmpeg", "-y", "-i", src,
        "-af", f"atempo={tempo}",
        "-ar", str(SR), "-ac", "2", tmp
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    with wave.open(tmp, "rb") as wf:
        raw = wf.readframes(wf.getnframes())
        data = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
        data = data.reshape(-1, wf.getnchannels())
    os.remove(tmp)
    return data

# Ordered narrative cues
VOICE_ORDER = [
    ("daju", "tour_01_daju.mp3"),
    ("bailong_max", "tour_02_bailong_max.mp3"),
    ("bailong_low", "tour_03_bailong_low.mp3"),
    ("hakimi", "tour_04_hakimi.mp3"),
    ("dafeiyu", "tour_05_dafeiyu.mp3"),
    ("grok", "tour_06_grok.mp3"),
    ("xiaofan", "tour_07_xiaofan.mp3"),
    ("panic_dafeiyu", "tour_08_panic_dafeiyu.mp3"),
    ("panic_hakimi", "tour_09_panic_hakimi.mp3"),
]

voices = {}
t_cursor = 3.15  # 0.0-1.0 Title Welcome Home -> 1.0-3.15 Door opens & glides into overview!
cues = {}

GAPS_AFTER = {
    "daju": 0.45,
    "bailong_max": 0.42,  # remote click right here!
    "bailong_low": 0.45,
    "hakimi": 0.40,
    "dafeiyu": 0.40,
    "grok": 0.42,
    "xiaofan": 0.55,      # dramatic power dip right here!
    "panic_dafeiyu": 0.12,
    "panic_hakimi": 2.40, # finale hold on all 5 girls standing at attention
}

for key, fname in VOICE_ORDER:
    buf = load_voice_paced(fname)
    dur = len(buf) / SR
    voices[key] = buf
    cues[key] = {"start": round(t_cursor, 3), "end": round(t_cursor + dur, 3), "dur": round(dur, 3)}
    t_cursor += dur + GAPS_AFTER[key]

total_dur = round(t_cursor, 2)
total_samples = int(math.ceil(total_dur * SR))
print(f"Total video duration: {total_dur:.2f}s ({total_samples} samples)")
for k, v in cues.items():
    print(f"  {k:15s}: {v['start']:6.2f}s -> {v['end']:6.2f}s ({v['dur']:.2f}s)")

# Build warm Rhodes Lo-Fi chord bed + midnight soft rain
rng = np.random.default_rng(42)
bed = np.zeros((total_samples, 2), dtype=np.float32)

# Soft pink-ish rain bed
white = rng.standard_normal((total_samples, 2)).astype(np.float32)
# Simple 3-pole gentle smoothing for cozy midnight rain outside glass window
rain = np.zeros_like(white)
alpha = 0.085
for ch in range(2):
    y = 0.0
    x = white[:, ch]
    out = rain[:, ch]
    # Fast vectorized IIR approx via moving average convolution
    k_len = 24
    kernel = np.exp(-np.linspace(0, 3.2, k_len)).astype(np.float32)
    kernel /= kernel.sum()
    out[:] = np.convolve(x, kernel, mode="same")
bed += rain * 0.045

# Warm Rhodes Fmaj9 -> Em7 -> Dm9 -> Cmaj7 progression
CHORDS = [
    [174.61, 220.00, 261.63, 329.63, 392.00],
    [164.81, 196.00, 246.94, 293.66, 392.00],
    [146.83, 174.61, 220.00, 261.63, 329.63],
    [130.81, 164.81, 220.00, 246.94, 329.63],
]
chord_step = 2.85
c_idx = 0
t_ch = 0.25
while t_ch < total_dur - 0.5:
    ch_freqs = CHORDS[c_idx % len(CHORDS)]
    c_idx += 1
    for i, f in enumerate(ch_freqs):
        st = int((t_ch + i * 0.055) * SR)
        nd = min(total_samples, st + int(3.0 * SR))
        if nd <= st:
            continue
        t = np.arange(nd - st, dtype=np.float32) / SR
        env = np.minimum(1.0, t / 0.03) * np.exp(-t * 1.15)
        sig = (np.sin(2 * np.pi * f * t) + 0.16 * np.sin(2 * np.pi * f * 2.002 * t) * np.exp(-t * 3.0)) * env
        vol = 0.055 if i == 0 else 0.032
        panL = 0.85 if i % 2 == 0 else 1.0
        panR = 1.0 if i % 2 == 0 else 0.85
        bed[st:nd, 0] += sig * vol * panL
        bed[st:nd, 1] += sig * vol * panR
    t_ch += chord_step

# Build Voice bus + smooth sidechain envelope
voice_bus = np.zeros((total_samples, 2), dtype=np.float32)
duck_mask = np.ones(total_samples, dtype=np.float32)

for key, _ in VOICE_ORDER:
    st = int(cues[key]["start"] * SR)
    buf = voices[key]
    nd = min(total_samples, st + len(buf))
    voice_bus[st:nd] += buf[:nd - st] * 0.96
    # Duck bed smoothly around voice
    d0 = max(0, st - int(0.12 * SR))
    d1 = min(total_samples, nd + int(0.18 * SR))
    duck_mask[d0:d1] = 0.30

# Smooth ducking curve
k_duck = np.ones(int(0.16 * SR), dtype=np.float32)
k_duck /= k_duck.sum()
duck_smooth = np.convolve(duck_mask, k_duck, mode="same")
bed *= duck_smooth[:, None]

# Build crisp SFX bus on exact timestamps
sfx_bus = np.zeros((total_samples, 2), dtype=np.float32)

def add_sfx(t_sec, sig_mono, gain=0.45):
    st = int(t_sec * SR)
    nd = min(total_samples, st + len(sig_mono))
    if nd <= st: return
    seg = (sig_mono[:nd - st] * gain).astype(np.float32)
    sfx_bus[st:nd, 0] += seg
    sfx_bus[st:nd, 1] += seg

# 1. Door latch + warm wooden swing at t=1.10s
t_d = np.arange(int(0.65 * SR), dtype=np.float32) / SR
latch = np.sin(2 * np.pi * (190 * np.exp(-t_d * 5)) * t_d) * np.exp(-t_d * 18) * 0.65
creak = np.sin(2 * np.pi * (290 + 55 * np.sin(t_d * 8)) * t_d) * np.exp(-np.abs(t_d - 0.28) * 9) * 0.16
add_sfx(1.05, latch + creak, 0.55)

# 2. 403 alert double-beep near end of daju's line ("按四零三了哦")
t_403 = cues["daju"]["end"] - 1.45
t_b = np.arange(int(0.55 * SR), dtype=np.float32) / SR
beep1 = ((t_b < 0.16) * np.sin(2 * np.pi * (540 - 400 * t_b) * t_b) * np.exp(-t_b * 8))
beep2 = (((t_b > 0.22) & (t_b < 0.40)) * np.sin(2 * np.pi * (540 - 400 * (t_b - 0.22)) * (t_b - 0.22)) * np.exp(-np.maximum(0, t_b - 0.22) * 8))
add_sfx(t_403, beep1 + beep2, 0.34)

# 3. Remote click MAX -> LOW right before bailong_low!
t_rem = cues["bailong_max"]["end"] + 0.08
t_r = np.arange(int(0.18 * SR), dtype=np.float32) / SR
rem_sig = np.sin(2 * np.pi * (880 * np.exp(-t_r * 5.5)) * t_r) * np.exp(-t_r * 22)
add_sfx(t_rem, rem_sig, 0.48)

# 4. Sparkle chime for Hakimi!
t_hak = cues["hakimi"]["start"] - 0.12
t_c = np.arange(int(0.65 * SR), dtype=np.float32) / SR
chime = np.zeros_like(t_c)
for idx, f in enumerate([523.25, 659.25, 783.99, 1046.5]):
    off = idx * 0.055
    m = t_c >= off
    dt = np.maximum(0, t_c - off)
    chime += m * np.sin(2 * np.pi * f * dt) * np.exp(-dt * 9.0) * 0.25
add_sfx(t_hak, chime, 0.42)

# 5. Rice cooker pop + steam hiss for Dafeiyu!
t_ck = cues["dafeiyu"]["start"] - 0.08
t_s = np.arange(int(0.55 * SR), dtype=np.float32) / SR
pop = np.sin(2 * np.pi * (380 + 2200 * t_s) * t_s) * np.exp(-t_s * 28) * 0.5
hiss_raw = rng.standard_normal(len(t_s)).astype(np.float32)
hiss = (hiss_raw - np.roll(hiss_raw, 1)) * 0.35 * np.exp(-np.maximum(0, t_s - 0.04) * 7.5) * (t_s >= 0.04)
add_sfx(t_ck, pop + hiss, 0.42)

# 6. Dramatic power-down bass drop right after xiaofan's line!
t_pw = cues["xiaofan"]["end"] + 0.05
t_p = np.arange(int(0.55 * SR), dtype=np.float32) / SR
pw_sig = np.sin(2 * np.pi * (210 * np.exp(-t_p * 3.8)) * t_p) * np.exp(-t_p * 4.5)
add_sfx(t_pw, pw_sig, 0.62)

# Final mix + gentle tail fade-out
mix = bed + sfx_bus + voice_bus
fade_n = int(1.4 * SR)
mix[-fade_n:] *= np.linspace(1.0, 0.0, fade_n, dtype=np.float32)[:, None]
# Soft limiter
peak = float(np.max(np.abs(mix))) + 1e-6
if peak > 0.94:
    mix *= 0.94 / peak

raw_wav = os.path.join(WORK_DIR, "b08_mix_raw.wav")
master_wav = os.path.join(WORK_DIR, "b08_master_audio.wav")
pcm16 = np.clip(mix * 32767.0, -32768, 32767).astype(np.int16)
with wave.open(raw_wav, "wb") as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(SR)
    wf.writeframes(pcm16.tobytes())

# Broadcast loudnorm -14.5 LUFS
subprocess.run([
    "/opt/homebrew/bin/ffmpeg", "-y", "-i", raw_wav,
    "-af", "loudnorm=I=-14.5:TP=-1.2:LRA=9",
    "-ar", str(SR), "-ac", "2", master_wav
], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
os.remove(raw_wav)

timeline = {
    "fps": 24,
    "total_dur": total_dur,
    "events": {
        "door_open": 1.05,
        "overview": 1.55,
        "alert_403": round(t_403, 3),
        "remote_low": round(t_rem, 3),
        "hakimi_chime": round(t_hak, 3),
        "cooker_burst": round(t_ck, 3),
        "power_dip": round(t_pw, 3),
    },
    "cues": cues,
}
with open(os.path.join(WORK_DIR, "timeline.json"), "w", encoding="utf-8") as f:
    json.dump(timeline, f, ensure_ascii=False, indent=2)

print("MASTER AUDIO & TIMELINE READY ->", master_wav)

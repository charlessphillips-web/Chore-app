# Clean, calm soundtrack: soft pad + gentle pulse, whooshes, pings, end chord.
# usage: python3 clean_sound.py out.wav DURATION "whoosh:1.2,ping:5.6,tick:..., end:13.3"
import sys, numpy as np, wave
SR = 44100
out, dur, ev = sys.argv[1], float(sys.argv[2]), sys.argv[3]
TR = 2**(float(sys.argv[4])/12) if len(sys.argv)>4 else 1
n = int(SR * dur); t = np.arange(n) / SR
mix = np.zeros(n)
rng = np.random.default_rng(7)

def note(f, a, b, g, att=.6, rel=1.2):
    i0, i1 = int(a*SR), min(n, int(b*SR)); tt = np.arange(i1-i0)/SR; L = (i1-i0)/SR
    env = np.minimum(1, tt/att) * np.minimum(1, np.maximum(0, (L-tt)/rel))
    s = sum(np.sin(2*np.pi*f*k*tt + k)/k**1.6 for k in (1, 2, 3))
    s += .5*np.sin(2*np.pi*f*1.003*tt)
    mix[i0:i1] += g*env*s

# pad: Am9 → Fmaj7 → C → G, 4s each, low and soft
chords = [[110, 164.8, 196, 246.9], [87.3, 130.8, 164.8, 220], [130.8, 164.8, 196, 261.6], [98, 146.8, 196, 246.9]]
end_at = None
for e in ev.split(','):
    if e.strip().startswith('end:'): end_at = float(e.split(':')[1])
pad_end = end_at if end_at else dur
k = 0; x = 0.0
while x < pad_end:
    for f in chords[k % 4]: note(f*TR, x, min(pad_end+.6, x+4.4), .035, 1.2, 1.4)
    x += 4; k += 1
# soft pulse (heartbeat-like low tick every half second)
for b in np.arange(0.5, pad_end, .5):
    i0 = int(b*SR); L = int(.12*SR)
    if i0+L < n:
        tt = np.arange(L)/SR; mix[i0:i0+L] += .05*np.sin(2*np.pi*55*tt)*np.exp(-tt*35)

def whoosh(a):
    L = int(.7*SR); i0 = int(a*SR)-L//2
    if i0 < 0 or i0+L > n: return
    w = rng.standard_normal(L); w = np.convolve(w, np.ones(40)/40, 'same')
    env = np.sin(np.linspace(0, np.pi, L))**2
    mix[i0:i0+L] += .5*w*env

def ping(a, f=1318.5):
    i0 = int(a*SR); L = int(1.4*SR); L = min(L, n-i0); tt = np.arange(L)/SR
    mix[i0:i0+L] += .16*(np.sin(2*np.pi*f*tt) + .4*np.sin(2*np.pi*f*1.5*tt))*np.exp(-tt*4)

def tick(a):
    i0 = int(a*SR); L = int(.04*SR); tt = np.arange(L)/SR
    if i0+L < n: mix[i0:i0+L] += .12*np.sin(2*np.pi*2400*tt)*np.exp(-tt*120)

def endchord(a):
    for f in (130.8, 196, 261.6, 329.6, 392, 523.3): note(f*TR, a, dur, .05, .25, 1.8)
    ping(a+.1, 1046.5)

for e in ev.split(','):
    e = e.strip()
    if not e: continue
    kind, at = e.split(':'); at = float(at)
    {'whoosh': whoosh, 'ping': ping, 'tick': tick, 'end': endchord}[kind](at)

mix /= max(1e-9, np.abs(mix).max()) * 1.1
fade = int(.8*SR); mix[-fade:] *= np.linspace(1, 0, fade)
d = (mix*32767).astype(np.int16)
with wave.open(out, 'w') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(d.tobytes())

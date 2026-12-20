"""Sound design for the Rotawise ads. No music bed: just sound effects, voice and an end sting.
usage: python3 sfx.py <design> <version> <seconds> <out.wav> [sting 1-5] [voice-model or -]
designs: wheel, toomuch, everyone, laptop, stings (demo of all 5 stings)"""
import sys, os, subprocess, wave, numpy as np
SR = 44100
HOOK = int(os.environ.get('HOOK', '0'))
rng = np.random.default_rng(3)
HERE = os.path.dirname(os.path.abspath(__file__))

class Mix:
    def __init__(s, dur): s.n = int(dur * SR); s.a = np.zeros(s.n)
    def add(s, at, x, g=1.0):
        i = int(at * SR)
        if i >= s.n or i + len(x) <= 0: return
        if i < 0: x = x[-i:]; i = 0
        L = min(len(x), s.n - i); s.a[i:i + L] += g * x[:L]

def T(d): return np.arange(int(d * SR)) / SR
def env(t, att, dec): return np.minimum(1, t / max(att, 1e-4)) * np.exp(-t * dec)
def reverb(x, secs=1.6, wet=.25):
    ir = rng.standard_normal(int(secs * SR)) * np.exp(-np.arange(int(secs * SR)) / SR * 4.5)
    ir[0] = 0; y = np.convolve(x, ir)[:len(x) + int(secs * SR)] * .02
    out = np.zeros(len(y)); out[:len(x)] += x; return out + wet * y
def lowpass(x, k=30): return np.convolve(x, np.ones(k) / k, 'same')

# ---------- calm sounds ----------
def bell(f, d=2.5, dec=2.2):
    t = T(d); return sum(a * np.sin(2 * np.pi * f * m * t) for m, a in ((1, 1), (2.01, .35), (3.02, .12))) * env(t, .004, dec)
def soft_tick():
    t = T(.05); return (np.sin(2 * np.pi * 900 * t) + .5 * lowpass(rng.standard_normal(len(t)), 4)) * np.exp(-t * 140) * .5
def whoosh(d=.7, g=1):
    L = int(d * SR); w = lowpass(rng.standard_normal(L), 60); return g * w * np.sin(np.linspace(0, np.pi, L)) ** 2 * 2.5
def rota_chime():   # the soothing Rotawise notification
    x = np.zeros(int(2.4 * SR)); a = bell(1046.5, 2.2, 3) * .5; b = bell(1568, 2.1, 3) * .4
    x[:len(a)] += a; i = int(.12 * SR); x[i:i + len(b)] += b[:len(x) - i]; return reverb(x, 1.8, .35)

def rota_pluck(g=1.0):   # calm Rotawise notification = a small version of ending sound 3
    return sting(3)[:int(2.2 * SR)] * .7 * g
def sour_again():         # two low notes going down: "not again"
    x = np.zeros(int(1.6 * SR))
    for j, f in enumerate((233.1, 196)):
        t = T(.9); n = (np.sin(2 * np.pi * f * t) + .3 * np.sin(2 * np.pi * 2 * f * t)) * env(t, .01, 3.5); i = int(j * .28 * SR); x[i:i + len(n)] += n[:len(x) - i]
    return reverb(x, 1.2, .25) * .8

# ---------- annoying sounds ----------
def buzz(d=.9):     # phone vibrating on a table
    t = T(d); on = ((t % .45) < .3).astype(float)
    x = np.sign(np.sin(2 * np.pi * 165 * t)) * (1 + .5 * np.sin(2 * np.pi * 31 * t)) * on
    return lowpass(x, 6) * .35
def harsh_ding():
    t = T(.5); return (np.sign(np.sin(2 * np.pi * 1760 * t)) * .5 + np.sin(2 * np.pi * 2637 * t)) * env(t, .002, 9) * .35
def triple_chirp():
    out = np.zeros(int(.5 * SR))
    for k, f in enumerate((1975, 2349, 2794)):
        t = T(.09); x = np.sign(np.sin(2 * np.pi * f * t)) * env(t, .002, 30) * .3; i = int(k * .1 * SR); out[i:i + len(x)] += x
    return out
def pop():
    t = T(.12); f = 1400 * np.exp(-t * 25) + 300; return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(t, .001, 35) * .5
def alarm_beep():
    t = T(.6); return np.sign(np.sin(2 * np.pi * 2093 * t)) * ((t % .15) < .08) * .22
ANNOY = [harsh_ding, triple_chirp, pop, buzz, alarm_beep]
def msg_ding():   # one plain, everyday message alert: two quick bright tones
    x = np.zeros(int(.45 * SR))
    for j, f in enumerate((1568, 2093)):
        t = T(.3); n = (np.sin(2 * np.pi * f * t) + .25 * np.sin(2 * np.pi * 2 * f * t)) * env(t, .002, 14); i = int(j * .09 * SR); x[i:i + len(n)] += n[:len(x) - i]
    return x * .5

# ---------- end stings ----------
def sting(k):
    if k == 1:   # Soft chime: two bells, gentle
        x = np.zeros(int(3.2 * SR)); a = bell(1318.5, 3, 1.6) * .5; b = bell(1975.5, 3, 1.6) * .4
        x[:len(a)] += a; i = int(.18 * SR); x[i:i + len(b)] += b[:len(x) - i]; return reverb(x, 2, .4)
    if k == 2:   # Warm swell into a soft low hit
        t = T(1.0); sw = lowpass(rng.standard_normal(len(t)), 80) * (t / 1.0) ** 2 * 1.2
        h = T(2.4); hit = (np.sin(2 * np.pi * 65.4 * h) * .9 + np.sin(2 * np.pi * 130.8 * h) * .4 + np.sin(2 * np.pi * 196 * h) * .25) * env(h, .01, 1.8)
        x = np.zeros(int(3.4 * SR)); x[:len(sw)] += sw; x[len(sw):len(sw) + len(hit)] += hit[:len(x) - len(sw)]; return reverb(x, 2, .3)
    if k == 3:   # Two-note pluck: "ro-ta"
        def pluck(f, d=1.4):
            t = T(d); return (np.sin(2 * np.pi * f * t) + .3 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-t * 30)) * env(t, .002, 4.5)
        x = np.zeros(int(2.6 * SR)); a = pluck(784); b = pluck(1046.5); x[:len(a)] += a * .6; i = int(.22 * SR); x[i:i + len(b)] += b * .6
        return reverb(x, 1.6, .35)
    if k == 4:   # Glass shimmer: airy rise + four quick soft notes
        x = np.zeros(int(3.2 * SR)); w = whoosh(.9, .5); x[:len(w)] += w
        for j, f in enumerate((1568, 2093, 2637, 3136)):
            b = bell(f, 2.2, 2.5) * .22; i = int((.55 + j * .07) * SR); x[i:i + len(b)] += b[:len(x) - i]
        return reverb(x, 2.2, .5)
    if k == 5:   # Deep tone: one serious, cinematic hit
        h = T(3.4); x = (np.sin(2 * np.pi * 49 * h) + .5 * np.sin(2 * np.pi * 98 * h) + .15 * np.sin(2 * np.pi * 147 * h)) * env(h, .02, 1.1)
        return reverb(x * .9 + lowpass(rng.standard_normal(len(h)), 200) * env(h, .005, 12) * .6, 2.5, .3)

# ---------- voice ----------
VOICE = {
 'everyone': {
  1: ['Everyone thinks they\'ve done the most chores.', 'But who\'s lying?', 'The truth? Josh has only done three.', 'Rotawise counts every chore. Least done goes next.', 'Every chore, every point.'],
  2: ['Everyone says they took the bins out.', 'So who\'s lying?', 'The truth? Josh has only done it twice.', 'Rotawise remembers. Least done goes next.', 'With a reminder the night before.'],
  3: ['Everyone swears they bought the loo roll.', 'So who\'s lying?', 'The truth? Sam\'s bought one pack, since October.', 'Rotawise keeps the receipts.', 'Whoever\'s bought the least buys it next.'],
  4: ['Everyone thinks they did the washing up.', 'So who\'s lying?', 'The truth? Leah\'s only done it three times.', 'Rotawise remembers, with a photo every time.', 'Snap it, and a housemate checks it.'],
  5: ['Every house has a Josh.', 'But does he?', 'The truth? Josh has done two.', 'Rotawise makes Josh fair.', 'The next turn is Josh\'s.']},
 'laptop': {
  1: ['Bin night, with no group chat.', 'Every house gets just one ping.', 'And whoever\'s done the least takes the bins out.'],
  2: ['This is what fair looks like.', 'Each house gets one ping.', 'And by the morning, every bin is out.'],
  3: ['One street, zero arguments.', 'Rotawise picks who\'s up tonight.', 'No nagging, and no notes on the fridge.'],
  4: ['Watch a whole street take the bins out.', 'Eleven p.m., two houses, two pings.', 'And by seven, the bins are out.'],
  5: ['Bins out, and nobody asked twice.', 'It goes to whoever\'s done the least.', 'Fair chores, for the whole house.']}}
WINDOWS = {'everyone': [(.3, 3.1), (3.3, 5.5), (5.7, 10.4), (10.7, 15.6), (15.9, 18.8), (19.1, 22.6)],
           'laptop': [(.3, 2.9), (3.1, 7.0), (7.3, 12.3), (12.9, 16.2)]}
VOICE_SPEED, VOICE_PITCH = 0.85, 1.09   # Alan: quicker and a bit higher = livelier
END_LINE = 'Rotawise, coming soon to app stores.'

_KOK = None
KOKORO_SPEED, KOKORO_PAUSE, KOKORO_SEMIS = 0.95, 0.38, -1.5   # Fable: a touch slower, with a real pause between sentences
def say_kokoro(text, voice):
    global _KOK
    import re
    if _KOK is None:
        from kokoro_onnx import Kokoro
        D = '/tmp/claude-0/s/480249924970/scratchpad/voices/'
        _KOK = Kokoro(D + 'kokoro.onnx', D + 'voices.bin')
    parts = [p for p in re.split(r'(?<=[.?!])\s+', text.strip()) if p]
    out = []
    for i, p in enumerate(parts):
        x, sr = _KOK.create(p, voice=voice, speed=KOKORO_SPEED, lang='en-gb')
        x = np.interp(np.arange(0, len(x), sr / SR), np.arange(len(x)), x)
        nz = np.where(np.abs(x) > .01)[0]                       # trim silence at the ends
        if len(nz): x = x[max(0, nz[0] - 200):nz[-1] + 2000]
        out.append(x)
        if i < len(parts) - 1: out.append(np.zeros(int((.12 if p.endswith('?') else KOKORO_PAUSE) * SR)))   # short gap after a question
    x = np.concatenate(out)
    if KOKORO_SEMIS:   # lower the pitch a little, same speed (owner picked "Fable, a bit lower")
        r = 2 ** (KOKORO_SEMIS / 12); t1, t2 = os.path.join(HERE, '_k1.wav'), os.path.join(HERE, '_k2.wav')
        with wave.open(t1, 'w') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x / (np.abs(x).max() + 1e-9) * .9 * 32767).astype(np.int16).tobytes())
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', t1, '-af', f'asetrate={SR}*{r},aresample={SR},atempo={1/r:.5f}', t2], check=True)
        with wave.open(t2) as w: x = np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768
    return x

def say(text, model, window):
    if model.startswith('kokoro:'):
        x = say_kokoro(text, model.split(':', 1)[1]); room = window[1] - window[0]; d = len(x) / SR
        if d > room:
            r = min(1.12, d / room); x = np.interp(np.arange(0, len(x), r), np.arange(len(x)), x)
        return x / (np.abs(x).max() + 1e-9) * .9
    tmp = os.path.join(HERE, '_vo.wav')
    subprocess.run(['python3', '-m', 'piper', '-m', model, '-f', tmp, '--length-scale', str(VOICE_SPEED), '--noise-scale', '0.8',
                    '--noise-w-scale', '1.0', '--sentence-silence', '0.08'], input=text.encode(), check=True, capture_output=True)
    with wave.open(tmp) as w: sr = w.getframerate()
    tmp2 = os.path.join(HERE, '_vo2.wav')   # raise the pitch (less deep) but keep the speed
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', f'asetrate={sr}*{VOICE_PITCH},aresample={SR},atempo={1/VOICE_PITCH:.5f}', '-ac', '1', tmp2], check=True)
    with wave.open(tmp2) as w: x = np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768
    room = window[1] - window[0]; d = len(x) / SR
    if d > room:   # speed up gently (max 18%) to fit the caption's time
        r = min(1.18, d / room); x = np.interp(np.arange(0, len(x), r), np.arange(len(x)), x)
    return x / (np.abs(x).max() + 1e-9) * .9

def build(design, v, dur, st, model):
    m = Mix(dur)
    if design == 'wheel':
        ti = {1: 4, 2: 1, 3: 3, 4: 2, 5: 4}[v]; TOT = 360 * 5 + (360 - ti * 45); last = 0
        S0 = 0.0 if HOOK else 1.3
        if not HOOK: m.add(1.0, whoosh(.8, .6))
        for i in range(int(S0 * 600), int(6.0 * 600)):
            t = i / 600; sp = (t - S0) / (6.0 - S0); r = TOT * (1 - (1 - sp) ** 5); c = int((r + 22.5) / 45)
            if c != last: m.add(t, soft_tick(), .9); last = c
        m.add(6.05, sour_again(), .9); m.add(8.4, whoosh(.7, .4)); m.add(10.5, rota_pluck(), .9)
        m.add(13.3, sting(st), 1.0)
    elif design == 'toomuch':
        for at in (2.0, 2.8, 3.6, 4.4): m.add(at, msg_ding(), .8)   # one sound per word
        N, t = 18, 5.8                                        # 18 pop-ups, each with its own alert, faster and faster
        for i in range(N):
            m.add(t, msg_ding(), .55 + .4 * i / N)
            t += .42 * (.11 / .42) ** (i / (N - 1))
        stop = 9.7                                            # the noise stops
        a, b = int((stop - .1) * SR), int(stop * SR); m.a[a:b] *= np.linspace(1, 0, b - a); m.a[b:] = 0
        m.add(9.75, rota_pluck(), .55)                       # one quiet Rotawise notification
        m.add(11.0, soft_tick(), .8)                         # tap
        m.add(11.15, whoosh(.7, .3))                         # it opens
        for at in (12.2, 13.0, 13.8): m.add(at, rota_pluck(), .7)
        m.add(15.0, sting(st), 1.0)
    elif design in ('everyone', 'laptop'):
        lines = VOICE[design][v] + [END_LINE]; W = WINDOWS[design]
        if design == 'everyone':
            for at in (1.0, 5.6, 10.6): m.add(at, whoosh(.7, .35))
            m.add(7.6, soft_tick(), .6); m.add(18.9, sting(st), .55)
        else:
            m.add(1.0, whoosh(.8, .4)); m.add(12.3, whoosh(.7, .35)); m.add(12.6, sting(st), .55)
        vo = Mix(dur)
        if model != '-':
            for (a, b), line in zip(W, lines): vo.add(a, say(line, model, (a, b)))
        m.a = m.a / (np.abs(m.a).max() + 1e-9) * .5 + vo.a * .9
    elif design == 'stings':
        for k in range(1, 6): m.add(.6 + (k - 1) * 4.0, sting(k))
    x = m.a / (np.abs(m.a).max() + 1e-9) * .95
    f = int(.4 * SR); x[-f:] *= np.linspace(1, 0, f)
    return x

if __name__ == '__main__':
    design, v, dur, out = sys.argv[1], int(sys.argv[2]), float(sys.argv[3]), sys.argv[4]
    st = int(sys.argv[5]) if len(sys.argv) > 5 else 1
    model = sys.argv[6] if len(sys.argv) > 6 else '-'
    x = build(design, v, dur, st, model)
    with wave.open(out, 'w') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes())

# python3 kok.py VOICE SPEED out.wav "text"   → 24 kHz wav from Kokoro
import sys, soundfile as sf
from kokoro_onnx import Kokoro
D = '/tmp/claude-0/s/480249924970/scratchpad/voices/'
k = Kokoro(D + 'kokoro.onnx', D + 'voices.bin')
voice, speed, out, text = sys.argv[1], float(sys.argv[2]), sys.argv[3], sys.argv[4]
if voice == 'list':
    print(' '.join(v for v in k.get_voices() if v.startswith('b'))); sys.exit()
samples, sr = k.create(text, voice=voice, speed=speed, lang='en-gb')
sf.write(out, samples, sr)

import numpy as np, wave, sys
SR=44100; T=16.0; n=int(SR*T); out=np.zeros(n)
t=np.arange(n)/SR
def add(start, sig, gain=1.0):
    i=int(start*SR); j=min(n, i+len(sig)); out[i:j]+=gain*sig[:j-i]
def env(dur, a=0.002, d=None):
    m=int(dur*SR); e=np.ones(m); k=int(a*SR); e[:k]=np.linspace(0,1,k)
    if d: e*=np.exp(-np.arange(m)/SR/d)
    return e
rng=np.random.default_rng(1)
# 1) ticking: a clock tick that speeds up from 1/s to ~6/s between 0.6 and 9.6
tick_times=[]; x=0.6
while x<9.6:
    tick_times.append(x); p=(x-0.6)/9.0; x+=1.0-0.83*p**0.8
for k,s in enumerate(tick_times):
    m=int(0.03*SR); tt=np.arange(m)/SR
    click=(rng.standard_normal(m)*0.5+np.sin(2*np.pi*(2600 if k%2 else 2100)*tt))*np.exp(-tt/0.006)
    add(s, click, 0.35)
# 2) rising tension drone 0.5 -> 9.6
a,b=0.5,9.6; m=int((b-a)*SR); tt=np.arange(m)/SR; p=tt/(b-a)
f=55+55*p**2
ph=2*np.pi*np.cumsum(f)/SR
drone=(np.sin(ph)+0.5*np.sin(2*ph)+0.25*np.sin(3.01*ph))*(0.05+0.35*p**2)
drone*=np.minimum(1, tt/0.5)
drone[-int(0.05*SR):]*=np.linspace(1,0,int(0.05*SR))  # hard cut = tension release
add(a, drone, 0.5)
# 3) silence beat 9.6-9.7, then notification ping 9.7 (two-tone chime)
for k,(fr,dt) in enumerate([(1318.5,0),(1760,0.11)]):
    m=int(0.9*SR); tt=np.arange(m)/SR
    s=(np.sin(2*np.pi*fr*tt)+0.3*np.sin(2*np.pi*fr*2*tt))*np.exp(-tt/0.25)*np.minimum(1,tt/0.003)
    add(9.7+dt, s, 0.35)
# 4) lid thunk + bin empties 10.6
m=int(0.5*SR); tt=np.arange(m)/SR
thunk=np.sin(2*np.pi*(90*np.exp(-tt/0.08)+45)*tt)*np.exp(-tt/0.12)+rng.standard_normal(m)*np.exp(-tt/0.02)*0.4
add(10.6, thunk, 0.9)
# whoosh down as level drops 10.6-11.3
m=int(0.7*SR); tt=np.arange(m)/SR; nz=rng.standard_normal(m)
from numpy.fft import rfft, irfft
w=np.convolve(nz, np.ones(30)/30, mode='same')*np.sin(np.pi*tt/0.7)
add(10.6, w, 0.5)
# 5) stamp 11.3
m=int(0.25*SR); tt=np.arange(m)/SR
stamp=(rng.standard_normal(m)*np.exp(-tt/0.015)+np.sin(2*np.pi*180*tt)*np.exp(-tt/0.05))
add(11.3, stamp, 0.7)
# 6) warm end chord 13.1 (major, soft)
m=int(2.9*SR); tt=np.arange(m)/SR
chord=sum(np.sin(2*np.pi*f*tt) for f in [261.6,329.6,392.0,523.3])*np.minimum(1,tt/0.25)*np.exp(-tt/1.6)
add(13.1, chord, 0.12)
out=out/np.max(np.abs(out))*0.85
out[-int(0.3*SR):]*=np.linspace(1,0,int(0.3*SR))
pcm=(out*32767).astype(np.int16)
with wave.open(sys.argv[1],'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())

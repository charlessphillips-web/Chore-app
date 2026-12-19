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
# 1) rubbish going in: drops get more frequent as the bin fills (0.6 -> 9.5)
def bandnoise(m, lo, hi):
    X=np.fft.rfft(rng.standard_normal(m)); fq=np.fft.rfftfreq(m,1/SR)
    X[(fq<lo)|(fq>hi)]=0; y=np.fft.irfft(X,m); return y/np.max(np.abs(y))
def crinkle(dur):  # plastic bag rustle: crackly high noise with random spikes
    m=int(dur*SR); y=bandnoise(m,2000,9000)
    am=(rng.random(m)<0.004).astype(float); am=np.convolve(am,np.exp(-np.arange(300)/60),'same')
    return y*(0.25+am)*np.sin(np.pi*np.arange(m)/m)
def thud(): # bag/box landing
    m=int(0.35*SR); tt=np.arange(m)/SR
    return (np.sin(2*np.pi*(70+60*np.exp(-tt/0.03))*tt)*np.exp(-tt/0.07)+bandnoise(m,200,1500)*np.exp(-tt/0.03)*0.6)
def can(): # tin can clatter: inharmonic metallic partials
    m=int(0.6*SR); tt=np.arange(m)/SR; f0=rng.uniform(900,1300)
    y=sum(np.sin(2*np.pi*f0*r*tt)*np.exp(-tt/(0.12/r)) for r in [1,2.76,5.4,8.9])
    y[:int(0.01*SR)]+=bandnoise(int(0.01*SR),2000,8000); return y*0.5
def bottle(): # glass clink
    m=int(0.4*SR); tt=np.arange(m)/SR; f0=rng.uniform(2200,3000)
    return (np.sin(2*np.pi*f0*tt)+0.6*np.sin(2*np.pi*f0*2.3*tt))*np.exp(-tt/0.08)*0.4
x=0.7; k=0
while x<9.4:
    p=(x-0.6)/8.8
    add(x-0.12, crinkle(rng.uniform(0.25,0.5)), 0.35)
    add(x, thud(), 0.55+0.25*p)
    r=rng.random()
    if r<0.35: add(x+0.06, can(), 0.45)
    elif r<0.55: add(x+0.04, bottle(), 0.5)
    x+=max(0.22, 1.15-1.0*p**0.7)*rng.uniform(0.8,1.2); k+=1
# lid straining / creaking at the end 8.3-9.6
m=int(1.3*SR); tt=np.arange(m)/SR
creak=np.sin(2*np.pi*(180+40*np.sin(2*np.pi*3*tt))*tt)*(rng.random(m)<0.08)*np.minimum(1,tt/0.3)
add(8.3, np.convolve(creak,np.exp(-np.arange(200)/40),'same'), 0.25)
# 2) rising tension drone 0.5 -> 9.6
a,b=0.5,9.6; m=int((b-a)*SR); tt=np.arange(m)/SR; p=tt/(b-a)
f=55+55*p**2
ph=2*np.pi*np.cumsum(f)/SR
drone=(np.sin(ph)+0.5*np.sin(2*ph)+0.25*np.sin(3.01*ph))*(0.05+0.35*p**2)
drone*=np.minimum(1, tt/0.5)
drone[-int(0.05*SR):]*=np.linspace(1,0,int(0.05*SR))  # hard cut = tension release
add(a, drone, 0.25)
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

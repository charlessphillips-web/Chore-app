import numpy as np, wave, sys
SR=44100; T=18.5; n=int(SR*T); out=np.zeros(n); rng=np.random.default_rng(2)
def add(s,sig,g=1.0):
    i=int(s*SR); j=min(n,i+len(sig)); 
    if i<n: out[i:j]+=g*sig[:j-i]
def tt(d): return np.arange(int(d*SR))/SR
def pluck(f,d=0.35):  # Karplus-Strong-ish plucked string
    N=int(SR/f); buf=rng.uniform(-1,1,N); m=int(d*SR); y=np.zeros(m)
    for i in range(m):
        y[i]=buf[i%N]; buf[i%N]=0.996*0.5*(buf[i%N]+buf[(i+1)%N])
    return y
# bouncy background: I-V-vi-IV in C, 120bpm off-beat plucks, 0-11.2 then happier after 11.3
chords=[[261.6,329.6,392],[196,246.9,293.7],[220,261.6,329.6],[174.6,220,261.6]]
beat=0.25; x=0.0; k=0
while x<16.0:
    if 9.1<=x<11.3: x+=beat; k+=1; continue   # music drops out for '3 weeks later'
    ch=chords[(k//8)%4]; f=ch[k%3]*(2 if k%2 else 1)
    add(x, pluck(f), 0.18)
    if k%4==0: add(x, pluck(ch[0]/2,0.5), 0.22)
    x+=beat; k+=1
def pop(f=900):
    t=tt(0.12); return np.sin(2*np.pi*(f+800*np.exp(-t/0.02))*t)*np.exp(-t/0.04)
for s in [2.6,3.9,5.0,6.5,7.6,8.5,9.3]: add(s,pop(700),0.5)       # counter up
for s in [3.7,4.9]: add(s,pop(500),0.4)                            # notes slap
for s in [6.4,7.0,7.5,8.0,8.5]: add(s,pop(1300),0.35)              # chat bloops
# sting: descending 'wah wah' trombone-ish on 3 weeks later
for i,(f,d) in enumerate([(311,0.3),(293.7,0.3),(277.2,0.3),(261.6,0.9)]):
    t=tt(d); vib=1+0.01*np.sin(2*np.pi*6*t)*(i==3)
    ph=2*np.pi*np.cumsum(f*vib)/SR; s=(np.sign(np.sin(ph))*0.3+np.sin(ph))*np.minimum(1,t/0.03)*np.exp(-t/(d*1.5))
    add(9.2+i*0.32,s,0.25)
# ping
for fr,dt in [(1318.5,0),(1760,0.11)]:
    t=tt(0.9); add(11.3+dt,(np.sin(2*np.pi*fr*t)+0.3*np.sin(4*np.pi*fr*t))*np.exp(-t/0.25)*np.minimum(1,t/0.003),0.4)
# counter ticking down 12.8-13.6
for i in range(8): add(12.8+i*0.1,pop(1100-60*i),0.3)
# camera shutter 13.9
t=tt(0.12); sh=rng.standard_normal(len(t))*np.exp(-t/0.01)
add(13.9,sh,0.6); add(13.98,sh,0.5)
# end chord
t=tt(2.4); add(16.0,sum(np.sin(2*np.pi*f*t) for f in [261.6,329.6,392,523.3])*np.minimum(1,t/0.2)*np.exp(-t/1.4),0.13)
out/=np.max(np.abs(out)); out*=0.85; out[-int(0.3*SR):]*=np.linspace(1,0,int(0.3*SR))
with wave.open(sys.argv[1],'wb') as w:
    w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR);w.writeframes((out*32767).astype(np.int16).tobytes())

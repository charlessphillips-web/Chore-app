"""Make a PREVIEW copy of the landing page with a 'camera flight' intro on top.
The rest of the page stays exactly as it is."""
import shutil, os
SRC = '/home/user/Chore-app/website'
OUT = '/tmp/claude-0/s/480249924970/scratchpad/intro'
os.makedirs(OUT, exist_ok=True)
for f in ['logo.png', 'barlow-condensed-700.ttf', 'favicon.png']:
    shutil.copy(f'{SRC}/{f}', f'{OUT}/{f}')
s = open(f'{SRC}/index.html').read().replace("url('/barlow", "url('barlow").replace('"/logo.png"', '"logo.png"').replace('"/favicon.png"', '"favicon.png"')

CSS = r"""
  /* ===== Camera-flight intro (preview) ===== */
  .glow { display: none; }
  .hero { position: relative; }
  .hero::before { content: ''; position: absolute; inset: 0; pointer-events: none;
    background: radial-gradient(60% 55% at 50% 30%, #3A2580 0%, #1C1240 45%, transparent 75%); z-index: -1; }
  #flight { height: 340vh; position: relative; padding: 0; display: block; min-height: 0; }
  #flight .cam { position: sticky; top: 0; height: 100svh; overflow: hidden; }
  #flight .sky { position: absolute; inset: 0; background: radial-gradient(70% 60% at 50% 35%, #3A2580 0%, #1C1240 45%, #05030c 80%); }
  #flight .stars { position: absolute; inset: 0; }
  #flight .star { position: absolute; width: 2px; height: 2px; border-radius: 50%; background: #fff; opacity: .6; }
  #flight .mark { position: absolute; left: 50%; top: 42%; transform: translate(-50%,-50%); text-align: center; }
  #flight .mark img { width: 96px; height: 96px; border-radius: 24px; box-shadow: 0 0 90px rgba(107,79,216,.9), 0 0 0 1px rgba(255,255,255,.08); }
  #flight .mark h1 { font-family: 'Barlow Condensed', sans-serif; font-weight: 700; letter-spacing: 4px; font-size: clamp(44px, 8vw, 72px); margin-top: 18px; }
  #flight .mark p { color: var(--muted); font-size: 17px; margin-top: 6px; }
  #flight .cloud { position: absolute; border-radius: 50%; filter: blur(34px); will-change: transform;
    background: radial-gradient(closest-side, rgba(214,204,255,.55), rgba(150,130,230,.25) 60%, transparent); }
  #flight .town { position: absolute; left: 50%; bottom: 0; width: max(100vw, 900px); transform-origin: 47.6% 58%; will-change: transform; }
  #flight .town svg { display: block; width: 100%; height: auto; }
  #flight .line { position: absolute; left: 50%; width: min(90vw, 620px); transform: translateX(-50%); text-align: center; opacity: 0; }
  #flight .line b { display: block; font-size: clamp(34px, 6vw, 58px); line-height: 1.02; letter-spacing: -1.5px; font-weight: 800; }
  #flight .line span { display: block; color: var(--muted); font-size: 17px; margin-top: 10px; }
  #flight .note { position: absolute; left: 50%; top: 26%; width: min(88vw, 360px); opacity: 0; }
  #flight .fade { position: absolute; inset: 0; background: #000; opacity: 0; pointer-events: none; }
  #flight .hint { position: absolute; left: 50%; bottom: 28px; transform: translateX(-50%); color: var(--muted); font-size: 14px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
  @media (prefers-reduced-motion: reduce) { #flight { display: none; } .glow { display: block; } .hero::before { display: none; } }
"""

HOUSES = []
x = 0
import random
random.seed(4)
cols = ['#120d1f', '#150f24', '#110c1c']
for i in range(9):
    w = 100; h = 150 + (i % 3) * 14
    top = 300 - h
    roof = f'<path d="M{x} {top} L{x+w/2} {top-46} L{x+w} {top} Z" fill="#0d0916"/>'
    chim = f'<rect x="{x+w*0.7}" y="{top-52}" width="12" height="30" fill="#0d0916"/>'
    body = f'<rect x="{x}" y="{top}" width="{w}" height="{h}" fill="{cols[i%3]}" stroke="#241a3a" stroke-width="1"/>'
    wins = ''
    for r in range(2):
        for c in range(2):
            wx = x + 18 + c * 40; wy = top + 22 + r * 52
            hero = (i == 4 and r == 0 and c == 0)
            lit = hero or random.random() < 0.22
            col = '#FFB38A' if lit else '#231a36'
            extra = ' id="heroWin"' if hero else ''
            glow = ' filter="url(#wg)"' if lit else ''
            wins += f'<rect{extra} x="{wx}" y="{wy}" width="24" height="32" rx="2" fill="{col}"{glow}/>'
    door = f'<rect x="{x+38}" y="{300-40}" width="24" height="40" rx="2" fill="#1d1530"/>'
    HOUSES.append(roof + chim + body + wins + door)
    x += w
TOWN = ('<svg viewBox="0 0 900 300" preserveAspectRatio="xMidYMax meet"><defs><filter id="wg" x="-100%" y="-100%" width="300%" height="300%">'
        '<feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>'
        + ''.join(HOUSES) + '<rect x="0" y="298" width="900" height="2" fill="#2a2140"/></svg>')

HTML = f"""
  <section id="flight" aria-label="Rotawise">
    <div class="cam">
      <div class="sky"></div><div class="stars"></div>
      <div class="mark"><img src="logo.png" alt=""><h1>ROTAWISE</h1><p>Fair chores for student houses</p></div>
      <div class="clouds"></div>
      <div class="line" style="top:16%"><b>Every bin night,<br>every student house…</b><span>…asks the same question.</span></div>
      <div class="town">{TOWN}</div>
      <div class="line" style="top:14%"><b>Whose turn<br>is it?</b><span>In this house, nobody has to ask.</span></div>
      <div class="note"><div class="card notif"><div class="ic"><img src="logo.png" alt=""></div><div><small>ROTAWISE · NOW</small><b>Your turn: take the bin out</b></div></div></div>
      <div class="fade"></div>
      <div class="hint"><i style="width:22px;height:36px;border:2px solid var(--muted);border-radius:12px"></i>Scroll</div>
    </div>
  </section>
"""

JS = r"""
<script>
(() => {
  const F = document.getElementById('flight');
  if (!F || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const q = (s) => F.querySelector(s), qa = (s) => [...F.querySelectorAll(s)];
  const cl = (x) => Math.min(1, Math.max(0, x)), seg = (p, a, b) => cl((p - a) / (b - a));
  const ease = (t) => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const stars = q('.stars');
  for (let i = 0; i < 70; i++) { const s = document.createElement('i'); s.className = 'star'; s.style.left = Math.random() * 100 + '%'; s.style.top = Math.random() * 60 + '%'; s.style.opacity = .2 + Math.random() * .6; stars.appendChild(s); }
  const cw = q('.clouds'), clouds = [];
  for (let i = 0; i < 16; i++) { const c = document.createElement('div'); c.className = 'cloud'; const w = 260 + Math.random() * 420;
    Object.assign(c.style, { width: w + 'px', height: w * .5 + 'px', left: (Math.random() * 110 - 30) + '%', top: (70 + Math.random() * 120) + '%' });
    c.k = .7 + Math.random() * .8; c.dx = (Math.random() - .5) * 30; cw.appendChild(c); clouds.push(c); }
  const lines = qa('.line'), mark = q('.mark'), town = q('.town'), note = q('.note'), fade = q('.fade'), hint = q('.hint'), sky = q('.sky');
  function frame() {
    const r = F.getBoundingClientRect(), p = cl(-r.top / (r.height - innerHeight));
    // 1) logo floats up and away
    const m = seg(p, 0, .22); mark.style.transform = `translate(-50%, calc(-50% - ${m * 40}vh)) scale(${1 - m * .3})`; mark.style.opacity = 1 - m * 1.2;
    hint.style.opacity = 1 - seg(p, 0, .05);
    stars.style.transform = `translateY(${-p * 40}vh)`;
    // 2) sink through the clouds
    clouds.forEach((c) => c.style.transform = `translate(${c.dx * p}vw, ${-p * 230 * c.k}vh)`);
    lines[0].style.opacity = seg(p, .12, .2) * (1 - seg(p, .32, .4));
    // 3) the street rises into view
    const t = ease(seg(p, .3, .62)); const z = ease(seg(p, .66, .95));
    town.style.transform = `translate(-50%, ${(1 - t) * 70}vh) scale(${1 + z * 5})`;
    sky.style.opacity = 1 - z * .6;
    lines[1].style.opacity = seg(p, .5, .58) * (1 - seg(p, .66, .72));
    note.style.opacity = seg(p, .62, .68) * (1 - seg(p, .8, .86));
    note.style.transform = `translate(-50%, ${(1 - seg(p, .62, .68)) * 20}px)`;
    // 4) fly through the lit window, land on the page
    fade.style.opacity = seg(p, .88, 1);
    fade.style.background = `radial-gradient(circle at 50% 55%, #FFB38A ${(1 - seg(p, .88, .96)) * 30}%, #3A2580 ${40 - seg(p, .9, 1) * 40}%, #000)`;
    requestAnimationFrame(frame);
  }
  frame();
})();
</script>
"""

s = s.replace('</style>', CSS + '</style>', 1)
s = s.replace('<main>\n', '<main>\n' + HTML, 1)
s = s.replace('</body>', JS + '</body>', 1)
open(f'{OUT}/index.html', 'w').write(s)
print('built', len(s))

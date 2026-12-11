"""PREVIEW: the live landing page with the G3 'bin night down the street' scene
inserted straight after the first title slide. Nothing else on the page changes."""
import shutil, os
SRC = '/home/user/Chore-app/website'
import sys
MODE = sys.argv[1] if len(sys.argv) > 1 else 'scroll'
LIVE = MODE == 'live'
if LIVE: MODE = 'scroll'
OUT = '/home/user/Chore-app/website' if LIVE else '/home/user/Chore-app/docs/mockups/site-g3' + ('' if MODE == 'scroll' else '-auto')
os.makedirs(OUT, exist_ok=True)
for f in ([] if LIVE else ['logo.png', 'barlow-condensed-700.ttf', 'favicon.png']):
    shutil.copy(f'{SRC}/{f}', f'{OUT}/{f}')
s = open(f'{SRC}/index.html').read()
if not LIVE: s = s.replace("url('/barlow", "url('barlow").replace('"/logo.png"', '"logo.png"').replace('"/favicon.png"', '"favicon.png"')

CSS = r"""
  /* ===== Bin night, down the street (scroll scene under the hero) ===== */
  #street { height: %s; min-height: 0; display: block; padding: 0; position: relative; }
  #street .cam { position: sticky; top: 0; height: 100svh; overflow: hidden; }
  #street .sky, #street .dawn, #street .stars, #street .dark { position: absolute; inset: 0; }
  #street .sky { background: linear-gradient(#05030e, #1a103c); }
  #street .dawn { background: linear-gradient(#46286e, #ffaa8c); opacity: 0; }
  #street .stars { bottom: 40%; }
  #street .dark { background: #000; opacity: 0; pointer-events: none; z-index: 8; }
  #street .moon { position: absolute; right: 8%; top: 40%; width: 44px; height: 44px; border-radius: 50%; background: #e9e4ff; box-shadow: 0 0 50px rgba(233,228,255,.6); }
  #street .sun { position: absolute; left: 50%; top: 0; width: 240px; height: 240px; margin-left: -120px; border-radius: 50%; background: radial-gradient(circle, #FFE3D0, #FFB38A 40%, rgba(255,179,138,0) 70%); will-change: transform; }
  #street .ground { position: absolute; left: 0; right: 0; bottom: 0; height: 16%; background: #0d0a16; border-top: 2px solid #1f1830; }
  #street .road { position: absolute; left: 50%; bottom: 16%; width: 1400px; height: 0; transform-origin: 0 0; will-change: transform; }
  #street .hs { position: absolute; bottom: 0; width: 240px; }
  #street .hs svg { display: block; width: 100%; height: auto; }
  #street .bin { position: absolute; width: 30px; height: 46px; right: 2px; bottom: 2px; border-radius: 5px 5px 3px 3px; background: #3d3355; z-index: 2; }
  #street .bin::before { content: ''; position: absolute; left: -3px; right: -3px; top: -6px; height: 8px; border-radius: 4px; background: #4b4068; }
  #street .ok { position: absolute; left: 50%; top: -34px; margin-left: -13px; width: 26px; height: 26px; border-radius: 50%; background: #4ADE80; color: #0d2416; display: grid; place-items: center; font-weight: 800; font-size: 15px; opacity: 0; }
  #street .ping { position: absolute; left: 50%; bottom: 100%; margin-bottom: 22px; width: 228px; transform: translateX(-50%); display: flex; gap: 9px; align-items: flex-start; padding: 9px 11px; border-radius: 16px; background: #28203a; border: 1px solid rgba(255,255,255,.08); box-shadow: 0 14px 40px rgba(0,0,0,.55); opacity: 0; font-size: 13px; line-height: 1.3; text-align: left; }
  #street .ping img { flex: none; width: 30px; height: 30px; border-radius: 7px; }
  #street .ping small { display: flex; justify-content: space-between; color: var(--muted); font-size: 10px; text-transform: uppercase; letter-spacing: .5px; }
  #street .ping strong { display: block; font-size: 13px; }
  #street .ping::after { content: ''; position: absolute; left: 50%; bottom: -7px; margin-left: -7px; border: 7px solid transparent; border-bottom: 0; border-top-color: #28203a; }
  #street .hs, #street .bin, #street .ping { will-change: transform, opacity; }
  #street .again { position: absolute; left: 50%; bottom: 10%; transform: translateX(-50%); z-index: 7; border: 1px solid var(--line); background: var(--card); color: var(--text); border-radius: 999px; padding: 10px 18px; font: inherit; font-size: 15px; font-weight: 600; opacity: 0; pointer-events: none; transition: opacity .4s; cursor: pointer; }
  #street .again.on { opacity: 1; pointer-events: auto; }
  #street .say { position: absolute; left: 50%; top: calc(76px + 3vh); transform: translateX(-50%); width: min(92%, 620px); text-align: center; opacity: 0; z-index: 6; }
  #street .say b { display: block; font-size: clamp(32px, 6vw, 56px); line-height: 1.04; letter-spacing: -1.4px; font-weight: 800; }
  #street .say span { display: block; color: var(--muted); font-size: 17px; margin-top: 10px; line-height: 1.4; }
  #street .tally { position: absolute; left: 50%; bottom: 4%; transform: translateX(-50%); font-family: 'Barlow Condensed', sans-serif; font-size: 18px; letter-spacing: 2px; text-transform: uppercase; color: var(--muted); z-index: 6; white-space: nowrap; }
  #street .tally b { color: var(--peach); font-size: 22px; }
  #street .cue { position: absolute; left: 50%; bottom: 4%; transform: translateX(-50%); color: var(--muted); font-size: 14px; display: flex; flex-direction: column; align-items: center; gap: 6px; z-index: 7; }
  #street .cue i { font-style: normal; font-size: 20px; animation: nudge 1.4s ease-in-out infinite; }
  @keyframes nudge { 0%,100% { transform: translateY(0); opacity: .5; } 50% { transform: translateY(6px); opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { #street { display: none; } }
"""

HTML = r"""
  <section id="street" aria-label="Bin night: each house gets a Rotawise notification and puts its bin out">
    <div class="cam">
      <div class="sky"></div><div class="dawn"></div><svg class="stars" preserveAspectRatio="none" aria-hidden="true"></svg><div class="moon"></div><div class="sun"></div>
      <div class="ground"></div>
      <div class="road" aria-hidden="true"></div>
      <div class="tally"><span class="tm">20:00</span> · Bins out: <b>0</b> / 3</div>
      <div class="say"><b>Bin night.<br>Every house, same question.</b><span>Whose turn is it?</span></div>
      <div class="say"><b>Rotawise tells each house.</b><span>It goes to whoever’s done the least.</span></div>
      <div class="say"><b>Whole street.<br>Bins out. No arguments.</b></div>
      <div class="cue">Keep scrolling<i>↓</i></div>
      <button class="again" type="button">↺ Play again</button>
      <div class="dark"></div>
    </div>
  </section>
"""

JS = r"""
  // Bin night, down the street: each house gets the ping, then puts its bin out.
  (function () {
    const sec = document.getElementById('street');
    if (!sec || still) return;
    const MODE_AUTO = %s;
    const $ = (q, r = sec) => r.querySelector(q), $$ = (q, r = sec) => [...r.querySelectorAll(q)];
    const cl = (x) => Math.min(1, Math.max(0, x)), seg = (p, a, b) => cl((p - a) / (b - a)), lerp = (a, b, t) => a + (b - a) * t;
    const ease = (t) => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, fade = (p, a, b, c, d) => seg(p, a, b) * (1 - seg(p, c, d));
    const names = ['Sam', 'Priya', 'Josh'], nums = [12, 14, 16], GAP = 280, road = $('.road');
    let st = ''; for (let i = 0; i < 70; i++) st += `<circle cx="${Math.random() * 100}%" cy="${Math.random() * 100}%" r="${Math.random() * 1.3 + .3}" fill="#fff" opacity="${Math.random() * .7 + .2}"/>`;
    $('.stars').innerHTML = st;
    names.forEach((n, i) => {
      const h = document.createElement('div'); h.className = 'hs'; h.style.left = (i * GAP) + 'px';
      const top = [92, 80, 98][i], wall = ['#16102a', '#1a1230', '#140f26'][i];
      h.innerHTML = `<svg viewBox="0 0 300 250"><path d="M14 ${top + 3} L150 ${top - 78} L286 ${top + 3} Z" fill="#100b1c" stroke="#2a2040" stroke-width="2"/>
        <rect x="28" y="${top}" width="244" height="${250 - top}" fill="${wall}" stroke="#2a2040" stroke-width="2"/>
        <rect class="w" x="50" y="${top + 18}" width="50" height="42" rx="3"/><rect class="w" x="200" y="${top + 18}" width="50" height="42" rx="3"/><rect class="w" x="50" y="182" width="50" height="44" rx="3"/>
        <rect x="124" y="170" width="52" height="80" rx="4" fill="#5a3bd0"/><rect class="dl" x="128" y="174" width="44" height="76" fill="#FFB38A" opacity="0"/>
        <text x="150" y="162" text-anchor="middle" fill="#9C93AB" font-size="14" font-family="sans-serif">${nums[i]}</text></svg>
        <div class="bin"><div class="ok">✓</div></div>
        <div class="ping"><img src="logo.png" alt=""><div><small><span>Rotawise</span><span>now</span></small><strong>🗑️ Bins out tonight</strong>${n}, it’s your turn.</div></div>`;
      road.appendChild(h); $$('.w', h).forEach((w) => w.dataset.r = Math.random());
    });
    const homes = $$('.hs'), says = $$('.say'), cam = $('.cam'), again = $('.again');
    const parts = homes.map((h) => ({ m: $('.ping', h), dl: $('.dl', h), b: $('.bin', h), ok: $('.ok', h), w: $$('.w', h), last: {} }));
    let outShown = -1, tmShown = '';
    function render(p) {
      const k = seg(p, .18, .82) * 3 - .5, zoom = ease(seg(p, .84, .93));
      const j = k + .5, jn = Math.floor(j), walk = Math.min(2, Math.max(0, jn + ease(seg(j - jn, .75, 1))));
      const H = cam.offsetHeight, W = cam.offsetWidth;
      const c = lerp(walk * GAP + 120, 1 * GAP + 120, zoom), s = lerp(Math.min(1.5, H / 800, Math.max(.8, W / 400)), Math.min(.95, W / (2 * GAP + 300)), zoom);
      road.style.transform = `scale(${s}) translateX(${-c}px)`;
      let out = 0;
      parts.forEach((q, i) => {
        const lt = k - i + .5, n = fade(lt, .05, .2, .62, .75);
        q.m.style.opacity = n * (1 - zoom); q.m.style.transform = `translateX(-50%) translateY(${(1 - n) * -14}px) scale(${lerp(.9, 1, n)})`;
        q.dl.setAttribute('opacity', fade(lt, .28, .34, .7, .8) * .9);
        const o = ease(seg(lt, .34, .62)), done = o >= 1;
        q.b.style.transform = `translate(${o * 24}px,${o * 28}px) scale(${1 + o * .2})`;
        if (q.last.done !== done) { q.b.style.background = done ? '#6B4FD8' : '#3d3355'; q.b.style.boxShadow = done ? '0 0 22px rgba(107,79,216,.85)' : 'none'; q.last.done = done; }
        q.ok.style.opacity = seg(lt, .62, .7); if (done) out++;
        const lit = lt > .1 && lt < 1.2;
        if (q.last.lit !== lit) { q.w.forEach((w) => w.setAttribute('fill', +w.dataset.r < (lit ? .9 : .45) ? '#FFB38A' : '#231a36')); q.last.lit = lit; }
      });
      if (out !== outShown) { $('.tally b').textContent = out; outShown = out; }
      $('.tally').style.opacity = seg(p, .16, .2) * (1 - seg(p, .96, .99)); $('.cue').style.opacity = MODE_AUTO ? 0 : 1 - seg(p, .13, .17);
      const dawn = seg(p, .86, .95);
      $('.dawn').style.opacity = dawn; $('.stars').style.opacity = 1 - dawn * 1.4; $('.moon').style.opacity = 1 - seg(dawn, 0, .5);
      $('.sun').style.transform = `translateY(${lerp(H * 1.05, H * .4, dawn)}px)`;
      const mins = Math.round(lerp(20 * 60, 31 * 60, seg(p, .04, .95)));
      const tm = String(Math.floor(mins / 60) % 24).padStart(2, '0') + ':' + String(Math.floor((mins % 60) / 10)) + '0';
      if (tm !== tmShown) { $('.tm').textContent = tm; tmShown = tm; }
      says[0].style.opacity = 1 - seg(p, .13, .17); says[1].style.opacity = fade(p, .18, .22, .8, .84); says[2].style.opacity = seg(p, .88, .92);
      $('.dark').style.opacity = MODE_AUTO ? 0 : seg(p, .97, 1);
    }
    render(0);
    if (MODE_AUTO) {
      // Plays by itself, like a short video, once the scene is on screen. Scrolling past is always allowed.
      const LEN = 10000; let t0 = 0;
      const play = () => { t0 = performance.now(); again.classList.remove('on');
        const step = (t) => { const p = Math.min(1, (t - t0) / LEN); render(p); if (p < 1) requestAnimationFrame(step); else again.classList.add('on'); };
        requestAnimationFrame(step); };
      const io2 = new IntersectionObserver((es) => { if (es[0].isIntersecting && !t0) play(); }, { threshold: .6 });
      io2.observe(cam); again.addEventListener('click', play);
    } else {
      // Scroll-linked, but the picture glides after your thumb instead of jerking with every flick.
      let cur = 0, last = -1;
      const tick = () => {
        const r = sec.getBoundingClientRect(), H = cam.offsetHeight;
        if (r.bottom > -H && r.top < innerHeight + H) {
          const target = cl(-r.top / (r.height - H));
          cur += (target - cur) * .12; if (Math.abs(target - cur) < .0004) cur = target;
          if (Math.abs(cur - last) > .00005) { render(cur); last = cur; }
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  })();
"""

CSS = CSS.replace('%s', '450vh' if MODE == 'scroll' else '170vh', 1)
assert s.count('</style>') == 1
s = s.replace('</style>', CSS + '</style>', 1)
anchor = '  <section id="turn">'
assert anchor in s
s = s.replace(anchor, HTML + '\n' + anchor, 1)
s = s.replace('href="#turn"><i></i>Scroll', 'href="#street"><i></i>Scroll', 1)
end = "  const head = document.querySelector('header');"
assert end in s
s = s.replace(end, JS.replace('%s', 'true' if MODE == 'auto' else 'false', 1) + '\n' + end, 1)
if LIVE: s = s.replace('<img src="logo.png" alt="">', '<img src="/logo.png" alt="">')
open(f'{OUT}/index.html', 'w').write(s)
print('ok')

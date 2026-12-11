"""PREVIEW: the live landing page with the G3 'bin night down the street' scene
inserted straight after the first title slide. Nothing else on the page changes."""
import shutil, os
SRC = '/home/user/Chore-app/website'
OUT = '/home/user/Chore-app/docs/mockups/site-g3'
os.makedirs(OUT, exist_ok=True)
for f in ['logo.png', 'barlow-condensed-700.ttf', 'favicon.png']:
    shutil.copy(f'{SRC}/{f}', f'{OUT}/{f}')
s = open(f'{SRC}/index.html').read()
s = s.replace("url('/barlow", "url('barlow").replace('"/logo.png"', '"logo.png"').replace('"/favicon.png"', '"favicon.png"')

CSS = r"""
  /* ===== Bin night, down the street (scroll scene under the hero) ===== */
  #street { height: 760vh; min-height: 0; display: block; padding: 0; position: relative; }
  #street .cam { position: sticky; top: 0; height: 100svh; overflow: hidden; }
  #street .sky, #street .stars, #street .dark { position: absolute; inset: 0; }
  #street .stars { bottom: 40%; }
  #street .dark { background: #000; opacity: 0; pointer-events: none; z-index: 8; }
  #street .moon { position: absolute; right: 8%; top: 40%; width: 44px; height: 44px; border-radius: 50%; background: #e9e4ff; box-shadow: 0 0 50px rgba(233,228,255,.6); }
  #street .sun { position: absolute; left: 50%; width: 240px; height: 240px; margin-left: -120px; border-radius: 50%; background: radial-gradient(circle, #FFE3D0, #FFB38A 45%, transparent 70%); filter: blur(3px); }
  #street .ground { position: absolute; left: 0; right: 0; bottom: 0; height: 16%; background: #0d0a16; border-top: 2px solid #1f1830; }
  #street .road { position: absolute; left: 50%; bottom: 16%; width: 1400px; height: 0; transform-origin: 0 0; will-change: transform; }
  #street .hs { position: absolute; bottom: 0; width: 240px; }
  #street .hs svg { display: block; width: 100%; height: auto; }
  #street .bin { position: absolute; width: 30px; height: 46px; right: 2px; bottom: 2px; border-radius: 5px 5px 3px 3px; background: #3d3355; z-index: 2; }
  #street .bin::before { content: ''; position: absolute; left: -3px; right: -3px; top: -6px; height: 8px; border-radius: 4px; background: #4b4068; }
  #street .ok { position: absolute; left: 50%; top: -34px; margin-left: -13px; width: 26px; height: 26px; border-radius: 50%; background: #4ADE80; color: #0d2416; display: grid; place-items: center; font-weight: 800; font-size: 15px; opacity: 0; }
  #street .ping { position: absolute; left: 50%; bottom: 100%; margin-bottom: 22px; width: 228px; transform: translateX(-50%); display: flex; gap: 9px; align-items: flex-start; padding: 9px 11px; border-radius: 16px; background: rgba(40,32,58,.9); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border: 1px solid rgba(255,255,255,.08); box-shadow: 0 14px 40px rgba(0,0,0,.55); opacity: 0; font-size: 13px; line-height: 1.3; text-align: left; }
  #street .ping img { flex: none; width: 30px; height: 30px; border-radius: 7px; }
  #street .ping small { display: flex; justify-content: space-between; color: var(--muted); font-size: 10px; text-transform: uppercase; letter-spacing: .5px; }
  #street .ping strong { display: block; font-size: 13px; }
  #street .ping::after { content: ''; position: absolute; left: 50%; bottom: -7px; margin-left: -7px; border: 7px solid transparent; border-bottom: 0; border-top-color: rgba(40,32,58,.9); }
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
      <div class="sky"></div><svg class="stars" preserveAspectRatio="none" aria-hidden="true"></svg><div class="moon"></div><div class="sun"></div>
      <div class="ground"></div>
      <div class="road" aria-hidden="true"></div>
      <div class="tally"><span class="tm">20:00</span> · Bins out: <b>0</b> / 5</div>
      <div class="say"><b>Bin night.<br>Every house, same question.</b><span>Whose turn is it?</span></div>
      <div class="say"><b>Rotawise tells each house.</b><span>It goes to whoever’s done the least.</span></div>
      <div class="say"><b>Whole street.<br>Bins out. No arguments.</b></div>
      <div class="cue">Keep scrolling<i>↓</i></div>
      <div class="dark"></div>
    </div>
  </section>
"""

JS = r"""
  // Bin night, down the street: each house gets the ping, then puts its bin out.
  (function () {
    const sec = document.getElementById('street');
    if (!sec || still) return;
    const $ = (q, r = sec) => r.querySelector(q), $$ = (q, r = sec) => [...r.querySelectorAll(q)];
    const cl = (x) => Math.min(1, Math.max(0, x)), seg = (p, a, b) => cl((p - a) / (b - a)), lerp = (a, b, t) => a + (b - a) * t;
    const ease = (t) => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, fade = (p, a, b, c, d) => seg(p, a, b) * (1 - seg(p, c, d));
    const names = ['Sam', 'Priya', 'Josh', 'Ellie', 'Tom'], nums = [12, 14, 16, 18, 20], GAP = 280, road = $('.road');
    let st = ''; for (let i = 0; i < 70; i++) st += `<circle cx="${Math.random() * 100}%" cy="${Math.random() * 100}%" r="${Math.random() * 1.3 + .3}" fill="#fff" opacity="${Math.random() * .7 + .2}"/>`;
    $('.stars').innerHTML = st;
    names.forEach((n, i) => {
      const h = document.createElement('div'); h.className = 'hs'; h.style.left = (i * GAP) + 'px';
      const top = [92, 80, 98, 86, 92][i], wall = ['#16102a', '#1a1230', '#140f26', '#191130', '#16102a'][i];
      h.innerHTML = `<svg viewBox="0 0 300 250"><path d="M14 ${top + 3} L150 ${top - 78} L286 ${top + 3} Z" fill="#100b1c" stroke="#2a2040" stroke-width="2"/>
        <rect x="28" y="${top}" width="244" height="${250 - top}" fill="${wall}" stroke="#2a2040" stroke-width="2"/>
        <rect class="w" x="50" y="${top + 18}" width="50" height="42" rx="3"/><rect class="w" x="200" y="${top + 18}" width="50" height="42" rx="3"/><rect class="w" x="50" y="182" width="50" height="44" rx="3"/>
        <rect x="124" y="170" width="52" height="80" rx="4" fill="#5a3bd0"/><rect class="dl" x="128" y="174" width="44" height="76" fill="#FFB38A" opacity="0"/>
        <text x="150" y="162" text-anchor="middle" fill="#9C93AB" font-size="14" font-family="sans-serif">${nums[i]}</text></svg>
        <div class="bin"><div class="ok">✓</div></div>
        <div class="ping"><img src="logo.png" alt=""><div><small><span>Rotawise</span><span>now</span></small><strong>🗑️ Bins out tonight</strong>${n}, it’s your turn.</div></div>`;
      road.appendChild(h); $$('.w', h).forEach((w) => w.dataset.r = Math.random());
    });
    const homes = $$('.hs'), says = $$('.say');
    function frame() {
      const r = sec.getBoundingClientRect(), p = cl(-r.top / (r.height - innerHeight));
      if (r.bottom > 0 && r.top < innerHeight) {
        const k = seg(p, .18, .82) * 5 - .5, zoom = ease(seg(p, .84, .93));
        const j = k + .5, jn = Math.floor(j), walk = Math.min(4, Math.max(0, jn + ease(seg(j - jn, .75, 1))));
        const cam = lerp(walk * GAP + 120, 2 * GAP + 120, zoom), s = lerp(Math.min(1.5, innerHeight / 800, Math.max(.8, innerWidth / 400)), Math.min(.95, innerWidth / (4 * GAP + 300)), zoom);
        road.style.transform = `scale(${s}) translateX(${-cam}px)`;
        let out = 0;
        homes.forEach((h, i) => {
          const lt = k - i + .5, n = fade(lt, .05, .2, .62, .75), m = $('.ping', h);
          m.style.opacity = n * (1 - zoom); m.style.transform = `translateX(-50%) translateY(${(1 - n) * -14}px) scale(${lerp(.9, 1, n)})`;
          $('.dl', h).setAttribute('opacity', fade(lt, .28, .34, .7, .8) * .9);
          const o = ease(seg(lt, .34, .62)), b = $('.bin', h);
          b.style.transform = `translate(${o * 24}px,${o * 28}px) scale(${1 + o * .2})`;
          b.style.background = o >= 1 ? '#6B4FD8' : '#3d3355'; b.style.boxShadow = o >= 1 ? '0 0 22px rgba(107,79,216,.85)' : 'none';
          $('.ok', h).style.opacity = seg(lt, .62, .7); if (o >= 1) out++;
          $$('.w', h).forEach((w) => { const on = +w.dataset.r < (lt > .1 && lt < 1.2 ? .9 : .45); w.setAttribute('fill', on ? '#FFB38A' : '#231a36'); });
        });
        $('.tally b').textContent = out; $('.tally').style.opacity = seg(p, .16, .2) * (1 - seg(p, .96, .99)); $('.cue').style.opacity = 1 - seg(p, .13, .17);
        const dawn = seg(p, .86, .95);
        $('.sky').style.background = `linear-gradient(rgb(${lerp(5, 70, dawn)},${lerp(3, 40, dawn)},${lerp(14, 110, dawn)}), rgb(${lerp(26, 255, dawn)},${lerp(16, 170, dawn)},${lerp(60, 140, dawn)}))`;
        $('.stars').style.opacity = 1 - dawn * 1.4; $('.moon').style.opacity = 1 - seg(dawn, 0, .5); $('.sun').style.top = lerp(105, 40, dawn) + '%';
        const mins = Math.round(lerp(20 * 60, 31 * 60, seg(p, .04, .95)));
        $('.tm').textContent = String(Math.floor(mins / 60) % 24).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
        says[0].style.opacity = 1 - seg(p, .13, .17); says[1].style.opacity = fade(p, .18, .22, .8, .84); says[2].style.opacity = seg(p, .88, .92);
        $('.dark').style.opacity = seg(p, .97, 1);
      }
      requestAnimationFrame(frame);
    }
    frame();
  })();
"""

assert s.count('</style>') == 1
s = s.replace('</style>', CSS + '</style>', 1)
anchor = '  <section id="turn">'
assert anchor in s
s = s.replace(anchor, HTML + '\n' + anchor, 1)
s = s.replace('href="#turn"><i></i>Scroll', 'href="#street"><i></i>Scroll', 1)
end = "  const head = document.querySelector('header');"
assert end in s
s = s.replace(end, JS + '\n' + end, 1)
open(f'{OUT}/index.html', 'w').write(s)
print('ok')

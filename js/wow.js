// The wow layer: scroll velocity, RGB-split preview + Flip player, payout marquee, play→$ particles, magnetic CTAs.
import { mountClip, caption } from './clips.js?v=4';
import { COINS, handles, fmt, rng, avatar, coinLogo } from './data.js?v=2';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ---------- scroll velocity, one shared value ---------- */
export const vel = { v: 0, raw: 0 };
export function initVelocity(lenis, tunnel) {
  if (reduce) return;
  let lastY = scrollY, lastT = performance.now();
  gsap.ticker.add(() => {
    const now = performance.now(), y = lenis ? lenis.scroll : scrollY;
    const dt = Math.max(1, now - lastT);
    const raw = lenis ? lenis.velocity : ((y - lastY) / dt) * 16;
    lastY = y; lastT = now;
    vel.raw = raw;
    vel.v += (Math.max(-60, Math.min(60, raw)) - vel.v) * 0.12;
    if (tunnel) tunnel.state.vel = vel.v / 60;
  });
  // the clip wall leans into fast scrolls
  const skew = gsap.quickTo('.clipwall', 'skewY', { duration: 0.8, ease: 'power3' });
  const lift = gsap.quickTo('.clipwall', 'y', { duration: 0.8, ease: 'power3' });
  ScrollTrigger.create({ trigger: '#campaign', start: 'top bottom', end: 'bottom top', onUpdate: (s) => {
    const v = Math.max(-8, Math.min(8, s.getVelocity() / -300));
    skew(v); lift(-v * 2);
  } });
}

/* ---------- clip cards: RGB split on hover, Flip into a player ---------- */
export function wireClipCards(root, clips, coin) {
  $$('.cc', root).forEach((card, i) => {
    const ph = $('.ph', card), cv = $('canvas', ph), c = clips[i];
    ph.setAttribute('role', 'button'); ph.tabIndex = 0;
    ph.setAttribute('aria-label', `Open clip ${i + 1} by @${c.by}, ${fmt.k(c.views)} views`);
    ph.dataset.flipId = 'clip-' + i;
    if (finePointer && !reduce) {
      ph.addEventListener('pointerenter', () => { const vv = cv.__clip && cv.__clip.video; if (vv) vv.playbackRate = 2; ph.classList.add('hot'); gsap.to(ph, { scale: 1.04, duration: 0.5, ease: 'expo.out' }); });
      ph.addEventListener('pointerleave', () => { const vv = cv.__clip && cv.__clip.video; if (vv) vv.playbackRate = 1; ph.classList.remove('hot'); gsap.to(ph, { scale: 1, duration: 0.6, ease: 'elastic.out(1,0.4)' }); });
    }
    const open = () => openPlayer(ph, c, coin);
    ph.addEventListener('click', open);
    ph.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  });
}

let playerOpen = null;
function openPlayer(ph, c, coin) {
  if (playerOpen) return;
  const r = rng(c.by + c.views);
  const days = 1 + Math.floor(c.age / 10);
  const wrap = document.createElement('div');
  wrap.className = 'player';
  wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', `Clip by @${c.by}`);
  wrap.innerHTML = `
    <div class="pl-back"></div>
    <div class="pl-card">
      <div class="pl-ph" data-flip-id="${ph.dataset.flipId}"><canvas></canvas></div>
      <div class="pl-info">
        <p class="k">${c.platform} · posted ${days} day${days > 1 ? 's' : ''} ago · $${coin.ticker}</p>
        <p class="pl-cap">${caption(c.vi, coin.ticker)}</p>
        <h3><img class="av" src="${avatar(c.by)}" alt="" width="36" height="36">@${c.by}</h3>
        <p class="pl-views"><span class="reel" id="plViews">0</span><span> verified views</span></p>
        <div class="pl-rows">
          <div><span class="k">Earned at ${fmt.usd(coin.rate)} / 1K</span><b>${fmt.usd(c.earned)}</b></div>
          <div><span class="k">Last snapshot</span><b>${String(Math.floor(r() * 23)).padStart(2, '0')}:00 UTC</b></div>
          <div><span class="k">Engaged view rate</span><b>${(62 + r() * 30).toFixed(1)}%</b></div>
        </div>
        <ul class="pl-checks"><li>Posted by the connected account</li><li>No reupload match</li><li>View curve looks human</li></ul>
        <button class="btn btn-ink pl-close" type="button">Close</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);
  const big = $('.pl-ph', wrap);
  const stop = mountClip($('canvas', big), 0, 0, false, c.vi);
  const bv = $('video', big); if (bv) { bv.src = bv.dataset.src; bv.play().catch(() => {}); }
  const reelEl = $('#plViews', wrap);
  reelEl.textContent = fmt.n(c.views);
  const prevFocus = document.activeElement;
  const close = () => {
    if (!playerOpen) return;
    playerOpen = null;
    document.removeEventListener('keydown', onKey);
    const done = () => { stop(); wrap.remove(); prevFocus && prevFocus.focus && prevFocus.focus(); };
    if (reduce) return done();
    gsap.to($('.pl-info', wrap), { autoAlpha: 0, x: 20, duration: 0.25, ease: 'power2.in' });
    gsap.to($('.pl-back', wrap), { autoAlpha: 0, duration: 0.5, delay: 0.2 });
    Flip.fit(big, ph, { duration: 0.7, ease: 'expo.inOut', delay: 0.1, onComplete: done });
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); if (e.key === 'Tab') { const f = $('.pl-close', wrap); e.preventDefault(); f.focus(); } };
  document.addEventListener('keydown', onKey);
  $('.pl-back', wrap).addEventListener('click', close);
  $('.pl-close', wrap).addEventListener('click', close);
  playerOpen = wrap;
  if (!reduce) {
    const state = Flip.getState(ph);
    Flip.from(state, { targets: big, duration: 0.9, ease: 'expo.inOut', absolute: true, scale: false });
    gsap.from($('.pl-back', wrap), { autoAlpha: 0, duration: 0.5 });
    gsap.from($$('.pl-info > *', wrap), { y: 24, autoAlpha: 0, duration: 0.8, ease: 'expo.out', stagger: 0.06, delay: 0.8 });
  }
  setTimeout(() => $('.pl-close', wrap).focus(), reduce ? 0 : 500);
}

/* ---------- payout marquee driven by scroll velocity ---------- */
export function initMarquee() {
  const el = $('#paidStrip');
  if (!el) return;
  const r = rng('marquee');
  const hs = handles('marquee', 14);
  const items = hs.map((h, i) => { const c = COINS[i % COINS.length]; const v = Math.round(3000 + r() * r() * 180000); return `<span class="mq-i"><img class="mq-av" src="${avatar(h)}" alt="" width="56" height="56"><b>@${h}</b> <em>+${fmt.usd((v / 1000) * c.rate)}</em> <i><img src="${coinLogo(c)}" alt="" width="18" height="18">$${c.ticker} · ${fmt.k(v)} views</i></span>`; }).join('');
  const track = $('.mq-track', el);
  track.innerHTML = `<div class="mq-run">${items}</div><div class="mq-run" aria-hidden="true">${items}</div>`;
  if (reduce) return;
  let x = 0, dir = -1, speed = 1;
  let visible = false;
  ScrollTrigger.create({ trigger: el, start: 'top bottom', end: 'bottom top', onToggle: (s) => (visible = s.isActive) });
  gsap.ticker.add((t, dt) => {
    if (!visible) return;
    const w = track.firstChild.offsetWidth || 1;
    const v = vel.raw;
    if (Math.abs(v) > 0.5) dir = v > 0 ? -1 : 1;
    const target = 1 + Math.min(7, Math.abs(vel.v) / 6);
    speed += (target - speed) * 0.08;
    x += dir * speed * dt * 0.06;
    if (x <= -w) x += w; if (x > 0) x -= w;
    track.style.transform = `translate3d(${x}px,0,0)`;
  });
}

/* ---------- leaderboard reveal ---------- */
export function revealBoard(root) {
  if (reduce) return;
  const names = $$('.board .hd', root);
  names.forEach((n) => { const s = SplitText.create(n, { type: 'chars', mask: 'chars' }); n.__split = s; });
  const tl = gsap.timeline();
  tl.from(names.map((n) => n.__split.chars), { yPercent: 110, duration: 0.8, ease: 'expo.out', stagger: 0.012 }, 0.15)
    .from($$('.board tbody tr', root), { autoAlpha: 0, duration: 0.6, ease: 'expo.out', stagger: 0.06 }, 0.1)
    .from($$('.board td.num', root), { autoAlpha: 0, x: 12, duration: 0.6, ease: 'expo.out', stagger: 0.02 }, 0.3);
}

/* ---------- particles: a play button becomes a dollar sign ---------- */
export function initMorph() {
  const cv = $('#morph');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const small = innerWidth < 800;
  const N = small ? 900 : 2200;
  const S = 360; // sample space
  function sample(draw) {
    const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; draw(g);
    const d = g.getImageData(0, 0, S, S).data, pts = [];
    for (let y = 0; y < S; y += 3) for (let x = 0; x < S; x += 3) if (d[(y * S + x) * 4 + 3] > 128) pts.push([x / S - 0.5, y / S - 0.5]);
    return pts;
  }
  const play = sample((g) => { g.beginPath(); g.moveTo(S * 0.3, S * 0.18); g.lineTo(S * 0.82, S * 0.5); g.lineTo(S * 0.3, S * 0.82); g.closePath(); g.fill(); });
  const cash = sample((g) => { g.font = `900 ${S * 0.95}px Archivo, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', S / 2, S * 0.53); });
  const r = rng('morph');
  const P = Array.from({ length: N }, (_, i) => {
    const a = play[Math.floor(r() * play.length)], b = cash[Math.floor(r() * cash.length)];
    return { a, b, d: r() * 0.35, s: 0.6 + r() * 1.4, ph: r() * 6.28 };
  });
  const st = { p: 0, hover: 0, mx: 0, my: 0, on: false };
  let W = 0, H = 0, dpr = Math.min(devicePixelRatio || 1, 2);
  const fit = () => { const b = cv.getBoundingClientRect(); W = b.width; H = b.height; cv.width = W * dpr; cv.height = H * dpr; };
  fit(); addEventListener('resize', fit);
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  function draw(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = getComputedStyle(cv).color;
    const p = Math.max(st.p, st.hover), size = Math.min(W, H) * 0.92;
    for (const q of P) {
      const k = ease(Math.min(1, Math.max(0, (p * 1.35 - q.d))));
      const scatter = Math.sin(k * Math.PI) * 0.22;
      let x = q.a[0] + (q.b[0] - q.a[0]) * k + Math.cos(q.ph + t * 0.6) * (0.004 + scatter * q.s * 0.3);
      let y = q.a[1] + (q.b[1] - q.a[1]) * k + Math.sin(q.ph * 1.3 + t * 0.5) * (0.004 + scatter * q.s * 0.3);
      // the cluster leans toward the pointer
      x += st.mx * 0.04 * q.s; y += st.my * 0.04 * q.s;
      ctx.fillRect(W / 2 + x * size, H / 2 + y * size, 2, 2);
    }
  }
  if (reduce) { st.p = 1; draw(0); return; }
  ScrollTrigger.create({ trigger: cv, start: 'top bottom', end: 'bottom top', onToggle: (s) => (st.on = s.isActive) });
  gsap.to(st, { p: 1, ease: 'none', scrollTrigger: { trigger: '.buyback', start: 'top 75%', end: 'center 40%', scrub: 0.8 } });
  gsap.ticker.add((t) => { if (st.on) draw(t); });
  const sec = $('.buyback');
  sec.addEventListener('pointermove', (e) => { const b = cv.getBoundingClientRect(); st.mx = Math.max(-1, Math.min(1, (e.clientX - (b.left + b.width / 2)) / b.width)); st.my = Math.max(-1, Math.min(1, (e.clientY - (b.top + b.height / 2)) / b.height)); });
  sec.addEventListener('pointerleave', () => gsap.to(st, { mx: 0, my: 0, duration: 1, ease: 'elastic.out(1,0.4)' }));
  const cta = $('.buyback .magnetic');
  if (cta) { cta.addEventListener('pointerenter', () => gsap.to(st, { hover: 1, duration: 1.2, ease: 'expo.out' })); cta.addEventListener('pointerleave', () => gsap.to(st, { hover: 0, duration: 1.2, ease: 'expo.out' })); }
}

/* ---------- magnetic buttons ---------- */
export function initMagnetic() {
  if (!finePointer || reduce) return;
  $$('.magnetic').forEach((btn) => {
    const label = btn.querySelector('.ml') || btn;
    const qx = gsap.quickTo(btn, 'x', { duration: 0.4, ease: 'power3.out' }), qy = gsap.quickTo(btn, 'y', { duration: 0.4, ease: 'power3.out' });
    const lx = label !== btn ? gsap.quickTo(label, 'x', { duration: 0.4, ease: 'power3.out' }) : null, ly = label !== btn ? gsap.quickTo(label, 'y', { duration: 0.4, ease: 'power3.out' }) : null;
    btn.addEventListener('pointermove', (e) => {
      const b = btn.getBoundingClientRect(); const dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height / 2);
      qx(dx * 0.35); qy(dy * 0.35); lx && lx(dx * 0.18); ly && ly(dy * 0.18);
    });
    btn.addEventListener('pointerleave', () => { gsap.to(btn, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1,0.3)' }); label !== btn && gsap.to(label, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1,0.3)' }); });
  });
}

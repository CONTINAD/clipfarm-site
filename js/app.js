import { createTunnel } from './tunnel.js?v=5';
import { mountClip, paintClip } from './clips.js?v=2';
import { initVelocity, wireClipCards, initMarquee, revealBoard, initMorph, initMagnetic } from './wow.js?v=2';
import { COINS, campaign, earnings, findCoin, fmt, rng } from './data.js?v=1';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = () => innerWidth < 800;
gsap.registerPlugin(ScrollTrigger, SplitText);

/* ---------- reels: digits roll like a slot machine ---------- */
const DIG = '<i>' + '01234567890123456789'.split('').map((d) => `<b>${d}</b>`).join('') + '</i>';
function reel(el, str, stagger = 0.035) {
  if (!el) return;
  str = String(str);
  if (el.__str === str) return;
  const chars = [...str];
  const shape = chars.map((c) => (/\d/.test(c) ? 'd' : c)).join('');
  if (el.__shape !== shape) {
    el.innerHTML = chars.map((c) => (/\d/.test(c) ? `<span class="rd">${DIG}</span>` : `<span class="rs">${c === ' ' ? '&nbsp;' : c}</span>`)).join('');
    el.__shape = shape;
    el.__pos = chars.map(() => 0);
    el.setAttribute('aria-label', str);
    el.offsetHeight; // commit start position before rolling
  }
  const cols = el.children;
  let di = 0;
  const n = chars.length;
  chars.forEach((c, k) => {
    if (!/\d/.test(c)) return;
    const d = +c, cur = el.__pos[k];
    if (cur % 10 === d && el.__str) { di++; return; }
    const target = cur < 10 ? d + 10 : d;
    el.__pos[k] = target;
    const i = cols[k].firstChild;
    i.style.transitionDelay = reduce ? '0s' : `${(n - 1 - k) * stagger}s`;
    i.style.transform = `translateY(${-target * 1.1}em)`;
    di++;
  });
  el.__str = str;
  el.setAttribute('aria-label', str);
}

const roll = (el, str) => {
  if (!el) return;
  el.__shape = null; el.__str = null;
  if (reduce) { reel(el, str); return; }
  let first = true;
  reel(el, str.replace(/\d/g, () => { const d = first ? 1 + Math.floor(Math.random() * 9) : Math.floor(Math.random() * 10); first = false; return d; }), 0);
  const cols = [...el.querySelectorAll('.rd > i')];
  cols.forEach((i) => (i.style.transition = 'none'));
  requestAnimationFrame(() => requestAnimationFrame(() => { cols.forEach((i) => (i.style.transition = '')); reel(el, str); }));
};

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(t.__h); t.__h = setTimeout(() => t.classList.remove('on'), 3600);
}

/* ---------- smooth scroll ---------- */
let lenis = null;
if (!reduce) {
  lenis = new Lenis({ lerp: 0.1 });
  window.__lenis = lenis;
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
const go = (sel) => (lenis ? lenis.scrollTo(sel, { offset: -8, duration: 1.4 }) : $(sel).scrollIntoView());
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => { const h = a.getAttribute('href'); if (h.length > 1 && $(h)) { e.preventDefault(); go(h); } }));
addEventListener('scroll', () => $('#bar').classList.toggle('stuck', scrollY > 40), { passive: true });

/* ---------- the tunnel ---------- */
let tunnel = null;
try {
  const c = $('#tunnel');
  const ok = !!(c.getContext('webgl2') || c.getContext('webgl'));
  if (!ok) throw new Error('no webgl');
  tunnel = createTunnel(c, { reduce });
} catch (e) { document.documentElement.classList.add('no-webgl'); }
window.__fps = () => (tunnel ? tunnel.fps() : 0);
initVelocity(lenis, tunnel);

// HUD counters, bumped every time the reels land
const hud = { paid: 3012.2, views: 1204881 };
reel($('#paidReel'), fmt.usd(hud.paid)); reel($('#viewReel'), fmt.n(hud.views));
function bump() {
  const v = 900 + Math.floor(Math.random() * 6400);
  hud.views += v; hud.paid += v * 0.0021;
  reel($('#paidReel'), fmt.usd(hud.paid)); reel($('#viewReel'), fmt.n(hud.views));
}
if (tunnel) tunnel.state.onLand = bump;
else if (!reduce) setInterval(bump, 4600);

// tags that pop over phones: views count up, then flip to cash
const tagLayer = $('#tags');
const tags = [];
const TAGN = () => (small() ? 2 : 4);
for (let k = 0; k < 4; k++) {
  const el = document.createElement('div'); el.className = 'tag'; el.innerHTML = '<span class="reel"></span>';
  tagLayer.appendChild(el); tags.push({ el, r: el.firstChild, live: false, t0: 0, i: 0, j: 0, v: 0, next: performance.now() + 900 + k * 800 });
}
const copyRect = () => { const r = $('#heroCopy').getBoundingClientRect(); return { l: r.left - 40, r: r.right + 40, t: r.top - 60, b: r.bottom + 30 }; };
const hudRects = () => $$('.hud').map((h) => h.getBoundingClientRect());
function tagLoop(now) {
  requestAnimationFrame(tagLoop);
  if (!tunnel || reduce || !heroVisible) return;
  const cr = copyRect(), hr = hudRects();
  tags.forEach((tg, k) => {
    if (k >= TAGN()) { tg.el.classList.remove('on'); return; }
    if (!tg.live) {
      if (now < tg.next) return;
      for (let tries = 0; tries < 8; tries++) {
        const i = Math.floor(Math.random() * tunnel.RINGS), j = Math.floor(Math.random() * tunnel.PER);
        const z = tunnel.rings[i].z; if (z > -6 || z < -13) continue;
        const p = tunnel.project(i, j);
        const inCopy = p.x > cr.l && p.x < cr.r && p.y > cr.t && p.y < cr.b;
        const inHud = hr.some((h) => p.x > h.left - 90 && p.x < h.right + 90 && p.y > h.top - 30 && p.y < h.bottom + 60);
        const clash = tags.some((o) => o !== tg && o.live && Math.hypot(o.x - p.x, o.y - p.y) < 180);
        if (p.behind || inCopy || inHud || clash || p.x < 70 || p.x > innerWidth - 70 || p.y < 110 || p.y > innerHeight - 40) continue;
        Object.assign(tg, { live: true, t0: now, i, j, v: Math.round(8000 + Math.random() * Math.random() * 240000), stage: 0, x: p.x, y: p.y });
        tg.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -130%)`;
        tg.el.classList.remove('cash');
        roll(tg.r, fmt.n(tg.v) + ' views');
        tg.el.classList.add('on');
        break;
      }
      return;
    }
    const age = (now - tg.t0) / 1000;
    const p = tunnel.project(tg.i, tg.j);
    tg.x = p.x; tg.y = p.y;
    tg.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -130%)`;
    if (tg.stage === 0 && age > 2.0) { tg.stage = 2; tg.el.classList.add('cash'); roll(tg.r, '+' + fmt.usd((tg.v / 1000) * 2.5)); }
    const inCopy = p.x > cr.l && p.x < cr.r && p.y > cr.t && p.y < cr.b;
    if (age > 3.6 || p.behind || inCopy || p.x < 20 || p.x > innerWidth - 20 || p.y < 70) { tg.el.classList.remove('on'); tg.live = false; tg.next = now + 500 + Math.random() * 1400; }
  });
}
requestAnimationFrame(tagLoop);

/* ---------- hero entrance + scroll warp ---------- */
let heroVisible = true, endVisible = false;
const setWorld = () => { if (tunnel) tunnel.setRunning(heroVisible || endVisible); };
ScrollTrigger.create({ trigger: '.hero', start: 'top top', end: 'bottom top', onToggle: (s) => { heroVisible = s.isActive; setWorld(); tagLayer.style.visibility = s.isActive ? 'visible' : 'hidden'; } });
ScrollTrigger.create({ trigger: '.end', start: 'top bottom', end: 'bottom top', onToggle: (s) => { endVisible = s.isActive; setWorld(); } });

document.fonts.ready.then(() => {
  if (reduce) return;
  const split = SplitText.create('#h1 .ln', { type: 'lines', mask: 'lines' });
  const tl = gsap.timeline({ delay: 0.1 });
  if (tunnel) { tunnel.setWarp(0.5); tl.to(tunnel.state, { warp: 0, duration: 2.2, ease: 'power3.out' }, 0); }
  tl.from(split.lines, { yPercent: 110, duration: 1.15, ease: 'power4.out', stagger: 0.1 }, 0.35)
    .from('.hero-sub, #heroPaste, .hero-alt', { y: 18, autoAlpha: 0, duration: 0.8, ease: 'power3.out', stagger: 0.08 }, 0.8)
    .from('.hud', { y: 20, autoAlpha: 0, duration: 0.7, ease: 'power3.out', stagger: 0.1 }, 1.1)
    .from('.bar', { y: -20, autoAlpha: 0, duration: 0.6, ease: 'power3.out' }, 0.9);
  // scroll: the tunnel goes to warp while the hero leaves
  gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.6 } })
    .to('#heroCopy', { yPercent: -18, scale: 0.92, autoAlpha: 0, ease: 'none' }, 0)
    .to('.hero .hud', { autoAlpha: 0, ease: 'none', duration: 0.4 }, 0)
    .to('.hero .hero-halo', { autoAlpha: 0, ease: 'none' }, 0)
    .to(tunnel ? tunnel.state : {}, { warp: 0.9, ease: 'power2.in' }, 0);
  // footer: wordmark settles as the farm comes back
  gsap.fromTo('.end-word', { scale: 1.25, autoAlpha: 0.2 }, { scale: 1, autoAlpha: 1, ease: 'none', scrollTrigger: { trigger: '.end', start: 'top bottom', end: 'top 20%', scrub: 0.6 } });
  ScrollTrigger.create({ trigger: '.end', start: 'top bottom', onEnter: () => tunnel && gsap.to(tunnel.state, { warp: 0, duration: 1.6, ease: 'power3.out', overwrite: true }) });
});

/* ---------- HOW: the edit timeline ---------- */
const POT = 12000, RATE = 2.5;
// clip looks on the timeline; clip_04 is a reupload of clip_01, so it is the same clip
const CT = [0, 1, 6, 0, 1, 6, 0, 1, 6], CS = [3, 12.1, 21.2, 3, 39.4, 48.5, 57.6, 66.7, 75.8];
(function buildTimeline() {
  const ruler = $('#ruler');
  for (let d = 0; d < 14; d++) { if ([4, 28, 55, 80].some((m) => Math.abs(m - (d / 14) * 100) < 4.5)) continue; const s = document.createElement('span'); s.style.left = (d / 14) * 100 + '%'; s.textContent = 'D' + (d + 1); ruler.appendChild(s); }
  const r = rng('timeline');
  const fee = $('#feeLane');
  for (let k = 0; k < 90; k++) { const b = document.createElement('i'); b.className = 'fee'; const x = (k / 90) * 100; b.style.left = x + '%'; b.style.height = 4 + r() * r() * 26 + 'px'; b.dataset.x = x / 100; fee.appendChild(b); }
  const lane = $('#clipLane');
  const strips = [];
  const blocks = [[0.2, 0.09], [0.3, 0.07], [0.375, 0.1], [0.48, 0.06], [0.545, 0.08], [0.63, 0.07], [0.705, 0.09], [0.8, 0.08], [0.885, 0.1]];
  const cols = ['var(--pink)', 'var(--lemon)', 'var(--mint)', 'var(--tomato)', 'var(--lemon)', 'var(--pink)', 'var(--mint)', 'var(--lemon)', 'var(--pink)'];
  blocks.forEach(([x, w], k) => {
    const b = document.createElement('div'); b.className = 'blk' + (k === 3 ? ' bad' : ''); b.dataset.x = x;
    b.style.left = x * 100 + '%'; b.style.width = w * 100 + '%';
    b.innerHTML = `<canvas></canvas><span>${k === 3 ? '<span class="flag">REUPLOAD</span>' : 'clip_' + String(k + 1).padStart(2, '0')}</span>`;
    const g = document.createElement('div'); g.className = 'blk-ghost'; g.style.left = b.style.left; g.style.width = b.style.width; lane.appendChild(g);
    lane.appendChild(b);
    strips.push([b.querySelector('canvas'), k]);
  });
  // filmstrip: frames of the clip painted side by side, once
  const paintStrips = () => strips.forEach(([c, k]) => {
    const r = c.getBoundingClientRect(); if (!r.width) return;
    const dpr = Math.min(devicePixelRatio || 1, 2); c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
    const ctx = c.getContext('2d'), fw = Math.max(8, Math.round(c.height * 0.5625));
    const off = document.createElement('canvas'); off.width = fw; off.height = c.height; const oc = off.getContext('2d');
    for (let x = 0, i = 0; x < c.width; x += fw + dpr, i++) { paintClip(oc, fw, c.height, CT[k], CS[k], i * 0.45, true); ctx.drawImage(off, x, 0); }
  });
  paintStrips(); addEventListener('resize', () => { clearTimeout(paintStrips.t); paintStrips.t = setTimeout(paintStrips, 200); });
  const sf = $('#scFees'); for (let k = 0; k < 28; k++) { const i = document.createElement('i'); i.style.height = 12 + r() * r() * 88 + '%'; i.dataset.x = (k / 28) * 0.24; sf.appendChild(i); }
  const razor = document.createElement('div'); razor.className = 'razor'; razor.style.left = '48%'; lane.appendChild(razor);
  const paid = $('#paidLane');
  [0.8, 0.84, 0.88, 0.92, 0.96].forEach((x) => { const c = document.createElement('div'); c.className = 'coin'; c.style.left = `calc(${x * 100}% - 12px)`; c.textContent = '$'; c.dataset.x = x; paid.appendChild(c); });
  // views curve: flat until clips land, then an S-curve with a bump per clip
  let d = 'M0 58', f = 'M0 60 L0 58';
  const pts = [];
  for (let i = 0; i <= 100; i++) { const x = i / 100; let y = 0; blocks.forEach(([bx], k) => { if (k !== 3 && x > bx) y += (1 - Math.exp(-(x - bx) * 9)) * 6.2; }); pts.push([x * 1000, 58 - y]); }
  d = 'M' + pts.map((p) => p.join(' ')).join(' L'); f = d + ' L1000 60 L0 60 Z';
  $('#viewPath').setAttribute('d', d); $('#viewFill').setAttribute('d', f);
})();
// phone screens are laid out at 290x634 and scaled to whatever size the phone is
const fitScreens = () => { const ph = $('#monPhone'); const H = ph.clientHeight - 20, W = ph.clientWidth - 20; if (H <= 0) return; const k = H / 634; $$('#monPhone .scr').forEach((el) => { el.style.setProperty('--k', k); el.style.width = W / k + 'px'; }); };
fitScreens(); addEventListener('resize', fitScreens);
let monStop = mountClip($('#monClip'), CT[0], CS[0], true), monK = -1;

const viewsAt = (p) => { let v = 0; [[0.2], [0.3], [0.375], [0.545], [0.63], [0.705], [0.8], [0.885]].forEach(([bx]) => { if (p > bx) v += (1 - Math.exp(-(p - bx) * 9)) * 236000; }); return v; };
let lastStep = -1, lastRead = 0, lastScr = -1;
function setHow(p) {
  const tl = $('#timeline');
  const lane = $('#feeLane').getBoundingClientRect(), tlr = tl.getBoundingClientRect();
  $('#playhead').style.transform = `translateX(${(lane.left - tlr.left - parseFloat(getComputedStyle($('#playhead')).left)) + p * lane.width}px)`;
  const day = p * 14, hh = Math.floor((day % 1) * 24), mm = Math.floor((((day % 1) * 24) % 1) * 60);
  $('#howTc').textContent = `DAY ${String(Math.min(14, Math.floor(day) + 1)).padStart(2, '0')} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  const step = small() ? -2 : p < 0.25 ? 0 : p < 0.5 ? 1 : p < 0.75 ? 2 : 3;
  if (step !== lastStep) { $$('#steps .step').forEach((s, k) => s.classList.toggle('on', step === -2 || k === step)); lastStep = step; }
  const scr = p < 0.25 ? 0 : p < 0.5 ? 1 : p < 0.75 ? 2 : 3;
  if (scr !== lastScr) {
    $$('#monPhone .scr').forEach((el, k) => el.classList.toggle('on', k === scr));
    lastScr = scr;
  }
  $$('#vrList li').forEach((li, k) => {
    const A = 0.52 + k * 0.02, B = 0.63 + k * 0.02;
    let ok = false, no = false;
    if (p < 0.62) { if (k < 2) ok = p >= A; else if (k === 2) no = p >= A; }
    else ok = p >= B;
    li.classList.toggle('ok', ok); li.classList.toggle('no', no);
  });
  const vh = $('#vrList .vr-hash span'); const vt = p < 0.62 && p >= 0.56 ? 'Reupload of an earlier clip' : 'Not a reupload'; if (vh.textContent !== vt) vh.textContent = vt;
  $('#vrClip').textContent = p < 0.62 ? 'clip_04' : 'clip_05';
  $$('#pdStack .pd-n').forEach((n) => n.classList.toggle('on', p >= +n.dataset.at));
  $('#clProg').style.transform = `scaleX(${((p - 0.25) / 0.0625) % 1})`;
  $$('#feeLane .fee').forEach((b) => b.classList.toggle('on', +b.dataset.x <= p));
  $$('#scFees i').forEach((b) => b.classList.toggle('on', +b.dataset.x <= p));
  $$('#clipLane .blk').forEach((b) => {
    const x = +b.dataset.x; const k = Math.min(1, Math.max(0, (p - x + 0.02) / 0.03));
    let y = (1 - k) * -24, o = k;
    if (b.classList.contains('bad')) { const cut = Math.min(1, Math.max(0, (p - 0.6) / 0.06)); y += cut * 40; o *= 1 - cut; }
    b.style.transform = `translateY(${y}px)`; b.style.opacity = o;
  });
  // program monitor shows the clip under the playhead
  let under = -1;
  $$('#clipLane .blk').forEach((b, k) => { const x = +b.dataset.x, w = parseFloat(b.style.width) / 100; if (p >= x && p <= x + w && !(b.classList.contains('bad') && p > 0.62)) under = k; });
  if (p >= 0.5 && p < 0.75) under = p < 0.62 ? 3 : 4;
  if (under < 0) under = 0;
  if (under !== monK) { monK = under; monStop(); monStop = mountClip($('#monClip'), CT[under], CS[under], true); }
  const rz = $('.razor'); rz.style.opacity = p > 0.57 && p < 0.62 ? 1 : 0;
  $('#viewSvg').style.clipPath = `inset(0 ${(1 - p) * 100}% 0 0)`;
  $$('#paidLane .coin').forEach((c) => { const k = Math.min(1, Math.max(0, (p - +c.dataset.x) / 0.02)); c.style.transform = `scale(${k})`; });
  const scan = $('#monScan'); const sv = p > 0.5 && p < 0.75; scan.style.opacity = sv ? 1 : 0; if (sv) scan.style.transform = `translateY(${(((p - 0.5) / 0.0625) % 1) * 620}px)`;
  const st = $('#monStamp'); const badPh = p < 0.62; st.classList.toggle('bad', badPh); st.textContent = badPh ? 'Reupload' : 'Verified'; const sk = badPh ? Math.min(1, Math.max(0, (p - 0.57) / 0.03)) : Math.min(1, Math.max(0, (p - 0.72) / 0.025)); st.style.opacity = sk; st.style.transform = `translate(-50%,-50%) rotate(-8deg) scale(${1.6 - sk * 0.6})`;
  const now = performance.now();
  if (now - lastRead > 140 || p === 0 || p === 1) {
    lastRead = now;
    const v = viewsAt(p) * (p > 0.5 ? 1 : 0.0) + viewsAt(Math.min(p, 0.5)) * (p > 0.5 ? 0 : 1);
    const verified = p < 0.5 ? 0 : v * Math.min(1, (p - 0.5) / 0.25 + 0.2);
    const paidOut = p < 0.75 ? 0 : (verified / 1000) * RATE * Math.min(1, (p - 0.75) / 0.2);
    reel($('#mViews'), fmt.n(verified));
    reel($('#mPaid'), fmt.usd(paidOut));
    reel($('#mPot'), fmt.usd(POT - paidOut, 0));
    reel($('#scPot'), fmt.usd(POT - paidOut, 0));
    $('#scBar').style.transform = `scaleX(${(POT - paidOut) / POT})`;
    reel($('#scClippers'), String(Math.round(Math.min(1, p / 0.24) * 214)));
    const cv = Math.max(0, Math.min(1, (p - 0.26) / 0.22)) * 48212;
    reel($('#clViews'), fmt.n(cv)); reel($('#clLikes'), fmt.n(cv * 0.071));
  }
}
setHow(0);
ScrollTrigger.matchMedia({
  '(min-width: 800px)': () => {
    if (reduce) { setHow(1); return; }
    const st = ScrollTrigger.create({ trigger: '.how', start: 'top top', end: '+=320%', pin: '.how-pin', scrub: 0.6, onUpdate: (s) => setHow(s.progress) });
    return () => st.kill();
  },
  '(max-width: 799px)': () => {
    if (reduce) { setHow(1); return; }
    const st = ScrollTrigger.create({ trigger: '#stage', start: 'top 15%', endTrigger: '#timeline', end: 'bottom 55%', scrub: 0.6, onUpdate: (s) => setHow(s.progress) });
    return () => st.kill();
  },
});
addEventListener('resize', () => setHow(lastP()));
const lastP = () => { const t = ScrollTrigger.getAll().find((s) => s.vars.onUpdate && s.trigger && (s.trigger.classList?.contains('how') || s.trigger.id === 'timeline')); return t ? t.progress : 0; };

ScrollTrigger.create({ trigger: '.how', start: 'top 40px', end: 'bottom 40px', toggleClass: { targets: '#bar', className: 'dark' } });

/* ---------- CAMPAIGN: paste a coin ---------- */
const chips = $('#coinChips');
COINS.forEach((c) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.style.setProperty('--c', c.hue); b.innerHTML = `<i></i>$${c.ticker}`; b.onclick = () => showCampaign(c); chips.appendChild(b); });
chips.insertAdjacentHTML('beforeend', '<span class="chip-note">Made-up coins</span>');
let countdown = null;
function showCampaign(coin, scroll) {
  const d = campaign(coin);
  $$('#coinChips .chip').forEach((b) => b.setAttribute('aria-pressed', b.textContent === '$' + coin.ticker));
  $('#campInput').value = '$' + coin.ticker;
  const end = Date.now() + coin.ends * 864e5;
  $('#camp').innerHTML = `
    <div class="panel">
      <div class="coinhead"><div class="cav" style="--c:${coin.hue}">${coin.ticker[0]}</div><div><h3>$${coin.ticker}</h3><p>${coin.name} · ${coin.mint}</p></div></div>
      <span class="live" id="cd">Live · ends in …</span>
      <div class="potbig"><span class="k">Left in the pot</span><span class="reel" id="potReel">$0</span>
        <div class="potbar"><i id="potBar" style="transform:scaleX(${coin.left / coin.pot})"></i></div>
        <span class="k" style="margin-top:8px">${fmt.usd(coin.spent ?? coin.pot - coin.left, 0)} paid of ${fmt.usd(coin.pot, 0)}</span></div>
      <div class="kv">
        <div><span class="k">Rate</span><b>${fmt.usd(coin.rate)} / 1K</b></div>
        <div><span class="k">Views paid</span><b class="reel" id="vpReel">0</b></div>
        <div><span class="k">Clippers</span><b>${coin.clippers}</b></div>
        <div><span class="k">Fee share to pot</span><b>${40 + (coin.ticker.length * 7) % 50}%</b></div>
      </div>
      <div class="rules">
        <h4>Campaign rules</h4>
        <ul><li>Say or show $${coin.ticker} in the clip</li><li>Paid-partnership label on</li><li>Pays from 1,000 views, capped at 25% of the pot per clip</li><li>No price predictions</li></ul>
        <div class="potaddr"><span class="k" style="display:inline">Pot wallet</span><b>${coin.ticker.slice(0, 3)}pot…${(coin.pot % 9973).toString(36)}q</b></div>
      </div>
    </div>
    <div class="camp-right">
      <div><h4>Top clips</h4><div class="clipwall">${d.clips.map((c, i) => `
        <div class="cc"><div class="ph"><canvas></canvas><span class="rank">${i + 1}</span><div class="ov"><b>${fmt.k(c.views)}</b><span>${c.platform} · ${fmt.usd(c.earned)}</span></div></div><div class="by">@${c.by}</div></div>`).join('')}</div></div>
      <div class="panel boardwrap"><h4>Top clippers</h4>
        <table class="board"><thead><tr><th>#</th><th>Clipper</th><th class="num">Clips</th><th class="num">Views</th><th class="num">Earned</th></tr></thead>
        <tbody>${d.clippers.slice(0, 6).map((c, i) => `<tr><td>${i + 1}</td><td class="hd">@${c.handle}</td><td class="num">${c.clips}</td><td class="num">${fmt.k(c.views)}</td><td class="num">${fmt.usd(c.earned)}</td></tr>`).join('')}</tbody></table>
      </div>
    </div>`;
  $$('#camp .cc canvas').forEach((cv, i) => mountClip(cv, d.clips[i].type, d.clips[i].seed));
  wireClipCards($('#camp'), d.clips, coin);
  if (scroll !== 'init') revealBoard($('#camp'));
  roll($('#potReel'), fmt.usd(coin.left, 0)); roll($('#vpReel'), fmt.k(d.views));
  clearInterval(countdown);
  const tick = () => { const s = Math.max(0, (end - Date.now()) / 1000); const dd = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), ss = Math.floor(s % 60); const el = $('#cd'); if (el) el.textContent = `Live · ends in ${dd}d ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`; };
  tick(); countdown = setInterval(tick, 1000);
  if (!reduce) {
    gsap.from('#camp .panel', { y: 24, autoAlpha: 0, duration: 0.6, ease: 'power3.out', stagger: 0.08 });
    gsap.from('#camp .cc', { y: 40, rotate: (i) => (i % 2 ? 3 : -3), autoAlpha: 0, duration: 0.7, ease: 'back.out(1.6)', stagger: 0.05, delay: 0.1 });
    gsap.from('#potBar', { scaleX: 1, duration: 1.4, ease: 'power3.inOut', delay: 0.2 });
  }
  if (scroll === true) go('#campaign');
}
function onPaste(input, e) {
  e.preventDefault();
  const q = input.value.trim();
  if (!q) { toast('Paste a coin address or a $TICKER first.'); input.focus(); return; }
  if (!/^\$?[A-Za-z0-9]{2,44}$/.test(q)) { toast("That doesn't look like a ticker or a Solana address."); return; }
  showCampaign(findCoin(q), input.id === 'heroInput');
}
$('#heroPaste').addEventListener('submit', (e) => onPaste($('#heroInput'), e));
$('#campPaste').addEventListener('submit', (e) => onPaste($('#campInput'), e));
showCampaign(COINS[0], 'init');
ScrollTrigger.create({ trigger: '#camp', start: 'top 75%', once: true, onEnter: () => revealBoard($('#camp')) });

/* ---------- SUBMIT: fake verification ---------- */
const sel = $('#subCoin');
COINS.forEach((c) => sel.insertAdjacentHTML('beforeend', `<option value="${c.ticker}">$${c.ticker} · ${fmt.usd(c.rate)} per 1K</option>`));
let subStop = mountClip($('#subClip'), 2, 12.5);
let running = false;
$('#subForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (running) return;
  const link = $('#subLink').value.trim();
  const note = $('#subNote');
  const m = link.match(/tiktok\.com\/@([\w.]+)\/video\/(\d+)/i) ? ['TikTok', link.match(/tiktok\.com\/@([\w.]+)/i)[1]]
    : /(youtube\.com\/shorts\/|youtu\.be\/)[\w-]{6,}/i.test(link) ? ['YouTube Shorts', null]
    : /instagram\.com\/(reel|reels|p)\/[\w-]{5,}/i.test(link) ? ['Instagram Reels', null] : null;
  if (!m) { note.textContent = "That isn't a TikTok, YouTube Short or Instagram Reel link. Example: tiktok.com/@you/video/7301234567890"; note.classList.add('err'); $('#subLink').focus(); return; }
  note.textContent = 'Preview: the check below is simulated. Nothing is fetched or paid.'; note.classList.remove('err');
  running = true;
  const coin = COINS.find((c) => c.ticker === sel.value);
  const views = Math.max(0, parseInt($('#subViews').value.replace(/\D/g, ''), 10) || 0);
  const r = rng(link);
  subStop(); subStop = mountClip($('#subClip'), Math.floor(r() * 7), r() * 100);
  $('#subPlat').textContent = m[0] + (m[1] ? ' · @' + m[1] : '');
  $('#est').hidden = true;
  const items = $$('#checks li'); items.forEach((li) => li.className = '');
  const scan = $('#subScan');
  const sweep = reduce ? null : gsap.fromTo(scan, { y: 0, opacity: 1 }, { y: () => $('.v-phone').clientHeight - 20, duration: 0.9, ease: 'sine.inOut', repeat: -1, yoyo: true });
  const dup = /repost|dup|reup/i.test(link);
  const wait = (ms) => new Promise((res) => setTimeout(res, reduce ? 60 : ms));
  let failed = false;
  for (const li of items) {
    li.classList.add('run');
    await wait(520 + r() * 420);
    li.classList.remove('run');
    if (dup && li.dataset.k === 'hash') { li.classList.add('no'); li.lastChild.textContent = ' Matches a clip posted 3 days earlier. Held.'; failed = true; break; }
    li.classList.add('ok');
  }
  sweep && sweep.kill(); gsap.set(scan, { opacity: 0 });
  const est = $('#est'); est.hidden = false;
  if (failed) {
    $('#estReel').style.color = 'var(--rec)'; roll($('#estReel'), '$0.00');
    $('#estSub').textContent = 'Reuploads pay only the first poster. You can appeal with the original project file.';
  } else {
    $('#estReel').style.color = '';
    const amt = (views / 1000) * coin.rate;
    roll($('#estReel'), fmt.usd(amt));
    $('#estSub').textContent = `${fmt.n(views)} views × ${fmt.usd(coin.rate)} per 1K on $${coin.ticker}. Paid daily as views verify, up to the pot.`;
  }
  if (!reduce) gsap.from(est, { y: 16, autoAlpha: 0, duration: 0.5, ease: 'power3.out' });
  items.forEach((li) => { if (li.dataset.k === 'hash' && !dup) li.lastChild.textContent = 'Not a reupload of another clip'; });
  running = false;
});
$('#subLink').value = 'https://www.tiktok.com/@lateclips/video/7301234567890123456';

/* ---------- EARNINGS ---------- */
function showEarnings(h) {
  h = h.trim().replace(/^@+/, '');
  if (!/^[\w.]{2,30}$/.test(h)) { toast('Handles are letters, numbers, dots and underscores.'); return; }
  const e = earnings(h);
  const max = Math.max(...e.days);
  $('#earnCard').innerHTML = `
    <div class="panel e-tot">
      <span class="k">@${h} · paid in the last 14 days</span>
      <span class="reel" id="eReel">$0.00</span>
      <div class="e-row"><div><span class="k">Waiting on verification</span><b>${fmt.usd(e.pending)}</b></div><div><span class="k">Views counted</span><b>${fmt.k(e.views)}</b></div><div><span class="k">Next payout</span><b>Daily, 00:00 UTC</b></div></div>
      <div class="bars" aria-label="Daily earnings, last 14 days">${e.days.map((d) => `<i style="height:${Math.max(2, (d / max) * 100)}%" title="${fmt.usd(d)}"></i>`).join('')}</div>
      <div class="bars-x"><span>14 days ago</span><span>Today</span></div>
    </div>
    <div class="e-clips">${e.clips.map((c) => `<div class="ec"><canvas></canvas><div><b>$${c.coin} · ${c.platform}</b><span>${fmt.k(c.views)} views</span><br><span class="st ${c.status === 'Paid' ? 'paid' : c.status.startsWith('Held') ? 'held' : ''}">${c.status}</span></div><div class="amt">${fmt.usd(c.earned)}</div></div>`).join('')}</div>`;
  $$('#earnCard .ec canvas').forEach((cv, i) => mountClip(cv, e.clips[i].type, e.clips[i].seed));
  roll($('#eReel'), fmt.usd(e.paid));
  if (!reduce) { gsap.from('#earnCard .bars i', { scaleY: 0, duration: 0.8, ease: 'power3.out', stagger: 0.03 }); gsap.from('#earnCard .ec', { x: 24, autoAlpha: 0, duration: 0.5, stagger: 0.06, ease: 'power3.out' }); }
}
$('#earnForm').addEventListener('submit', (e) => { e.preventDefault(); showEarnings($('#earnInput').value); });
showEarnings('lateclips');

/* ---------- LAUNCH ---------- */
function calc() {
  const split = +$('#lSplit').value, seed = +$('#lSeed').value, rate = +$('#lRate').value, days = +$('#lDays').value;
  $('#oSplit').textContent = split + '%'; $('#oSeed').textContent = fmt.usd(seed, 0); $('#oRate').textContent = fmt.usd(rate); $('#oDays').textContent = days + ' days';
  const views = (seed / rate) * 1000;
  reel($('#lViews'), fmt.k(views), 0.02);
  $('#lClips').textContent = fmt.n(views / 40000);
  $('#lFlow').textContent = '+' + fmt.k((1000 / rate) * 1000) + ' views';
  $('#lBuy').textContent = fmt.usd(seed * 0.05, 0);
  $('#lSplitRow') && ($('#lSplitRow').textContent = `${split}% / ${100 - split}%`);
}
$('#lFlow').previousElementSibling.textContent = 'Every $1,000 of fees adds';
$('.lrows').insertAdjacentHTML('beforeend', '<div><span class="k">Creator fees: pot / you</span><span id="lSplitRow"></span></div>');
$('.lunit').textContent = 'verified views from the starting pot';
$$('#lform input[type=range]').forEach((i) => i.addEventListener('input', calc));
calc();
$('#lform').addEventListener('submit', (e) => { e.preventDefault(); toast('Preview: campaigns can’t launch yet. Nothing was sent or signed.'); });

/* ---------- BUYBACK ---------- */
const bb = { v: 0 };
ScrollTrigger.create({ trigger: '.buyback', start: 'top 80%', once: true, onEnter: () => {
  reel($('#bbReel'), fmt.usd(18420, 0));
  if (!reduce) setInterval(() => { bb.v += 3 + Math.floor(Math.random() * 20); reel($('#bbReel'), fmt.usd(18420 + bb.v, 0)); }, 2600);
} });
reel($('#bbReel'), '$00,000');

document.fonts.ready.then(() => { initMarquee(); initMorph(); });
initMagnetic();

/* ---------- sections settle in as they arrive (one move each, scrubbed) ---------- */
if (!reduce) {
  $$('.sec .h-sec, .buyback .h-sec').forEach((h) => {
    const s = SplitText.create(h, { type: 'lines', mask: 'lines' });
    gsap.from(s.lines, { yPercent: 105, duration: 1, ease: 'power4.out', stagger: 0.08, scrollTrigger: { trigger: h, start: 'top 85%', once: true } });
  });
}

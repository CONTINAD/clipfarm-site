// Canvas2D twins of the tunnel's made-up clips, for cards in the page. No people, no real footage.
const C = { pink: '#FF7AB8', tomato: '#FF5A36', lemon: '#F4D84A', cobalt: '#2E46F0', mint: '#6FE3C1', ink: '#141519', cream: '#F6F1E6' };
const h1 = (n) => { const x = Math.sin(n) * 43758.5453; return x - Math.floor(x); };
export const TYPES = 7;

export function paintClip(ctx, w, h, type, seed, time, bare = false) {
  const t = time * (0.7 + h1(seed * 3.1) * 0.6) + seed * 17;
  const X = (u) => u * w, Y = (v) => (1 - v) * h; // v up
  ctx.save();
  switch (type % TYPES) {
    case 0: { // sunset
      const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, C.pink); g.addColorStop(0.58, C.tomato);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      const cy = 0.56 + 0.02 * Math.sin(t), r = 0.2 * w / 0.82;
      ctx.save(); ctx.beginPath(); ctx.arc(X(0.5), Y(cy), r, 0, 7); ctx.clip();
      ctx.fillStyle = C.lemon; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = C.tomato;
      for (let v = 0.42; v < cy; v += 1 / 26) { const ph = ((t * 0.4) % 1) / 26; ctx.fillRect(0, Y(v + ph + 0.62 / 26), w, h * 0.38 / 26); }
      ctx.restore();
      const s = ctx.createLinearGradient(0, Y(0.42), 0, h); s.addColorStop(0, C.cobalt); s.addColorStop(1, C.ink);
      ctx.fillStyle = s; ctx.fillRect(0, Y(0.42), w, h * 0.42);
      ctx.fillStyle = C.lemon;
      for (let i = 0; i < 9; i++) { const v = 0.4 - i * 0.042; const ww = (0.06 + i * 0.03) * w * (0.7 + 0.3 * Math.sin(t * 2 + i)); ctx.globalAlpha = 0.85 - i * 0.06; ctx.fillRect(X(0.5) - ww / 2, Y(v), ww, 2); }
      break;
    }
    case 1: { // candles
      ctx.fillStyle = C.ink; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 1; i < 10; i++) ctx.fillRect(0, h * i / 10, w, 1);
      const x0 = t * 0.6, cw = w / 9;
      for (let k = -1; k < 11; k++) {
        const cell = Math.floor(x0) + k, px = (k - (x0 % 1)) * cw;
        const p = (c) => 0.5 + 0.18 * Math.sin(c * 0.45 + seed) + 0.08 * Math.sin(c * 1.7);
        const a = p(cell), b = p(cell + 1), lo = Math.min(a, b), hi = Math.max(a, b) + 0.01;
        ctx.fillStyle = b > a ? C.mint : C.tomato;
        ctx.fillRect(px + cw * 0.47, Y(hi + 0.04), cw * 0.06, (hi - lo + 0.08) * h);
        ctx.fillRect(px + cw * 0.22, Y(hi), cw * 0.56, (hi - lo) * h);
      }
      break;
    }
    case 2: { // bouncing ball
      ctx.fillStyle = C.lemon; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = C.pink; ctx.fillRect(0, Y(0.22), w, h * 0.22);
      const b = Math.abs(Math.sin(t * 1.8)), cx = 0.5 + 0.22 * Math.sin(t * 0.7), cy = 0.3 + 0.42 * b;
      const sq = b < 0.25 ? 1.35 - (0.43 * b / 0.25) : 0.92, r = 0.13 * w / 0.82;
      ctx.fillStyle = 'rgba(20,21,25,.3)'; ctx.beginPath(); ctx.ellipse(X(cx), Y(0.2), r * (1.2 - b * 0.6), r * 0.22, 0, 0, 7); ctx.fill();
      ctx.fillStyle = C.cobalt; ctx.beginPath(); ctx.ellipse(X(cx), Y(cy), r * sq, r / sq, 0, 0, 7); ctx.fill();
      break;
    }
    case 3: { // coin
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, h * 0.7); g.addColorStop(0, C.cobalt); g.addColorStop(1, C.ink);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      const ww = Math.max(Math.abs(Math.cos(t * 1.4)), 0.06), r = 0.24 * w / 0.82;
      const gg = ctx.createLinearGradient(X(0.5) - r * ww, 0, X(0.5) + r * ww, 0); gg.addColorStop(0, C.lemon); gg.addColorStop(1, '#DB991F');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(X(0.5), Y(0.55), r * ww, r, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(246,241,230,.55)'; ctx.lineWidth = Math.max(1, w * 0.012);
      ctx.beginPath(); ctx.ellipse(X(0.5), Y(0.55), r * 0.7 * ww, r * 0.7, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = C.cream;
      for (let i = 0; i < 14; i++) if (h1(i * 13 + Math.floor(t * 3)) > 0.6) ctx.fillRect(h1(i * 7.7) * w, h1(i * 3.3) * h, 2, 2);
      break;
    }
    case 4: { // kinetic blocks
      ctx.fillStyle = C.tomato; ctx.fillRect(0, 0, w, h);
      for (let row = 0; row < 9; row++) {
        const dir = row % 2 ? -1 : 1, len = 0.35 + 0.4 * h1(row * 3.7);
        const off = (((dir * t * 0.18 + h1(row)) % 1) + 1) % 1;
        ctx.fillStyle = row % 3 === 0 ? C.ink : C.cream;
        const y = Y((row + 0.82) / 9), hh = h * 0.64 / 9;
        for (let k = -1; k < 2; k++) { const x = (k / 1.3 - off / 1.3) * w; ctx.fillRect(x, y, len / 1.3 * w, hh); }
      }
      break;
    }
    case 5: { // rings
      ctx.fillStyle = C.ink; ctx.fillRect(0, 0, w, h);
      const ph = (t * 0.5) % 1, unit = w / 0.82 / 5;
      for (let k = 12; k >= 0; k--) {
        const r0 = (k + ph) * unit; if (r0 <= unit * 0.1) continue;
        ctx.strokeStyle = C.mint; ctx.lineWidth = unit * 0.16; ctx.beginPath(); ctx.arc(w / 2, h / 2, r0 - unit * 0.08, 0, 7); ctx.stroke();
        ctx.strokeStyle = C.cream; ctx.lineWidth = unit * 0.05; ctx.beginPath(); ctx.arc(w / 2, h / 2, r0 - unit * 0.03, 0, 7); ctx.stroke();
      }
      break;
    }
    default: { // equaliser
      ctx.fillStyle = C.pink; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = C.ink;
      for (let i = 0; i < 14; i++) { const hg = 0.15 + 0.5 * Math.abs(Math.sin(t * (1 + h1(i) * 2) + i)); ctx.fillRect((i + 0.2) / 14 * w, Y(0.55 + hg / 2), 0.6 / 14 * w, hg * h); }
    }
  }
  ctx.globalAlpha = 1;
  if (bare) { ctx.restore(); return; }
  // chrome
  ctx.fillStyle = 'rgba(246,241,230,.85)';
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(X(0.88), Y(0.42 + i * 0.09), w * 0.037, 0, 7); ctx.fill(); }
  const rr = (x, y, ww, hh) => { ctx.beginPath(); ctx.roundRect(x, y, ww, hh, hh / 2); ctx.fill(); };
  rr(X(0.08), Y(0.15), w * 0.53, h * 0.022); rr(X(0.08), Y(0.11), w * 0.34, h * 0.019);
  const prog = ((t * 0.07 + h1(seed)) % 1);
  ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(X(0.06), Y(0.04), w * 0.88, 2);
  ctx.fillStyle = '#fff'; ctx.fillRect(X(0.06), Y(0.04), w * 0.88 * prog, 2);
  ctx.restore();
}

// Real clips: 18 free-licence Mixkit loops cut to 9:16 (see CREDITS.md). mountClip keeps its old
// signature (canvas, type, seed) so every caller switches over; the canvas stays as an anchor and hides.
export const CLIPS = 18;
export const clipSrc = (i) => `assets/clips/c${String(i).padStart(2, '0')}`;
// the 16 strongest clips (c15 bokeh and c16 dark hand are only used in the tunnel atlas or not at all)
export const GOOD = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 17];
export const clipFor = (type, seed) => GOOD[Math.floor(h1(type * 7.31 + seed * 1.17) * GOOD.length)];
// n distinct clips for one list (stride 7 is coprime with 16, so no repeats)
export const pickClips = (key, n) => { const s = [...String(key)].reduce((a, c) => a + c.charCodeAt(0), 0); return Array.from({ length: n }, (_, i) => GOOD[(s + i * 7) % GOOD.length]); };
// captions written for what each clip actually shows; $T becomes the coin's ticker
const CAP = {
  0: 'pov: you held $T through the dip', 1: 'my clipping payout counting itself', 2: 'cat watching me ape $T at 3am',
  3: 'him when the pot pays out daily', 4: 'running to post another $T clip', 5: 'bought the pizza with $T clip money',
  6: 'this is why you clip instead of trade', 7: 'refreshing my views every 5 minutes', 8: 'on my way to 1M views',
  9: 'everyone here knows about $T now', 10: 'cooking up clip #47 for $T', 11: 'every 1K views pays. that is it',
  12: 'all of them owe $T a view', 13: 'the dev watching the pot drain', 14: 'creator fees raining on clippers',
  17: 'late night edits for the farm',
};
export const caption = (i, ticker) => (CAP[i] || CAP[0]).replace('$T', '$' + ticker);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => {
  const v = e.target; v.__vis = e.isIntersecting;
  if (reduce) return;
  if (e.isIntersecting) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause();
}), { rootMargin: '120px' }) : null;

export function mountClip(canvas, type, seed, bare = false, idx) {
  const i = idx ?? clipFor(type, seed);
  let v = canvas.__v;
  if (!v) {
    v = document.createElement('video');
    v.className = 'vclip'; v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
    canvas.after(v); canvas.hidden = true; canvas.__v = v;
    io ? io.observe(v) : (v.src = v.dataset.src);
  }
  canvas.__clip = { split: 0, rate: 1, video: v };
  if (v.dataset.i !== String(i)) {
    v.dataset.i = i; v.poster = clipSrc(i) + '.jpg'; v.dataset.src = clipSrc(i) + '.mp4';
    if (v.src || v.__vis) { v.src = v.dataset.src; if (!reduce && v.__vis !== false) v.play().catch(() => {}); }
  }
  return () => { v.pause(); };
}

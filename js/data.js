// Simulated data. Every coin, handle and number here is made up (Preview).
export function rng(seed) {
  let s = typeof seed === 'string' ? [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 2166136261) : seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const COINS = [
  { ticker: 'TATER', logo: 'tater', name: 'Tater', mint: 'TaTr7q…pump', hue: '#F4D84A', pot: 12000, left: 4820, rate: 2.5, ends: 3.6, clippers: 214 },
  { ticker: 'HONK', logo: 'honk', name: 'Honk', mint: 'HoNk9x…pump', hue: '#FF7AB8', pot: 8000, left: 5310, rate: 1.8, ends: 6.2, clippers: 131 },
  { ticker: 'GRUG', logo: 'grug', name: 'Grug Cave', mint: 'GrUg2m…pump', hue: '#6FE3C1', pot: 20000, left: 2140, rate: 3.0, ends: 1.4, clippers: 402 },
  { ticker: 'MOTH', logo: 'moth', name: 'Moth Lamp', mint: 'MoTh5k…pump', hue: '#2E46F0', pot: 5000, left: 4100, rate: 1.2, ends: 9.1, clippers: 58 },
  { ticker: 'WOBBLE', logo: 'wobble', name: 'Wobble', mint: 'WoBb1e…pump', hue: '#FF5A36', pot: 15000, left: 9870, rate: 2.0, ends: 4.8, clippers: 188 },
];

const A = ['late', 'quiet', 'big', 'tiny', 'mid', 'sleepy', 'loud', 'night', 'turbo', 'soft', 'feral', 'lucky', 'grim', 'salty', 'odd'];
const B = ['clips', 'cuts', 'reels', 'edits', 'frames', 'goblin', 'farmer', 'otter', 'reeler', 'splice', 'jumpcut', 'crop', 'loop', 'shorts', 'pixel'];
// art: Flow-made mascots (coins) and meme avatars (handles). No letters-in-circles anywhere.
const hashS = (s) => [...String(s).toLowerCase()].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
export const AVATARS = 16;
export const avatar = (handle) => `assets/flow/av${String(hashS(handle) % AVATARS).padStart(2, '0')}.webp`;
export const coinLogo = (c) => c.logo ? `assets/flow/${c.logo}.webp` : avatar('coin:' + c.ticker);

export const PLATFORMS = ['TikTok', 'Shorts', 'Reels'];

export function handles(seed, n) {
  const r = rng(seed); const out = new Set();
  while (out.size < n) out.add(`${A[Math.floor(r() * A.length)]}${B[Math.floor(r() * B.length)]}${r() > 0.6 ? Math.floor(r() * 99) : ''}`);
  return [...out];
}

export function campaign(coin) {
  const r = rng(coin.ticker);
  const spent = coin.pot - coin.left;
  const views = Math.round((spent / coin.rate) * 1000);
  const hs = handles(coin.ticker, 10);
  let pool = views;
  const clippers = hs.map((h, i) => {
    const share = i === 9 ? 0.03 : (0.24 - i * 0.022) * (0.85 + r() * 0.3);
    const v = Math.round(views * share * 0.62);
    pool -= v;
    return { handle: h, clips: 2 + Math.floor(r() * 18), views: v, earned: (v / 1000) * coin.rate };
  }).sort((a, b) => b.views - a.views);
  const clips = Array.from({ length: 6 }, (_, i) => {
    const v = Math.round(clippers[i % clippers.length].views * (0.35 + r() * 0.4));
    return { by: clippers[(i * 3) % 10].handle, platform: PLATFORMS[Math.floor(r() * 3)], views: v, earned: (v / 1000) * coin.rate, type: Math.floor(r() * 7), seed: r() * 100, age: 1 + Math.floor(r() * 70) };
  }).sort((a, b) => b.views - a.views);
  return { coin, views, spent, clippers, clips };
}

export function earnings(handle) {
  const r = rng(handle.toLowerCase());
  const days = Array.from({ length: 14 }, (_, i) => Math.round((r() * r() * 60 + (i > 8 ? r() * 30 : 0)) * 100) / 100);
  const coins = COINS.slice().sort(() => r() - 0.5).slice(0, 3);
  const st = ['Paid', 'Paid', 'Paid', 'Verifying', 'Verifying', 'Held: reupload match'];
  const clips = Array.from({ length: 5 }, (_, i) => {
    const c = coins[i % 3]; const v = Math.round(4000 + r() * r() * 260000);
    return { coin: c.ticker, platform: PLATFORMS[Math.floor(r() * 3)], views: v, earned: (v / 1000) * c.rate, status: st[Math.floor(r() * st.length)], type: Math.floor(r() * 7), seed: r() * 100 };
  });
  const paid = days.reduce((a, b) => a + b, 0);
  const pending = clips.filter((c) => c.status === 'Verifying').reduce((a, c) => a + c.earned, 0);
  return { days, clips, paid, pending, views: clips.reduce((a, c) => a + c.views, 0) };
}

export const fmt = {
  usd: (n, d = 2) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }),
  n: (n) => Math.round(n).toLocaleString('en-US'),
  k: (n) => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace(/\.0+$/, '') + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, '') + 'K' : String(n),
};

export function findCoin(q) {
  const s = q.trim().replace(/^\$/, '').toUpperCase();
  if (!s) return null;
  const hit = COINS.find((c) => c.ticker === s || c.mint.toUpperCase().startsWith(s.slice(0, 4)));
  if (hit) return hit;
  // any other ticker or address: a made-up campaign built from the text
  const r = rng(s);
  const isAddr = s.length > 20;
  const ticker = isAddr ? s.slice(0, 5) : s.slice(0, 10);
  const pot = [3000, 5000, 8000, 10000, 15000][Math.floor(r() * 5)];
  return { ticker, name: ticker.charAt(0) + ticker.slice(1).toLowerCase(), mint: isAddr ? q.trim().slice(0, 6) + '…' + q.trim().slice(-4) : ticker.slice(0, 4) + 'x…pump', hue: ['#F4D84A', '#FF7AB8', '#6FE3C1', '#2E46F0', '#FF5A36'][Math.floor(r() * 5)], pot, left: Math.round(pot * (0.2 + r() * 0.7)), rate: [1, 1.5, 2, 2.5][Math.floor(r() * 4)], ends: 1 + r() * 9, clippers: 20 + Math.floor(r() * 200) };
}

// Generates the two original hero illustration assets for Soulspire:
//   client/public/assets/city-night.svg  — wide atmospheric Art-Deco city night background
//   client/public/assets/skyscraper.svg  — isolated colossal ziggurat tower (transparent)
// 100% original procedural vector art; no external assets or fonts.
// Run: node tools/generate-hero-art.mjs

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'client', 'public', 'assets');
mkdirSync(outDir, { recursive: true });

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const n = (v) => Math.round(v * 10) / 10;
const poly = (pts) => pts.map(([x, y]) => `${n(x)},${n(y)}`).join(' ');

const WARM_WINDOWS = ['#F2D591', '#E8BD6C', '#D5A94F', '#C29042', '#A87935', '#8B6A32'];

/* ==========================================================================
   1. CITY BACKGROUND (1920 × 800)
   ========================================================================== */

function buildCity() {
  const r = mulberry32(0x50a1c0de);
  const rand = (a, b) => a + r() * (b - a);
  const chance = (p) => r() < p;
  const pick = (arr) => arr[Math.floor(r() * arr.length)];

  const warm = () => {
    const roll = r();
    if (roll < 0.035) return '#7C979C';
    if (roll < 0.22) return '#F2D591';
    if (roll < 0.5) return '#E4B868';
    if (roll < 0.76) return '#D5A94F';
    if (roll < 0.93) return '#B0823C';
    return '#836733';
  };

  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 800" preserveAspectRatio="xMidYMax slice">`);

  /* ---- defs ---- */
  out.push(`<defs>
  <linearGradient id="cSky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#0B0F15"/>
    <stop offset="0.42" stop-color="#10141B"/>
    <stop offset="0.7" stop-color="#131A23"/>
    <stop offset="1" stop-color="#0D1218"/>
  </linearGradient>
  <radialGradient id="cGlowWarm" cx="0.68" cy="0.6" r="0.5">
    <stop offset="0" stop-color="#D5A94F" stop-opacity="0.17"/>
    <stop offset="0.48" stop-color="#A87935" stop-opacity="0.06"/>
    <stop offset="1" stop-color="#A87935" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="cGlowCool" cx="0.24" cy="0.66" r="0.5">
    <stop offset="0" stop-color="#5E7688" stop-opacity="0.16"/>
    <stop offset="1" stop-color="#5E7688" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="cBeam" x1="0" y1="1" x2="0" y2="0">
    <stop offset="0" stop-color="#F0D591" stop-opacity="0.30"/>
    <stop offset="0.55" stop-color="#D5A94F" stop-opacity="0.10"/>
    <stop offset="1" stop-color="#D5A94F" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="cFar" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#1E2834"/>
    <stop offset="1" stop-color="#121923"/>
  </linearGradient>
  <linearGradient id="cMidA" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#1C2631"/>
    <stop offset="0.55" stop-color="#131B24"/>
    <stop offset="1" stop-color="#0C1118"/>
  </linearGradient>
  <linearGradient id="cMidB" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#19222C"/>
    <stop offset="0.6" stop-color="#111820"/>
    <stop offset="1" stop-color="#0B1016"/>
  </linearGradient>
  <linearGradient id="cMidC" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#202B37"/>
    <stop offset="0.5" stop-color="#151D27"/>
    <stop offset="1" stop-color="#0D1219"/>
  </linearGradient>
  <linearGradient id="cNear" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#10161E"/>
    <stop offset="1" stop-color="#080B10"/>
  </linearGradient>
  <linearGradient id="cBottomFade" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#10141B" stop-opacity="0"/>
    <stop offset="0.55" stop-color="#10141B" stop-opacity="0.55"/>
    <stop offset="1" stop-color="#10141B" stop-opacity="1"/>
  </linearGradient>
  <filter id="cBlurBeam" x="-60%" y="-20%" width="220%" height="140%">
    <feGaussianBlur stdDeviation="10"/>
  </filter>
  <filter id="cBlurFog" x="-40%" y="-120%" width="180%" height="340%">
    <feGaussianBlur stdDeviation="32"/>
  </filter>
  <filter id="cBlurTight" x="-40%" y="-120%" width="180%" height="340%">
    <feGaussianBlur stdDeviation="16"/>
  </filter>
</defs>`);

  /* ---- sky ---- */
  out.push(`<rect width="1920" height="800" fill="#10141B"/>`);
  out.push(`<rect width="1920" height="800" fill="url(#cSky)"/>`);
  out.push(`<rect width="1920" height="800" fill="url(#cGlowWarm)"/>`);
  out.push(`<rect width="1920" height="800" fill="url(#cGlowCool)"/>`);

  /* ---- stars ---- */
  let stars = '';
  for (let i = 0; i < 150; i++) {
    const x = rand(0, 1920);
    const y = rand(170, 420);
    const rad = rand(0.5, 1.5);
    const op = rand(0.1, 0.5) * (1 - (y - 170) / 340 + 0.25);
    stars += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(rad)}" fill="#DCE3EA" opacity="${n(Math.min(0.6, op))}"/>`;
  }
  out.push(`<g>${stars}</g>`);

  /* ---- volumetric beams ---- */
  const beam = (bx, by, x1, x2, ty, op) =>
    `<polygon points="${poly([
      [bx - 7, by],
      [bx + 7, by],
      [x2, ty],
      [x1, ty],
    ])}" fill="url(#cBeam)" opacity="${op}" filter="url(#cBlurBeam)"/>`;
  out.push(
    `<g>` +
      beam(300, 660, 150, 330, 150, 0.55) +
      beam(690, 660, 640, 800, 170, 0.4) +
      beam(1620, 660, 1500, 1700, 150, 0.5) +
      beam(1260, 680, 1210, 1350, 120, 0.38) +
      `</g>`,
  );

  /* ---- far skyline ---- */
  let far = '';
  for (let x = -70; x < 1960; ) {
    const w = rand(48, 112);
    const top = rand(315, 452);
    const base = 792;
    const tone = pick(['#1B2531', '#1D2734', '#18212C']);
    far += `<rect x="${n(x)}" y="${n(top)}" width="${n(w)}" height="${n(base - top)}" fill="${tone}"/>`;
    // stepped crown
    if (chance(0.55)) {
      const cw = w * rand(0.42, 0.66);
      far += `<rect x="${n(x + (w - cw) / 2)}" y="${n(top - 12)}" width="${n(cw)}" height="14" fill="${tone}"/>`;
      if (chance(0.5)) {
        far += `<rect x="${n(x + w / 2 - 2)}" y="${n(top - rand(26, 46))}" width="3" height="${n(rand(16, 32))}" fill="${tone}"/>`;
      }
    }
    // sparse far windows
    const stepX = rand(9, 13);
    const stepY = rand(11, 16);
    for (let wy = top + 14; wy < 690; wy += stepY) {
      for (let wx = x + 8; wx < x + w - 6; wx += stepX) {
        if (chance(0.2)) {
          far += `<rect x="${n(wx)}" y="${n(wy)}" width="2.2" height="3" fill="${warm()}" opacity="${n(rand(0.25, 0.55))}"/>`;
        }
      }
    }
    x += w + rand(-14, 8);
  }
  out.push(`<g>${far}</g>`);

  // fog between far and mid
  out.push(
    `<g filter="url(#cBlurFog)">` +
      `<ellipse cx="420" cy="610" rx="560" ry="42" fill="#8FA0B0" opacity="0.13"/>` +
      `<ellipse cx="1440" cy="600" rx="560" ry="46" fill="#C7A468" opacity="0.10"/>` +
      `<ellipse cx="960" cy="660" rx="760" ry="54" fill="#7E8C9A" opacity="0.11"/>` +
      `</g>`,
  );

  /* ---- mid skyline ---- */
  const mids = [
    { x: -34, w: 158, top: 470, tone: 'b', crown: 'deco', caps: 3 },
    { x: 104, w: 96, top: 585, tone: 'a', crown: 'flat' },
    { x: 182, w: 144, top: 392, tone: 'c', crown: 'deco', caps: 3 },
    { x: 312, w: 86, top: 628, tone: 'b', crown: 'spire' },
    { x: 388, w: 140, top: 512, tone: 'a', crown: 'deco', caps: 2 },
    { x: 520, w: 96, top: 604, tone: 'c', crown: 'flat' },
    { x: 606, w: 124, top: 448, tone: 'b', crown: 'deco', caps: 3 },
    { x: 722, w: 88, top: 640, tone: 'a', crown: 'spire' },
    { x: 800, w: 132, top: 566, tone: 'c', crown: 'deco', caps: 2 },
    { x: 922, w: 112, top: 676, tone: 'b', crown: 'flat' },
    { x: 1024, w: 150, top: 630, tone: 'a', crown: 'deco', caps: 2 },
    { x: 1168, w: 94, top: 706, tone: 'c', crown: 'flat' },
    { x: 1254, w: 136, top: 664, tone: 'b', crown: 'deco', caps: 2 },
    { x: 1448, w: 122, top: 590, tone: 'a', crown: 'deco', caps: 2 },
    { x: 1558, w: 150, top: 462, tone: 'c', crown: 'deco', caps: 3 },
    { x: 1698, w: 110, top: 606, tone: 'b', crown: 'spire' },
    { x: 1792, w: 152, top: 430, tone: 'a', crown: 'deco', caps: 3 },
    { x: 1930, w: 80, top: 560, tone: 'c', crown: 'flat' },
  ];

  let mid = '';
  for (const b of mids) {
    const fill = `url(#cMid${b.tone.toUpperCase()})`;
    const { x, w, top } = b;
    const base = 800;

    // main body
    mid += `<rect x="${n(x)}" y="${n(top)}" width="${n(w)}" height="${n(base - top)}" fill="${fill}"/>`;
    // soft left edge light + right shadow
    mid += `<rect x="${n(x)}" y="${n(top)}" width="1.5" height="${n(base - top)}" fill="#8EA2B6" opacity="0.22"/>`;
    mid += `<rect x="${n(x + w - 1.5)}" y="${n(top)}" width="1.5" height="${n(base - top)}" fill="#05080C" opacity="0.5"/>`;
    // top highlight
    mid += `<rect x="${n(x)}" y="${n(top)}" width="${n(w)}" height="1.5" fill="#C9D3DE" opacity="0.28"/>`;

    // stepped shoulders / crown
    let crownTop = top;
    if (b.crown === 'deco') {
      const caps = b.caps || 2;
      let cw = w;
      let ct = top;
      for (let i = 0; i < caps; i++) {
        cw *= 0.66;
        const ch = 15 - i * 2;
        ct -= ch;
        mid += `<rect x="${n(x + (w - cw) / 2)}" y="${n(ct)}" width="${n(cw)}" height="${ch + 1}" fill="${fill}"/>`;
        mid += `<rect x="${n(x + (w - cw) / 2)}" y="${n(ct)}" width="${n(cw)}" height="1.2" fill="#C9D3DE" opacity="0.26"/>`;
      }
      crownTop = ct;
      if (chance(0.65)) {
        const sh = rand(14, 44);
        mid += `<rect x="${n(x + w / 2 - 1.2)}" y="${n(ct - sh)}" width="2.4" height="${n(sh)}" fill="#222D39"/>`;
      }
    } else if (b.crown === 'spire') {
      const sw = w * 0.44;
      const sh = rand(26, 44);
      mid += `<rect x="${n(x + (w - sw) / 2)}" y="${n(top - sh)}" width="${n(sw)}" height="${n(sh + 1)}" fill="${fill}"/>`;
      mid += `<polygon points="${poly([
        [x + (w - sw) / 2, top - sh],
        [x + w / 2, top - sh - rand(34, 62)],
        [x + (w + sw) / 2, top - sh],
      ])}" fill="#1A232D"/>`;
      crownTop = top - sh;
    } else {
      // flat: parapet
      mid += `<rect x="${n(x - 3)}" y="${n(top - 5)}" width="${n(w + 6)}" height="5" fill="#1A222C"/>`;
    }

    // brass trim line under the crown
    if (b.crown !== 'flat') {
      mid += `<rect x="${n(x + 3)}" y="${n(top + 3)}" width="${n(w - 6)}" height="1" fill="#D5A94F" opacity="0.38"/>`;
    }

    // windows grid
    const margin = rand(8, 11);
    const stepX = rand(11, 13.5);
    const stepY = rand(14, 17.5);
    const winW = rand(4, 5.2);
    const winH = rand(6, 7.6);
    for (let wy = top + 22; wy < 704; wy += stepY) {
      for (let wx = x + margin; wx + winW < x + w - margin; wx += stepX) {
        const lit = chance(0.42);
        if (lit) {
          mid += `<rect x="${n(wx)}" y="${n(wy)}" width="${n(winW)}" height="${n(winH)}" fill="${warm()}" opacity="${n(rand(0.5, 0.92))}"/>`;
        } else {
          mid += `<rect x="${n(wx)}" y="${n(wy)}" width="${n(winW)}" height="${n(winH)}" fill="#080C12" opacity="0.55"/>`;
        }
      }
    }

    // occasional vertical brass sign strip on taller towers
    if (top < 520 && chance(0.5)) {
      const sx = x + w - rand(12, 20);
      mid += `<rect x="${n(sx)}" y="${n(top + 34)}" width="2" height="${n(rand(34, 74))}" fill="#D5A94F" opacity="0.5"/>`;
    }

    // occasional occult diamond relief
    if (w > 110 && top < 600 && chance(0.7)) {
      const cx = x + w / 2;
      const cy = top + 14;
      mid += `<path d="M${n(cx)} ${n(cy - 7)}l6 7-6 7-6-7z" fill="none" stroke="#D5A94F" stroke-width="1" opacity="0.45"/>`;
    }
  }
  out.push(`<g>${mid}</g>`);

  // atmospheric fog drifting in front of the mid towers
  out.push(
    `<g filter="url(#cBlurFog)">` +
      `<ellipse cx="330" cy="676" rx="520" ry="36" fill="#9AA9B8" opacity="0.12"/>` +
      `<ellipse cx="1520" cy="668" rx="540" ry="40" fill="#D5A94F" opacity="0.07"/>` +
      `<ellipse cx="980" cy="716" rx="840" ry="46" fill="#8694A2" opacity="0.12"/>` +
      `</g>`,
  );

  /* ---- near foreground buildings (edges only, keep centre open) ---- */
  const nearList = [
    { x: -30, w: 150, top: 560 },
    { x: 104, w: 92, top: 668 },
    { x: 1718, w: 96, top: 676 },
    { x: 1802, w: 160, top: 574 },
  ];
  let near = '';
  for (const b of nearList) {
    const { x, w, top } = b;
    near += `<rect x="${x}" y="${top}" width="${w}" height="${800 - top}" fill="url(#cNear)"/>`;
    near += `<rect x="${x}" y="${top}" width="1.5" height="${800 - top}" fill="#7F93A6" opacity="0.2"/>`;
    near += `<rect x="${x}" y="${top}" width="${w}" height="1.5" fill="#C9D3DE" opacity="0.22"/>`;
    near += `<rect x="${x + w * 0.3}" y="${top - 10}" width="${w * 0.4}" height="11" fill="#0D131A"/>`;
    for (let wy = top + 20; wy < 760; wy += 26) {
      for (let wx = x + 12; wx < x + w - 12; wx += 20) {
        const lit = chance(0.4);
        near += lit
          ? `<rect x="${wx}" y="${wy}" width="7" height="11" fill="${warm()}" opacity="${n(rand(0.5, 0.9))}"/>`
          : `<rect x="${wx}" y="${wy}" width="7" height="11" fill="#05080C" opacity="0.6"/>`;
      }
    }
  }
  out.push(`<g>${near}</g>`);

  // low dark roofline strip to anchor the bottom
  out.push(`<path d="M0 758h120v-14h44v20h84v-10h60v14h260v-8h70v16h140v-22h58v28h204v-12h66v20h150v-16h72v12h206v-20h64v24h150v-10h58v18h74v-30h84v-6h96v14h60v16h90v-18h130v22H1920v70H0z" fill="#090D13" opacity="0.92"/>`);

  // bottom fade into the page background
  out.push(`<rect x="0" y="676" width="1920" height="124" fill="url(#cBottomFade)"/>`);

  out.push(`</svg>`);
  return out.join('\n');
}

/* ==========================================================================
   2. COLOSSAL ZIGGURAT TOWER (760 × 1120, transparent background)
   ========================================================================== */

function buildTower() {
  const r = mulberry32(0x70ae12);
  const rand = (a, b) => a + r() * (b - a);
  const chance = (p) => r() < p;
  const warm = () => {
    const roll = r();
    if (roll < 0.03) return '#86A2A6';
    if (roll < 0.2) return '#F7DC9C';
    if (roll < 0.46) return '#EBC174';
    if (roll < 0.74) return '#D5A94F';
    if (roll < 0.92) return '#B4863B';
    return '#8A6A30';
  };

  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 1120" preserveAspectRatio="xMidYMax meet">`);

  out.push(`<defs>
  <linearGradient id="tStoneMain" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#2A3441"/>
    <stop offset="0.3" stop-color="#1C2530"/>
    <stop offset="0.68" stop-color="#131A23"/>
    <stop offset="1" stop-color="#0B1017"/>
  </linearGradient>
  <linearGradient id="tStoneTier" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#2E3947"/>
    <stop offset="0.45" stop-color="#1E2833"/>
    <stop offset="1" stop-color="#111821"/>
  </linearGradient>
  <linearGradient id="tStoneSide" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#1E2833"/>
    <stop offset="0.5" stop-color="#131A23"/>
    <stop offset="1" stop-color="#0A0E14"/>
  </linearGradient>
  <linearGradient id="tStoneDeep" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#141B24"/>
    <stop offset="1" stop-color="#080C11"/>
  </linearGradient>
  <linearGradient id="tGold" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#F5E0AC"/>
    <stop offset="0.4" stop-color="#D5A94F"/>
    <stop offset="1" stop-color="#8C6729"/>
  </linearGradient>
  <linearGradient id="tGoldH" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#8C6729"/>
    <stop offset="0.5" stop-color="#F0D38E"/>
    <stop offset="1" stop-color="#8C6729"/>
  </linearGradient>
  <radialGradient id="tHalo" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="#F0CE85" stop-opacity="0.30"/>
    <stop offset="0.42" stop-color="#D5A94F" stop-opacity="0.12"/>
    <stop offset="1" stop-color="#D5A94F" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="tEyeIris" cx="0.42" cy="0.38" r="0.65">
    <stop offset="0" stop-color="#FFE8B0"/>
    <stop offset="0.5" stop-color="#E0AE52"/>
    <stop offset="1" stop-color="#8E6427"/>
  </radialGradient>
  <linearGradient id="tWindow" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#FBE4AE"/>
    <stop offset="1" stop-color="#CA963F"/>
  </linearGradient>
  <linearGradient id="tLightWash" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#FFE4B3" stop-opacity="0.11"/>
    <stop offset="0.3" stop-color="#FFE4B3" stop-opacity="0.02"/>
    <stop offset="0.62" stop-color="#000000" stop-opacity="0.05"/>
    <stop offset="1" stop-color="#000000" stop-opacity="0.34"/>
  </linearGradient>
  <linearGradient id="tVertShade" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#000000" stop-opacity="0"/>
    <stop offset="0.72" stop-color="#070A0F" stop-opacity="0.18"/>
    <stop offset="1" stop-color="#070A0F" stop-opacity="0.62"/>
  </linearGradient>
  <linearGradient id="tFogFade" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#A9B7C6" stop-opacity="0"/>
    <stop offset="1" stop-color="#0D1118" stop-opacity="0.92"/>
  </linearGradient>
  <filter id="tGlow" x="-120%" y="-120%" width="340%" height="340%">
    <feGaussianBlur stdDeviation="7" result="b"/>
    <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
  <filter id="tGlowSoft" x="-120%" y="-120%" width="340%" height="340%">
    <feGaussianBlur stdDeviation="3.2" result="b"/>
    <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
  <filter id="tFogBlur" x="-30%" y="-150%" width="160%" height="400%">
    <feGaussianBlur stdDeviation="20"/>
  </filter>
  <clipPath id="tTowerClip">
    <rect x="58" y="904" width="644" height="216"/>
    <rect x="82" y="904" width="596" height="216"/>
    <rect x="100" y="700" width="66" height="420"/>
    <rect x="110" y="670" width="46" height="34"/>
    <rect x="118" y="650" width="30" height="22"/>
    <rect x="594" y="700" width="66" height="420"/>
    <rect x="604" y="670" width="46" height="34"/>
    <rect x="612" y="650" width="30" height="22"/>
    <rect x="164" y="556" width="80" height="564"/>
    <rect x="178" y="520" width="52" height="40"/>
    <rect x="516" y="556" width="80" height="564"/>
    <rect x="530" y="520" width="52" height="40"/>
    <rect x="240" y="396" width="280" height="724"/>
    <rect x="258" y="308" width="244" height="90"/>
    <rect x="288" y="232" width="184" height="78"/>
    <rect x="314" y="170" width="132" height="64"/>
    <polygon points="336,170 336,136 380,96 424,136 424,170"/>
    <rect x="366" y="80" width="28" height="20"/>
    <rect x="373" y="48" width="14" height="33"/>
    <polygon points="373,48 380,26 387,48"/>
    <polygon points="376,40 380,10 384,40"/>
    <rect x="379.2" y="0" width="1.6" height="16"/>
  </clipPath>
</defs>`);

  // ambient crown halo
  out.push(`<circle cx="380" cy="158" r="252" fill="url(#tHalo)"/>`);

  // base plinth (behind main masses)
  out.push(`<rect x="82" y="904" width="596" height="220" fill="url(#tStoneDeep)"/>`);
  out.push(`<rect x="58" y="948" width="644" height="180" fill="#0A0E14"/>`);
  out.push(`<rect x="58" y="946" width="644" height="3" fill="#8C723D" opacity="0.5"/>`);
  out.push(`<rect x="82" y="902" width="596" height="3" fill="#9E8247" opacity="0.45"/>`);

  // helper: window grid over a rectangle
  const grid = (gx0, gx1, gy0, gy1, opts = {}) => {
    const stepX = opts.stepX ?? 28;
    const stepY = opts.stepY ?? 24;
    const ww = opts.ww ?? 12;
    const wh = opts.wh ?? 14;
    const lit = opts.lit ?? 0.55;
    let s = '';
    for (let y = gy0; y + wh <= gy1; y += stepY) {
      for (let x = gx0; x + ww <= gx1; x += stepX) {
        if (chance(lit)) {
          s += `<rect x="${n(x)}" y="${n(y)}" width="${ww}" height="${wh}" fill="${warm()}" opacity="${n(0.55 + r() * 0.4)}"/>`;
          if (chance(0.22)) {
            s += `<rect x="${n(x)}" y="${n(y)}" width="${ww}" height="2" fill="#FFF1CB" opacity="0.35"/>`;
          }
        } else {
          s += `<rect x="${n(x)}" y="${n(y)}" width="${ww}" height="${wh}" fill="#070B10" opacity="0.62"/>`;
        }
      }
    }
    return s;
  };

  // ---------- outer wings ----------
  const wing = (left) => {
    const x0 = left ? 100 : 594;
    const x1 = x0 + 66;
    const c = left ? 133 : 627;
    let s = '';
    // stepped crown, centred on the wing
    s += `<rect x="${c - 23}" y="670" width="46" height="34" fill="url(#tStoneSide)"/>`;
    s += `<rect x="${c - 15}" y="650" width="30" height="24" fill="url(#tStoneSide)"/>`;
    s += `<rect x="${x0}" y="700" width="${x1 - x0}" height="420" fill="url(#tStoneSide)"/>`;
    s += `<rect x="${c - 23}" y="668" width="46" height="3" fill="#B08F52" opacity="0.55"/>`;
    s += `<rect x="${c - 15}" y="648" width="30" height="2.4" fill="#B08F52" opacity="0.5"/>`;
    // windows: 2 columns
    s += grid(left ? 114 : 606, left ? 156 : 648, 726, 1090, { stepX: 26, stepY: 26, ww: 10, wh: 14, lit: 0.46 });
    // pinnacle
    s += `<polygon points="${poly([[c - 7, 650], [c, 566], [c + 7, 650]])}" fill="#1B242F"/>`;
    s += `<rect x="${c - 1}" y="544" width="2" height="36" fill="#8C723D" opacity="0.75"/>`;
    // outer edge highlight
    s += `<rect x="${left ? x0 : x1 - 1.5}" y="700" width="1.5" height="420" fill="#D5A94F" opacity="0.35"/>`;
    return s;
  };
  out.push(wing(true), wing(false));

  // ---------- mid wings ----------
  const midWing = (left) => {
    const x0 = left ? 164 : 516;
    const x1 = x0 + 80;
    const c = left ? 204 : 556;
    let s = '';
    s += `<rect x="${c - 26}" y="520" width="52" height="40" fill="url(#tStoneSide)"/>`;
    s += `<rect x="${x0}" y="556" width="${x1 - x0}" height="564" fill="url(#tStoneSide)"/>`;
    s += `<rect x="${x0}" y="554" width="${x1 - x0}" height="3" fill="#B08F52" opacity="0.55"/>`;
    s += `<rect x="${c - 26}" y="518" width="52" height="2.5" fill="#B08F52" opacity="0.5"/>`;
    // vertical ribs
    for (let i = 1; i < 3; i++) {
      const rx = x0 + (80 / 3) * i;
      s += `<rect x="${n(rx)}" y="556" width="2" height="564" fill="#0A0F15" opacity="0.7"/>`;
      s += `<rect x="${n(rx + 2)}" y="556" width="1" height="564" fill="#8FA3B6" opacity="0.12"/>`;
    }
    // windows in 3 strips
    for (let i = 0; i < 3; i++) {
      const sx = x0 + 8 + i * 26.6;
      s += grid(sx, sx + 14, 584, 1090, { stepX: 30, stepY: 24, ww: 11, wh: 14, lit: 0.5 });
    }
    s += `<polygon points="${poly([[c - 8, 520], [c, 462], [c + 8, 520]])}" fill="#1B242F"/>`;
    s += `<rect x="${c - 1}" y="444" width="2" height="30" fill="#8C723D" opacity="0.7"/>`;
    s += `<rect x="${left ? x0 : x1 - 1.5}" y="556" width="1.5" height="564" fill="#D5A94F" opacity="0.4"/>`;
    return s;
  };
  out.push(midWing(true), midWing(false));

  // ---------- central shaft ----------
  out.push(`<rect x="240" y="396" width="280" height="724" fill="url(#tStoneMain)"/>`);
  // top cap highlight
  out.push(`<rect x="240" y="396" width="280" height="3" fill="#B08F52" opacity="0.55"/>`);

  // shaft set-back pilasters (vertical ribs)
  for (const rx of [240, 279, 319, 359, 399, 439, 479, 518]) {
    out.push(`<rect x="${rx}" y="400" width="3" height="720" fill="#0B1017" opacity="0.55"/>`);
    out.push(`<rect x="${rx + 3}" y="400" width="1.4" height="720" fill="#A7B8C9" opacity="0.14"/>`);
  }
  // gold edge rails
  out.push(`<rect x="242" y="400" width="1.6" height="720" fill="#D5A94F" opacity="0.5"/>`);
  out.push(`<rect x="516.4" y="400" width="1.6" height="720" fill="#D5A94F" opacity="0.35"/>`);

  // shaft windows: 7 bays
  const bayCenters = [259, 299, 339, 380, 420, 460, 500];
  for (const bc of bayCenters) {
    out.push(grid(bc - 6.5, bc + 6.5, 430, 1098, { stepX: 40, stepY: 24, ww: 13, wh: 15, lit: 0.54 }));
  }
  // central feature spine near the top
  out.push(`<rect x="372" y="404" width="16" height="54" fill="#0B1017" opacity="0.52"/>`);
  out.push(`<rect x="376" y="410" width="8" height="42" fill="#E8BD6C" opacity="0.85"/>`);
  // deco horizontal gold band + diamond studs
  out.push(`<rect x="248" y="466" width="264" height="2" fill="#D5A94F" opacity="0.55"/>`);
  out.push(`<rect x="248" y="474" width="264" height="1" fill="#D5A94F" opacity="0.28"/>`);
  for (let dx = 262; dx < 510; dx += 32) {
    out.push(`<path d="M${dx} 480l4 4-4 4-4-4z" fill="#D5A94F" opacity="0.5"/>`);
  }

  // ---------- setback tier 1 ----------
  out.push(`<rect x="258" y="308" width="244" height="90" fill="url(#tStoneTier)"/>`);
  out.push(`<rect x="262" y="310" width="1.6" height="88" fill="#D5A94F" opacity="0.5"/>`);
  out.push(`<rect x="496.4" y="310" width="1.6" height="88" fill="#D5A94F" opacity="0.36"/>`);
  for (const bc of [290, 335, 380, 425, 470]) {
    out.push(grid(bc - 6, bc + 6, 330, 396, { stepX: 45, stepY: 22, ww: 12, wh: 13, lit: 0.55 }));
  }
  for (const rx of [304, 350, 396, 442]) {
    out.push(`<rect x="${rx}" y="308" width="2.4" height="90" fill="#0B1017" opacity="0.5"/>`);
  }
  // cornice tier 1
  out.push(`<rect x="252" y="396" width="256" height="6" fill="#0C1118"/>`);
  out.push(`<rect x="252" y="396" width="256" height="2" fill="url(#tGoldH)" opacity="0.78"/>`);
  for (let dx = 260; dx < 500; dx += 9) {
    out.push(`<rect x="${dx}" y="402" width="3.4" height="4" fill="#8C723D" opacity="0.6"/>`);
  }

  // ---------- setback tier 2 ----------
  out.push(`<rect x="288" y="232" width="184" height="78" fill="url(#tStoneTier)"/>`);
  out.push(`<rect x="291" y="234" width="1.5" height="76" fill="#D5A94F" opacity="0.48"/>`);
  out.push(`<rect x="467.5" y="234" width="1.5" height="76" fill="#D5A94F" opacity="0.34"/>`);
  for (const bc of [315, 347, 380, 413, 445]) {
    out.push(grid(bc - 5.5, bc + 5.5, 252, 310, { stepX: 42, stepY: 20, ww: 11, wh: 12, lit: 0.56 }));
  }
  for (const rx of [330, 363, 397, 430]) {
    out.push(`<rect x="${rx}" y="232" width="2.2" height="78" fill="#0B1017" opacity="0.5"/>`);
  }
  // small occult diamond ornaments on tier 2 shoulders
  for (const dx of [302, 458]) {
    out.push(`<path d="M${dx} 250l6 7-6 7-6-7z" fill="none" stroke="#D5A94F" stroke-width="1.2" opacity="0.55"/>`);
  }
  // cornice tier 2
  out.push(`<rect x="282" y="310" width="196" height="5" fill="#0C1118"/>`);
  out.push(`<rect x="282" y="310" width="196" height="2" fill="url(#tGoldH)" opacity="0.78"/>`);
  for (let dx = 290; dx < 470; dx += 9) {
    out.push(`<rect x="${dx}" y="315" width="3.2" height="3.4" fill="#8C723D" opacity="0.55"/>`);
  }

  // corner pinnacles flanking the crown
  const pinnacle = (px, baseY, height) => {
    return (
      `<polygon points="${poly([
        [px - 7, baseY],
        [px - 4, baseY - height * 0.45],
        [px - 3.5, baseY - height * 0.45],
        [px - 2.5, baseY - height * 0.78],
        [px, baseY - height],
        [px + 2.5, baseY - height * 0.78],
        [px + 3.5, baseY - height * 0.45],
        [px + 4, baseY - height * 0.45],
        [px + 7, baseY],
      ])}" fill="url(#tStoneTier)"/>` +
      `<rect x="${px - 0.8}" y="${baseY - height - 8}" width="1.6" height="12" fill="#C7A55F" opacity="0.8"/>`
    );
  };
  out.push(pinnacle(306, 232, 66), pinnacle(454, 232, 66), pinnacle(322, 174, 48), pinnacle(438, 174, 48));

  // ---------- setback tier 3 / crown base ----------
  out.push(`<rect x="314" y="170" width="132" height="64" fill="url(#tStoneTier)"/>`);
  out.push(`<rect x="317" y="172" width="1.4" height="62" fill="#D5A94F" opacity="0.5"/>`);
  out.push(`<rect x="441.6" y="172" width="1.4" height="62" fill="#D5A94F" opacity="0.35"/>`);
  // flanking narrow windows
  out.push(grid(325, 341, 186, 228, { stepX: 30, stepY: 20, ww: 10, wh: 16, lit: 0.7 }));
  out.push(grid(419, 435, 186, 228, { stepX: 30, stepY: 20, ww: 10, wh: 16, lit: 0.7 }));
  out.push(grid(358, 370, 190, 230, { stepX: 30, stepY: 20, ww: 9, wh: 12, lit: 0.6 }));
  out.push(grid(390, 402, 190, 230, { stepX: 30, stepY: 20, ww: 9, wh: 12, lit: 0.6 }));
  // cornice tier 3
  out.push(`<rect x="308" y="230" width="144" height="5" fill="#0C1118"/>`);
  out.push(`<rect x="308" y="230" width="144" height="2" fill="url(#tGoldH)" opacity="0.8"/>`);
  for (let dx = 315; dx < 448; dx += 9) {
    out.push(`<rect x="${dx}" y="235" width="3" height="3.2" fill="#8C723D" opacity="0.55"/>`);
  }

  // ---------- crown lantern with the occult eye ----------
  out.push(`<polygon points="${poly([
    [336, 170],
    [336, 136],
    [380, 96],
    [424, 136],
    [424, 170],
  ])}" fill="url(#tStoneTier)"/>`);
  out.push(`<path d="M336 136L380 96l44 40" fill="none" stroke="url(#tGoldH)" stroke-width="2.2" opacity="0.9"/>`);
  out.push(`<rect x="336" y="130" width="88" height="1.4" fill="#D5A94F" opacity="0.55"/>`);
  // gold frame around the rose window
  out.push(`<circle cx="380" cy="152" r="33" fill="#0B1017" stroke="url(#tGold)" stroke-width="2.2" opacity="0.98"/>`);
  out.push(`<circle cx="380" cy="152" r="28" fill="#121922" stroke="#D5A94F" stroke-width="0.9" opacity="0.8"/>`);
  // radial ticks
  let ticks = '';
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r1 = 30;
    const r2 = i % 2 === 0 ? 35 : 33.2;
    ticks += `<line x1="${n(380 + Math.cos(a) * r1)}" y1="${n(152 + Math.sin(a) * r1)}" x2="${n(380 + Math.cos(a) * r2)}" y2="${n(152 + Math.sin(a) * r2)}" stroke="#E7C377" stroke-width="1.2" opacity="0.85"/>`;
  }
  out.push(`<g>${ticks}</g>`);
  // the eye
  out.push(`<g filter="url(#tGlow)">`);
  out.push(`<path d="M352 152Q380 126 408 152Q380 178 352 152Z" fill="url(#tEyeIris)"/>`);
  out.push(`<path d="M352 152Q380 126 408 152Q380 178 352 152Z" fill="none" stroke="#F5E0AC" stroke-width="1.6"/>`);
  out.push(`<circle cx="380" cy="152" r="11.5" fill="#1A1307"/>`);
  out.push(`<circle cx="380" cy="152" r="9" fill="#D5A94F" opacity="0.92"/>`);
  out.push(`<ellipse cx="380" cy="152" rx="3.2" ry="8.6" fill="#0E0A05"/>`);
  out.push(`<circle cx="375.6" cy="147.2" r="2.2" fill="#FFF4D2" opacity="0.92"/>`);
  out.push(`</g>`);
  // subtle brow arcs
  out.push(`<path d="M346 124l8-8M414 124l-8-8" stroke="#D5A94F" stroke-width="1.4" opacity="0.65"/>`);

  // ---------- spire ----------
  out.push(`<rect x="366" y="80" width="28" height="20" fill="url(#tStoneTier)"/>`);
  out.push(`<rect x="366" y="80" width="28" height="2" fill="url(#tGoldH)" opacity="0.8"/>`);
  out.push(`<rect x="373" y="48" width="14" height="33" fill="url(#tStoneTier)"/>`);
  out.push(`<rect x="372" y="48" width="16" height="2" fill="url(#tGoldH)" opacity="0.85"/>`);
  out.push(`<polygon points="${poly([[373, 48], [380, 26], [387, 48]])}" fill="#26303C"/>`);
  out.push(`<polygon points="${poly([[376, 40], [380, 10], [384, 40]])}" fill="#D5A94F" opacity="0.9"/>`);
  out.push(`<rect x="379.2" y="0" width="1.6" height="16" fill="#EAD091"/>`);
  out.push(`<circle cx="380" cy="26" r="9" fill="#F0D38E" opacity="0.25" filter="url(#tGlow)"/>`);
  out.push(`<circle cx="380" cy="26" r="2.4" fill="#FBE9BC" filter="url(#tGlowSoft)"/>`);

  // ---------- lighting wash clipped to the tower silhouette ----------
  out.push(`<g clip-path="url(#tTowerClip)">`);
  out.push(`<rect x="0" y="0" width="760" height="1120" fill="url(#tLightWash)"/>`);
  out.push(`<rect x="0" y="640" width="760" height="480" fill="url(#tVertShade)"/>`);
  out.push(`</g>`);

  // ---------- base fog / blend into city ----------
  out.push(`<g filter="url(#tFogBlur)">`);
  out.push(`<ellipse cx="380" cy="1070" rx="330" ry="46" fill="#9FB0C1" opacity="0.28"/>`);
  out.push(`<ellipse cx="380" cy="1100" rx="380" ry="40" fill="#D5A94F" opacity="0.08"/>`);
  out.push(`</g>`);
  out.push(`<rect x="36" y="1000" width="688" height="120" fill="url(#tFogFade)"/>`);

  out.push(`</svg>`);
  return out.join('\n');
}

writeFileSync(join(outDir, 'city-night.svg'), buildCity(), 'utf8');
writeFileSync(join(outDir, 'skyscraper.svg'), buildTower(), 'utf8');

console.log('Wrote client/public/assets/city-night.svg and skyscraper.svg');

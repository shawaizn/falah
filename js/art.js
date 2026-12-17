/*
  Steward: original artwork, drawn in SVG.
  Abstract landscapes and symbols only. No people, prophets, angels or jinn are depicted.
*/

let uid = 0;
const id = p => `${p}${++uid}`;

function stars(count, w, h, seed, maxY) {
  let s = seed;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  let out = '';
  for (let i = 0; i < count; i++) {
    const x = (rnd() * w).toFixed(1);
    const y = (rnd() * (maxY || h)).toFixed(1);
    const r = (rnd() * 1.4 + 0.3).toFixed(2);
    const o = (rnd() * 0.6 + 0.3).toFixed(2);
    const tw = rnd() > 0.7 ? ` class="twinkle" style="animation-delay:${(rnd() * 4).toFixed(2)}s"` : '';
    out += `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="${o}"${tw}/>`;
  }
  return out;
}

/* ---------------- World scenes (portrait, 400 × 520) ---------------- */

const WORLDS = {
  start() {
    const sky = id('s'), sun = id('sun'), d1 = id('d'), d2 = id('d'), haze = id('h');
    return `
    <defs>
      <linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#2b2457"/><stop offset=".45" stop-color="#a1557a"/><stop offset=".75" stop-color="#f19b6c"/><stop offset="1" stop-color="#ffd59a"/>
      </linearGradient>
      <radialGradient id="${sun}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6d8"/><stop offset=".45" stop-color="#ffd27a"/><stop offset="1" stop-color="#ffb35c" stop-opacity="0"/></radialGradient>
      <linearGradient id="${d1}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c0664f"/><stop offset="1" stop-color="#6e2f3f"/></linearGradient>
      <linearGradient id="${d2}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a3646"/><stop offset="1" stop-color="#2c1631"/></linearGradient>
      <linearGradient id="${haze}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#ffe3b8" stop-opacity=".35"/></linearGradient>
    </defs>
    <rect width="400" height="520" fill="url(#${sky})"/>
    ${stars(40, 400, 520, 11, 160)}
    <circle cx="200" cy="300" r="140" fill="url(#${sun})" class="glow"/>
    <circle cx="200" cy="300" r="46" fill="#fff3cf"/>
    <rect y="230" width="400" height="120" fill="url(#${haze})"/>
    <path d="M0 330 C 80 300 140 320 210 310 S 340 290 400 305 V520 H0Z" fill="url(#${d1})" class="layer l1"/>
    <path d="M0 400 C 90 360 170 410 260 380 S 360 360 400 372 V520 H0Z" fill="url(#${d2})" class="layer l2"/>
    <path d="M0 460 C 120 430 220 470 400 440 V520 H0Z" fill="#1c0f24" class="layer l3"/>`;
  },

  allah() {
    const sky = id('s'), moon = id('m'), m1 = id('mt'), m2 = id('mt'), aur = id('a');
    return `
    <defs>
      <linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050a24"/><stop offset=".6" stop-color="#14205a"/><stop offset="1" stop-color="#2d3f8a"/></linearGradient>
      <radialGradient id="${moon}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff7da" stop-opacity=".9"/><stop offset="1" stop-color="#fff7da" stop-opacity="0"/></radialGradient>
      <linearGradient id="${m1}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c3c86"/><stop offset="1" stop-color="#121a45"/></linearGradient>
      <linearGradient id="${m2}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#151f52"/><stop offset="1" stop-color="#070b22"/></linearGradient>
      <linearGradient id="${aur}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4ce0b3" stop-opacity="0"/><stop offset=".5" stop-color="#4ce0b3" stop-opacity=".35"/><stop offset="1" stop-color="#8f7bff" stop-opacity="0"/></linearGradient>
    </defs>
    <rect width="400" height="520" fill="url(#${sky})"/>
    ${stars(140, 400, 520, 7, 380)}
    <path d="M-20 190 C 90 120 220 230 420 140 L 420 200 C 240 280 100 170 -20 250Z" fill="url(#${aur})" class="aurora"/>
    <circle cx="290" cy="120" r="80" fill="url(#${moon})" class="glow"/>
    <path d="M300 82 a 40 40 0 1 0 22 70 a 32 32 0 1 1 -22 -70Z" fill="#fff4d0"/>
    <path d="M0 360 L60 300 L110 340 L170 260 L240 330 L300 280 L400 350 V520 H0Z" fill="url(#${m1})" class="layer l1"/>
    <path d="M0 420 L80 370 L150 410 L230 360 L320 420 L400 390 V520 H0Z" fill="url(#${m2})" class="layer l2"/>
    <path d="M0 470 C 140 440 260 480 400 455 V520 H0Z" fill="#04071a" class="layer l3"/>`;
  },

  myself() {
    const sky = id('s'), h1 = id('h'), h2 = id('h'), tree = id('t'), glow = id('g'), river = id('r');
    let flies = '';
    const pts = [[70, 330], [120, 290], [300, 300], [340, 350], [250, 260], [160, 360], [90, 250], [320, 240]];
    pts.forEach(([x, y], i) => { flies += `<circle cx="${x}" cy="${y}" r="2.4" fill="#ffe9a6" class="firefly" style="animation-delay:${i * 0.6}s"/>`; });
    return `
    <defs>
      <linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1f3c"/><stop offset=".55" stop-color="#1f5a6a"/><stop offset="1" stop-color="#7cc8a6"/></linearGradient>
      <linearGradient id="${h1}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f8f6e"/><stop offset="1" stop-color="#155a48"/></linearGradient>
      <linearGradient id="${h2}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#17614c"/><stop offset="1" stop-color="#0a2c27"/></linearGradient>
      <radialGradient id="${tree}" cx=".5" cy=".45" r=".55"><stop offset="0" stop-color="#b8f3c9"/><stop offset=".6" stop-color="#3fbf8a"/><stop offset="1" stop-color="#1c7a5b"/></radialGradient>
      <radialGradient id="${glow}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#c9ffd9" stop-opacity=".55"/><stop offset="1" stop-color="#c9ffd9" stop-opacity="0"/></radialGradient>
      <linearGradient id="${river}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bff0ff" stop-opacity=".7"/><stop offset="1" stop-color="#4fb3c9" stop-opacity=".3"/></linearGradient>
    </defs>
    <rect width="400" height="520" fill="url(#${sky})"/>
    ${stars(60, 400, 520, 3, 200)}
    <circle cx="200" cy="215" r="150" fill="url(#${glow})" class="glow"/>
    <path d="M0 330 C 90 290 170 300 220 315 S 340 290 400 300 V520 H0Z" fill="url(#${h1})" class="layer l1"/>
    <g class="sway">
      <path d="M196 330 C 194 290 190 262 186 240 M 200 330 C 202 290 208 266 214 246 M 198 300 C 180 286 166 282 152 284 M 199 290 C 220 276 236 274 250 276" stroke="#5b3a2a" stroke-width="7" stroke-linecap="round" fill="none"/>
      <ellipse cx="200" cy="205" rx="86" ry="64" fill="url(#${tree})"/>
      <ellipse cx="148" cy="232" rx="44" ry="32" fill="url(#${tree})"/>
      <ellipse cx="254" cy="230" rx="46" ry="33" fill="url(#${tree})"/>
      <circle cx="176" cy="206" r="5" fill="#ffe08a"/><circle cx="222" cy="188" r="5" fill="#ffe08a"/><circle cx="240" cy="224" r="5" fill="#ffe08a"/><circle cx="160" cy="236" r="4" fill="#ffe08a"/>
    </g>
    <path d="M150 520 C 180 460 230 430 210 390 C 196 362 250 350 300 340 L 320 345 C 270 360 230 372 238 396 C 252 440 210 470 200 520Z" fill="url(#${river})"/>
    <path d="M0 410 C 80 380 140 400 170 420 S 260 400 400 388 V520 H0Z" fill="url(#${h2})" class="layer l2"/>
    <path d="M0 470 C 140 450 260 480 400 460 V520 H0Z" fill="#06201c" class="layer l3"/>
    ${flies}`;
  },

  others() {
    const sky = id('s'), win = id('w'), hill = id('h');
    const houses = [[30, 360, 60, 70], [100, 340, 54, 90], [165, 370, 70, 60], [245, 345, 56, 85], [310, 365, 66, 65]];
    let hs = '';
    houses.forEach(([x, y, w, h], i) => {
      hs += `<path d="M${x} ${y} L${x + w / 2} ${y - 26} L${x + w} ${y} V${y + h} H${x}Z" fill="#1d1430"/>`;
      hs += `<rect x="${x + w / 2 - 8}" y="${y + 14}" width="16" height="20" rx="8" fill="url(#${win})" class="window" style="animation-delay:${i * 0.7}s"/>`;
    });
    let lanterns = '';
    for (let i = 0; i < 9; i++) {
      const x = 20 + i * 45, y = 268 + Math.sin(i / 1.4) * 14;
      lanterns += `<line x1="${x}" y1="${y - 8}" x2="${x}" y2="${y}" stroke="#2a1a3a" stroke-width="1.5"/><circle cx="${x}" cy="${y + 5}" r="6.5" fill="#ffcf73" class="lantern" style="animation-delay:${i * 0.35}s"/>`;
    }
    return `
    <defs>
      <linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1036"/><stop offset=".5" stop-color="#5b2a63"/><stop offset="1" stop-color="#e0796a"/></linearGradient>
      <radialGradient id="${win}" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#fff1c2"/><stop offset="1" stop-color="#ffb14d"/></radialGradient>
      <linearGradient id="${hill}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a1f4a"/><stop offset="1" stop-color="#140b20"/></linearGradient>
    </defs>
    <rect width="400" height="520" fill="url(#${sky})"/>
    ${stars(60, 400, 520, 5, 220)}
    <path d="M0 260 C 60 250 130 285 200 268 S 330 250 400 265" stroke="#2a1a3a" stroke-width="1.5" fill="none"/>
    ${lanterns}
    <path d="M0 330 C 100 300 300 320 400 300 V520 H0Z" fill="#2b1840" class="layer l1"/>
    ${hs}
    <path d="M0 430 C 120 410 260 440 400 420 V520 H0Z" fill="url(#${hill})" class="layer l2"/>
    <path d="M0 480 C 140 465 260 490 400 470 V520 H0Z" fill="#0b0613" class="layer l3"/>`;
  }
};

export function worldScene(kind) {
  return `<svg class="scene" viewBox="0 0 400 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${WORLDS[kind]()}</svg>`;
}

/* ---------------- Level emblems (120 × 120) ---------------- */

const STROKE = 'stroke="#fff7e6" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"';

const EMBLEMS = {
  1: () => `<path d="M24 86 Q60 70 96 86" ${STROKE}/><path d="M60 82 V50" ${STROKE}/><path d="M60 58 C 46 56 38 46 38 34 C 52 34 60 44 60 58Z" fill="#9ff0c3" stroke="#fff7e6" stroke-width="3"/><path d="M60 52 C 72 50 82 40 82 28 C 68 28 60 38 60 52Z" fill="#6fdca4" stroke="#fff7e6" stroke-width="3"/>`,
  2: () => `<path d="M42 88 C 26 80 26 60 38 48 C 40 58 46 60 48 56 C 44 44 50 32 60 26 C 60 40 74 46 72 64 C 72 80 60 90 42 88Z" fill="#ff8a5c" stroke="#fff7e6" stroke-width="3"/><path d="M70 90 h28 a6 6 0 0 0 6 -6 v-6 a6 6 0 0 0 -6 -6 h-28 a6 6 0 0 0 -6 6 v6 a6 6 0 0 0 6 6Z" fill="#c9926b" stroke="#fff7e6" stroke-width="3"/>`,
  3: () => `<circle cx="60" cy="60" r="10" fill="#ffd27a"/><path d="M60 16 V38 M60 82 V104 M16 60 H38 M82 60 H104" ${STROKE}/><path d="M52 30 L60 40 L68 30 M52 90 L60 80 L68 90 M30 52 L40 60 L30 68 M90 52 L80 60 L90 68" ${STROKE}/>`,
  4: () => `<ellipse cx="34" cy="92" rx="7" ry="11" fill="#fff7e6" opacity=".55"/><ellipse cx="50" cy="76" rx="7" ry="11" fill="#fff7e6" opacity=".75"/><ellipse cx="64" cy="62" rx="7" ry="11" fill="#fff7e6"/><path d="M90 96 V62" stroke="#c48a5e" stroke-width="6" stroke-linecap="round"/><circle cx="90" cy="46" r="20" fill="#6fdca4" stroke="#fff7e6" stroke-width="3"/><path d="M74 70 L74 70" ${STROKE}/><path d="M66 46 L78 46" stroke="#ff8a5c" stroke-width="4" stroke-linecap="round"/>`,
  5: () => `<path d="M30 60 C 40 50 40 70 50 60 S 60 50 70 60 S 80 70 90 60" ${STROKE}/><path d="M38 40 C 54 30 66 30 82 40" ${STROKE} opacity=".6"/><path d="M38 80 C 54 90 66 90 82 80" ${STROKE} opacity=".6"/><circle cx="96" cy="60" r="5" fill="#ffd27a"/>`,
  6: () => `<path d="M24 70 C 24 40 56 40 60 60 C 64 80 96 80 96 50" ${STROKE}/><path d="M42 54 C 52 40 70 44 66 62 C 62 78 48 76 46 66" ${STROKE}/><circle cx="96" cy="44" r="5" fill="#ffd27a"/>`,
  7: () => `<path d="M60 22 C 82 34 86 58 72 76 C 64 86 52 90 44 98 C 40 78 34 56 60 22Z" fill="#ff9e6b" stroke="#fff7e6" stroke-width="3"/><path d="M58 32 C 56 54 52 76 46 94" ${STROKE} stroke-width="3"/><path d="M84 92 l6 6 M92 82 l6 4 M26 40 l6 6" ${STROKE} opacity=".6"/>`,
  8: () => `<path d="M26 96 C 40 66 84 82 80 54 C 78 38 60 36 60 24" ${STROKE}/><circle cx="60" cy="20" r="9" fill="#ffd27a"/><path d="M28 98 l8 -2 l-2 8" ${STROKE} opacity="0"/><path d="M34 58 a26 26 0 0 0 52 0" stroke="#9ff0c3" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>`,
  9: () => `<circle cx="60" cy="60" r="34" ${STROKE} opacity=".5"/><path d="M60 22 L68 56 L98 60 L68 64 L60 98 L52 64 L22 60 L52 56Z" fill="#ffd27a" stroke="#fff7e6" stroke-width="2.5" stroke-linejoin="round"/><circle cx="60" cy="60" r="5" fill="#1a1440"/>`,
  practice: () => `<path d="M30 100 V44 A30 30 0 0 1 90 44 V100" ${STROKE}/><path d="M42 100 V52 A18 18 0 0 1 78 52 V100" ${STROKE} opacity=".7"/><path d="M36 92 H84 M36 78 H84 M36 64 H84" stroke="#ffd27a" stroke-width="4" stroke-linecap="round"/>`
};

const EMBLEM_BG = {
  1: ['#2f8f6e', '#0f3d33'], 2: ['#c4583e', '#4a1726'], 3: ['#4b4fb3', '#16173f'],
  4: ['#2c8a73', '#0c2e2a'], 5: ['#7a4bb3', '#211541'], 6: ['#3f6db3', '#102142'],
  7: ['#b3473f', '#3a1218'], 8: ['#c9932f', '#3d2810'], 9: ['#5a46c9', '#15113f'],
  practice: ['#d0a24a', '#3a2610']
};

export function emblem(key, size) {
  const g = id('e');
  const [a, b] = EMBLEM_BG[key];
  return `<svg class="emblem" viewBox="0 0 120 120" width="${size || 120}" height="${size || 120}" aria-hidden="true" focusable="false">
    <defs><radialGradient id="${g}" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs>
    <circle cx="60" cy="60" r="58" fill="url(#${g})"/>
    <circle cx="60" cy="60" r="55" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="2"/>
    ${EMBLEMS[key]()}
  </svg>`;
}

/* ---------------- Lantern ---------------- */

export function lantern(lit) {
  const g = id('l');
  return `<svg class="lantern-icon ${lit ? 'lit' : ''}" viewBox="0 0 40 56" aria-hidden="true" focusable="false">
    <defs><radialGradient id="${g}" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#fff6cf"/><stop offset=".6" stop-color="#ffc85a"/><stop offset="1" stop-color="#e0892c"/></radialGradient></defs>
    <path d="M20 2 V8" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M12 10 H28 L30 14 H10Z" fill="currentColor"/>
    <path d="M10 14 C 4 26 4 40 12 48 H28 C 36 40 36 26 30 14Z" fill="${lit ? `url(#${g})` : 'rgba(255,255,255,.08)'}" stroke="currentColor" stroke-width="2"/>
    <path d="M12 48 H28 L26 53 H14Z" fill="currentColor"/>
    ${lit ? '<circle cx="20" cy="32" r="5" fill="#fff" opacity=".85"/>' : ''}
  </svg>`;
}

export function lockIcon() {
  return `<svg class="lock" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="10" width="14" height="11" rx="3" fill="currentColor"/><path d="M8 10 V7 a4 4 0 0 1 8 0 V10" stroke="currentColor" stroke-width="2.2" fill="none"/></svg>`;
}

export function checkIcon() {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="check"><path d="M5 12.5 L10 17 L19 7" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

export function arrowIcon(dir) {
  const d = dir === 'left' ? 'M15 5 L8 12 L15 19' : 'M9 5 L16 12 L9 19';
  return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="arrow"><path d="${d}" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

export function playIcon() {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="play"><path d="M8 5 L19 12 L8 19Z" fill="currentColor"/></svg>`;
}

/* Sparks for the level-complete moment. */
export function sparks(n) {
  let out = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const d = 80 + (i % 4) * 30;
    out += `<span class="spark" style="--x:${(Math.cos(a) * d).toFixed(0)}px;--y:${(Math.sin(a) * d).toFixed(0)}px;--d:${(i % 5) * 60}ms"></span>`;
  }
  return out;
}

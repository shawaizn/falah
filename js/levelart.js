/*
  Steward: one illustrated scene per level (800 × 500).
  Abstract landscapes and symbols only. No people, prophets, angels or jinn are drawn.
*/

let uid = 0;
const id = p => `lv${p}${++uid}`;

function rng(seed) {
  let s = seed;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

function stars(count, maxY, seed, w = 800) {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < count; i++) {
    const tw = r() > 0.72 ? ` class="twinkle" style="animation-delay:${(r() * 4).toFixed(2)}s"` : '';
    out += `<circle cx="${(r() * w).toFixed(1)}" cy="${(r() * maxY).toFixed(1)}" r="${(r() * 1.5 + 0.3).toFixed(2)}" fill="#fff" opacity="${(r() * 0.6 + 0.3).toFixed(2)}"${tw}/>`;
  }
  return out;
}

function lg(gid, stops, x2 = 0, y2 = 1) {
  return `<linearGradient id="${gid}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`;
}
function rg(gid, stops, cx = 0.5, cy = 0.5, r = 0.5) {
  return `<radialGradient id="${gid}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</radialGradient>`;
}

const SCENES = {
  /* 1 · A steward on the earth: dawn over tended fields, one young plant on the hill. */
  1() {
    const sky = id('s'), sun = id('u'), h1 = id('h'), h2 = id('h'), f = id('f'), leaf = id('l');
    let rows = '';
    for (let i = 0; i < 9; i++) {
      const y = 380 + i * 14;
      rows += `<path d="M${-40 + i * 6} ${y} C 200 ${y - 30 - i * 2}, 560 ${y - 26 - i * 2}, ${840 - i * 6} ${y - 6}" stroke="#2f7a52" stroke-opacity="${0.35 + i * 0.05}" stroke-width="${2 + i * 0.4}" fill="none"/>`;
    }
    return `<defs>
      ${lg(sky, [[0, '#1a2557'], [.45, '#7b4a7d'], [.75, '#ee926a'], [1, '#ffd79c']])}
      ${rg(sun, [[0, '#fff8dd'], [.3, '#ffe09a'], [1, '#ffb35c', 0]])}
      ${lg(h1, [[0, '#8a6a9a'], [1, '#5a4a7a']])}
      ${lg(h2, [[0, '#3f8f64'], [1, '#1f5a40']])}
      ${lg(f, [[0, '#2d7350'], [1, '#123826']])}
      ${lg(leaf, [[0, '#c6ffd9'], [1, '#4fd8a8']])}
    </defs>
    <rect width="800" height="500" fill="url(#${sky})"/>
    ${stars(40, 150, 21)}
    <circle cx="560" cy="300" r="190" fill="url(#${sun})" class="glow"/>
    <circle cx="560" cy="300" r="46" fill="#fff4d2"/>
    <path d="M0 300 C 140 250 260 290 380 270 S 640 240 800 280 V500 H0Z" fill="url(#${h1})" opacity=".8" class="drift-slow"/>
    <path d="M0 340 C 160 300 300 330 440 318 S 700 300 800 330 V500 H0Z" fill="url(#${h2})"/>
    <path d="M0 380 C 220 340 560 340 800 370 V500 H0Z" fill="url(#${f})"/>
    ${rows}
    <g class="sway" style="transform-origin:250px 322px">
      <path d="M250 324 C 250 300 248 286 250 270" stroke="#e9f7ec" stroke-width="4" stroke-linecap="round" fill="none"/>
      <path d="M250 290 C 232 290 222 278 220 264 C 238 264 248 274 250 290Z" fill="url(#${leaf})"/>
      <path d="M250 280 C 268 278 278 266 280 252 C 262 252 252 262 250 280Z" fill="url(#${leaf})"/>
    </g>
    <circle cx="250" cy="300" r="40" fill="#c9ffd9" opacity=".12" class="glow"/>`;
  },

  /* 2 · Fire and clay: flames on one side, the earth's clay on the other, a beam of light between. */
  2() {
    const sky = id('s'), fl1 = id('f'), fl2 = id('f'), c1 = id('c'), c2 = id('c'), c3 = id('c'), beam = id('b');
    const r = rng(5);
    let embers = '';
    for (let i = 0; i < 22; i++) {
      embers += `<circle cx="${(60 + r() * 280).toFixed(0)}" cy="${(160 + r() * 260).toFixed(0)}" r="${(1.5 + r() * 2.5).toFixed(1)}" fill="#ffcf7a" class="ember" style="animation-delay:${(r() * 5).toFixed(2)}s"/>`;
    }
    return `<defs>
      ${lg(sky, [[0, '#0e050d'], [.55, '#3a0f1e'], [1, '#8f3020']])}
      ${lg(fl1, [[0, '#fff0b0'], [.35, '#ffb347'], [1, '#d8401f']])}
      ${lg(fl2, [[0, '#ff9a4a'], [1, '#9a1f1a']])}
      ${lg(c1, [[0, '#d18a5e'], [1, '#a4613f']])}
      ${lg(c2, [[0, '#9a5638'], [1, '#6e3a26']])}
      ${lg(c3, [[0, '#5e3121'], [1, '#2c150f']])}
      ${lg(beam, [[0, '#fff4d0', .55], [1, '#fff4d0', 0]])}
    </defs>
    <rect width="800" height="500" fill="url(#${sky})"/>
    ${stars(30, 180, 8)}
    <path d="M370 0 L430 0 L520 500 L280 500Z" fill="url(#${beam})" class="glow"/>
    <g class="flicker-group">
      <path d="M60 500 C 20 400 90 330 110 260 C 130 320 170 330 160 250 C 200 300 250 340 230 210 C 290 280 340 360 320 500Z" fill="url(#${fl2})"/>
      <path d="M100 500 C 80 420 130 370 150 310 C 165 350 190 360 190 300 C 220 340 270 380 260 500Z" fill="url(#${fl1})"/>
      <path d="M150 500 C 140 450 170 420 185 380 C 195 410 215 420 215 390 C 235 420 245 460 235 500Z" fill="#fff4c4" opacity=".85"/>
    </g>
    ${embers}
    <path d="M360 500 C 400 420 420 350 480 326 C 560 300 660 298 800 318 V500Z" fill="url(#${c1})"/>
    <path d="M400 420 C 420 360 440 340 480 326 C 560 300 660 298 800 318" stroke="#ffd9a8" stroke-opacity=".55" stroke-width="2.5" fill="none"/>
    <path d="M470 390 C 560 360 680 356 800 372 V500 H470Z" fill="url(#${c2})"/>
    <path d="M470 390 C 560 360 680 356 800 372" stroke="#ffd9a8" stroke-opacity=".35" stroke-width="2" fill="none"/>
    <path d="M520 444 C 600 422 720 420 800 430 V500 H520Z" fill="url(#${c3})"/>
    <path d="M560 350 C 580 344 600 346 612 352 M680 336 C 700 330 724 332 736 338 M600 410 C 630 402 660 404 676 410" stroke="#5e3121" stroke-opacity=".5" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  },

  /* 3 · The oath: four roads meet at one point under a watching sky. */
  3() {
    const sky = id('s'), g = id('g'), road = id('r'), ground = id('d'), glow = id('w');
    const roads = [
      'M-60 500 L 395 300 L 405 300 L 140 500Z',
      'M860 500 L 405 300 L 395 300 L 660 500Z',
      'M-60 330 L 398 298 L 398 302 L -60 380Z',
      'M860 330 L 402 298 L 402 302 L 860 380Z'
    ];
    return `<defs>
      ${lg(sky, [[0, '#040720'], [.7, '#16205c'], [1, '#2d3f8a']])}
      ${lg(ground, [[0, '#121a48'], [1, '#05081c']])}
      ${lg(road, [[0, '#ffd27a', .9], [1, '#ffd27a', .15]], 0, 0)}
      ${rg(g, [[0, '#ffe7a6'], [.4, '#ffd27a', .5], [1, '#ffd27a', 0]])}
      ${rg(glow, [[0, '#8f7bff', .4], [1, '#8f7bff', 0]])}
    </defs>
    <rect width="800" height="500" fill="url(#${sky})"/>
    ${stars(170, 290, 13)}
    <ellipse cx="400" cy="140" rx="380" ry="120" fill="url(#${glow})" class="glow"/>
    <path d="M0 300 H800 V500 H0Z" fill="url(#${ground})"/>
    <path d="M0 300 L60 270 L120 290 L190 250 L250 292 L300 300Z" fill="#0a0f33"/>
    <path d="M500 300 L560 262 L620 288 L690 240 L750 280 L800 268 V300Z" fill="#0a0f33"/>
    ${roads.map(d => `<path d="${d}" fill="#ffd27a" opacity=".16"/>`).join('')}
    ${roads.map(d => `<path d="${d}" fill="none" stroke="#ffd27a" stroke-opacity=".55" stroke-width="1.5" class="flow"/>`).join('')}
    <circle cx="400" cy="300" r="120" fill="url(#${g})" class="glow"/>
    <circle cx="400" cy="300" r="9" fill="#fff6d6"/>`;
  },

  /* 4 · The command and the small step: stepping stones lead toward a tree inside a quiet boundary. */
  4() {
    const sky = id('s'), b1 = id('b'), b2 = id('b'), tree = id('t'), halo = id('h'), stone = id('p');
    let stones = '';
    const pts = [[400, 470, 46], [380, 425, 38], [410, 388, 31], [392, 357, 25], [404, 332, 20], [398, 313, 16]];
    pts.forEach(([x, y, w], i) => {
      stones += `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${w * 0.36}" fill="url(#${stone})" opacity="${1 - i * 0.15}"/>`;
    });
    return `<defs>
      ${lg(sky, [[0, '#123a4a'], [.6, '#2f8a7a'], [1, '#bfe9c9']])}
      ${lg(b1, [[0, '#2f9a6e'], [1, '#146046']])}
      ${lg(b2, [[0, '#1b6a4e'], [1, '#08291f']])}
      ${rg(tree, [[0, '#d4ffe0'], [.6, '#4fd8a8'], [1, '#1d7a5a']], .5, .4, .6)}
      ${rg(halo, [[0, '#fff1c2', .5], [1, '#fff1c2', 0]])}
      ${lg(stone, [[0, '#e9e2d0'], [1, '#9a9282']])}
    </defs>
    <rect width="800" height="500" fill="url(#${sky})"/>
    ${stars(20, 120, 4)}
    <path d="M0 260 C 120 220 220 250 320 236 S 560 210 800 240 V500 H0Z" fill="url(#${b1})" opacity=".85"/>
    <circle cx="400" cy="200" r="150" fill="url(#${halo})" class="glow"/>
    <g class="sway" style="transform-origin:400px 290px">
      <path d="M400 292 C 398 260 394 240 390 222 M402 292 C 404 262 410 246 416 230" stroke="#6b4632" stroke-width="7" stroke-linecap="round" fill="none"/>
      <ellipse cx="400" cy="196" rx="74" ry="54" fill="url(#${tree})"/>
      <ellipse cx="352" cy="220" rx="38" ry="28" fill="url(#${tree})"/>
      <ellipse cx="448" cy="218" rx="40" ry="29" fill="url(#${tree})"/>
      <circle cx="380" cy="196" r="6" fill="#ffcf73"/><circle cx="424" cy="182" r="6" fill="#ffcf73"/><circle cx="440" cy="214" r="6" fill="#ffcf73"/><circle cx="364" cy="224" r="5" fill="#ffcf73"/>
    </g>
    <ellipse cx="400" cy="296" rx="150" ry="26" fill="none" stroke="#fff4cf" stroke-opacity=".7" stroke-width="2" stroke-dasharray="6 8" class="flow"/>
    <path d="M0 300 C 160 280 300 300 400 296 C 520 292 640 280 800 300 V500 H0Z" fill="url(#${b2})"/>
    ${stones}`;
  },

  /* 5 · The whisper: wind curls around a bright fruit in a twilight garden. */
  5() {
    const sky = id('s'), hill = id('h'), fruit = id('f'), halo = id('a'), tree = id('t');
    const wisps = [
      'M-20 260 C 120 200 200 320 320 250 S 470 150 560 230 S 700 300 820 220',
      'M-20 320 C 140 280 240 360 360 300 S 520 230 620 290 S 740 330 820 300',
      'M60 180 C 180 140 260 220 360 190 S 520 120 640 170'
    ];
    return `<defs>
      ${lg(sky, [[0, '#120d33'], [.55, '#3b2a6e'], [1, '#a76a9e']])}
      ${lg(hill, [[0, '#2a2158'], [1, '#0e0a24']])}
      ${rg(fruit, [[0, '#fff6cf'], [.5, '#ffd27a'], [1, '#d98a2a']], .35, .35, .7)}
      ${rg(halo, [[0, '#ffd27a', .45], [1, '#ffd27a', 0]])}
      ${rg(tree, [[0, '#7c6ad9'], [1, '#2c2370']], .5, .4, .6)}
    </defs>
    <rect width="800" height="500" fill="url(#${sky})"/>
    ${stars(80, 260, 17)}
    <path d="M0 360 C 160 320 300 350 420 340 S 660 310 800 340 V500 H0Z" fill="url(#${hill})"/>
    <path d="M398 360 C 396 320 392 300 388 280 M402 360 C 404 322 410 302 416 286" stroke="#1a1238" stroke-width="8" stroke-linecap="round" fill="none"/>
    <ellipse cx="400" cy="250" rx="90" ry="62" fill="url(#${tree})" opacity=".9"/>
    <circle cx="430" cy="262" r="70" fill="url(#${halo})" class="glow"/>
    <circle cx="430" cy="262" r="15" fill="url(#${fruit})"/>
    ${wisps.map((d, i) => `<path d="${d}" fill="none" stroke="#e6dcff" stroke-opacity="${0.55 - i * 0.12}" stroke-width="${3 - i * 0.6}" stroke-linecap="round" stroke-dasharray="40 26" class="wisp" style="animation-delay:${i * -2}s"/>`).join('')}
    <path d="M0 430 C 200 410 600 440 800 420 V500 H0Z" fill="#07051a"/>`;
  },

  /* 6 · Forgetting: mist over a path, a lantern burning low, a loose thread drifting away. */
  6() {
    const sky = id('s'), fog = id('f'), ground = id('g'), lamp = id('l'), blur = id('z');
    return `<defs>
      ${lg(sky, [[0, '#0b1430'], [.6, '#24365e'], [1, '#5d7396']])}
      ${lg(fog, [[0, '#cfd9ee', 0], [.5, '#cfd9ee', .35], [1, '#cfd9ee', 0]], 1, 0)}
      ${lg(ground, [[0, '#1c2a4a'], [1, '#070d1f']])}
      ${rg(lamp, [[0, '#ffe3a0', .7], [1, '#ffe3a0', 0]])}
      <filter id="${blur}" x="-20%" y="-100%" width="140%" height="300%"><feGaussianBlur stdDeviation="18"/></filter>
    </defs>
    <rect width="800" height="500" fill="url(#${sky})"/>
    ${stars(50, 200, 29)}
    <circle cx="160" cy="110" r="28" fill="#dfe8ff" opacity=".35"/>
    <path d="M0 320 C 200 290 420 330 800 300 V500 H0Z" fill="#2a3b62" opacity=".7"/>
    <g class="fog" filter="url(#${blur})"><ellipse cx="200" cy="285" rx="320" ry="26" fill="#cfd9ee" opacity=".3"/><ellipse cx="640" cy="275" rx="280" ry="22" fill="#cfd9ee" opacity=".25"/></g>
    <path d="M0 370 C 220 340 520 370 800 350 V500 H0Z" fill="url(#${ground})"/>
    <path d="M330 500 C 360 440 420 410 470 372 L 486 372 C 440 412 400 450 390 500Z" fill="#33456e" opacity=".8"/>
    <g class="fog fog-2" filter="url(#${blur})"><ellipse cx="300" cy="380" rx="380" ry="30" fill="#cfd9ee" opacity=".28"/><ellipse cx="720" cy="392" rx="260" ry="24" fill="#cfd9ee" opacity=".22"/></g>
    <path d="M560 400 V300" stroke="#0a1022" stroke-width="5"/>
    <path d="M546 298 H574 L570 288 H550Z" fill="#0a1022"/>
    <rect x="550" y="298" width="20" height="26" rx="4" fill="#ffd27a" opacity=".35" class="dim-lamp"/>
    <circle cx="560" cy="312" r="44" fill="url(#${lamp})" class="dim-lamp"/>
    <path d="M572 316 C 610 300 600 250 640 230 S 700 170 730 120 S 760 60 790 30" stroke="#f3c66b" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-dasharray="3 9" class="thread"/>`;
  },

  /* 7 · The fall: leaves come down under a deep red sky. */
  7() {
    const sky = id('s'), ground = id('g'), leaf = id('l'), glow = id('w');
    const r = rng(41);
    let leaves = '';
    for (let i = 0; i < 16; i++) {
      const x = (80 + r() * 640).toFixed(0), y = (40 + r() * 300).toFixed(0), s = (0.6 + r() * 0.8).toFixed(2), rot = (r() * 360).toFixed(0);
      leaves += `<g class="leaf" style="animation-delay:${(r() * -9).toFixed(2)}s;--dx:${(r() * 80 - 40).toFixed(0)}px"><path transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" d="M0 -14 C 10 -8 10 6 0 14 C -10 6 -10 -8 0 -14Z" fill="url(#${leaf})"/></g>`;
    }
    return `<defs>
      ${lg(sky, [[0, '#14060f'], [.5, '#4a1225'], [1, '#a43a2e']])}
      ${lg(ground, [[0, '#2a0d16'], [1, '#0b0307']])}
      ${lg(leaf, [[0, '#ffb066'], [1, '#c4472b']])}
      ${rg(glow, [[0, '#ff9a6b', .35], [1, '#ff9a6b', 0]])}
    </defs>
    <rect width="800" height="500" fill="url(#${sky})"/>
    ${stars(30, 160, 33)}
    <ellipse cx="400" cy="380" rx="420" ry="160" fill="url(#${glow})"/>
    <path d="M400 400 C 396 330 380 280 350 230 M400 330 C 430 290 470 260 520 240 M392 300 C 360 280 320 270 280 268 M380 270 C 380 240 390 210 410 180 M470 262 C 480 240 500 220 530 210" stroke="#1a0710" stroke-width="9" stroke-linecap="round" fill="none"/>
    <path d="M0 400 C 200 380 600 410 800 390 V500 H0Z" fill="url(#${ground})"/>
    <g opacity=".85">${[[200, 410], [260, 430], [540, 420], [610, 440], [330, 445]].map(([x, y], i) => `<path transform="translate(${x} ${y}) rotate(${i * 50}) scale(.8)" d="M0 -14 C 10 -8 10 6 0 14 C -10 6 -10 -8 0 -14Z" fill="#8a2f22"/>`).join('')}</g>
    ${leaves}`;
  },

  /* 8 · The way back: night giving way to dawn, a path climbing toward the light. */
  8() {
    const sky = id('s'), sun = id('u'), h1 = id('h'), h2 = id('h'), path = id('p');
    let rays = '';
    for (let i = 0; i < 12; i++) {
      const a = (-160 + i * 12) * Math.PI / 180;
      rays += `<path d="M400 230 L ${(400 + Math.cos(a) * 520).toFixed(0)} ${(230 + Math.sin(a) * 520).toFixed(0)}" stroke="#ffe2a6" stroke-opacity=".12" stroke-width="18"/>`;
    }
    return `<defs>
      ${lg(sky, [[0, '#0b0f33'], [.45, '#4a3a7a'], [.75, '#e88a7a'], [1, '#ffd79a']])}
      ${rg(sun, [[0, '#fff8de'], [.3, '#ffe2a6', .8], [1, '#ffd27a', 0]])}
      ${lg(h1, [[0, '#6a4a7a'], [1, '#3a2a55']])}
      ${lg(h2, [[0, '#2a2048'], [1, '#0c0920']])}
      ${lg(path, [[0, '#ffe2a6'], [1, '#f3c66b', .4]])}
    </defs>
    <rect width="800" height="500" fill="url(#${sky})"/>
    ${stars(70, 140, 51)}
    <g class="rays">${rays}</g>
    <circle cx="400" cy="230" r="170" fill="url(#${sun})" class="glow"/>
    <path d="M0 290 C 120 260 260 240 400 236 S 680 262 800 286 V500 H0Z" fill="url(#${h1})"/>
    <path d="M0 360 C 160 330 280 300 400 300 S 660 340 800 350 V500 H0Z" fill="url(#${h2})"/>
    <path d="M300 500 C 340 450 480 440 450 400 C 420 360 360 350 390 318 C 404 304 400 300 400 296 L 404 296 C 408 304 420 318 404 330 C 380 356 450 366 480 404 C 520 452 400 470 380 500Z" fill="url(#${path})" opacity=".85"/>
    <circle cx="400" cy="292" r="6" fill="#fff8de"/>`;
  },

  /* 9 · The enmity continues: a long road to the horizon between two ranges, under a guiding star. */
  9() {
    const sky = id('s'), m1 = id('m'), m2 = id('m'), road = id('r'), star = id('t');
    let posts = '';
    for (let i = 0; i < 7; i++) {
      const t = i / 7;
      const y = 500 - t * 200, x1 = 400 - (1 - t) * 210, x2 = 400 + (1 - t) * 210, s = 1 - t * 0.85;
      posts += `<circle cx="${x1.toFixed(0)}" cy="${y.toFixed(0)}" r="${(5 * s).toFixed(1)}" fill="#ffd27a" class="post" style="animation-delay:${i * 0.3}s"/><circle cx="${x2.toFixed(0)}" cy="${y.toFixed(0)}" r="${(5 * s).toFixed(1)}" fill="#ffd27a" class="post" style="animation-delay:${i * 0.3}s"/>`;
    }
    return `<defs>
      ${lg(sky, [[0, '#04061c'], [.7, '#1a1a5a'], [1, '#3d3590']])}
      ${lg(m1, [[0, '#3a2f8a'], [1, '#120f3a']])}
      ${lg(m2, [[0, '#24206a'], [1, '#0a0826']])}
      ${lg(road, [[0, '#ffd27a', .7], [1, '#ffd27a', .05]], 0, 0)}
      ${rg(star, [[0, '#fffbe6'], [.2, '#ffe7a6', .8], [1, '#ffd27a', 0]])}
    </defs>
    <rect width="800" height="500" fill="url(#${sky})"/>
    ${stars(180, 300, 61)}
    <circle cx="400" cy="110" r="110" fill="url(#${star})" class="glow"/>
    <path d="M400 60 L408 102 L450 110 L408 118 L400 160 L392 118 L350 110 L392 102Z" fill="#fffbe6"/>
    <path d="M0 300 L70 220 L130 260 L200 170 L270 250 L330 290 L380 300 V500 H0Z" fill="url(#${m1})"/>
    <path d="M800 300 L730 230 L670 262 L600 180 L530 252 L470 290 L420 300 V500 H800Z" fill="url(#${m1})"/>
    <path d="M0 340 L90 300 L170 330 L260 296 L380 300 V500 H0Z" fill="url(#${m2})"/>
    <path d="M800 340 L710 296 L630 330 L540 300 L420 300 V500 H800Z" fill="url(#${m2})"/>
    <path d="M396 300 L404 300 L620 500 L180 500Z" fill="#0b0a2a"/>
    <path d="M396 300 L404 300 L620 500 L180 500Z" fill="url(#${road})" opacity=".35"/>
    <path d="M400 300 V500" stroke="#ffd27a" stroke-opacity=".6" stroke-width="2" stroke-dasharray="10 14" class="flow"/>
    ${posts}`;
  }
};

export function levelScene(n, cls = '') {
  return `<svg class="level-scene ${cls}" viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${SCENES[n]()}</svg>`;
}

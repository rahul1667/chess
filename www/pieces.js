// RoyalChess — Top-Down Realistic 3D Carved Staunton Chess Pieces
// Overhead 3D perspective with stepped circular pedestals, glossy Pearl-Ivory & Midnight-Slate lacquer,
// specular rim highlights, sculpted crowns/heads, and soft directional studio drop shadows.

(function () {
  const wDefs = (id) => `
    <defs>
      <radialGradient id="wBase-${id}" cx="35%" cy="28%" r="72%">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="45%" stop-color="#F1E8D6"/>
        <stop offset="82%" stop-color="#C9B798"/>
        <stop offset="100%" stop-color="#8C7756"/>
      </radialGradient>
      <radialGradient id="wRing-${id}" cx="38%" cy="30%" r="68%">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="55%" stop-color="#E7DAC1"/>
        <stop offset="100%" stop-color="#9A8462"/>
      </radialGradient>
      <radialGradient id="wTop-${id}" cx="34%" cy="26%" r="72%">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="38%" stop-color="#F7F0E2"/>
        <stop offset="78%" stop-color="#D7C4A4"/>
        <stop offset="100%" stop-color="#A6906B"/>
      </radialGradient>
      <radialGradient id="wSpec-${id}" cx="32%" cy="28%" r="55%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.95"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="wShad-${id}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#000000" stop-opacity="0.52"/>
        <stop offset="68%" stop-color="#000000" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="24" cy="26.5" rx="18.2" ry="17.2" fill="url(#wShad-${id})"/>
  `;

  const bDefs = (id) => `
    <defs>
      <radialGradient id="bBase-${id}" cx="34%" cy="26%" r="74%">
        <stop offset="0%" stop-color="#6A7C8E"/>
        <stop offset="38%" stop-color="#3A4654"/>
        <stop offset="78%" stop-color="#1A2129"/>
        <stop offset="100%" stop-color="#090C10"/>
      </radialGradient>
      <radialGradient id="bRing-${id}" cx="36%" cy="28%" r="70%">
        <stop offset="0%" stop-color="#7D91A6"/>
        <stop offset="48%" stop-color="#323E4B"/>
        <stop offset="100%" stop-color="#10151B"/>
      </radialGradient>
      <radialGradient id="bTop-${id}" cx="34%" cy="24%" r="72%">
        <stop offset="0%" stop-color="#8FA3B8"/>
        <stop offset="34%" stop-color="#485666"/>
        <stop offset="72%" stop-color="#1E2630"/>
        <stop offset="100%" stop-color="#0B0F14"/>
      </radialGradient>
      <radialGradient id="bSpec-${id}" cx="32%" cy="26%" r="55%">
        <stop offset="0%" stop-color="#E8F2FC" stop-opacity="0.7"/>
        <stop offset="100%" stop-color="#E8F2FC" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="bShad-${id}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#000000" stop-opacity="0.62"/>
        <stop offset="68%" stop-color="#000000" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="24" cy="26.5" rx="18.6" ry="17.5" fill="url(#bShad-${id})"/>
  `;

  const wrap = (inner) => `<svg viewBox="0 0 46 46" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;

  function pawn(color) {
    const isW = color === 'w';
    const id = `${color}p`;
    const pfx = isW ? 'w' : 'b';
    const stroke = isW ? '#6B583E' : '#080B0F';
    const ringLine = isW ? '#B6A17E' : '#586A7D';
    return wrap(`${isW ? wDefs(id) : bDefs(id)}
      <circle cx="23" cy="23" r="15.2" fill="url(#${pfx}Base-${id})" stroke="${stroke}" stroke-width="0.9"/>
      <circle cx="23" cy="22.8" r="12.2" fill="url(#${pfx}Ring-${id})" stroke="${ringLine}" stroke-width="0.7"/>
      <circle cx="23" cy="22.4" r="9.4" fill="url(#${pfx}Base-${id})" stroke="${ringLine}" stroke-width="0.6"/>
      <circle cx="23" cy="21.8" r="7.4" fill="url(#${pfx}Top-${id})" stroke="${stroke}" stroke-width="0.65"/>
      <ellipse cx="20.4" cy="19.1" rx="3.4" ry="2.4" fill="url(#${pfx}Spec-${id})" transform="rotate(-28 20.4 19.1)"/>
    `);
  }

  function rook(color) {
    const isW = color === 'w';
    const id = `${color}r`;
    const pfx = isW ? 'w' : 'b';
    const stroke = isW ? '#6B583E' : '#080B0F';
    const ringLine = isW ? '#B6A17E' : '#586A7D';
    const recess = isW ? '#9B8562' : '#0E1319';
    // 6-merlon castle turret seen from top
    let merlons = '';
    for (let i = 0; i < 6; i++) {
      const ang = i * 60;
      merlons += `<path d="M18.6 9.8 h8.8 l1 4.6 h-10.8 z" fill="url(#${pfx}Top-${id})" stroke="${stroke}" stroke-width="0.65" transform="rotate(${ang} 23 22.5)"/>`;
    }
    return wrap(`${isW ? wDefs(id) : bDefs(id)}
      <circle cx="23" cy="23.2" r="17" fill="url(#${pfx}Base-${id})" stroke="${stroke}" stroke-width="0.95"/>
      <circle cx="23" cy="22.9" r="14.2" fill="url(#${pfx}Ring-${id})" stroke="${ringLine}" stroke-width="0.65"/>
      <circle cx="23" cy="22.5" r="12.6" fill="${recess}" stroke="${stroke}" stroke-width="0.6"/>
      ${merlons}
      <circle cx="23" cy="22.5" r="7.9" fill="url(#${pfx}Base-${id})" stroke="${ringLine}" stroke-width="0.65"/>
      <circle cx="23" cy="22.5" r="5.6" fill="${recess}" opacity="0.65"/>
      <ellipse cx="19.5" cy="18.2" rx="4.2" ry="2.6" fill="url(#${pfx}Spec-${id})" transform="rotate(-24 19.5 18.2)"/>
    `);
  }

  function knight(color) {
    const isW = color === 'w';
    const id = `${color}n`;
    const pfx = isW ? 'w' : 'b';
    const stroke = isW ? '#6B583E' : '#080B0F';
    const ringLine = isW ? '#B6A17E' : '#586A7D';
    const mane = isW ? '#D4C19E' : '#182028';
    const eye = isW ? '#5C4529' : '#B8CBE0';
    return wrap(`${isW ? wDefs(id) : bDefs(id)}
      <circle cx="23" cy="23.2" r="16.8" fill="url(#${pfx}Base-${id})" stroke="${stroke}" stroke-width="0.95"/>
      <circle cx="23" cy="22.8" r="13.8" fill="url(#${pfx}Ring-${id})" stroke="${ringLine}" stroke-width="0.65"/>
      <!-- Sculpted top-down horse neck & mane -->
      <path d="M13.5 29.8 C12.5 22.8 14.5 15.2 21.8 11.4 C24.6 9.9 28.4 9.6 30.2 11.5 C31.4 12.8 30.6 15.2 29.4 16.5 L31.2 20.6 C32.6 24.4 31.2 31.4 26.8 34.4 C22.4 36.2 15.5 34.6 13.5 29.8 Z" fill="url(#${pfx}Top-${id})" stroke="${stroke}" stroke-width="0.9"/>
      <!-- Mane ridge -->
      <path d="M17.2 31.2 C16.4 25 18.4 18.6 23.6 14.6 C24.8 15.4 24.2 17.6 22.6 19.6 C20.8 22.2 20.2 26.6 20.8 31.2 Z" fill="${mane}" stroke="${stroke}" stroke-width="0.5"/>
      <!-- Ears -->
      <path d="M23.5 12.8 L22.2 8.2 L26.2 11.2 Z" fill="url(#${pfx}Top-${id})" stroke="${stroke}" stroke-width="0.65"/>
      <path d="M27.4 13.8 L30.2 9.4 L29.8 14.6 Z" fill="url(#${pfx}Top-${id})" stroke="${stroke}" stroke-width="0.65"/>
      <!-- Snout highlight & crest -->
      <path d="M24.2 15.8 C27.8 17.4 30.2 22.2 28.8 27.6 C27.8 30.4 25.4 32 23.2 31.4" fill="none" stroke="${ringLine}" stroke-width="0.85" stroke-linecap="round"/>
      <ellipse cx="26.4" cy="24.2" rx="3.2" ry="4.8" fill="url(#${pfx}Spec-${id})" transform="rotate(14 26.4 24.2)"/>
      <circle cx="28.2" cy="18.2" r="0.95" fill="${eye}"/>
      <circle cx="24.2" cy="28.4" r="0.85" fill="${stroke}" opacity="0.55"/>
    `);
  }

  function bishop(color) {
    const isW = color === 'w';
    const id = `${color}b`;
    const pfx = isW ? 'w' : 'b';
    const stroke = isW ? '#6B583E' : '#080B0F';
    const ringLine = isW ? '#B6A17E' : '#586A7D';
    const notch = isW ? '#8C7450' : '#0C1117';
    return wrap(`${isW ? wDefs(id) : bDefs(id)}
      <circle cx="23" cy="23.2" r="16.8" fill="url(#${pfx}Base-${id})" stroke="${stroke}" stroke-width="0.95"/>
      <circle cx="23" cy="22.8" r="13.8" fill="url(#${pfx}Ring-${id})" stroke="${ringLine}" stroke-width="0.65"/>
      <!-- Mitre dome -->
      <circle cx="23" cy="22.3" r="10.4" fill="url(#${pfx}Top-${id})" stroke="${stroke}" stroke-width="0.8"/>
      <!-- Classic diagonal miter cut -->
      <path d="M16.4 28.6 L29.4 16.0" stroke="${notch}" stroke-width="2.1" stroke-linecap="round"/>
      <path d="M16.4 28.6 L29.4 16.0" stroke="${ringLine}" stroke-width="0.6" stroke-linecap="round" transform="translate(0.9,0.9)"/>
      <!-- Finial orb on top -->
      <circle cx="23" cy="22.3" r="3.4" fill="url(#${pfx}Top-${id})" stroke="${stroke}" stroke-width="0.7"/>
      <ellipse cx="19.6" cy="18.2" rx="4" ry="2.6" fill="url(#${pfx}Spec-${id})" transform="rotate(-32 19.6 18.2)"/>
      <circle cx="21.9" cy="21.2" r="1.1" fill="#FFFFFF" opacity="${isW ? '0.92' : '0.55'}"/>
    `);
  }

  function queen(color) {
    const isW = color === 'w';
    const id = `${color}q`;
    const pfx = isW ? 'w' : 'b';
    const stroke = isW ? '#6B583E' : '#080B0F';
    const ringLine = isW ? '#B6A17E' : '#586A7D';
    let points = '';
    for (let i = 0; i < 10; i++) {
      const a = (i * 36 * Math.PI) / 180;
      const px = 23 + Math.cos(a) * 14.5;
      const py = 22.8 + Math.sin(a) * 14.5;
      points += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.15" fill="url(#${pfx}Top-${id})" stroke="${stroke}" stroke-width="0.55"/>`;
    }
    let rays = '';
    for (let i = 0; i < 10; i++) {
      const ang = i * 36;
      rays += `<path d="M21.2 22.8 L23 9.2 L24.8 22.8 Z" fill="url(#${pfx}Ring-${id})" stroke="${stroke}" stroke-width="0.45" transform="rotate(${ang} 23 22.8)"/>`;
    }
    return wrap(`${isW ? wDefs(id) : bDefs(id)}
      <circle cx="23" cy="23.2" r="17.8" fill="url(#${pfx}Base-${id})" stroke="${stroke}" stroke-width="1"/>
      <circle cx="23" cy="22.8" r="15.2" fill="url(#${pfx}Ring-${id})" stroke="${ringLine}" stroke-width="0.65"/>
      ${rays}
      ${points}
      <circle cx="23" cy="22.8" r="8.8" fill="url(#${pfx}Base-${id})" stroke="${stroke}" stroke-width="0.7"/>
      <circle cx="23" cy="22.8" r="5.6" fill="url(#${pfx}Top-${id})" stroke="${ringLine}" stroke-width="0.65"/>
      <circle cx="23" cy="22.8" r="2.6" fill="${isW ? '#FFFFFF' : '#AFC3D6'}" stroke="${stroke}" stroke-width="0.55"/>
      <ellipse cx="19.6" cy="18.6" rx="4.4" ry="2.7" fill="url(#${pfx}Spec-${id})" transform="rotate(-26 19.6 18.6)"/>
    `);
  }

  function king(color) {
    const isW = color === 'w';
    const id = `${color}k`;
    const pfx = isW ? 'w' : 'b';
    const stroke = isW ? '#6B583E' : '#080B0F';
    const ringLine = isW ? '#B6A17E' : '#586A7D';
    const crossFill = isW ? '#FAF3E6' : '#8FA4B8';
    return wrap(`${isW ? wDefs(id) : bDefs(id)}
      <circle cx="23" cy="23.2" r="18.1" fill="url(#${pfx}Base-${id})" stroke="${stroke}" stroke-width="1"/>
      <circle cx="23" cy="22.8" r="15.3" fill="url(#${pfx}Ring-${id})" stroke="${ringLine}" stroke-width="0.7"/>
      <circle cx="23" cy="22.6" r="12.2" fill="url(#${pfx}Base-${id})" stroke="${stroke}" stroke-width="0.7"/>
      <circle cx="23" cy="22.4" r="9.4" fill="url(#${pfx}Top-${id})" stroke="${ringLine}" stroke-width="0.65"/>
      <!-- Bold royal 3D cross on crown -->
      <path d="M21 15.2 h4 v5.4 h5.4 v4 h-5.4 v5.4 h-4 v-5.4 h-5.4 v-4 h5.4 z" fill="${crossFill}" stroke="${stroke}" stroke-width="0.85" stroke-linejoin="round"/>
      <ellipse cx="19.2" cy="17.8" rx="4.4" ry="2.6" fill="url(#${pfx}Spec-${id})" transform="rotate(-26 19.2 17.8)"/>
    `);
  }

  window.CHESS_PIECES = {
    wp: pawn('w'),
    wn: knight('w'),
    wb: bishop('w'),
    wr: rook('w'),
    wq: queen('w'),
    wk: king('w'),
    bp: pawn('b'),
    bn: knight('b'),
    bb: bishop('b'),
    br: rook('b'),
    bq: queen('b'),
    bk: king('b'),
  };
})();

// RoyalChess — Sculpted 3D-Shaded Staunton Chess Pieces (Infinite-Res Vector SVG)
// Multi-stop glossy Ivory & Polished Ebony 3D cylindrical lighting, specular highlights & contact shadows.

(function () {
  const DEFS_WHITE = (id) => `
    <defs>
      <radialGradient id="w3d-${id}" cx="36%" cy="24%" r="76%" fx="32%" fy="20%">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="28%" stop-color="#FFF9EC"/>
        <stop offset="58%" stop-color="#EEDCB8"/>
        <stop offset="84%" stop-color="#CEB282"/>
        <stop offset="100%" stop-color="#A78858"/>
      </radialGradient>
      <linearGradient id="wrim-${id}" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.9"/>
        <stop offset="45%" stop-color="#F7EAD0" stop-opacity="0.25"/>
        <stop offset="100%" stop-color="#8A6B3E" stop-opacity="0.55"/>
      </linearGradient>
      <radialGradient id="wshad-${id}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#000000" stop-opacity="0.46"/>
        <stop offset="65%" stop-color="#000000" stop-opacity="0.2"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="22.5" cy="40.2" rx="14.5" ry="3.2" fill="url(#wshad-${id})"/>
  `;

  const DEFS_BLACK = (id) => `
    <defs>
      <radialGradient id="b3d-${id}" cx="34%" cy="22%" r="78%" fx="30%" fy="18%">
        <stop offset="0%" stop-color="#7B7066"/>
        <stop offset="26%" stop-color="#4A4139"/>
        <stop offset="58%" stop-color="#26201B"/>
        <stop offset="86%" stop-color="#120E0C"/>
        <stop offset="100%" stop-color="#050403"/>
      </radialGradient>
      <linearGradient id="brim-${id}" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#C8B9A6" stop-opacity="0.62"/>
        <stop offset="45%" stop-color="#5A4F46" stop-opacity="0.2"/>
        <stop offset="100%" stop-color="#050403" stop-opacity="0.5"/>
      </linearGradient>
      <radialGradient id="bshad-${id}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#000000" stop-opacity="0.58"/>
        <stop offset="68%" stop-color="#000000" stop-opacity="0.26"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="22.5" cy="40.2" rx="14.8" ry="3.4" fill="url(#bshad-${id})"/>
  `;

  const svg = (inner) => `<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;

  window.CHESS_PIECES = {
    // ---- WHITE (3D Sculpted Ivory) ----
    wp: svg(`${DEFS_WHITE('wp')}
      <g stroke="#4E3822" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22.5 8.6c-2.3 0-4.2 1.9-4.2 4.2 0 .95.32 1.82.86 2.52-1.95 1.15-3.26 3.28-3.26 5.75 0 2.08.95 3.92 2.45 5.14-3.15 1.12-7.55 5.6-7.55 13.09h23.4c0-7.49-4.4-11.97-7.55-13.09 1.5-1.22 2.45-3.06 2.45-5.14 0-2.47-1.31-4.6-3.26-5.75.54-.7.86-1.57.86-2.52 0-2.3-1.9-4.2-4.2-4.2z" fill="url(#w3d-wp)"/>
        <path d="M12.2 37.8h20.6" stroke="#8C6D42" stroke-width="1.15" opacity="0.7"/>
        <path d="M16.8 25.8c3.6 1.25 7.8 1.25 11.4 0" fill="none" stroke="#8C6D42" stroke-width="1.1" opacity="0.65"/>
        <ellipse cx="20.6" cy="11.4" rx="1.6" ry="1.15" fill="#FFFFFF" stroke="none" opacity="0.88" transform="rotate(-24 20.6 11.4)"/>
        <path d="M18.4 20.6c.2-2.2 1.6-3.6 3.2-4.2" fill="none" stroke="#FFFFFF" stroke-width="1.35" opacity="0.82"/>
        <path d="M13.8 36.2c.7-4.5 3.1-7.4 6-8.7" fill="none" stroke="#FFFFFF" stroke-width="1.5" opacity="0.72"/>
      </g>`),

    wn: svg(`${DEFS_WHITE('wn')}
      <g stroke="#4E3822" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22.1 9.6c10.6 1.1 16.5 8 15.9 29.4H14.8c0-9 10-6.5 8-21" fill="url(#w3d-wn)"/>
        <path d="M24 17.8c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" fill="url(#w3d-wn)"/>
        <path d="M15.2 38.2h22.2" stroke="#8C6D42" stroke-width="1.2" opacity="0.75"/>
        <path d="M24.2 11.4c5.4 1.4 9.5 6.3 10.6 15.5" fill="none" stroke="#FFFFFF" stroke-width="1.45" opacity="0.7"/>
        <path d="M13.4 15.2c-1.8 3.2-3.6 6.8-4.5 9.6" fill="none" stroke="#FFFFFF" stroke-width="1.35" opacity="0.78"/>
        <circle cx="9.6" cy="25.5" r="0.6" fill="#4E3822" stroke="none"/>
        <ellipse cx="14.9" cy="15.7" rx="0.65" ry="1.35" transform="rotate(30 14.9 15.7)" fill="#4E3822" stroke="none"/>
      </g>`),

    wb: svg(`${DEFS_WHITE('wb')}
      <g stroke="#4E3822" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M9 36.2c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.94 3-2 3-2z" fill="url(#w3d-wb)"/>
        <path d="M15 32.1c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" fill="url(#w3d-wb)"/>
        <circle cx="22.5" cy="7.8" r="2.6" fill="url(#w3d-wb)"/>
        <path d="M17.5 26h10M15.4 30h14.2M22.5 15.4v5.2M19.8 18h5.4" fill="none" stroke="#6E5230" stroke-width="1.35"/>
        <ellipse cx="21.4" cy="6.8" rx="0.95" ry="0.7" fill="#FFFFFF" stroke="none" opacity="0.9"/>
        <path d="M17.6 22.8c-1.1-3.5-.3-7.6 2.8-10.2" fill="none" stroke="#FFFFFF" stroke-width="1.5" opacity="0.78"/>
      </g>`),

    wr: svg(`${DEFS_WHITE('wr')}
      <g stroke="#4E3822" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M9 39h27v-3.2H9V39zM12 35.8v-4h21v4H12zM11 14V8.8h4v2.2h5V8.8h5v2.2h5V8.8h4V14" fill="url(#w3d-wr)"/>
        <path d="M34 14l-3 3H14l-3-3z" fill="url(#w3d-wr)"/>
        <path d="M31 17v12.4H14V17z" fill="url(#w3d-wr)"/>
        <path d="M31 29.4l1.6 2.4H12.4l1.6-2.4z" fill="url(#w3d-wr)"/>
        <rect x="14.5" y="17.5" width="4.4" height="11.2" fill="#FFFFFF" stroke="none" opacity="0.58"/>
        <rect x="27.2" y="17.5" width="3.3" height="11.2" fill="#9A7B4D" stroke="none" opacity="0.34"/>
        <rect x="10.2" y="36.2" width="12" height="1.4" fill="#FFFFFF" stroke="none" opacity="0.5"/>
      </g>`),

    wq: svg(`${DEFS_WHITE('wq')}
      <g stroke="#4E3822" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="6" cy="11.8" r="2.2" fill="url(#w3d-wq)"/>
        <circle cx="14" cy="8.5" r="2.2" fill="url(#w3d-wq)"/>
        <circle cx="22.5" cy="7.4" r="2.35" fill="url(#w3d-wq)"/>
        <circle cx="31" cy="8.5" r="2.2" fill="url(#w3d-wq)"/>
        <circle cx="39" cy="11.8" r="2.2" fill="url(#w3d-wq)"/>
        <path d="M9 26.2c8.5-1.5 21-1.5 27 0l2.1-12.2-7.1 11V11l-5.5 13.5-3-15-3 15L14 10.6V25L6.9 14 9 26.2z" fill="url(#w3d-wq)"/>
        <path d="M9 26.2c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" fill="url(#w3d-wq)"/>
        <path d="M11.6 30.2c3.5-1 18.3-1 21.8 0M12.2 33.7c6-1 14.6-1 20.6 0" fill="none" stroke="#8A6A3D" stroke-width="1.2"/>
        <ellipse cx="14.5" cy="24" rx="2.5" ry="6" fill="#FFFFFF" stroke="none" opacity="0.46" transform="rotate(-12 14.5 24)"/>
        <circle cx="21.7" cy="6.6" r="0.8" fill="#FFFFFF" stroke="none" opacity="0.92"/>
      </g>`),

    wk: svg(`${DEFS_WHITE('wk')}
      <g stroke="#4E3822" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22.5 11.6V5.6M19.8 8h5.4" fill="none" stroke="#6E4F27" stroke-width="2.1"/>
        <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="url(#w3d-wk)"/>
        <path d="M11.5 37c5.5 3.4 15.5 3.4 21 0v-6.8s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.3c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill="url(#w3d-wk)"/>
        <path d="M11.5 30.2c5.5-3 15.5-3 21 0M11.5 33.7c5.5-3 15.5-3 21 0M11.5 37c5.5-3 15.5-3 21 0" fill="none" stroke="#8C6D42" stroke-width="1.15"/>
        <path d="M9.6 26.8c-1.8-3.4-.8-7.4 2.4-8.4" fill="none" stroke="#FFFFFF" stroke-width="1.65" opacity="0.78"/>
        <ellipse cx="21.4" cy="14.6" rx="1.1" ry="2.2" fill="#FFFFFF" stroke="none" opacity="0.82"/>
      </g>`),

    // ---- BLACK (3D Sculpted Glossy Ebony) ----
    bp: svg(`${DEFS_BLACK('bp')}
      <g stroke="#080605" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22.5 8.6c-2.3 0-4.2 1.9-4.2 4.2 0 .95.32 1.82.86 2.52-1.95 1.15-3.26 3.28-3.26 5.75 0 2.08.95 3.92 2.45 5.14-3.15 1.12-7.55 5.6-7.55 13.09h23.4c0-7.49-4.4-11.97-7.55-13.09 1.5-1.22 2.45-3.06 2.45-5.14 0-2.47-1.31-4.6-3.26-5.75.54-.7.86-1.57.86-2.52 0-2.3-1.9-4.2-4.2-4.2z" fill="url(#b3d-bp)"/>
        <path d="M12.2 37.8h20.6" stroke="#CBBCA8" stroke-width="1.05" opacity="0.45"/>
        <path d="M16.8 25.8c3.6 1.25 7.8 1.25 11.4 0" fill="none" stroke="#CBBCA8" stroke-width="1.1" opacity="0.5"/>
        <ellipse cx="20.4" cy="11.3" rx="1.65" ry="1.15" fill="#E9DFD2" stroke="none" opacity="0.62" transform="rotate(-24 20.4 11.3)"/>
        <path d="M18.4 20.6c.2-2.2 1.6-3.6 3.2-4.2" fill="none" stroke="#DFD3C2" stroke-width="1.25" opacity="0.48"/>
        <path d="M13.8 36.2c.7-4.5 3.1-7.4 6-8.7" fill="none" stroke="#CFC1AE" stroke-width="1.3" opacity="0.38"/>
      </g>`),

    bn: svg(`${DEFS_BLACK('bn')}
      <g stroke="#080605" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22.1 9.6c10.6 1.1 16.5 8 15.9 29.4H14.8c0-9 10-6.5 8-21" fill="url(#b3d-bn)"/>
        <path d="M24 17.8c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" fill="url(#b3d-bn)"/>
        <path d="M15.2 38.2h22.2" stroke="#CBBCA8" stroke-width="1.1" opacity="0.48"/>
        <path d="M24.6 10.6c5.8 1.5 10.4 7.1 11.4 17.2 1 8.2.4 10.6.4 10.6" fill="none" stroke="#E2D6C6" stroke-width="1.45" opacity="0.46"/>
        <path d="M13.4 15.2c-1.8 3.2-3.6 6.8-4.5 9.6" fill="none" stroke="#DFD3C2" stroke-width="1.25" opacity="0.52"/>
        <circle cx="9.6" cy="25.5" r="0.65" fill="#F2E7D8" stroke="none"/>
        <ellipse cx="14.9" cy="15.7" rx="0.65" ry="1.35" transform="rotate(30 14.9 15.7)" fill="#F2E7D8" stroke="none"/>
      </g>`),

    bb: svg(`${DEFS_BLACK('bb')}
      <g stroke="#080605" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
        <path d="M9 36.2c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.94 3-2 3-2z" fill="url(#b3d-bb)"/>
        <path d="M15 32.1c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" fill="url(#b3d-bb)"/>
        <circle cx="22.5" cy="7.8" r="2.6" fill="url(#b3d-bb)"/>
        <path d="M17.5 26h10M15.4 30h14.2M22.5 15.4v5.2M19.8 18h5.4" fill="none" stroke="#EDE2D3" stroke-width="1.35" opacity="0.82"/>
        <ellipse cx="21.3" cy="6.8" rx="0.95" ry="0.7" fill="#FFFFFF" stroke="none" opacity="0.6"/>
        <path d="M17.6 22.8c-1.1-3.5-.3-7.6 2.8-10.2" fill="none" stroke="#DFD3C2" stroke-width="1.25" opacity="0.45"/>
      </g>`),

    br: svg(`${DEFS_BLACK('br')}
      <g stroke="#080605" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
        <path d="M9 39h27v-3.2H9V39zM12 35.8v-4h21v4H12zM11 14V8.8h4v2.2h5V8.8h5v2.2h5V8.8h4V14" fill="url(#b3d-br)"/>
        <path d="M34 14l-3 3H14l-3-3z" fill="url(#b3d-br)"/>
        <path d="M31 17v12.4H14V17z" fill="url(#b3d-br)"/>
        <path d="M31 29.4l1.6 2.4H12.4l1.6-2.4z" fill="url(#b3d-br)"/>
        <rect x="14.5" y="17.5" width="4.4" height="11.2" fill="#E9DFD2" stroke="none" opacity="0.26"/>
        <path d="M12 35.6h21M13 31.6h19M14 29.3h17M14 16.8h17M11 14h23" fill="none" stroke="#E8DCCB" stroke-width="1.1" opacity="0.65"/>
      </g>`),

    bq: svg(`${DEFS_BLACK('bq')}
      <g stroke="#080605" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="6" cy="11.8" r="2.2" fill="url(#b3d-bq)"/>
        <circle cx="14" cy="8.5" r="2.2" fill="url(#b3d-bq)"/>
        <circle cx="22.5" cy="7.4" r="2.35" fill="url(#b3d-bq)"/>
        <circle cx="31" cy="8.5" r="2.2" fill="url(#b3d-bq)"/>
        <circle cx="39" cy="11.8" r="2.2" fill="url(#b3d-bq)"/>
        <path d="M9 26.2c8.5-1.5 21-1.5 27 0l2.1-12.2-7.1 11V11l-5.5 13.5-3-15-3 15L14 10.6V25L6.9 14 9 26.2z" fill="url(#b3d-bq)"/>
        <path d="M9 26.2c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" fill="url(#b3d-bq)"/>
        <path d="M11 38.4a35 35 1 0 0 23 0M11 29.4a35 35 1 0 1 23 0M12.5 31.8h20M11.6 34.7a35 35 1 0 0 21.8 0" fill="none" stroke="#EDE2D3" stroke-width="1.15" opacity="0.68"/>
        <ellipse cx="14.5" cy="24" rx="2.4" ry="5.5" fill="#E8DCCB" stroke="none" opacity="0.22" transform="rotate(-12 14.5 24)"/>
        <circle cx="21.7" cy="6.6" r="0.8" fill="#FFFFFF" stroke="none" opacity="0.68"/>
      </g>`),

    bk: svg(`${DEFS_BLACK('bk')}
      <g stroke="#080605" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22.5 11.6V5.6M19.8 8h5.4" fill="none" stroke="#DFD3C2" stroke-width="2"/>
        <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="url(#b3d-bk)"/>
        <path d="M11.5 37c5.5 3.4 15.5 3.4 21 0v-6.8s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.3c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill="url(#b3d-bk)"/>
        <path d="M11.5 30.2c5.5-3 15.5-3 21 0M11.5 33.7c5.5-3 15.5-3 21 0M11.5 37c5.5-3 15.5-3 21 0" fill="none" stroke="#EDE2D3" stroke-width="1.25" opacity="0.72"/>
        <path d="M9.6 26.8c-1.8-3.4-.8-7.4 2.4-8.4" fill="none" stroke="#E8DCCB" stroke-width="1.45" opacity="0.46"/>
        <ellipse cx="21.4" cy="14.6" rx="1.1" ry="2.2" fill="#E9DFD2" stroke="none" opacity="0.46"/>
      </g>`),
  };
})();

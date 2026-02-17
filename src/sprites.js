function svgToImg(svgText) {
  const blob = new Blob([svgText], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}

function pacSvg({ color = '#ffd166', stroke = '#0b1020' } = {}) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <defs>
    <filter id="s" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="rgba(0,0,0,0.35)"/>
    </filter>
  </defs>
  <g filter="url(#s)">
    <path d="M128 28a100 100 0 1 0 0 200c48 0 88-34 98-79l-72-21 72-21C216 62 176 28 128 28z" fill="${color}" stroke="${stroke}" stroke-width="10" stroke-linejoin="round"/>
    <circle cx="150" cy="92" r="10" fill="${stroke}"/>
  </g>
</svg>`;
}

function ghostSvg({ body = '#ffffff', outline = '#7c5cff', eyes = '#0b1020', blush = '#ff4d6d' } = {}) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <defs>
    <filter id="s" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="rgba(0,0,0,0.35)"/>
    </filter>
  </defs>
  <g filter="url(#s)">
    <path d="M128 30c-52 0-80 36-80 80v84c0 10 10 18 20 14l14-6 18 10 18-10 18 10 18-10 18 10 14-6c10 4 20-4 20-14v-84c0-44-28-80-80-80z" fill="${body}" stroke="${outline}" stroke-width="10" stroke-linejoin="round"/>
    <circle cx="100" cy="120" r="14" fill="${eyes}"/>
    <circle cx="156" cy="120" r="14" fill="${eyes}"/>
    <path d="M110 152c10 10 26 10 36 0" fill="none" stroke="${eyes}" stroke-width="10" stroke-linecap="round"/>
    <circle cx="84" cy="140" r="9" fill="${blush}" opacity="0.28"/>
    <circle cx="172" cy="140" r="9" fill="${blush}" opacity="0.28"/>
  </g>
</svg>`;
}

function dotSvg({ color = '#e7f0ff' } = {}) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <circle cx="128" cy="128" r="28" fill="${color}"/>
</svg>`;
}

function powerSvg({ color = '#2ee59d', stroke = '#0b1020' } = {}) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <circle cx="128" cy="128" r="48" fill="${color}" stroke="${stroke}" stroke-width="8"/>
  <path d="M82 128h92" stroke="${stroke}" stroke-width="10" stroke-linecap="round"/>
  <path d="M128 82v92" stroke="${stroke}" stroke-width="10" stroke-linecap="round"/>
</svg>`;
}

function iconSvg() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="120" fill="#0b1020"/>
  <circle cx="256" cy="256" r="220" fill="#7c5cff" opacity="0.18"/>
  <g transform="translate(96 96)">
    <path d="M160 10a150 150 0 1 0 0 300c72 0 132-50 147-116l-106-34 106-34C292 60 232 10 160 10z" fill="#ffd166" stroke="#0b1020" stroke-width="18" stroke-linejoin="round"/>
    <circle cx="194" cy="110" r="16" fill="#0b1020"/>
  </g>
</svg>`;
}

export async function loadAssets() {
  const [pac, ghost1, ghost2, dot, power, icon] = await Promise.all([
    svgToImg(pacSvg()),
    svgToImg(ghostSvg({ outline: '#ff4d6d' })),
    svgToImg(ghostSvg({ outline: '#2ee59d' })),
    svgToImg(dotSvg()),
    svgToImg(powerSvg()),
    svgToImg(iconSvg()),
  ]);

  return { pac, ghost1, ghost2, dot, power, icon };
}

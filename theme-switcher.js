(() => {
  // ── Séquence de thèmes (hue jumps larges, jamais deux teintes voisines) ──
  // Ordre: Vert → Bleu → Violet → Rouge → Orange → Jaune → Cyan → Vert
  const THEMES = [
    {
      name: 'green',
      particles: [0, 230, 118],
      vars: {
        '--bg':        '#080b08',
        '--surface':   '#0f130f',
        '--border':    '#1a2e1a',
        '--border2':   '#243824',
        '--green':     '#00e676',
        '--green2':    '#00c853',
        '--green-dim': '#1a4a1a',
        '--green-rgb': '0 230 118',
        '--text':      '#c8d8c8',
        '--text-dim':  '#5a7a5a',
      },
      lightParticles: [0, 150, 80],
      lightVars: {
        '--bg':        '#cfe8d8',
        '--surface':   '#b4d4c0',
        '--border':    '#5e9e78',
        '--border2':   '#317a56',
        '--green':     '#00875a',
        '--green2':    '#005e3e',
        '--green-dim': '#a8d8be',
        '--green-rgb': '0 135 90',
        '--text':      '#0e2218',
        '--text-dim':  '#3a6a50',
      }
    },
    {
      name: 'blue',
      particles: [91, 142, 255],
      vars: {
        '--bg':        '#08090b',
        '--surface':   '#0f1018',
        '--border':    '#1a2035',
        '--border2':   '#243048',
        '--green':     '#5b8eff',
        '--green2':    '#2979ff',
        '--green-dim': '#0d1a3a',
        '--green-rgb': '91 142 255',
        '--text':      '#c8ccd8',
        '--text-dim':  '#5a6080',
      },
      lightParticles: [30, 90, 200],
      lightVars: {
        '--bg':        '#c8d8f0',
        '--surface':   '#aec4e8',
        '--border':    '#4878c8',
        '--border2':   '#1e58a8',
        '--green':     '#1a5abf',
        '--green2':    '#0d3e9a',
        '--green-dim': '#a8c4e8',
        '--green-rgb': '26 90 191',
        '--text':      '#08163a',
        '--text-dim':  '#2a4888',
      }
    },
    {
      name: 'purple',
      particles: [207, 107, 255],
      vars: {
        '--bg':        '#0a080b',
        '--surface':   '#140f18',
        '--border':    '#251a32',
        '--border2':   '#352445',
        '--green':     '#cf6bff',
        '--green2':    '#aa00ff',
        '--green-dim': '#250d3a',
        '--green-rgb': '207 107 255',
        '--text':      '#d0c8d8',
        '--text-dim':  '#6a5080',
      },
      lightParticles: [130, 40, 200],
      lightVars: {
        '--bg':        '#ded0f2',
        '--surface':   '#cbbae8',
        '--border':    '#9b60c8',
        '--border2':   '#7838b0',
        '--green':     '#7a20c0',
        '--green2':    '#5800a0',
        '--green-dim': '#c8a8e8',
        '--green-rgb': '122 32 192',
        '--text':      '#1e0838',
        '--text-dim':  '#5a3090',
      }
    },
    {
      name: 'red',
      particles: [255, 82, 82],
      vars: {
        '--bg':        '#0b0808',
        '--surface':   '#180e0e',
        '--border':    '#301818',
        '--border2':   '#402222',
        '--green':     '#ff5252',
        '--green2':    '#d50000',
        '--green-dim': '#3a0d0d',
        '--green-rgb': '255 82 82',
        '--text':      '#d8c8c8',
        '--text-dim':  '#7a5050',
      },
      lightParticles: [200, 30, 30],
      lightVars: {
        '--bg':        '#eecece',
        '--surface':   '#e0b4b4',
        '--border':    '#bc6060',
        '--border2':   '#a04040',
        '--green':     '#c00020',
        '--green2':    '#8a0010',
        '--green-dim': '#dca8a8',
        '--green-rgb': '192 0 32',
        '--text':      '#2e0808',
        '--text-dim':  '#804040',
      }
    },
    {
      name: 'orange',
      particles: [255, 171, 64],
      vars: {
        '--bg':        '#0b0900',
        '--surface':   '#181200',
        '--border':    '#2e1f00',
        '--border2':   '#3e2d00',
        '--green':     '#ffab40',
        '--green2':    '#ff6d00',
        '--green-dim': '#3a1e00',
        '--green-rgb': '255 171 64',
        '--text':      '#d8d2c8',
        '--text-dim':  '#7a6848',
      },
      lightParticles: [200, 100, 0],
      lightVars: {
        '--bg':        '#eed8b0',
        '--surface':   '#e0c090',
        '--border':    '#c09030',
        '--border2':   '#a07010',
        '--green':     '#b85200',
        '--green2':    '#883800',
        '--green-dim': '#d8b878',
        '--green-rgb': '184 82 0',
        '--text':      '#281200',
        '--text-dim':  '#805020',
      }
    },
    {
      name: 'yellow',
      particles: [255, 215, 64],
      vars: {
        '--bg':        '#0b0b00',
        '--surface':   '#181700',
        '--border':    '#2e2c00',
        '--border2':   '#3e3a00',
        '--green':     '#ffd740',
        '--green2':    '#ffc400',
        '--green-dim': '#3a3200',
        '--green-rgb': '255 215 64',
        '--text':      '#d8d8c8',
        '--text-dim':  '#7a7848',
      },
      lightParticles: [150, 120, 0],
      lightVars: {
        '--bg':        '#eeeab0',
        '--surface':   '#e0da88',
        '--border':    '#b8b020',
        '--border2':   '#989000',
        '--green':     '#7a6200',
        '--green2':    '#5a4800',
        '--green-dim': '#d8d078',
        '--green-rgb': '122 98 0',
        '--text':      '#241e00',
        '--text-dim':  '#706020',
      }
    },
    {
      name: 'cyan',
      particles: [0, 229, 255],
      vars: {
        '--bg':        '#080b0b',
        '--surface':   '#0f1818',
        '--border':    '#1a2e2e',
        '--border2':   '#243e3e',
        '--green':     '#00e5ff',
        '--green2':    '#00b8d4',
        '--green-dim': '#003a40',
        '--green-rgb': '0 229 255',
        '--text':      '#c8d8d8',
        '--text-dim':  '#487878',
      },
      lightParticles: [0, 140, 180],
      lightVars: {
        '--bg':        '#b8e4ee',
        '--surface':   '#98d4e4',
        '--border':    '#309ab8',
        '--border2':   '#0878a0',
        '--green':     '#006880',
        '--green2':    '#004a60',
        '--green-dim': '#88c8e0',
        '--green-rgb': '0 104 128',
        '--text':      '#002830',
        '--text-dim':  '#186070',
      }
    },
  ];

  const root = document.documentElement;

  // ── Mode dark/light ──
  let isDark = localStorage.getItem('gw-dark') !== 'false'; // dark par défaut

  function getVars(theme) {
    return isDark ? theme.vars : (theme.lightVars || theme.vars);
  }
  function getParticles(theme) {
    return isDark ? theme.particles : (theme.lightParticles || theme.particles);
  }

  function applyTheme(idx, animate = true) {
    const theme = THEMES[idx];

    if (animate) {
      document.body.classList.add('theme-transitioning');
      setTimeout(() => document.body.classList.remove('theme-transitioning'), 600);
    }

    const vars = getVars(theme);
    for (const [key, val] of Object.entries(vars)) {
      root.style.setProperty(key, val);
    }

    // Met à jour les particules
    if (window._particlesSetColor) {
      const [r, g, b] = getParticles(theme);
      window._particlesSetColor(r, g, b);
    }

    // Couleur du bouton = accent du thème
    if (btn) {
      btn.style.color       = vars['--green'];
      btn.style.borderColor = vars['--green'];
    }

    // Mise à jour de l'icône du bouton mode
    if (modeBtn) {
      modeBtn.innerHTML   = isDark ? SVG_SUN : SVG_MOON;
      modeBtn.title       = isDark ? 'Passer en thème clair' : 'Passer en thème sombre';
      modeBtn.style.color       = vars['--green'];
      modeBtn.style.borderColor = vars['--green'];
    }

    localStorage.setItem('gw-theme', idx);
  }

  // ── SVG icônes ──
  const SVG_SUN = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="5"/>
    <line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
    <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
  </svg>`;
  const SVG_MOON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" xmlns="http://www.w3.org/2000/svg">
    <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/>
  </svg>`;

  // ── Widget fixe bas-droite (bouton + mode + slider saturation) ──
  const wrap = document.createElement('div');
  wrap.id = 'theme-widget';

  // Bouton mode dark/light (apparaît à gauche au hover, avant le sat-panel)
  const modeBtn = document.createElement('button');
  modeBtn.id    = 'mode-btn';
  modeBtn.innerHTML = isDark ? SVG_SUN : SVG_MOON;
  modeBtn.title     = isDark ? 'Passer en thème clair' : 'Passer en thème sombre';

  // Panneau slider horizontal (apparaît à gauche au hover)
  const sliderPanel = document.createElement('div');
  sliderPanel.id = 'sat-panel';
  sliderPanel.innerHTML = `
    <span style="font-size:9px;letter-spacing:.06em;opacity:.6;margin-right:7px">SAT</span>
    <input type="range" id="sat-slider" min="100" max="280" value="100" step="5" />
  `;

  const btn = document.createElement('button');
  btn.id        = 'theme-cycle-btn';
  btn.title     = 'Changer le thème de couleur';
  btn.innerHTML = `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.2" xmlns="http://www.w3.org/2000/svg">
    <circle cx="9" cy="9" r="7.5"/>
    <ellipse cx="9" cy="9" rx="3.5" ry="7.5"/>
    <line x1="1.5" y1="9" x2="16.5" y2="9"/>
    <path d="M2.5 5.5 Q9 7 15.5 5.5"/>
    <path d="M2.5 12.5 Q9 11 15.5 12.5"/>
  </svg>`;

  wrap.appendChild(modeBtn);
  wrap.appendChild(sliderPanel);
  wrap.appendChild(btn);
  document.body.appendChild(wrap);

  // Style tag : applique le filtre UNIQUEMENT sur les éléments UI (pas les images)
  const satStyle = document.createElement('style');
  satStyle.id = 'sat-style';
  document.head.appendChild(satStyle);

  // Applique la saturation à tous les panneaux UI, et neutralise les <img> avec le filtre inverse
  const isUploadPage = !document.getElementById('gallery-grid');

  // Sélecteurs qui reçoivent le filtre de saturation (panneaux complets)
  const SAT_TARGETS = isUploadPage ? [
    'header',
    '#app-screen',
    '#login-screen',
    '#contributor-modal',
    '#theme-widget',
    '#particles-canvas',
  ].join(', ') : [
    'header',
    '#sidebar-left',
    '#upload-panel',
    '#gallery-panel',
    '#hints-panel',
    '#bulk-bar',
    '.lb-right',
    '#login-screen',
    '#contributor-modal',
    '#theme-widget',
    '#particles-canvas',
  ].join(', ');

  // Sélecteurs des photos à neutraliser (filtre inverse pour annuler celui du parent)
  const PHOTO_SELECTORS = isUploadPage
    ? '#queue-list .queue-thumb'
    : '#gallery-grid img, #queue-list .queue-thumb';

  function applySat(v) {
    // Filtre inverse : parent saturate(v%) + enfant saturate(100/v * 100%) = image neutre
    const inv = v > 0 ? Math.round(10000 / v) : 10000;
    satStyle.textContent =
      `${SAT_TARGETS} { filter: saturate(${v}%) !important; }\n` +
      `${PHOTO_SELECTORS} { filter: saturate(${inv}%) !important; transition: transform .2s !important; }`;
    localStorage.setItem('gw-sat', v);
    // Retire tout filtre global résiduel sur html
    document.documentElement.style.filter = '';
  }

  // ── Saturation ────────────────────────────────────────────
  const satSlider = document.getElementById('sat-slider');
  const savedSat  = parseInt(localStorage.getItem('gw-sat') || '100', 10);
  satSlider.value = savedSat;
  applySat(savedSat);

  satSlider.addEventListener('input', () => applySat(satSlider.value));

  // ── Chargement du thème sauvegardé ────────────────────────
  const saved = parseInt(localStorage.getItem('gw-theme') || '0', 10);
  let currentIdx = (isNaN(saved) ? 0 : saved) % THEMES.length;
  applyTheme(currentIdx, false);

  // ── Clic gauche : thème suivant — clic droit : thème précédent ──
  btn.addEventListener('click', () => {
    currentIdx = (currentIdx + 1) % THEMES.length;
    applyTheme(currentIdx, true);
  });

  btn.addEventListener('contextmenu', e => {
    e.preventDefault();
    currentIdx = (currentIdx - 1 + THEMES.length) % THEMES.length;
    applyTheme(currentIdx, true);
  });

  // ── Clic bouton mode dark/light ───────────────────────────
  modeBtn.addEventListener('click', () => {
    isDark = !isDark;
    localStorage.setItem('gw-dark', isDark);
    applyTheme(currentIdx, true);
  });

})();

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
      }
    },
  ];

  const root = document.documentElement;

  function applyTheme(idx, animate = true) {
    const theme = THEMES[idx];

    if (animate) {
      document.body.classList.add('theme-transitioning');
      setTimeout(() => document.body.classList.remove('theme-transitioning'), 600);
    }

    for (const [key, val] of Object.entries(theme.vars)) {
      root.style.setProperty(key, val);
    }

    // Met à jour les particules
    if (window._particlesSetColor) {
      const [r, g, b] = theme.particles;
      window._particlesSetColor(r, g, b);
    }

    // Couleur du bouton = accent du thème
    if (btn) {
      btn.style.color       = theme.vars['--green'];
      btn.style.borderColor = theme.vars['--green'];
    }

    localStorage.setItem('gw-theme', idx);
  }

  // ── Widget fixe bas-droite (bouton + slider saturation) ──
  const wrap = document.createElement('div');
  wrap.id = 'theme-widget';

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

  wrap.appendChild(sliderPanel);
  wrap.appendChild(btn);
  document.body.appendChild(wrap);

  // Style tag : applique le filtre UNIQUEMENT sur les éléments UI (pas les images)
  const satStyle = document.createElement('style');
  satStyle.id = 'sat-style';
  document.head.appendChild(satStyle);

  // Sélecteurs UI qui ne contiennent que du texte/couleurs (pas de photos)
  const SAT_TARGETS = [
    'header',
    '#sidebar-left',
    '#hints-panel',
    '#bulk-bar',
    '.lb-right',
    '#login-screen',
    '#contributor-modal',
    '#gallery-grid .card-overlay',
    '#gallery-grid .card-badge',
    '#gallery-grid .card-no-name',
    '#gallery-grid .card-checkbox',
    '#gallery-grid .card-hint-tag',
    '#gallery-grid .sync-dot',
    '#gallery-grid .list-table',
    '#theme-widget',
    '#particles-canvas',
  ].join(', ');

  function applySat(v) {
    satStyle.textContent = `${SAT_TARGETS} { filter: saturate(${v}%) !important; }`;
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

})();

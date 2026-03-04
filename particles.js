(() => {
  const canvas = document.getElementById('particles-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  // ── Paramètres ────────────────────────────────────────────────
  const PARTICLE_COUNT  = 320;      // nombre de particules
  const BASE_SPEED      = 0.25;     // vitesse de dérive de base
  const MOUSE_RADIUS    = 90;       // rayon d'influence de la souris (px)
  const MOUSE_FORCE     = 0.14;     // intensité de la répulsion — douce
  const FRICTION        = 0.94;     // freinage
  const LINK_DIST       = 80;       // distance max pour tracer un lien
  const LINK_MAX_ALPHA  = 0.42;     // opacité max des liens
  const BORDER_ZONE     = 120;      // marge intérieure de répulsion de bord (px)
  const BORDER_FORCE    = 0.012;    // force de rappel depuis le bord
  const CENTER_FORCE    = 0.000015; // attraction infime vers le centre
  const ABSORB_RADIUS   = 55;       // rayon d'absorption au centre (px)
  let COLOR_R = 0, COLOR_G = 230, COLOR_B = 118; // #00e676 — modifiable via setColor

  // Exposer un setter global pour le theme-switcher
  window._particlesSetColor = (r, g, b) => { COLOR_R = r; COLOR_G = g; COLOR_B = b; };

  let W = 0, H = 0;
  let mouseX = -9999, mouseY = -9999;
  let prevMouseX = -9999, prevMouseY = -9999;
  let mouseVX = 0, mouseVY = 0;

  // ── Classe Particule ──────────────────────────────────────────
  class Particle {
    constructor() { this.reset(true); }

    // Respawn sur le périmètre de l'écran (effet d'afflux vers le centre)
    spawnFromEdge() {
      const side = Math.floor(Math.random() * 4);
      if (side === 0) { this.x = Math.random() * W; this.y = -8; }
      else if (side === 1) { this.x = W + 8; this.y = Math.random() * H; }
      else if (side === 2) { this.x = Math.random() * W; this.y = H + 8; }
      else                  { this.x = -8;    this.y = Math.random() * H; }
    }

    reset(init = false, fromEdge = false) {
      if (init) {
        this.x = Math.random() * W;
        this.y = Math.random() * H;
      } else if (fromEdge) {
        this.spawnFromEdge();
      } else {
        this.spawnFromEdge();
      }
      this.r  = Math.random() * 2.6 + 0.8;        // rayon : 0.8 – 3.4 px
      this.baseOp = Math.random() * 0.42 + 0.12;  // opacité : 0.12 – 0.54

      const angle = Math.random() * Math.PI * 2;
      const speed = BASE_SPEED * (0.3 + Math.random() * 1.0);
      this.vx = Math.cos(angle) * speed;
      this.vy = Math.sin(angle) * speed;

      // Oscillation naturelle (turbulence fluide)
      this.phX  = Math.random() * Math.PI * 2;
      this.phY  = Math.random() * Math.PI * 2;
      this.freq = 0.003 + Math.random() * 0.007;
      this.amp  = 0.20 + Math.random() * 0.35;

      this.age    = 0;
      this.maxAge = 400 + Math.random() * 600;
    }

    update(t) {
      // Dérive sinusoïdale (effet courant)
      this.x += this.vx + Math.sin(t * this.freq + this.phX) * this.amp;
      this.y += this.vy + Math.cos(t * this.freq + this.phY) * this.amp;
      this.age++;

      // Répulsion fluide de la souris (courbe quadratique)
      const dx   = this.x - mouseX;
      const dy   = this.y - mouseY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < MOUSE_RADIUS && dist > 0.5) {
        const norm  = (MOUSE_RADIUS - dist) / MOUSE_RADIUS;
        const force = norm * norm * MOUSE_FORCE;
        this.vx += (dx / dist) * force + mouseVX * norm * 0.06;
        this.vy += (dy / dist) * force + mouseVY * norm * 0.06;
      }

      // ── Répulsion douce des bords (évite la fuite sans rebond brutal) ───
      if (this.x < BORDER_ZONE)       this.vx += BORDER_FORCE * (1 - this.x / BORDER_ZONE);
      if (this.x > W - BORDER_ZONE)   this.vx -= BORDER_FORCE * (1 - (W - this.x) / BORDER_ZONE);
      if (this.y < BORDER_ZONE)       this.vy += BORDER_FORCE * (1 - this.y / BORDER_ZONE);
      if (this.y > H - BORDER_ZONE)   this.vy -= BORDER_FORCE * (1 - (H - this.y) / BORDER_ZONE);

      // ── Attraction infime vers le centre ─────────────────────
      this.vx += (W / 2 - this.x) * CENTER_FORCE;
      this.vy += (H / 2 - this.y) * CENTER_FORCE;

      this.vx *= FRICTION;
      this.vy *= FRICTION;

      // ── Absorption au centre : fondu rapide puis respawn depuis le bord ──
      const cdx = this.x - W / 2;
      const cdy = this.y - H / 2;
      const cdist = Math.sqrt(cdx * cdx + cdy * cdy);
      if (cdist < ABSORB_RADIUS) {
        // Accélère la fin de vie pour un fondu discret
        this.maxAge = Math.min(this.maxAge, this.age + 30);
      }

      // Re-spawn depuis les bords si mort ou trop hors écran
      if (
        this.x < -80 || this.x > W + 80 ||
        this.y < -80 || this.y > H + 80 ||
        this.age > this.maxAge
      ) { this.reset(false, true); }
    }

    get alpha() {
      const fadeIn  = Math.min(1, this.age / 80);
      const fadeOut = Math.min(1, (this.maxAge - this.age) / 80);
      return this.baseOp * fadeIn * fadeOut;
    }

    draw() {
      const a = this.alpha;
      if (a <= 0) return;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${COLOR_R},${COLOR_G},${COLOR_B},${a})`;
      ctx.fill();
    }
  }

  // ── Liens entre particules proches ───────────────────────────
  function drawLinks(pts) {
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const alphaA = a.alpha;
      if (alphaA <= 0) continue;
      for (let j = i + 1; j < n; j++) {
        const b = pts[j];
        const alphaB = b.alpha;
        if (alphaB <= 0) continue;
        const dx   = a.x - b.x;
        const dy   = a.y - b.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > LINK_DIST) continue;
        const t = 1 - dist / LINK_DIST;
        const lineAlpha = t * t * LINK_MAX_ALPHA * (Math.min(alphaA, alphaB) / 0.73);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = `rgba(${COLOR_R},${COLOR_G},${COLOR_B},${lineAlpha})`;
        ctx.lineWidth   = t * 1.2;
        ctx.stroke();
      }
    }
  }

  // ── Init & resize ─────────────────────────────────────────────
  let particles = [];

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function init() {
    resize();
    particles = Array.from({ length: PARTICLE_COUNT }, () => new Particle());
  }

  // ── Boucle principale ─────────────────────────────────────────
  let t = 0;
  function loop() {
    ctx.clearRect(0, 0, W, H);
    t++;
    for (const p of particles) p.update(t);
    drawLinks(particles);
    for (const p of particles) p.draw();

    mouseVX = mouseX - prevMouseX;
    mouseVY = mouseY - prevMouseY;
    prevMouseX = mouseX;
    prevMouseY = mouseY;

    requestAnimationFrame(loop);
  }

  // ── Événements ────────────────────────────────────────────────
  window.addEventListener('resize', resize, { passive: true });

  window.addEventListener('mousemove', e => {
    mouseX = e.clientX;
    mouseY = e.clientY;
  }, { passive: true });

  window.addEventListener('mouseleave', () => {
    mouseX = -9999; mouseY = -9999;
  }, { passive: true });

  init();
  loop();
})();

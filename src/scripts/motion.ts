const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Leave the initial paint and offscreen content intact. Only animate a newly
// intersecting element, keeping fragment navigation and keyboard focus usable.
if (!prefersReducedMotion() && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting, boundingClientRect } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      if (boundingClientRect.top < 48 || prefersReducedMotion()) continue;
      const el = target as HTMLElement;
      el.animate([
        { opacity: 0.4, translate: '0 22px' },
        { opacity: 1, translate: '0 0' },
      ], { duration: 500, easing: 'cubic-bezier(.2,.7,.25,1)', delay: Math.min(180, Number(el.dataset.animDelay || 0) * 1000), fill: 'backwards' });
    }
  });
  document.querySelectorAll('[data-anim],.reveal').forEach(node => observer.observe(node));
}

/* ============================================================
   ANIMATED FAVICON — on-brand canvas: dark rounded square +
   gold windshield/road motif with moving road-dash marks.
   ~11 fps, pauses when document.hidden, updates link[rel=icon].
   ============================================================ */
export function initAnimatedFavicon(): void {
  if (typeof document === 'undefined') return;

  const SIZE = 64;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Find or create the icon link element.
  let link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }

  // Marino palette
  const BG = '#0B0F0E';
  const GOLD = '#FF4836';
  const GOLD_BRIGHT = '#FFC15E';
  const TEAL = '#FFFFFF';

  const rr = (x: number, y: number, w: number, h: number, r: number): void => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  let dash = 0; // road-dash phase (px), advances each frame
  let raf = 0;
  let last = 0;
  const FPS = 11;
  const FRAME_MS = 1000 / FPS;

  const draw = (): void => {
    // Background rounded square
    ctx.clearRect(0, 0, SIZE, SIZE);
    rr(2, 2, SIZE - 4, SIZE - 4, 14);
    ctx.fillStyle = BG;
    ctx.fill();
    // subtle teal-tinted top glow (depth)
    const glow = ctx.createLinearGradient(0, 0, 0, SIZE);
    glow.addColorStop(0, 'rgba(0,112,99,0.30)');
    glow.addColorStop(1, 'rgba(0,112,99,0)');
    rr(2, 2, SIZE - 4, SIZE - 4, 14);
    ctx.fillStyle = glow;
    ctx.fill();

    // Windshield trapezoid (echoes the logo's road-through-windshield)
    ctx.save();
    rr(2, 2, SIZE - 4, SIZE - 4, 14);
    ctx.clip();

    ctx.beginPath();
    ctx.moveTo(16, 16); // top-left
    ctx.lineTo(48, 16); // top-right
    ctx.lineTo(56, 52); // bottom-right (wider)
    ctx.lineTo(8, 52); // bottom-left (wider)
    ctx.closePath();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Road inside the windshield: converging side lines + moving centre dashes
    ctx.strokeStyle = 'rgba(255,174,53,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(28, 18);
    ctx.lineTo(20, 50);
    ctx.moveTo(36, 18);
    ctx.lineTo(44, 50);
    ctx.stroke();

    // Moving centre dashes — drawn explicitly so direction is unambiguous:
    // each dash's y grows with the phase → the road markings travel DOWNWARD,
    // toward the viewer (the forward-driving feel). No lineDashOffset guessing.
    ctx.strokeStyle = GOLD_BRIGHT;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const dTop = 18;
    const dBottom = 50;
    const dPeriod = 13; // dash + gap length
    const dLen = 6; // visible dash length
    const phase = dash % dPeriod; // grows each frame (dash counts up) → moves down
    for (let y = dTop + phase - dPeriod; y < dBottom; y += dPeriod) {
      const y0 = Math.max(y, dTop);
      const y1 = Math.min(y + dLen, dBottom);
      if (y1 > y0) {
        ctx.beginPath();
        ctx.moveTo(32, y0);
        ctx.lineTo(32, y1);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Horizon accent dot (teal) at vanishing point
    ctx.beginPath();
    ctx.arc(32, 17, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = TEAL;
    ctx.fill();

    try {
      if (link) link.href = canvas.toDataURL('image/png');
    } catch {
      /* tainted canvas / unsupported — silently stop */
    }
  };

  const loop = (t: number): void => {
    if (document.hidden || prefersReducedMotion() || t > 4800) { raf = 0; return; }
    raf = requestAnimationFrame(loop); // PAUSE when tab not visible
    if (t - last < FRAME_MS) return;
    last = t;
    dash = (dash + 3) % 26; // advance dash phase → road appears to move
    draw();
  };

  // Draw a static first frame immediately (graceful even before rAF kicks in)
  draw();

  if (prefersReducedMotion()) return; // static favicon only

  // Pause/resume cleanly on visibility change.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    } else if (!raf) {
      last = 0;
      raf = requestAnimationFrame(loop);
    }
  });

  raf = requestAnimationFrame(loop);
}

initAnimatedFavicon();

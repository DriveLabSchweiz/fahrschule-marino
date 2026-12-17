import { makeFilm } from './film';
type Route = 'car' | 'moto';
type World = InstanceType<typeof import('../journey/JourneyScene').JourneyScene>;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));

export function mountDrive(root: HTMLElement) {
  const stage = root.querySelector<HTMLElement>('.stage')!;
  const chapters = [...root.querySelectorAll<HTMLElement>('[data-cue]')];
  const choices = [...root.querySelectorAll<HTMLButtonElement>('[data-choice]')];
  const film = (id: string) => makeFilm(root.querySelector<HTMLElement>('[data-plate="' + id + '"]')!);
  const lake = film('lake'), city = film('city'), wheel = film('wheel');
  const tunnel = film('tunnel'), pass = film('morning');
  const bus = root.querySelector<HTMLElement>('.plate.bus')!;
  const board = root.querySelector<HTMLButtonElement>('.board')!;
  const track = [...root.querySelectorAll<HTMLButtonElement>('.timeline button')];
  const canvas = root.querySelector<HTMLCanvasElement>('canvas')!;
  // Without motion the stills stay in the text, in reading order.
  const stills = [...root.querySelectorAll<HTMLElement>('.chapter .plate')].map(plate =>
    ({ plate, chapter: plate.parentElement! }));
  const counter = root.querySelector('.count b')!;
  const status = root.querySelector('[role=status]')!;
  const advance = root.querySelector<HTMLButtonElement>('.advance')!;
  const back = root.querySelector<HTMLButtonElement>('.back')!;
  const next = root.querySelector<HTMLButtonElement>('.next')!;
  const picker = root.querySelector<HTMLElement>('.switch')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const last = track.length - 1;
  const departure = chapters.findIndex(c => c.dataset.cue === 'start');
  const fork = chapters.findIndex(c => c.dataset.cue === 'fork');
  let route: Route = 'car';
  let cues: HTMLElement[] = [];
  let index = -1;
  let step = 0;
  let distance = 0;
  let target = 0;
  let raf = 0;
  let scene: World | undefined;
  let preparing = false;
  let playing = false;
  let autoFrame = 0;
  let startTime = 0;
  let startAt = 0;
  const intervals = [0, 4.2, 8.2, 14, 20, 26, 32, 38, 44, 50, 57, 62, 67, 72, 77, 82];

  function selectRoute(value: Route) {
    route = value;
    cues = chapters.filter(el => !el.dataset.route || el.dataset.route === route);
    choices.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.choice === route)));
    track.forEach((button, i) => {
      button.title = cues[i].querySelector('h1,h2')!.textContent!;
      button.setAttribute('aria-label', (i + 1) + '. ' + button.title);
    });
    scene?.setBranch(route);
    if (step && route === 'moto') loadWorld();
    index = -1;
  }

  function activate(i: number) {
    if (i === index) return;
    index = i;
    const current = cues[i];
    root.dataset.active = current.dataset.cue;
    chapters.forEach(item => item.inert = item !== current);
    counter.textContent = String(i + 1).padStart(2, '0');
    status.textContent = 'Station ' + track[i].getAttribute('aria-label');
    back.disabled = i === 0;
    next.setAttribute('aria-label', i === last ? 'Weiter zum Angebot' : 'Nächste Szene');
    picker.hidden = i <= fork || i === last;
    updatePlayer();
    track.forEach((button, j) => {
      if (i === j) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
  }

  // Continuous distance on the road, independently of which text is active.
  function paint() {
    const i = Math.round(distance);
    activate(i);
    const offset = distance - i;
    const current = cues[i];
    current.style.opacity = String(!playing && distance === target ? 1 : 1 - smooth((Math.abs(offset) - .32) / .19));
    current.style.transform = 'translateY(' + (-offset * 78) + 'px)';
    track.forEach((button, j) => {
      button.style.setProperty('--fill', (100 * clamp(distance + 1 - j)) + '%');
    });
    stage.style.setProperty('--progress', (100 * (distance + 1) / cues.length) + '%');
    const from = Math.floor(distance);
    const a = Number(cues[from].dataset.t);
    const b = Number(cues[Math.min(last, from + 1)].dataset.t);
    // Keep the bus at the kerb while the passenger steps in, then ease into motion.
    const leg = distance - from;
    const t = a + (b - a) * (from === departure ? smooth((leg - .12) / .88) : leg);
    const aerial = smooth((distance - .36) / .43);
    const atStop = smooth((distance - departure + 1.62) / .44);
    const intoMap = smooth((distance - departure + .56) / .48);
    const practice = distance - fork;
    const cockpit = route === 'car' ? smooth((practice - .26) / .54) : 0;
    const highway = route === 'car' ? smooth((practice - 2.24) / .51) : 0;
    const sunrise = smooth((distance - last + 1.70) / .47);
    const live = intoMap * (1 - Math.max(cockpit, sunrise));
    if (scene && live > 0 && !document.hidden) {
      scene.setProgress(t);
      scene.setDoorAngle(-Math.PI / 2 * (1 - smooth((distance - departure + .21) / .21)));
      scene.start();
    } else scene?.stop();
    canvas.style.opacity = scene ? String(live) : '0';
    const d = distance;
    lake.update(1 - aerial, d / .82, d < 1);
    const boarding = atStop * (1 - intoMap);
    bus.style.opacity = String(boarding);
    const backdrop = scene ? atStop : boarding;
    city.update(aerial * (1 - Math.max(backdrop, cockpit, sunrise)), (d - .34) / 1.5, d > .015 && d < departure);
    wheel.update(cockpit * (1 - highway), (practice - .3) / 2.3, route === 'car' && practice >= -.9 && practice < 3.6);
    tunnel.update(highway * (1 - sunrise), (practice - 2.25) / 2.38, route === 'car' && practice >= 1.2 && practice < 5.3);
    pass.update(sunrise, (practice - 4.3) / 1.7, practice >= 3.25);
  }

  // Auto mode drives native scroll. Any manual navigation immediately takes over.
  function updatePlayer() {
    advance.toggleAttribute('data-playing', playing);
    advance.lastElementChild!.textContent = playing ? 'Pause' :
      index === 0 ? 'Fahrt starten' : index === last ? 'Von vorne' :
      index < departure ? 'Abspielen' : index === departure ? 'Losfahren' : 'Weiterfahren';
  }

  function stop() {
    if (!playing) return;
    playing = false;
    cancelAnimationFrame(autoFrame);
    updatePlayer();
    if (step) paint();
  }

  function play(now: number) {
    const elapsed = startAt + (now - startTime) / 1000;
    const next = intervals.findIndex(time => time > elapsed);
    const d = next < 0 ? last : next - 1 + (elapsed - intervals[next-1]) / (intervals[next] - intervals[next-1]);
    const top = scrollY + root.getBoundingClientRect().top;
    window.scrollTo({top: top + d * step, behavior: 'instant'});
    if (d >= last) stop();
    else autoFrame = requestAnimationFrame(play);
  }

  function togglePlayback() {
    if (playing) { stop(); return; }
    if (index === last) { go(0); return; }
    const i = Math.floor(distance);
    startAt = intervals[i] + (intervals[i+1] - intervals[i]) * (distance - i);
    startTime = performance.now();
    playing = true;
    updatePlayer();
    autoFrame = requestAnimationFrame(play);
  }

  async function loadWorld() {
    if (scene || preparing || reduced.matches) return;
    preparing = true;
    try {
      const { JourneyScene } = await import('../journey/JourneyScene');
      if (reduced.matches) { preparing = false; return; }
      scene = new JourneyScene(canvas, { branch: route });
      scene.resize();
      paint();
    } catch (e) {
      // The photographs, route switch, timings and links also work without WebGL.
      console.warn('3D-Ansicht nicht verfügbar', e);
    }
  }

  function tick() {
    raf = 0;
    if (!step) return;
    const delta = target - distance;
    distance = Math.abs(delta) < .001 || Math.abs(delta) > 2 ? target : distance + delta * .2;
    paint();
    if (distance !== target) raf = requestAnimationFrame(tick);
  }

  function readScroll() {
    const rect = root.getBoundingClientRect();
    root.classList.toggle('is-on-stage', rect.bottom > 210);
    if (!step) return;
    target = last * clamp(-rect.top / (step * last));
    if (target > departure - 1.5 && target < (route === 'moto' ? last - 1 : fork + 1)) loadWorld();
    if (target !== distance && !raf) raf = requestAnimationFrame(tick);
  }

  function resize() {
    const enabled = !reduced.matches && innerHeight >= 370;
    if (enabled !== root.hasAttribute('data-interactive')) {
      for (const {plate, chapter} of stills) {
        if (enabled) canvas.before(plate);
        else chapter.append(plate);
      }
    }
    root.toggleAttribute('data-interactive', enabled);
    if (!enabled) {
      step = 0;
      scene?.stop();
      root.dataset.active = 'lake';
      chapters.forEach(chapter => { chapter.inert = false; chapter.removeAttribute('style'); });
      stop();
      [lake, city, wheel, tunnel, pass].forEach(film => film.reset());
      bus.removeAttribute('style');
      canvas.style.opacity = '0';
      readScroll();
      return;
    }
    // When the viewport height changes, keep the same fraction of the trip.
    // Never reposition visitors who have already scrolled into the content.
    const previousStep = step;
    const top = root.getBoundingClientRect().top;
    step = Math.round(stage.clientHeight * 1.45);
    root.style.setProperty('--travel', step * last + 'px');
    if (previousStep && previousStep !== step && top < 0 && -top <= previousStep * last) {
      window.scrollTo({ top: scrollY + top - top * step / previousStep, behavior: 'instant' });
    }
    scene?.resize();
    readScroll();
    distance = target;
    index = -1;
    paint();
  }

  function go(i: number) {
    stop();
    if (i > last) {
      const section = document.querySelector<HTMLElement>('#angebote');
      section?.focus({preventScroll:true});
      section?.scrollIntoView();
      return;
    }
    const top = root.getBoundingClientRect().top + scrollY;
    window.scrollTo({ top: top + step * Math.max(i, 0), behavior: Math.abs(i - index) > 2 ? 'instant' : 'smooth' });
  }

  track.forEach((btn, i) => btn.addEventListener('click', () => go(i)));
  board.addEventListener('click', () => {
    advance.focus({preventScroll:true});
    go(departure);
  });
  back.addEventListener('click', () => go(index - 1));
  next.addEventListener('click', () => go(index + 1));
  advance.addEventListener('click', togglePlayback);
  window.addEventListener('wheel', stop, { passive: true });
  window.addEventListener('touchmove', stop, { passive: true });
  window.addEventListener('keydown', e => {
    if (e.target !== advance || !['Enter', ' '].includes(e.key)) stop();
  });
  document.addEventListener('pointerdown', e => {
    if (!advance.contains(e.target as Node)) stop();
  });
  root.querySelector('.skip')!.addEventListener('click', stop);
  choices.forEach(btn => btn.addEventListener('click', () => {
    selectRoute(btn.dataset.choice as Route);
    paint();
    if (btn.closest('.choices')) go(fork + 1);
  }));
  window.addEventListener('scroll', readScroll, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    if (step) paint();
  });
  canvas.addEventListener('webglcontextlost', () => {
    scene?.stop();
    scene = undefined;
    canvas.style.opacity = '0';
  });
  window.addEventListener('pagehide', e => {
    stop();
    if (e.persisted) scene?.stop();
    else scene?.dispose();
  });
  window.addEventListener('pageshow', resize);
  selectRoute(route);
  new ResizeObserver(resize).observe(stage);
  matchMedia('(max-height:369px)').addEventListener('change', resize);
  reduced.addEventListener('change', resize);
  resize();
}

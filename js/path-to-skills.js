/* ========================================
   DU PARCOURS AUX COMPÉTENCES
   Les LED du parcours s'étirent et se rejoignent en une seule ligne de lumière,
   puis la ligne s'ouvre comme un rideau sur les compétences. Sur téléphone, la ligne
   est verticale et s'ouvre sur le côté.
   Tout dépend de l'avancement p (0 : parcours, 1 : compétences), donc on peut revenir en arrière.
   ======================================== */
document.addEventListener('DOMContentLoaded', function () {
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const about = document.querySelector('.about');
  const stage = document.querySelector('.dawn');
  const anchor = stage.querySelector('.dawn__anchor');
  const scene = stage.querySelector('.forge');
  const services = stage.querySelector('.services');
  const header = document.querySelector('.header');
  const words = [...about.querySelectorAll('.about-content > h2, .about-content > p')];
  const blocks = [...about.querySelectorAll('.timeline-content')];
  const dots = [...about.querySelectorAll('.timeline-dot')];
  const arrivals = [services.querySelector('.heading'), services.querySelector('.method')];
  const COLORS = ['#6fd6ff', '#6aa5ff', '#ab8dff', '#ff93d2'];
  // Épaisseur et opacité des couches du halo : assez nombreuses pour que le dégradé soit lisse
  const GLOW = [...Array.from({ length: 14 }, (_, i) => [74 - i * 5, 0.012 + 0.0042 * i]), [5, 0.9]];
  const OPEN = 0.34; // La ligne est complète et commence à s'ouvrir

  const clamp = t => Math.min(1, Math.max(0, t));
  const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.className = 'about__light';
  canvas.setAttribute('aria-hidden', 'true');
  about.append(canvas);

  const view = {};
  let on = false;
  let p = 0;
  let running = false;
  let last = 0;

  const isPaused = () => document.hidden || document.body.style.position === 'fixed' || root.classList.contains('no-scroll');
  const position = () => clamp((window.scrollY - view.top) / view.length);

  // Centre d'un élément dans la section, sans compter les transformations en cours
  function centreOf(el) {
    let x = el.offsetWidth / 2;
    let y = el.offsetHeight / 2;
    for (let node = el; node && node !== about; node = node.offsetParent) {
      x += node.offsetLeft;
      y += node.offsetTop;
    }
    return { x, y };
  }

  function measure() {
    if (isPaused()) return;
    on = !reduced.matches;
    root.classList.toggle('has-dawn', on);
    if (!on) {
      p = 0;
      settle();
      return;
    }
    view.w = about.clientWidth;
    view.h = anchor.offsetHeight; // 100lvh : ne change pas quand la barre du téléphone se replie
    view.length = Math.round(view.h * 1.2);
    view.over = Math.max(0, about.offsetHeight - view.h);
    root.style.setProperty('--about-over', view.over + 'px');
    about.parentElement.style.setProperty('--dawn', view.length + 'px');
    stage.style.setProperty('--dawn', view.length + 'px');
    document.dispatchEvent(new Event('pathresize')); // La traversée compte cette longueur : elle se recale tout de suite
    view.top = stage.getBoundingClientRect().top + window.scrollY;

    view.column = dots[0].offsetHeight > dots[0].offsetWidth;
    view.lamps = dots.map(function (dot) {
      const at = centreOf(dot);
      // Debout, la LED est centrée par translateY(-50%)
      return view.column ? { at: at.y - dot.offsetHeight / 2 - view.over, half: dot.offsetHeight / 2 } : { at: at.x, half: dot.offsetWidth / 2 };
    });
    view.line = view.column ? centreOf(dots[0]).x : centreOf(dots[0]).y - view.over;
    view.along = view.column ? view.h : view.w;
    view.across = view.column ? view.w : view.h;

    const scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(view.w * scale);
    canvas.height = Math.round(view.h * scale);
    canvas.style.width = view.w + 'px';
    canvas.style.height = view.h + 'px';
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (!view.ready) p = position();
    view.ready = true;
    show();
    wake();
  }

  scenes.push(() => on && view.ready && [view.top, view.top + view.length]);

  function settle() {
    root.classList.remove('is-path-leaving');
    stage.classList.remove('is-dawning');
    stage.classList.toggle('is-open', p === 1 || !on);
    [...words, ...blocks, ...dots, ...arrivals].forEach(el => { el.style.translate = el.style.scale = el.style.opacity = ''; });
    scene.style.clipPath = '';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setDawned(p === 1);
  }

  // La barre du menu redevient claire quand l'ouverture l'atteint
  function setDawned(dawned) {
    if (root.classList.contains('is-dawned') === dawned) return;
    root.classList.toggle('is-dawned', dawned);
    document.dispatchEvent(new Event('nightchange'));
  }

  // Les deux bords de l'ouverture. Le milieu s'ouvre en premier, les bouts suivent mollement.
  function edges(t) {
    const steps = 24;
    const before = [];
    const after = [];
    for (let i = 0; i <= steps; i++) {
      const side = Math.abs(i / steps * 2 - 1);
      const e = Math.pow(clamp(t * 1.45 - side * side * 0.45), 1.8);
      before.push([view.along * i / steps, view.line - (view.line + 20) * e]);
      after.push([view.along * i / steps, view.line + (view.across - view.line + 20) * e]);
    }
    return { before, after };
  }

  // Courbe lisse le long d'un bord, dans le sens de la ligne ou couchée sur le côté
  function curve(points, start) {
    const at = ([a, b]) => (view.column ? `${b.toFixed(1)} ${a.toFixed(1)}` : `${a.toFixed(1)} ${b.toFixed(1)}`);
    let d = start + at(points[0]);
    for (let i = 1; i < points.length - 1; i++) {
      const next = points[i + 1];
      d += `Q${at(points[i])} ${at([(points[i][0] + next[0]) / 2, (points[i][1] + next[1]) / 2])}`;
    }
    return d + 'L' + at(points[points.length - 1]);
  }

  function light(alpha) {
    const ramp = view.column ? ctx.createLinearGradient(0, view.lamps[0].at, 0, view.lamps[3].at) : ctx.createLinearGradient(view.lamps[0].at, 0, view.lamps[3].at, 0);
    COLORS.forEach((color, i) => ramp.addColorStop(i / 3, color));
    ctx.strokeStyle = ramp;
    ctx.globalAlpha = alpha;
  }

  function glow(path, strength) {
    // La couleur des LED passe au blanc quand la ligne s'ouvre : c'est la lumière du jour
    const day = smooth((p - OPEN) / 0.22);
    ctx.lineCap = 'round';
    GLOW.forEach(function ([size, alpha]) {
      ctx.lineWidth = size;
      light(alpha * strength * (1 - day));
      ctx.stroke(path);
      ctx.strokeStyle = '#e6eef6';
      ctx.globalAlpha = alpha * strength * day;
      ctx.stroke(path);
    });
    ctx.globalAlpha = 0.7 * strength;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.5;
    ctx.stroke(path);
    ctx.globalAlpha = 1;
  }

  function show() {
    if (p === 0 || p === 1) {
      settle();
      return;
    }
    root.classList.add('is-path-leaving');
    stage.classList.toggle('is-dawning', p > OPEN);
    stage.classList.remove('is-open');

    // Les textes s'en vont, les blocs rentrent dans leur LED
    words.forEach(function (el, i) {
      const t = smooth((p - 0.03 - 0.03 * (1 - i)) / 0.2);
      el.style.translate = `0 ${(-46 * t).toFixed(1)}px`;
      el.style.opacity = (1 - t).toFixed(3);
    });
    blocks.forEach(function (el, i) {
      const t = clamp((p - 0.02 - i * 0.022) / 0.24);
      const e = t * t * (2.4 * t - 1.4); // Un petit recul avant de partir
      el.style.translate = view.column ? `${(-60 * e).toFixed(1)}px 0` : `0 ${(-60 * e).toFixed(1)}px`;
      el.style.scale = (1 - 0.22 * e).toFixed(4);
      el.style.opacity = (1 - smooth((t - 0.3) / 0.7)).toFixed(3);
    });
    dots.forEach(el => { el.style.opacity = (1 - smooth((p - 0.26) / 0.1)).toFixed(3); });

    ctx.clearRect(0, 0, view.w, view.h);
    const grow = smooth((p - 0.05) / (OPEN - 0.06));
    if (p <= OPEN) {
      // Chaque LED s'étire jusqu'à sa voisine, et les deux du bout jusqu'au bord de l'écran
      const path = new Path2D();
      view.lamps.forEach(function ({ at, half }, i) {
        const low = i ? (view.lamps[i - 1].at + at) / 2 - 2 : -20;
        const high = i < view.lamps.length - 1 ? (view.lamps[i + 1].at + at) / 2 + 2 : view.along + 20;
        const a = mix(at - half, low, grow);
        const b = mix(at + half, high, grow);
        if (view.column) { path.moveTo(view.line, a); path.lineTo(view.line, b); }
        else { path.moveTo(a, view.line); path.lineTo(b, view.line); }
      });
      glow(path, smooth((p - 0.03) / 0.08));
      setDawned(false);
      scene.style.clipPath = '';
      return;
    }

    const { before, after } = edges((p - OPEN) / (1 - OPEN - 0.04));
    // Sous le premier écran, tout est déjà visible : si on défile plus vite que l'animation, rien ne manque
    const below = `M0 ${view.h}H${view.w}V99999H0Z`;
    scene.style.clipPath = `path("${curve(before, 'M')}${curve(after.slice().reverse(), 'L')}Z${below}")`;
    glow(new Path2D(curve(before, 'M') + curve(after, 'M')), 1);
    const middle = header.offsetHeight / 2;
    setDawned(view.column ? after[1][1] > view.w * 0.55 : before[12][1] < middle);

    // Les compétences viennent vers nous depuis la ligne
    arrivals.forEach(function (el, i) {
      const t = 1 - Math.pow(1 - clamp((p - OPEN - 0.04 - i * 0.05) / 0.5), 3);
      el.style.translate = view.column ? `${(-34 * (1 - t)).toFixed(1)}px 0` : `0 ${((i ? 60 : 90) * (1 - t)).toFixed(1)}px`;
      el.style.scale = mix(0.9, 1, t).toFixed(4);
    });
  }

  function wake() {
    if (running || !on || !view.ready || isPaused()) return;
    running = true;
    last = 0;
    requestAnimationFrame(frame);
  }

  function frame(now) {
    running = false;
    if (isPaused() || !on) return;
    const dt = last ? Math.min(0.034, (now - last) / 1000) : 0.016;
    last = now;
    const goal = position();
    if (p === goal) return;
    p += (goal - p) * (1 - Math.exp(-scenes.pace([view.top, view.top + view.length]) * dt));
    if (Math.abs(goal - p) < 0.0006) p = goal;
    show();
    running = true;
    requestAnimationFrame(frame);
  }

  window.addEventListener('scroll', wake, { passive: true });
  document.addEventListener('visibilitychange', wake);
  new MutationObserver(wake).observe(document.body, { attributes: true, attributeFilter: ['style'] });
  reduced.addEventListener('change', measure);

  // Au clavier, entrer dans une section y amène la page
  services.addEventListener('focusin', function (e) {
    if (!on || p > 0.95) return;
    let y = e.target.offsetHeight / 2;
    for (let node = e.target; node && node !== services; node = node.offsetParent) y += node.offsetTop;
    window.scrollTo({ top: view.top + view.length + Math.max(0, y - window.innerHeight * 0.6), behavior: 'instant' });
  });
  about.addEventListener('focusin', function (e) {
    if (on && p > 0.05 && e.target.matches(':focus-visible')) window.scrollTo({ top: view.top });
  });

  const sizes = new ResizeObserver(measure);
  [document.body, about, anchor].forEach(el => sizes.observe(el));
});

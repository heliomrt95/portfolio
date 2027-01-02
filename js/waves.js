/* ========================================
   ONDES ET MATIÈRE MOLLE
   Tout le site partage la même animation et la même matière :
   - les ondes qui partent du portrait, dont le contour les suit ;
   - les logos en orbite, qui s'écartent du curseur ;
   - la bordure de la navbar ;
   - les boutons et les blocs, dont le contour se gonfle vers le curseur
     puis revient en place comme une guimauve.
   ======================================== */
document.addEventListener('DOMContentLoaded', function () {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2;

  // Rapproche une valeur de sa cible, sans jamais la dépasser
  const ease = (value, target, speed, dt) => value + (target - value) * (1 - Math.exp(-speed * dt));

  // Ressort : plus il est amorti, moins il rebondit
  function spring(item, target, stiffness, damping, dt) {
    item.speed = (item.speed + (target - item.size) * stiffness * dt) * Math.exp(-dt * damping);
    item.size += item.speed * dt;
  }

  // Courbe lisse passant par le milieu de chaque segment
  function trace(points, move, curve) {
    const last = points[points.length - 1];
    move((last[0] + points[0][0]) / 2, (last[1] + points[0][1]) / 2);
    points.forEach(function (point, i) {
      const next = points[(i + 1) % points.length];
      curve(point[0], point[1], (point[0] + next[0]) / 2, (point[1] + next[1]) / 2);
    });
  }

  function pathOf(points) {
    let d = '';
    trace(points,
      (x, y) => { d = `M${x.toFixed(1)} ${y.toFixed(1)}`; },
      (a, b, x, y) => { d += `Q${a.toFixed(1)} ${b.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`; });
    return d + 'Z';
  }

  // ========== ANIMATION PARTAGÉE ==========
  // Chaque effet renvoie true tant qu'il bouge. Quand tout est calme, plus rien ne tourne.
  const effects = [];
  let running = false;
  let last = 0;

  function isPaused() {
    return document.hidden || document.body.style.position === 'fixed' || document.documentElement.classList.contains('no-scroll');
  }

  function wake() {
    if (running || reduced.matches) return;
    running = true;
    last = 0;
    requestAnimationFrame(frame);
  }

  function frame(now) {
    if (isPaused()) {
      running = false;
      return;
    }
    const dt = last ? Math.min(0.034, (now - last) / 1000) : 0.016;
    last = now;
    let active = false;
    effects.forEach(function (effect) { if (effect(dt)) active = true; });
    if (active) requestAnimationFrame(frame);
    else running = false;
  }

  document.addEventListener('visibilitychange', wake);
  // Une fenêtre ou le menu se ferme : la page reprend son mouvement
  new MutationObserver(function () {
    if (isPaused()) return;
    setCurrent();
    wake();
  }).observe(document.body, { attributes: true, attributeFilter: ['style'] });

  // ========== LES ONDES DU PORTRAIT ==========
  const header = document.querySelector('.header');
  const home = document.querySelector('.home');
  const portrait = document.querySelector('.home-img');
  const photo = portrait.querySelector('img');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.className = 'halo';
  canvas.setAttribute('aria-hidden', 'true');
  portrait.prepend(canvas);

  portrait.classList.add('is-soft');

  const RINGS = 5;
  const ZOOM = 1.06; // La photo est un peu plus grande que son contour, qui peut donc se gonfler (voir theme.css)
  const halo = { first: 0, last: 0, size: 0, phase: 0, time: 0, scroll: window.scrollY, visible: true };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, force: 0, inside: false };
  const dive = { on: false, p: 0, size: 0, speed: 0, scroll: window.scrollY }; // Traversée vers le parcours, plus bas

  function measureHalo() {
    const radius = photo.offsetWidth / 2;
    const x = portrait.offsetLeft + photo.offsetLeft + radius;
    const y = portrait.offsetTop + photo.offsetTop + radius;
    // La plus grande onde s'arrête avant le bord le plus proche : aucune n'est jamais coupée
    const room = Math.min(x, home.clientWidth - x, y, home.clientHeight - y) - 8;
    halo.first = radius * 0.97;
    halo.last = Math.min(radius * 1.62, room);
    halo.size = Math.ceil(halo.last * 2 + 16);
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = canvas.height = Math.round(halo.size * scale);
    canvas.style.width = canvas.style.height = halo.size + 'px';
    canvas.style.left = photo.offsetLeft + radius - halo.size / 2 + 'px';
    canvas.style.top = photo.offsetTop + radius - halo.size / 2 + 'px';
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawHalo();
    wake();
  }

  // Rayon du contour mou dans une direction : il respire, suit le curseur et tremble quand on défile vite
  function contour(angle, radius) {
    return radius * wobble(angle) + bend(angle, radius);
  }

  function wobble(angle) {
    const calm = 0.005 * Math.sin(2 * angle + halo.time * 0.6) + 0.004 * Math.sin(3 * angle - halo.time * 0.45);
    const jelly = dive.size * (0.6 * Math.sin(3 * angle + halo.time * 2.2) + 0.4 * Math.sin(5 * angle - halo.time * 1.7));
    return 1 + calm + jelly;
  }

  // Écart d'un point du cercle : le curseur repousse les lignes, vers l'extérieur ou vers le portrait
  function bend(angle, radius) {
    const free = 1 - dive.p * 4; // Pendant la traversée, le curseur ne compte plus
    if (pointer.force < 0.01 || free <= 0) return 0;
    const c = halo.size / 2;
    const ox = c + Math.cos(angle) * radius - pointer.x;
    const oy = c + Math.sin(angle) * radius - pointer.y;
    const side = Math.tanh((radius - Math.hypot(pointer.x - c, pointer.y - c)) / 14);
    return free * pointer.force * Math.min(13, radius * 0.05) * side * Math.exp(-(ox * ox + oy * oy) / 7000);
  }

  function drawPhoto() {
    const c = photo.offsetWidth / 2;
    const points = [];
    for (let i = 0; i < 72; i++) {
      const angle = i / 72 * TAU;
      const radius = contour(angle, c) / ZOOM;
      points.push([c + Math.cos(angle) * radius, c + Math.sin(angle) * radius]);
    }
    photo.style.clipPath = `path("${pathOf(points)}")`;
  }

  function drawHalo() {
    drawPhoto();
    ctx.clearRect(0, 0, halo.size, halo.size);
    drawRings(ctx, halo.size / 2, halo.size / 2, halo.first, halo.last, 0);
  }

  // depth : 0 autour du portrait, jusqu'à 1 quand on traverse les ondes
  function drawRings(ctx, cx, cy, first, last, depth, strength = 1) {
    // Un reflet tourne lentement autour du portrait, comme la lumière sur l'eau
    const light = ctx.createConicGradient(halo.time * 0.22, cx, cy);
    [[0, 1], [0.16, 0.45], [0.34, 0.25], [0.52, 0.85], [0.7, 0.3], [0.86, 0.45], [1, 1]]
      .forEach(([stop, alpha]) => light.addColorStop(stop, `rgba(255,255,255,${alpha})`));
    ctx.strokeStyle = light;
    ctx.fillStyle = 'rgba(121,138,163,0.2)';

    for (let r = 0; r < RINGS; r++) {
      const p = (r / RINGS + halo.phase + depth * 1.4) % 1;
      const radius = first + (last - first) * Math.pow(p, 1 + depth) * (1 + depth * 3);
      const points = [];
      for (let i = 0; i < 72; i++) {
        const angle = i / 72 * TAU;
        // Presque un cercle : l'onde s'assouplit en s'éloignant
        const soft = 1 - p * 0.022 * (1 + 0.6 * Math.sin(2 * angle + r * 1.9 + halo.time * 0.3) + 0.4 * Math.sin(3 * angle - r * 1.3 - halo.time * 0.24));
        const reach = radius * (soft + dive.size * 0.7 * Math.sin(3 * angle + r + halo.time * 2)) + bend(angle, radius);
        points.push([cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach]);
      }
      ctx.lineWidth = 1.4 + depth * 5 * p;
      ctx.globalAlpha = Math.min(1, p / 0.12) * Math.pow(1 - p, 1.3 - depth * 0.6) * strength;
      ctx.beginPath();
      trace(points, (x, y) => ctx.moveTo(x, y), (a, b, x, y) => ctx.quadraticCurveTo(a, b, x, y));
      ctx.fill();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  effects.push(function (dt) {
    if (!halo.visible || dive.p === 1) return false;
    // Le défilement fait avancer les ondes un peu plus vite
    const scrolled = Math.min(60, Math.abs(window.scrollY - halo.scroll));
    halo.scroll = window.scrollY;
    halo.time += dt;
    halo.phase = (halo.phase + dt * 0.045 + scrolled * 0.00012) % 1;

    // Un geste rapide n'agite pas les ondes : elles s'écartent quand le curseur ralentit
    const speed = Math.hypot(pointer.tx - pointer.x, pointer.ty - pointer.y);
    pointer.x = ease(pointer.x, pointer.tx, 7, dt);
    pointer.y = ease(pointer.y, pointer.ty, 7, dt);
    pointer.force = ease(pointer.force, pointer.inside ? 1 / (1 + (speed / 90) ** 2) : 0, 5, dt);
    if (dive.p === 0) drawHalo(); // Sinon, la traversée dessine les ondes en plein écran
    moveLogos(dt);
    return true;
  });

  // Les logos en orbite esquivent le curseur, puis reprennent leur place
  const logos = [...portrait.querySelectorAll('.orbit__logo')].map(box => ({ box, img: box.firstElementChild, x: 0, y: 0, vx: 0, vy: 0 }));

  function moveLogos(dt) {
    if (!pointer.inside && logos.every(logo => Math.abs(logo.x) + Math.abs(logo.y) + Math.abs(logo.vx) + Math.abs(logo.vy) < 0.2)) return;
    const origin = canvas.getBoundingClientRect();
    const rects = logos.map(logo => logo.box.getBoundingClientRect());
    logos.forEach(function (logo, i) {
      const ox = rects[i].left + rects[i].width / 2 - origin.left - pointer.x;
      const oy = rects[i].top + rects[i].height / 2 - origin.top - pointer.y;
      const dist = Math.hypot(ox, oy) || 1;
      const near = pointer.inside ? Math.max(0, 1 - dist / 130) : 0;
      const push = 34 * near * (2 - near);
      logo.vx = (logo.vx + (ox / dist * push - logo.x) * 110 * dt) * Math.exp(-dt * 9);
      logo.vy = (logo.vy + (oy / dist * push - logo.y) * 110 * dt) * Math.exp(-dt * 9);
      logo.x += logo.vx * dt;
      logo.y += logo.vy * dt;
      logo.img.style.transform = `translate(${logo.x.toFixed(1)}px, ${logo.y.toFixed(1)}px)`;
    });
  }

  home.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    const rect = canvas.getBoundingClientRect();
    pointer.tx = e.clientX - rect.left;
    pointer.ty = e.clientY - rect.top;
    pointer.inside = true;
  }, { passive: true });
  home.addEventListener('pointerleave', function () { pointer.inside = false; });

  new ResizeObserver(measureHalo).observe(home);
  new IntersectionObserver(function (entries) {
    halo.visible = entries[entries.length - 1].isIntersecting;
    if (halo.visible) wake();
  }, { rootMargin: '-5px 0px' }).observe(home); // Une section qui touche juste le bord ne compte pas

  // ========== LA TRAVERSÉE : DE L'ACCUEIL AU PARCOURS ==========
  // La page reste en place pendant qu'on défile. Une caméra avance : les textes et les logos
  // passent sur les côtés, et le rond du portrait devient l'ouverture vers le parcours.
  // Sur téléphone, le portrait n'est plus à l'écran à ce moment-là : on entre dans le « o » de Helio.
  // Tout dépend de dive.p (0 : accueil, 1 : parcours), donc on peut revenir en arrière.
  const stage = document.querySelector('.dive');
  const anchor = document.querySelector('.dive__anchor');
  const about = document.querySelector('.about');
  const dev = document.querySelector('.carousel-section--dev');
  const creative = document.querySelector('.carousel-section--creative');
  const hold = about.parentElement; // Plus haut que le parcours : il reste en place pendant la transition suivante
  const sea = document.createElement('canvas');
  const seaCtx = sea.getContext('2d');
  sea.className = 'halo';
  sea.setAttribute('aria-hidden', 'true');
  home.prepend(sea);

  // L'anneau de LED qui s'allume au bord de l'ouverture
  const rim = document.createElement('canvas');
  const rimCtx = rim.getContext('2d');
  rim.className = 'halo';
  rim.setAttribute('aria-hidden', 'true');
  about.prepend(rim);
  const haze = document.createElement('canvas');
  const hazeCtx = haze.getContext('2d');

  const clamp = t => Math.min(1, Math.max(0, t));
  const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;

  // Au premier plan, avec chacun sa profondeur : ils passent plus ou moins vite
  const near = [...document.querySelectorAll('.home-content > *')].map((el, i) => ({ el, depth: [1.5, 2, 1.8, 1.55, 1.9, 2.15][i] || 1.7 }));
  const arms = [...portrait.querySelectorAll('.orbit__arm')].map((el, i) => ({ el, depth: [1.5, 2, 1.25, 1.8, 1.35, 1.95][i] || 1.5 }));
  // Au fond : ils arrivent l'un après l'autre
  const far = [...about.querySelectorAll('.about-content > h2, .about-content > p, .timeline-item')].map((el, i) => ({ el, start: 0.47 + i * 0.03, led: el.matches('.timeline-item') }));
  const lamps = far.filter(item => item.led).map(item => ({ item, dot: item.el.querySelector('.timeline-dot') }));
  const view = {};

  // Le « o » de Poppins : deux ellipses de même centre, mesurées dans la police (1 = taille du texte)
  const word = home.querySelector('.home-content h1 span');
  const O = { x: 0.318, y: 0.279, rx: 0.29, ry: 0.287, holeX: 0.116, holeY: 0.139 };

  // Points d'une ellipse molle
  function blob(x, y, rx, ry) {
    const points = [];
    for (let i = 0; i < 72; i++) {
      const angle = i / 72 * TAU;
      const reach = rx * ry / Math.hypot(ry * Math.cos(angle), rx * Math.sin(angle)) * wobble(angle);
      points.push([x + Math.cos(angle) * reach, y + Math.sin(angle) * reach]);
    }
    return points;
  }

  // Centre d'un élément dans sa section, sans compter les transformations en cours
  function centreOf(el, root) {
    let x = el.offsetWidth / 2;
    let y = el.offsetHeight / 2;
    for (let node = el; node && node !== root; node = node.offsetParent) {
      x += node.offsetLeft;
      y += node.offsetTop;
    }
    return { x, y };
  }

  // Place de chaque lettre de « Helio » dans l'accueil, même si le titre est en train de grandir
  function measureWord() {
    const title = word.parentElement;
    const outer = title.getBoundingClientRect();
    const box = word.getBoundingClientRect();
    const real = title.offsetWidth / outer.width;
    const at = centreOf(title, home);
    const size = parseFloat(getComputedStyle(word).fontSize);
    const left = at.x - title.offsetWidth / 2 + (box.left - outer.left) * real;
    const middle = at.y - title.offsetHeight / 2 + (box.top + box.height / 2 - outer.top) * real - view.lead;
    const base = middle + 0.35 * size; // Poppins monte à 1,05 et descend à 0,35
    const range = document.createRange();
    const letters = [...word.textContent].map(function (char, i) {
      range.setStart(word.firstChild, i);
      range.setEnd(word.firstChild, i + 1);
      return { char, x: left + (range.getBoundingClientRect().left - box.left) * real };
    });
    const last = letters.pop();
    view.word = { size, left, base, letters, width: box.width * real, x: last.x + O.x * size, y: base - O.y * size };
  }

  // Mesure la scène, et dit si la traversée a sa place : sur un téléphone couché, « Helio »
  // n'est déjà plus à l'écran quand elle commence, donc la page défile normalement
  function measureStage() {
    document.documentElement.classList.add('has-dive');
    view.w = stage.clientWidth;
    view.h = anchor.offsetHeight; // 100lvh : ne change pas quand la barre du téléphone se replie
    view.lead = Math.max(0, home.offsetHeight - view.h);
    view.photo = centreOf(photo, home);
    view.photo.y -= view.lead;
    view.letter = view.w < Math.min(700, view.h) || view.photo.y < header.offsetHeight;
    measureWord();
    return !view.letter || view.word.y > header.offsetHeight;
  }

  function measureDive() {
    if (isPaused()) return;
    dive.on = !reduced.matches && measureStage();
    document.documentElement.classList.toggle('has-dive', dive.on);
    stage.classList.toggle('is-letter', dive.on && view.letter);
    if (!dive.on) {
      dive.p = 0;
      settle();
      return;
    }
    view.length = Math.round(view.h * (view.letter ? 1.35 : 1.15));
    stage.style.setProperty('--lead', view.lead + 'px');
    stage.style.setProperty('--end', view.lead + view.length + 'px');
    stage.style.setProperty('--track', view.lead + view.length + hold.offsetHeight + 'px');
    view.x = view.w / 2;
    view.y = (view.h + header.offsetHeight) / 2;
    view.radius = photo.offsetWidth / 2;
    view.cover = Math.hypot(view.w, view.h + header.offsetHeight) / 2 * 1.12;
    portrait.style.transformOrigin = `${photo.offsetLeft + view.radius}px ${photo.offsetTop + view.radius}px`;
    near.forEach(item => { item.at = centreOf(item.el, home); item.at.y -= view.lead; });
    far.forEach(item => { item.at = centreOf(item.el, about); });
    lamps.forEach(function (lamp) {
      const at = centreOf(lamp.item.el, about);
      const dot = centreOf(lamp.dot, lamp.item.el);
      view.column = lamp.dot.offsetHeight > lamp.dot.offsetWidth;
      lamp.dx = dot.x - lamp.item.el.offsetWidth / 2;
      lamp.dy = dot.y - lamp.item.el.offsetHeight / 2 - (view.column ? lamp.dot.offsetHeight / 2 : 0); // Debout, la LED est centrée par translateY(-50%)
      lamp.at = at;
    });

    const scale = Math.min(window.devicePixelRatio || 1, view.letter ? 2 : 1.5);
    sea.width = Math.round(view.w * scale);
    sea.height = Math.round(view.h * scale);
    sea.style.width = view.w + 'px';
    sea.style.height = view.h + 'px';
    sea.style.left = 0;
    sea.style.top = view.lead + 'px';
    seaCtx.setTransform(scale, 0, 0, scale, 0, 0);
    rim.width = Math.round(view.w * scale);
    rim.height = Math.round(view.h * scale);
    rimCtx.setTransform(scale, 0, 0, scale, 0, 0);
    haze.width = Math.ceil(view.w / 4);
    haze.height = Math.ceil(view.h / 4);
    rim.style.cssText = `width:${view.w}px;height:${view.h}px;left:0;top:0`;
    if (!view.ready) dive.p = divePosition();
    view.ready = true;
    showDive();
    setNight();
    wake();
  }

  scenes.push(() => dive.on && [stage.offsetTop + view.lead, stage.offsetTop + view.lead + view.length]);
  const divePosition = () => clamp((window.scrollY - stage.offsetTop - view.lead) / view.length);

  // Vue par la caméra, un élément s'éloigne du centre en grandissant, ou s'en approche en rapetissant
  function project(item, scale, alpha) {
    item.el.style.translate = `${((item.at.x - view.x) * (scale - 1)).toFixed(1)}px ${((item.at.y - view.y) * (scale - 1)).toFixed(1)}px`;
    item.el.style.scale = scale.toFixed(4);
    item.el.style.opacity = alpha.toFixed(3);
  }

  // Aux deux bouts, les styles de la traversée disparaissent : la page redevient normale
  function settle() {
    const arrived = dive.p === 1;
    stage.classList.toggle('is-diving', false);
    stage.classList.toggle('is-through', arrived);
    [...near, ...arms, ...far].forEach(({ el }) => {
      el.style.translate = el.style.scale = el.style.opacity = '';
      el.style.removeProperty('--lit');
    });
    portrait.style.translate = portrait.style.scale = portrait.style.opacity = portrait.style.visibility = '';
    about.style.clipPath = about.style.opacity = '';
    if (view.ready) [seaCtx, rimCtx].forEach(layer => layer.clearRect(0, 0, view.w, view.h));
    view.tint = null;
    if (!arrived) drawHalo();
  }

  // Ordinateur et tablette : on entre dans le rond du portrait
  function throughPortrait(p) {
    // Le rond : il vient au centre, puis grandit jusqu'à dépasser l'écran
    const come = smooth(p / 0.42);
    const x = mix(view.photo.x, view.x, come);
    const y = mix(view.photo.y, view.y, come);
    const radius = view.radius * Math.pow(view.cover / view.radius, Math.pow(clamp(p / 0.94), 1.7));
    portrait.style.translate = `${(x - view.photo.x).toFixed(1)}px ${(y - view.photo.y).toFixed(1)}px`;
    portrait.style.scale = (radius / view.radius).toFixed(4);
    const open = smooth((p - 0.16) / 0.24); // Le parcours est aussi noir que le portrait : seule la tête s'efface
    portrait.style.visibility = open === 1 ? 'hidden' : '';
    if (open < 1) drawPhoto();

    // Les ondes, en plein écran
    const glow = seaCtx.createRadialGradient(x, y, radius * 0.96, x, y, radius * 1.4);
    glow.addColorStop(0, `rgba(76,90,112,${0.55 * smooth(p / 0.25)})`);
    glow.addColorStop(1, 'rgba(121,138,163,0)');
    seaCtx.fillStyle = glow;
    seaCtx.fillRect(0, 0, view.w, view.h);
    const spread = (halo.last - halo.first) * radius / view.radius;
    drawRings(seaCtx, x, y, radius * 0.97, radius * 0.97 + spread, p);

    near.forEach(item => project(item, 1 / (1 - Math.min(0.8, p * item.depth)), 1 - smooth((p - 0.03) / 0.27)));
    arms.forEach(function ({ el, depth }) {
      el.style.scale = (1 / (1 - Math.min(0.8, p * depth))).toFixed(4);
      el.style.opacity = (1 - smooth((p - 0.16) / 0.24)).toFixed(3);
    });

    const points = [];
    for (let i = 0; i < 72; i++) {
      const angle = i / 72 * TAU;
      const reach = contour(angle, radius);
      points.push([x + Math.cos(angle) * reach, y + Math.sin(angle) * reach]);
    }
    return { open, points, x, y, rx: radius, ry: radius };
  }

  // Téléphone : la caméra avance droit dans le « o » de Helio, et le creux de la lettre s'ouvre sur le parcours
  function throughLetter(p) {
    const w = view.word;
    const hole = O.holeX * w.size;
    const cover = Math.hypot(view.w / 2, Math.max(view.y, view.h - view.y) * O.holeX / O.holeY) * 1.12;
    const zoom = Math.pow(cover / hole, Math.pow(clamp(p / 0.94), 1.3));
    const come = smooth(p / 0.5);
    const x = mix(w.x, view.x, come);
    const y = mix(w.y, view.y, come);

    // Tout l'accueil grandit autour de la lettre, les blocs les plus proches un peu plus vite
    const pass = (at, depth) => {
      const scale = Math.pow(zoom, depth);
      return { scale, x: x + (at.x - w.x) * scale - at.x, y: y + (at.y - w.y) * scale - at.y };
    };
    const place = (el, to, alpha) => {
      el.style.translate = `${to.x.toFixed(1)}px ${to.y.toFixed(1)}px`;
      el.style.scale = to.scale.toFixed(4);
      el.style.opacity = alpha.toFixed(3);
    };
    near.forEach(function (item) {
      const title = item.el === word.parentElement;
      place(item.el, pass(item.at, title ? 1 : 1 + (item.depth - 1.4) * 0.35), 1 - smooth((p - 0.1) / 0.25));
    });
    const faded = 1 - smooth(p / 0.16);
    place(portrait, pass(view.photo, 1), faded);
    portrait.style.visibility = faded ? '' : 'hidden';

    drawRings(seaCtx, x, y, O.rx * w.size * zoom, O.rx * w.size * zoom + 60 + view.w * 0.5 * p, p, smooth(p / 0.3));

    // Le mot est redessiné avec ses vraies couleurs : il reste net, même grossi quatre-vingts fois
    if (!view.tint) view.tint = parseFloat(getComputedStyle(word).backgroundPositionX) / 100 || 0;
    const tile = 2.5 * w.width; // Le dégradé du titre (voir style.css), répété deux fois
    const start = w.left - (1.5 * w.width * view.tint) % tile;
    const ink = seaCtx.createLinearGradient(start, 0, start + 2 * tile, 0);
    ['#4f5f7a', '#2d3035', '#4f5f7a', '#2d3035', '#4f5f7a'].forEach((color, i) => ink.addColorStop(i / 4, color));
    seaCtx.save();
    seaCtx.translate(x, y);
    seaCtx.scale(zoom, zoom);
    seaCtx.translate(-w.x, -w.y);
    seaCtx.fillStyle = ink;
    if (zoom < 14) {
      seaCtx.font = `700 ${w.size}px Poppins`;
      w.letters.forEach(({ char, x }) => seaCtx.fillText(char, x, w.base));
    }
    seaCtx.beginPath();
    [blob(w.x, w.y, O.rx * w.size, O.ry * w.size), blob(w.x, w.y, hole, O.holeY * w.size)]
      .forEach(points => trace(points, (a, b) => seaCtx.moveTo(a, b), (a, b, c, d) => seaCtx.quadraticCurveTo(a, b, c, d)));
    seaCtx.fill('evenodd');
    // La lettre s'éteint à l'approche : il ne reste que l'anneau de lumière
    seaCtx.globalAlpha = smooth((p - 0.3) / 0.4);
    seaCtx.fillStyle = '#07080c';
    seaCtx.fill('evenodd');
    seaCtx.restore();

    return { open: smooth((p - 0.12) / 0.2), points: blob(x, y, hole * zoom, O.holeY * w.size * zoom), x, y, rx: hole * zoom, ry: O.holeY * w.size * zoom };
  }

  // La lumière de l'anneau, forte au bord et vite éteinte : le centre reste noir.
  // Dessinée en petit puis agrandie, elle est douce sans le coût d'un vrai flou.
  function glowOf({ x, y, rx, ry }, strength, inside, outside) {
    const w = haze.width;
    const h = haze.height;
    hazeCtx.setTransform(1, 0, 0, 1, 0, 0);
    hazeCtx.globalCompositeOperation = 'source-over';
    hazeCtx.clearRect(0, 0, w, h);
    hazeCtx.setTransform(w / view.w, 0, 0, h / view.h * ry / rx, x * w / view.w, y * h / view.h);
    const from = Math.max(0, rx - inside);
    const to = rx + outside;
    const fade = hazeCtx.createRadialGradient(0, 0, from, 0, 0, to);
    const edge = (rx - from) / (to - from);
    for (let i = 0; i <= 8; i++) {
      fade.addColorStop(edge * i / 8, `rgba(255,255,255,${(strength * (i / 8) ** 2.6).toFixed(3)})`);
      fade.addColorStop(edge + (1 - edge) * i / 8, `rgba(255,255,255,${(strength * (1 - i / 8) ** 2.6).toFixed(3)})`);
    }
    hazeCtx.fillStyle = fade;
    hazeCtx.beginPath();
    hazeCtx.arc(0, 0, to, 0, TAU);
    hazeCtx.fill();
    hazeCtx.setTransform(w / view.w, 0, 0, h / view.h, 0, 0);
    hazeCtx.globalCompositeOperation = 'source-in';
    hazeCtx.fillStyle = ledLight(hazeCtx, x, y, rx, ry);
    hazeCtx.fillRect(0, 0, view.w, view.h);
  }

  function ledLight(ctx, x, y, rx, ry) {
    const light = ctx.createLinearGradient(x - rx * 0.7, y - ry * 0.7, x + rx * 0.7, y + ry * 0.7);
    ['#6fd6ff', '#6aa5ff', '#ab8dff', '#ff93d2'].forEach((color, i) => light.addColorStop(i / 3, color));
    return light;
  }

  function drawRim(gate, strength) {
    rimCtx.clearRect(0, 0, view.w, view.h);
    if (!strength) return;
    glowOf(gate, strength * 0.62, Math.min(130, gate.rx * 0.45), Math.min(90, gate.rx * 0.6));
    rimCtx.drawImage(haze, 0, 0, view.w, view.h);
    seaCtx.drawImage(haze, 0, 0, view.w, view.h);

    // Le tube lui-même, presque blanc au centre
    rimCtx.beginPath();
    trace(gate.points, (x, y) => rimCtx.moveTo(x, y), (a, b, x, y) => rimCtx.quadraticCurveTo(a, b, x, y));
    rimCtx.closePath();
    const size = Math.min(1, 0.35 + gate.rx / 160);
    rimCtx.globalAlpha = strength;
    rimCtx.strokeStyle = ledLight(rimCtx, gate.x, gate.y, gate.rx, gate.ry);
    rimCtx.lineWidth = 9 * size;
    rimCtx.stroke();
    rimCtx.globalAlpha = 0.85 * strength;
    rimCtx.strokeStyle = '#fff';
    rimCtx.lineWidth = 4 * size;
    rimCtx.stroke();
    rimCtx.globalAlpha = 1;
  }

  // Le fil part d'une LED et rejoint la suivante quand elle s'allume. Il suit les blocs, qui bougent encore.
  function drawWire(p) {
    const ends = lamps.map(function ({ item, at, dx, dy }) {
      return [view.x + (at.x + dx - view.x) * item.size, view.y + (at.y - view.y) * item.size + dy * item.size];
    });
    rimCtx.lineWidth = 2;
    rimCtx.strokeStyle = 'rgba(255,255,255,0.2)';
    rimCtx.beginPath();
    ends.slice(1).forEach(function ([x, y], i) {
      const t = smooth((p - 0.72 - i * 0.05) / 0.13);
      if (!t) return;
      const [fromX, fromY] = ends[i];
      rimCtx.moveTo(fromX, fromY);
      rimCtx.lineTo(mix(fromX, x, t), mix(fromY, y, t));
    });
    rimCtx.stroke();
  }

  // La barre du menu et celle du défilement passent en sombre au-dessus de la section noire
  function setNight() {
    const middle = header.offsetHeight / 2;
    const covers = el => {
      const box = el.getBoundingClientRect();
      return box.top <= middle && box.bottom > middle;
    };
    const root = document.documentElement;
    const path = covers(about) && !root.classList.contains('is-dawned') && (!dive.on || dive.p > (view.letter ? 0.74 : 0.82));
    const projects = root.classList.contains('has-forge') ? root.classList.contains('is-dusk') : covers(dev);
    const last = creative.getBoundingClientRect(); // À partir d'ici, tout est noir jusqu'en bas
    root.classList.toggle('is-night', path || projects || last.top <= middle);
    root.classList.toggle('is-end', last.bottom <= window.innerHeight);
  }
  document.addEventListener('nightchange', setNight); // Envoyé par les transitions suivantes

  function showDive() {
    const p = dive.p;
    if (p === 0 || p === 1) {
      settle();
      return;
    }
    stage.classList.add('is-diving', 'has-dived');
    stage.classList.toggle('is-through', p > 0.6);

    seaCtx.clearRect(0, 0, view.w, view.h);
    const gate = view.letter ? throughLetter(p) : throughPortrait(p);

    // Le parcours, vu à travers le rond
    about.style.opacity = gate.open.toFixed(3);
    about.style.clipPath = p < 0.94 ? `path("${pathOf(gate.points)}")` : '';
    drawRim(gate, smooth((p - 0.2) / 0.2));
    far.forEach(function (item, i) {
      const t = 1 - Math.pow(1 - clamp((p - item.start - (view.letter ? 0.09 : 0)) / 0.38), 3);
      item.size = 1 / (1 + 1.1 * (1 - t));
      project(item, item.size, smooth(t * 1.3));
      if (item.led) item.el.style.setProperty('--lit', smooth((p - 0.66 - i * 0.04) / 0.1).toFixed(3)); // Les LED s'allument l'une après l'autre
    });
    drawWire(p);
  }

  effects.push(function (dt) {
    if (!dive.on || !view.ready) return false;
    const target = divePosition();
    const before = dive.p;
    dive.p = ease(dive.p, target, scenes.pace([stage.offsetTop + view.lead, stage.offsetTop + view.lead + view.length]), dt);
    if (Math.abs(target - dive.p) < 0.0006) dive.p = target;
    // Plus on défile vite, plus le rond tremble, comme de la gelée
    const rush = Math.min(1, Math.abs(window.scrollY - dive.scroll) / dt / 2600);
    dive.scroll = window.scrollY;
    spring(dive, dive.p > 0 && dive.p < 1 ? rush * 0.04 : 0, 90, 6, dt);
    dive.size = Math.min(0.045, Math.max(-0.045, dive.size));
    if (dive.p !== before) setNight();
    if (dive.p === before && (dive.p === 0 || dive.p === 1)) {
      dive.size = dive.speed = 0;
      return false;
    }
    showDive();
    return true;
  });

  window.addEventListener('scroll', wake, { passive: true });
  reduced.addEventListener('change', measureDive);
  // Au clavier, entrer dans une section y amène la page
  home.addEventListener('focusin', function () { if (dive.p > 0.5) window.scrollTo({ top: 0 }); });
  about.addEventListener('focusin', function () { if (dive.on && dive.p < 0.5) anchor.scrollIntoView(); });

  // ========== LA BORDURE DE LA NAVBAR ==========
  // Au repos, un creux marque la section affichée. Au survol, la bordure se gonfle
  // sous le curseur, comme les boutons.
  const links = [...document.querySelectorAll('.navbar a[href^="#"]:not(.navbar-contact-btn)')];
  const water = document.createElement('div');
  water.className = 'header-water';
  water.setAttribute('aria-hidden', 'true');
  water.innerHTML = '<div class="header-water__fill"></div><svg class="header-water__line"><path/></svg>';
  header.prepend(water);
  header.classList.add('is-liquid');
  const fill = water.firstElementChild;
  const line = water.querySelector('path');

  const STEP = 12;
  const edge = { w: 0, h: 0, base: [] };
  const dips = links.map(link => ({ link, x: 0, depth: 0 }));
  const swell = { x: 0, tx: 0, size: 0, speed: 0, over: false };
  let focused = null;
  let current = links[0];

  function dipTarget(dip) {
    if (window.innerWidth < 1286 || swell.over) return 0;
    return dip.link === (focused || current) ? 6 : 0;
  }

  function measureEdge() {
    edge.w = header.clientWidth;
    edge.h = header.offsetHeight;
    // La barre garde sa forme d'origine : un arrondi à gauche, un plus petit à droite
    const wide = window.innerWidth > 1285;
    const left = { rx: edge.w * 0.25, ry: edge.h * 0.25 };
    const right = { rx: edge.w * (wide ? 0.15 : 0), ry: edge.h * (wide ? 0.15 : 0) };
    edge.base = Array.from({ length: Math.ceil(edge.w / STEP) + 1 }, function (_, i) {
      const x = Math.min(edge.w, i * STEP);
      const side = x < left.rx ? { ...left, d: left.rx - x } : { ...right, d: x - (edge.w - right.rx) };
      if (!side.rx || side.d <= 0) return [x, edge.h];
      return [x, edge.h - side.ry + side.ry * Math.sqrt(Math.max(0, 1 - (side.d / side.rx) ** 2))];
    });
    dips.forEach(function (dip) {
      const rect = dip.link.getBoundingClientRect();
      dip.x = rect.left + rect.width / 2;
      if (reduced.matches) dip.depth = dipTarget(dip);
    });
    drawEdge();
    wake();
  }

  function drawEdge() {
    const points = edge.base.map(function ([x, y]) {
      dips.forEach(function (dip) {
        if (dip.depth > 0.05) y -= dip.depth * Math.exp(-(((x - dip.x) / 46) ** 2));
      });
      y += swell.size * Math.exp(-(((x - swell.x) / 62) ** 2));
      return [x, y];
    });
    let curve = `L0 ${points[0][1].toFixed(1)}`;
    for (let i = 0; i < points.length - 1; i++) {
      const [x, y] = points[i];
      const [nx, ny] = points[i + 1];
      curve += `Q${x.toFixed(1)} ${y.toFixed(1)} ${((x + nx) / 2).toFixed(1)} ${((y + ny) / 2).toFixed(1)}`;
    }
    curve += `L${edge.w} ${points[points.length - 1][1].toFixed(1)}`;
    fill.style.clipPath = `path("M0 0${curve}L${edge.w} 0Z")`;
    line.setAttribute('d', 'M' + curve.slice(1));
  }

  effects.push(function (dt) {
    let moving = false;
    dips.forEach(function (dip) {
      const target = dipTarget(dip);
      if (Math.abs(target - dip.depth) < 0.05) return;
      dip.depth = ease(dip.depth, target, 7, dt);
      moving = true;
    });
    if (swell.over || Math.abs(swell.size) > 0.05 || Math.abs(swell.speed) > 0.5) {
      swell.x = ease(swell.x, swell.tx, 9, dt);
      spring(swell, swell.over ? 7 : 0, 130, 11, dt);
      moving = true;
    }
    if (moving) drawEdge();
    return moving;
  });

  function changeDips() {
    if (reduced.matches) measureEdge();
    else wake();
  }

  header.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    swell.tx = e.clientX;
    if (!swell.over && swell.size < 0.2) swell.x = swell.tx;
    swell.over = true;
    wake();
  }, { passive: true });
  header.addEventListener('pointerleave', function () { swell.over = false; wake(); });

  links.forEach(function (link) {
    link.addEventListener('focus', function () {
      if (link.matches(':focus-visible')) focused = link;
      changeDips();
    });
    link.addEventListener('blur', function () { focused = null; changeDips(); });
  });

  // La section affichée est signalée par le creux, et par aria-current pour les lecteurs d'écran
  const sections = links.map(link => document.querySelector(link.getAttribute('href')));
  function setCurrent() {
    const middle = window.innerHeight * 0.45;
    let index = 0;
    sections.forEach(function (section, i) {
      if (section && section.getBoundingClientRect().top <= middle) index = i;
    });
    if (links[index] === current && current.hasAttribute('aria-current')) return;
    current.removeAttribute('aria-current');
    current = links[index];
    current.setAttribute('aria-current', 'true');
    changeDips();
  }

  setCurrent();
  measureEdge();
  new ResizeObserver(measureEdge).observe(header);
  document.fonts.ready.then(measureEdge);
  window.addEventListener('scroll', function () {
    if (isPaused()) return;
    setCurrent();
    setNight();
  }, { passive: true });

  // ========== LA MATIÈRE DES BOUTONS ET DES BLOCS ==========
  const SKIN = 14; // Marge autour du bloc pour que la matière puisse déborder (voir .skin dans theme.css)
  const shapes = new Map();

  // Contour d'un rectangle arrondi : des points, chacun avec sa direction vers l'extérieur
  function outlineOf(w, h, radius, inset) {
    w -= inset * 2;
    h -= inset * 2;
    const r = Math.max(1, Math.min(radius - inset, w / 2, h / 2));
    const points = [];
    function side(x, y, dx, dy, length) {
      const count = Math.round(length / 14);
      for (let i = 0; i < count; i++) points.push([inset + x + dx * length * i / count, inset + y + dy * length * i / count, dy, -dx]);
    }
    function corner(x, y, start) {
      const count = Math.max(3, Math.round(r * Math.PI / 2 / 7));
      for (let i = 0; i < count; i++) {
        const angle = start + i / count * Math.PI / 2;
        points.push([inset + x + Math.cos(angle) * r, inset + y + Math.sin(angle) * r, Math.cos(angle), Math.sin(angle)]);
      }
    }
    side(r, 0, 1, 0, w - r * 2);
    corner(w - r, r, -Math.PI / 2);
    side(w, r, 0, 1, h - r * 2);
    corner(w - r, h - r, 0);
    side(w - r, h, -1, 0, w - r * 2);
    corner(r, h - r, Math.PI / 2);
    side(0, h - r, 0, -1, h - r * 2);
    corner(r, r, Math.PI);
    return points;
  }

  // size : gonflement maximal, reach : largeur de la bosse, line : épaisseur du trait,
  // jelly : rebond, clip : éléments à découper (fonds en dégradé, images),
  // zone : parent qui reçoit la souris, quand le bloc lui-même s'incline
  function soften(el, { size, reach, line = 0, jelly = false, clip = null, zone = null }) {
    const area = zone ? el.closest(zone) : el;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    svg.setAttribute('class', 'liquid');
    svg.setAttribute('aria-hidden', 'true');
    svg.append(path);
    const clipped = [];
    let skin = null;
    if (clip) {
      skin = document.createElement('span');
      skin.className = 'skin';
      skin.setAttribute('aria-hidden', 'true');
      el.prepend(skin, svg);
      clipped.push(...el.querySelectorAll(clip));
    } else {
      el.append(svg);
    }
    el.classList.add('soft');

    const shape = { size: 0, speed: 0, x: 0, y: 0, tx: 0, ty: 0, over: false, outline: [], w: 0, h: 0, radius: 0 };

    shape.read = function () {
      const style = getComputedStyle(el);
      shape.w = el.offsetWidth;
      shape.h = el.offsetHeight;
      shape.radius = parseFloat(style.borderTopLeftRadius) * (style.borderTopLeftRadius.endsWith('%') ? shape.w / 100 : 1);
      shape.edge = el.clientLeft;
    };

    shape.fit = function () {
      if (!shape.w) return;
      shape.outline = outlineOf(shape.w, shape.h, shape.radius, line / 2);
      svg.style.left = svg.style.top = -shape.edge + 'px';
      draw();
    };

    function draw() {
      const spread = reach * reach * 2;
      const points = shape.outline.map(function ([x, y, nx, ny]) {
        const push = shape.size * Math.exp(-((x - shape.x) ** 2 + (y - shape.y) ** 2) / spread);
        return [x + nx * push, y + ny * push];
      });
      path.setAttribute('d', pathOf(points));
      if (!clipped.length) return;
      const cut = `path("${pathOf(points.map(([x, y]) => [x + SKIN - shape.edge, y + SKIN - shape.edge]))}")`;
      clipped.forEach(node => { node.style.clipPath = cut; });
    }

    function aim(e) {
      const rect = area.getBoundingClientRect();
      shape.tx = (e.clientX - rect.left) * shape.w / rect.width;
      shape.ty = (e.clientY - rect.top) * shape.h / rect.height;
      if (shape.size < 0.2) {
        shape.x = shape.tx;
        shape.y = shape.ty;
      }
      wake();
    }

    area.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      aim(e);
      shape.over = true;
      if (skin) {
        skin.style.setProperty('--mx', shape.tx + SKIN + 'px');
        skin.style.setProperty('--my', shape.ty + SKIN + 'px');
      }
    }, { passive: true });
    area.addEventListener('pointerleave', function () { shape.over = false; wake(); });
    // Un appui, au doigt ou à la souris, fait rebondir la matière
    area.addEventListener('pointerdown', function (e) {
      aim(e);
      shape.speed += size * 9;
    }, { passive: true });

    effects.push(function (dt) {
      if (!shape.over && Math.abs(shape.size) < 0.05 && Math.abs(shape.speed) < 0.5) return false;
      shape.x = ease(shape.x, shape.tx, 9, dt);
      shape.y = ease(shape.y, shape.ty, 9, dt);
      spring(shape, shape.over ? size : 0, jelly ? 120 : 130, jelly ? 7.5 : 13, dt);
      draw();
      return true;
    });

    shapes.set(el, shape);
  }

  const softenAll = (selector, options) => document.querySelectorAll(selector).forEach(el => soften(el, options));
  document.querySelectorAll('.btn, #contact-btn').forEach(button => button.classList.add('liquid-btn'));
  softenAll('.btn, #contact-btn', { size: 5, reach: 27, line: 2 });
  softenAll('.navbar a[href^="#"]:not(.navbar-contact-btn)', { size: 4, reach: 24 });
  softenAll('.social-icons a', { size: 5, reach: 18, line: 2, jelly: true });
  softenAll('.tool', { size: 4, reach: 26, jelly: true });
  softenAll('.timeline-content, .method-base > div', { size: 7, reach: 42, line: 1, jelly: true });
  softenAll('.carousel-section__title', { size: 7, reach: 40, line: 1, jelly: true });
  softenAll('.method, .stack-group', { size: 10, reach: 80, line: 1, jelly: true, clip: ':scope > .skin' });
  softenAll('.carousel-card__inner', { size: 9, reach: 52, jelly: true, zone: '.carousel-card', clip: ':scope > .skin, :scope > .carousel-card__image' });

  // Les mesures se font toutes ensemble, puis les tracés : la page n'est calculée qu'une fois
  const sizes = new ResizeObserver(function (entries) {
    const changed = entries.map(entry => shapes.get(entry.target));
    changed.forEach(shape => shape.read());
    changed.forEach(shape => shape.fit());
  });
  shapes.forEach((shape, el) => sizes.observe(el));

  // La traversée se mesure en dernier, quand tout est en place
  document.addEventListener('pathresize', measureDive); // Envoyé par path-to-skills.js
  const diveSizes = new ResizeObserver(measureDive);
  [home, about, anchor].forEach(el => diveSizes.observe(el));
});

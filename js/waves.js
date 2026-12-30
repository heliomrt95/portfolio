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
  // Une fenêtre se ferme : la page reprend son mouvement
  new MutationObserver(function () { if (!isPaused()) wake(); })
    .observe(document.body, { attributes: true, attributeFilter: ['style'] });

  // ========== LES ONDES DU PORTRAIT ==========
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

  // Écart d'un point du cercle : le curseur repousse les lignes, vers l'extérieur ou vers le portrait
  function bend(angle, radius) {
    if (pointer.force < 0.01) return 0;
    const c = halo.size / 2;
    const ox = c + Math.cos(angle) * radius - pointer.x;
    const oy = c + Math.sin(angle) * radius - pointer.y;
    const side = Math.tanh((radius - Math.hypot(pointer.x - c, pointer.y - c)) / 14);
    return pointer.force * Math.min(13, radius * 0.05) * side * Math.exp(-(ox * ox + oy * oy) / 7000);
  }

  function drawPhoto() {
    const c = photo.offsetWidth / 2;
    const points = [];
    for (let i = 0; i < 72; i++) {
      const angle = i / 72 * TAU;
      const calm = c * (1 + 0.005 * Math.sin(2 * angle + halo.time * 0.6) + 0.004 * Math.sin(3 * angle - halo.time * 0.45));
      const radius = (calm + bend(angle, c)) / ZOOM;
      points.push([c + Math.cos(angle) * radius, c + Math.sin(angle) * radius]);
    }
    photo.style.clipPath = `path("${pathOf(points)}")`;
  }

  function drawHalo() {
    const c = halo.size / 2;
    drawPhoto();
    ctx.clearRect(0, 0, halo.size, halo.size);

    // Un reflet tourne lentement autour du portrait, comme la lumière sur l'eau
    const light = ctx.createConicGradient(halo.time * 0.22, c, c);
    [[0, 1], [0.16, 0.45], [0.34, 0.25], [0.52, 0.85], [0.7, 0.3], [0.86, 0.45], [1, 1]]
      .forEach(([stop, alpha]) => light.addColorStop(stop, `rgba(255,255,255,${alpha})`));
    ctx.strokeStyle = light;
    ctx.fillStyle = 'rgba(121,138,163,0.2)';
    ctx.lineWidth = 1.4;

    for (let r = 0; r < RINGS; r++) {
      const p = (r / RINGS + halo.phase) % 1;
      const radius = halo.first + (halo.last - halo.first) * p;
      const points = [];
      for (let i = 0; i < 72; i++) {
        const angle = i / 72 * TAU;
        // Presque un cercle : l'onde s'assouplit en s'éloignant
        const soft = 1 - p * 0.022 * (1 + 0.6 * Math.sin(2 * angle + r * 1.9 + halo.time * 0.3) + 0.4 * Math.sin(3 * angle - r * 1.3 - halo.time * 0.24));
        const reach = radius * soft + bend(angle, radius);
        points.push([c + Math.cos(angle) * reach, c + Math.sin(angle) * reach]);
      }
      ctx.globalAlpha = Math.min(1, p / 0.12) * Math.pow(1 - p, 1.3);
      ctx.beginPath();
      trace(points, (x, y) => ctx.moveTo(x, y), (a, b, x, y) => ctx.quadraticCurveTo(a, b, x, y));
      ctx.fill();
      ctx.stroke();
    }
  }

  effects.push(function (dt) {
    if (!halo.visible) return false;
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
    drawHalo();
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

  // ========== LA BORDURE DE LA NAVBAR ==========
  // Au repos, un creux marque la section affichée. Au survol, la bordure se gonfle
  // sous le curseur, comme les boutons.
  const header = document.querySelector('.header');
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
});

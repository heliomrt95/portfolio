/* ========================================
   ONDES, NAVBAR ET BOUTONS LIQUIDES
   Trois effets discrets qui partagent la même animation :
   - les ondes qui partent du portrait et s'effacent avant tout bord ;
   - un léger creux sous le lien survolé et sous la section affichée ;
   - le contour des boutons, attiré par le curseur comme une goutte.
   ======================================== */
document.addEventListener('DOMContentLoaded', function () {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2;

  // Rapproche une valeur de sa cible, sans jamais la dépasser
  const ease = (value, target, speed, dt) => value + (target - value) * (1 - Math.exp(-speed * dt));

  // Courbe lisse passant par le milieu de chaque segment
  function trace(points, move, curve) {
    const last = points[points.length - 1];
    move((last[0] + points[0][0]) / 2, (last[1] + points[0][1]) / 2);
    points.forEach(function (point, i) {
      const next = points[(i + 1) % points.length];
      curve(point[0], point[1], (point[0] + next[0]) / 2, (point[1] + next[1]) / 2);
    });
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

  const RINGS = 5;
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

  function drawHalo() {
    const c = halo.size / 2;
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
        let x = c + Math.cos(angle) * radius * soft;
        let y = c + Math.sin(angle) * radius * soft;
        if (pointer.force > 0.01) {
          const ox = x - pointer.x;
          const oy = y - pointer.y;
          const dist = Math.sqrt(ox * ox + oy * oy) || 1;
          const push = pointer.force * 9 * Math.exp(-dist * dist / 9000);
          x += ox / dist * push;
          y += oy / dist * push;
        }
        points.push([x, y]);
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

    // Un geste rapide n'agite pas les ondes : elles ne s'écartent que si le curseur s'attarde
    const speed = Math.hypot(pointer.tx - pointer.x, pointer.ty - pointer.y);
    pointer.x = ease(pointer.x, pointer.tx, 7, dt);
    pointer.y = ease(pointer.y, pointer.ty, 7, dt);
    pointer.force = ease(pointer.force, pointer.inside && speed < 60 ? 1 : 0, 4, dt);
    drawHalo();
    return true;
  });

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
  // Chaque lien a son propre creux : il se forme et disparaît sur place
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
  let hovered = null;
  let current = links[0];

  function dipTarget(dip) {
    if (window.innerWidth < 1286) return 0;
    if (dip.link === hovered) return 9;
    return dip.link === current ? 6 : 0;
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
    if (moving) drawEdge();
    return moving;
  });

  function changeDips() {
    if (reduced.matches) measureEdge();
    else wake();
  }

  function hoverLink(link) {
    hovered = link;
    changeDips();
  }
  links.forEach(function (link) {
    link.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') hoverLink(link); });
    link.addEventListener('pointerleave', function () { hoverLink(null); });
    link.addEventListener('focus', function () { if (link.matches(':focus-visible')) hoverLink(link); });
    link.addEventListener('blur', function () { hoverLink(null); });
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

  // ========== LES BOUTONS LIQUIDES ==========
  // Le contour est redessiné en SVG : il se gonfle un peu vers le curseur, puis revient
  document.querySelectorAll('.btn, #contact-btn').forEach(function (button) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    svg.setAttribute('class', 'liquid');
    svg.setAttribute('aria-hidden', 'true');
    svg.append(path);
    button.append(svg);
    button.classList.add('liquid-btn');

    let outline = [];
    let over = false;
    const drop = { x: 0, y: 0, tx: 0, ty: 0, size: 0, speed: 0 };

    // Des points réguliers sur le contour, chacun avec sa direction vers l'extérieur
    function measure() {
      const w = button.offsetWidth - 2;
      const h = button.offsetHeight - 2;
      if (w <= 0) return;
      const r = h / 2;
      const flat = w - h;
      const total = flat * 2 + r * TAU;
      const count = Math.round(total / 9);
      outline = Array.from({ length: count }, function (_, i) {
        let s = i / count * total;
        if (s < flat) return [r + s, 0, 0, -1];
        s -= flat;
        if (s < r * Math.PI) return [r + flat + Math.sin(s / r) * r, r - Math.cos(s / r) * r, Math.sin(s / r), -Math.cos(s / r)];
        s -= r * Math.PI;
        if (s < flat) return [r + flat - s, h, 0, 1];
        s -= flat;
        return [r - Math.sin(s / r) * r, r + Math.cos(s / r) * r, -Math.sin(s / r), Math.cos(s / r)];
      });
      draw();
    }

    function draw() {
      const points = outline.map(function ([x, y, nx, ny]) {
        const push = drop.size * Math.exp(-((x - drop.x) ** 2 + (y - drop.y) ** 2) / 1500);
        return [x + 1 + nx * push, y + 1 + ny * push];
      });
      let d = '';
      trace(points, (x, y) => { d = `M${x.toFixed(1)} ${y.toFixed(1)}`; }, (a, b, x, y) => { d += `Q${a.toFixed(1)} ${b.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`; });
      path.setAttribute('d', d + 'Z');
    }

    button.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      const rect = button.getBoundingClientRect();
      drop.tx = e.clientX - rect.left;
      drop.ty = e.clientY - rect.top;
      if (!over && drop.size < 0.2) {
        drop.x = drop.tx;
        drop.y = drop.ty;
      }
      over = true;
      wake();
    }, { passive: true });
    button.addEventListener('pointerleave', function () { over = false; wake(); });

    effects.push(function (dt) {
      const target = over ? 5 : 0;
      if (!over && Math.abs(drop.size) < 0.05 && Math.abs(drop.speed) < 0.5) return false;
      drop.x = ease(drop.x, drop.tx, 9, dt);
      drop.y = ease(drop.y, drop.ty, 9, dt);
      // Un ressort très amorti : une seule petite oscillation au retour
      drop.speed = (drop.speed + (target - drop.size) * 130 * dt) * Math.exp(-dt * 13);
      drop.size += drop.speed * dt;
      draw();
      return true;
    });

    new ResizeObserver(measure).observe(button);
    measure();
  });
});

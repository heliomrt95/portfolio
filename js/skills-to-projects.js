/* ========================================
   DES COMPÉTENCES AUX PROJETS
   Les logos des outils se décollent de leurs tuiles et fondent en une seule matière,
   qui avale les blocs vides puis prend la forme de la carte du premier projet.
   La page reste en place pendant qu'on défile. Tout dépend de melt.p
   (0 : compétences, 1 : projets), donc on peut revenir en arrière.
   ======================================== */
document.addEventListener('DOMContentLoaded', function () {
  const stage = document.querySelector('.forge');
  const anchor = document.querySelector('.forge__anchor');
  const outer = stage.parentElement;
  const entry = outer.querySelector('.dawn__anchor');
  const services = stage.querySelector('.services');
  const section = stage.querySelector('.carousel-section--dev');
  const container = section.querySelector('.carousel-container');
  const ring = section.querySelector('.carousel-3d');
  const controls = section.querySelector('.carousel-controls');
  const cards = [...section.querySelectorAll('.carousel-card')];
  const titles = [...section.querySelectorAll('.heading, .carousel-section__header')];
  const header = document.querySelector('.header');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2;
  const OPEN = 0.69; // À partir de là, la vraie carte a remplacé la matière
  const LEDS = ['111,214,255', '106,165,255', '171,141,255', '255,147,210'];

  const clamp = t => Math.min(1, Math.max(0, t));
  const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  // Arrive en dépassant un peu, puis se pose : le rebond suit le défilement
  // damp règle le dépassement : 4 rebondit nettement, 7 à peine
  function bouncy(t, damp = 4) {
    t = clamp(t);
    const swing = Math.exp(-damp * t) * (Math.cos(7 * t) + damp / 7 * Math.sin(7 * t));
    return 1 - swing * (1 - smooth((t - 0.7) / 0.3));
  }

  const melt = { on: false, p: 0, size: 0, speed: 0, time: 0, scroll: window.scrollY, before: window.scrollY };
  const view = {};
  let items = [];  // Les logos qui se décollent
  let blocks = []; // Les blocs de la section Compétences visibles au départ
  let card = null; // La carte de face et ce qu'elle contient

  // ========== LES CALQUES ==========
  function layer(tag, name) {
    const el = document.createElement(tag);
    el.className = name;
    el.setAttribute('aria-hidden', 'true');
    return el;
  }
  const sky = layer('div', 'forge__sky');       // Le fond de Projets, derrière les blocs
  const matter = layer('canvas', 'forge__matter');
  const logos = layer('div', 'forge__logos');
  const ctx = matter.getContext('2d');
  const shade = document.createElement('canvas'); // L'ombre, dessinée en tout petit puis agrandie
  const shadeCtx = shade.getContext('2d');
  const SHADE = 8;
  outer.append(anchor); // L'enveloppe ne colle pas à l'écran : la position de l'ancre y est toujours juste
  stage.prepend(sky);
  section.prepend(matter, logos);

  // ========== LA MATIÈRE ==========
  // Une grille contient la distance au bord de la matière (négative à l'intérieur).
  // Deux formes proches se rejoignent comme deux gouttes, puis on suit le contour.
  const CELL = 8;
  const EDGE = 4; // Cellules en plus autour de l'écran, pour que le contour se referme toujours
  const grid = { nx: 0, ny: 0 };

  function sizeGrid(w, h) {
    grid.nx = Math.ceil(w / CELL) + EDGE * 2;
    grid.ny = Math.ceil(h / CELL) + EDGE * 2;
    grid.field = new Float32Array(grid.nx * grid.ny);
    grid.hole = new Float32Array(grid.nx * grid.ny);
    grid.next = new Int32Array(grid.nx * grid.ny * 2).fill(-1);
  }

  // Ajoute une forme : distance(x, y) est calculée seulement autour d'elle
  function pour(x, y, rx, ry, soft, distance) {
    const reach = soft + CELL * 2;
    const i0 = Math.max(1, Math.floor((x - rx - reach) / CELL) + EDGE);
    const i1 = Math.min(grid.nx - 2, Math.ceil((x + rx + reach) / CELL) + EDGE);
    const j0 = Math.max(1, Math.floor((y - ry - reach) / CELL) + EDGE);
    const j1 = Math.min(grid.ny - 2, Math.ceil((y + ry + reach) / CELL) + EDGE);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const at = j * grid.nx + i;
        const d = distance((i - EDGE) * CELL - x, (j - EDGE) * CELL - y);
        const old = grid.field[at];
        const blend = soft - Math.abs(old - d);
        grid.field[at] = Math.min(old, d) - (blend > 0 ? blend * blend / (4 * soft) : 0);
      }
    }
  }

  function drop(x, y, radius, soft) {
    if (radius > 1) pour(x, y, radius, radius, soft, (dx, dy) => Math.sqrt(dx * dx + dy * dy) - radius);
  }

  // Pour chaque cellule : le bord d'entrée et le bord de sortie du contour (0 haut, 1 droite, 2 bas, 3 gauche)
  const TURNS = [[], [3, 0], [0, 1], [3, 1], [1, 2], [3, 0, 1, 2], [0, 2], [3, 2], [2, 3], [2, 0], [0, 1, 2, 3], [2, 1], [1, 3], [1, 0], [0, 3], []];

  function contours(field) {
    const { nx, ny, next } = grid;
    const starts = [];
    const side = (at, k) => (k === 0 ? at * 2 : k === 1 ? (at + 1) * 2 + 1 : k === 2 ? (at + nx) * 2 : at * 2 + 1);
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const at = j * nx + i;
        const turns = TURNS[(field[at] < 0 ? 1 : 0) | (field[at + 1] < 0 ? 2 : 0) | (field[at + nx + 1] < 0 ? 4 : 0) | (field[at + nx] < 0 ? 8 : 0)];
        for (let k = 0; k < turns.length; k += 2) {
          const from = side(at, turns[k]);
          next[from] = side(at, turns[k + 1]);
          starts.push(from);
        }
      }
    }
    const loops = [];
    starts.forEach(function (start) {
      const loop = [];
      let id = start;
      while (next[id] >= 0) {
        const at = id >> 1;
        const other = id & 1 ? at + nx : at + 1;
        const t = field[at] / (field[at] - field[other]);
        const x = at % nx - EDGE;
        const y = Math.floor(at / nx) - EDGE;
        loop.push(id & 1 ? [x * CELL, (y + t) * CELL] : [(x + t) * CELL, y * CELL]);
        const to = next[id];
        next[id] = -1;
        id = to;
      }
      if (loop.length > 3) loops.push(loop);
    });
    return loops;
  }

  // Courbe lisse passant par le milieu de chaque segment, écrite comme un tracé SVG
  function pathOf(loops, dx = 0, dy = 0) {
    let d = '';
    loops.forEach(function (points) {
      const last = points[points.length - 1];
      d += `M${((last[0] + points[0][0]) / 2 - dx).toFixed(1)} ${((last[1] + points[0][1]) / 2 - dy).toFixed(1)}`;
      points.forEach(function (point, i) {
        const to = points[(i + 1) % points.length];
        d += `Q${(point[0] - dx).toFixed(1)} ${(point[1] - dy).toFixed(1)} ${((point[0] + to[0]) / 2 - dx).toFixed(1)} ${((point[1] + to[1]) / 2 - dy).toFixed(1)}`;
      });
      d += 'Z';
    });
    return d;
  }

  // ========== MESURES ==========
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

  // Rectangle de la carte de face : la perspective l'agrandit autour du centre du carrousel
  function measureCard() {
    const depth = parseFloat(container.style.perspective);
    const radius = parseFloat(cards[0].style.transform.split('translateZ(')[1]);
    const zoom = depth / (depth - radius);
    const middle = { x: container.offsetWidth / 2, y: container.offsetHeight / 2 };
    const at = centreOf(ring, container);
    const inner = cards[0].querySelector('.carousel-card__inner');
    view.card = {
      zoom,
      left: container.offsetLeft,
      top: container.offsetTop,
      x: container.offsetLeft + middle.x + (at.x - middle.x) * zoom,
      y: container.offsetTop + middle.y + (at.y - middle.y) * zoom,
      a: cards[0].offsetWidth * zoom / 2,
      b: cards[0].offsetHeight * zoom / 2,
      corner: parseFloat(getComputedStyle(inner).borderTopLeftRadius) * zoom
    };
  }

  function measureBlocks() {
    blocks.forEach(clearBlock);
    blocks = [...services.querySelectorAll('.stack > article')].map(function (el) {
      const at = centreOf(el, services);
      at.y -= view.lead;
      return { el, at, w: el.offsetWidth, h: el.offsetHeight, bottom: at.y + el.offsetHeight / 2 };
    }).filter(block => block.bottom > 0);
    // Un bloc dont le milieu est à l'écran est avalé ; un bloc qui dépasse à peine sort par le haut
    blocks.forEach(block => { block.eaten = block.at.y > view.top; });
  }

  // Les logos bien visibles quand la scène se fige. Côte à côte, ce sont ceux du développement ;
  // l'un sous l'autre, les derniers à l'écran.
  function measureLogos() {
    const [dev, crea] = services.querySelectorAll('.stack-group');
    const beside = dev.offsetTop === crea.offsetTop;
    items.forEach(clearItem);
    items = [...(beside ? dev : services).querySelectorAll('.tool img')].map(function (img) {
      const home = centreOf(img, services);
      home.y -= view.lead;
      return { img, tile: img.closest('.tool'), home, size: img.offsetWidth };
    }).filter(item => item.home.y > view.top + item.size * 0.6 && item.home.y < view.h - item.size * 0.6);
    const far = item => Math.hypot(item.home.x - view.x, item.home.y - view.y);
    items.sort((a, b) => far(a) - far(b));
    items.forEach(function (item, i) {
      item.start = 0.01 + 0.13 * i / Math.max(1, items.length - 1);
      item.led = LEDS[i % LEDS.length];
      const angle = i * 2.4;
      const reach = Math.sqrt(i + 0.35) * view.drop * 1.04;
      item.slot = { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach };
      item.copy = item.img.cloneNode();
      item.copy.removeAttribute('loading');
      item.copy.style.cssText = `left:${item.home.x - item.size / 2}px;top:${item.home.y - item.size / 2}px;width:${item.size}px;height:${item.size}px`;
    });
    logos.replaceChildren(...items.map(item => item.copy));
  }

  // Mesure la scène, et dit si la transition a sa place : sur un téléphone couché,
  // la carte ne tient pas à l'écran, donc la page défile normalement
  function measureStage() {
    document.documentElement.classList.add('has-forge');
    view.w = stage.clientWidth;
    view.h = anchor.offsetHeight; // 100lvh : ne change pas quand la barre du téléphone se replie
    view.top = header.offsetHeight;
    view.lead = services.offsetHeight - view.h;
    measureCard();
    return view.lead > 0 && view.card.y + view.card.b * 0.15 < view.h;
  }

  function measure() {
    if (isPaused()) return;
    melt.on = !reduced.matches && measureStage();
    document.documentElement.classList.toggle('has-forge', melt.on);
    view.start = entry.getBoundingClientRect().top + window.scrollY;
    if (!melt.on) {
      outer.style.setProperty('--projects', view.start - outer.offsetTop + services.offsetHeight + 'px');
      melt.p = 0;
      settle();
      return;
    }
    view.narrow = view.w < 700;
    view.length = Math.round(view.h * (view.narrow ? 1.9 : 2.1));
    stage.style.setProperty('--forge-lead', view.lead + 'px');
    stage.style.setProperty('--forge-end', view.lead + view.length + 'px');
    stage.style.setProperty('--forge-track', view.lead + view.length + stage.lastElementChild.offsetHeight + 'px');
    view.from = view.start + view.lead;
    outer.style.setProperty('--projects', view.from + view.length - outer.offsetTop + 'px');
    sky.style.height = section.offsetHeight + 'px';

    view.x = view.w / 2;
    view.y = (view.top + view.h) / 2;
    view.drop = view.narrow ? 29 : 33;
    measureBlocks();
    measureLogos();
    view.small = view.drop * Math.sqrt(items.length) * 1.06;
    view.big = Math.min(Math.sqrt(view.card.a * view.card.b * 4 / Math.PI) * 0.8, view.w * 0.42);
    titles.forEach(el => { el.at = centreOf(el, section); });

    const scale = Math.min(window.devicePixelRatio || 1, 2);
    matter.width = Math.round(view.w * scale);
    matter.height = Math.round(view.h * scale);
    matter.style.width = view.w + 'px';
    matter.style.height = view.h + 'px';
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    shade.width = Math.ceil(view.w / SHADE);
    shade.height = Math.ceil(view.h / SHADE);
    sizeGrid(view.w, Math.max(view.h, view.card.y + view.card.b * 1.2));

    melt.scroll = window.scrollY;
    if (!view.ready) melt.p = position();
    view.ready = true;
    card = null;
    show();
    wake();
  }

  // À deux pixels près, on est arrivé : l'état final ne dépend pas d'un arrondi
  scenes.push(() => melt.on && [view.from, view.from + view.length]);

  function position() {
    const t = (melt.scroll - view.from) / view.length;
    return t < 0.002 ? 0 : t > 0.998 ? 1 : t;
  }

  // ========== LA SCÈNE ==========
  // Déplace un élément, ou lui rend son état normal quand t vaut 1.
  // Il est caché par l'opacité et non par visibility, qui lui ferait perdre le focus du clavier.
  function place(el, t, x, y, scale = '', opacity = '') {
    el.style.translate = t < 1 ? `${x.toFixed(2)}px ${y.toFixed(2)}px` : '';
    el.style.scale = t < 1 ? scale : '';
    el.style.opacity = t <= 0 ? 0 : t < 1 ? opacity : '';
  }

  function clearItem(item) {
    item.img.style.opacity = item.tile.style.scale = item.tile.style.willChange = '';
  }

  function clearBlock({ el }) {
    el.style.translate = el.style.scale = el.style.rotate = el.style.opacity = el.style.willChange = '';
  }

  // Aux deux bouts, les styles de la transition disparaissent : la page redevient normale
  function settle() {
    stage.classList.toggle('is-forged', melt.p === 1);
    if (!stage.classList.contains('is-forging')) return;
    stage.classList.remove('is-forging');
    items.forEach(clearItem);
    blocks.forEach(clearBlock);
    [...titles, controls, ring, ...cards].forEach(el => { el.style.translate = el.style.scale = el.style.rotate = el.style.opacity = el.style.visibility = ''; });
    if (card) card.parts.forEach(el => { el.style.translate = el.style.opacity = ''; });
    card = null;
    container.style.clipPath = container.style.opacity = '';
    sky.style.opacity = '';
    stage.style.removeProperty('--light');
    ctx.clearRect(0, 0, view.w, view.h);
  }

  // La carte de face peut avoir changé depuis la dernière fois
  function pickCard() {
    const front = section.querySelector('.carousel-card.is-active');
    const index = cards.indexOf(front);
    const count = cards.length;
    card = {
      parts: [...front.querySelectorAll('.carousel-card__content > *')],
      others: cards.filter(el => el !== front).map(function (el) {
        const rank = (cards.indexOf(el) - index + count * 1.5) % count - count / 2;
        return { el, angle: rank * 360 / count, rank: Math.abs(rank) };
      })
    };
  }

  // La matière : une boule qui grossit à chaque goutte, puis qui devient la carte
  function bodyAt(p) {
    const { card } = view;
    const fed = items.reduce((sum, item) => sum + smooth((item.e - 0.72) / 0.28), 0) / Math.max(1, items.length);
    const eaten = smooth((p - 0.3) / 0.15);
    const radius = mix(view.small * Math.sqrt(fed), view.big, eaten);
    const gather = smooth((p - 0.43) / 0.07); // Elle s'écrase un peu avant de s'étirer
    const grown = clamp((p - 0.49) / 0.32);
    const grow = bouncy(grown);
    const a = mix(radius * (1 + 0.13 * gather), card.a, grow);
    const b = mix(radius * (1 - 0.13 * gather), card.b, grow);
    return {
      grown,
      x: view.x + (card.x - view.x) * grow,
      y: mix(view.y + view.big * 0.13 * gather, card.y, grow),
      a, b,
      corner: mix(Math.min(a, b), card.corner, smooth((p - 0.51) / 0.13)),
      jelly: 1 - smooth((p - 0.5) / 0.13)
    };
  }

  // Le trajet d'un logo : il s'enfonce, saute hors de sa tuile, puis file vers le centre en tournant
  function moveItem(item, p, body) {
    const t = clamp((p - item.start) / 0.25);
    const free = clamp((t - 0.18) / 0.82);
    item.t = t;
    item.free = free;
    const turn = 1.5 * (p - 0.2);
    const sx = item.slot.x * Math.cos(turn) - item.slot.y * Math.sin(turn);
    const sy = item.slot.x * Math.sin(turn) + item.slot.y * Math.cos(turn);
    const dx = body.x + sx * item.spread - item.home.x;
    const dy = body.y + sy * item.spread - item.home.y;
    item.along = function (e) {
      const arc = Math.sin(Math.PI * e) * 0.24;
      const hop = Math.sin(Math.PI * clamp(free * 2.4)) * 16;
      return { x: item.home.x + dx * e - dy * arc, y: item.home.y + dy * e + dx * arc - hop };
    };
    item.at = item.along(item.e);
    // Sa couleur, elle, s'étale avec la matière
    const spread = smooth((item.e - 0.85) / 0.15);
    item.ink = { x: mix(item.at.x, body.x + sx * body.a / view.small, spread), y: mix(item.at.y, body.y + sy * body.b / view.small, spread) };
  }

  function showItems(p) {
    items.forEach(function (item, i) {
      const { t, free, e, at } = item;
      const press = Math.sin(Math.PI * clamp(t / 0.18));
      const gone = smooth((p - 0.45 - 0.04 * i / items.length) / 0.09);
      const flight = Math.sin(Math.PI * e);
      const rest = view.narrow ? 1.05 : 0.88;
      const size = (mix(1, rest, e) + 0.16 * flight + 0.18 * Math.sin(Math.PI * clamp(free * 2.4)) - 0.16 * press) * (1 - 0.75 * gone);
      item.img.style.opacity = t > 0 ? 0 : '';
      item.tile.style.willChange = t > 0 ? 'transform' : '';
      item.copy.style.opacity = t > 0 ? (1 - gone).toFixed(3) : 0;
      item.copy.style.transform = `translate(${(at.x - item.home.x).toFixed(1)}px, ${(at.y - item.home.y).toFixed(1)}px) rotate(${(flight * (i % 2 ? 38 : -38) + gone * 90).toFixed(1)}deg) scale(${size.toFixed(3)})`;

      // La tuile se tend, puis rebondit quand le logo la quitte
      const after = free * 5;
      const kick = -0.05 * press + (free ? 0.09 * Math.exp(-1.1 * after) * Math.sin(3.4 * after) : 0);
      item.tile.style.scale = Math.abs(kick) > 0.001 ? `${(1 - kick * 0.6).toFixed(4)} ${(1 + kick).toFixed(4)}` : '';
    });
  }

  function showBlocks(p, body) {
    let order = 0;
    blocks.forEach(function (block) {
      const { el, at } = block;
      if (!block.eaten) {
        const t = clamp((p - 0.18) / 0.22);
        el.style.willChange = t ? 'transform' : '';
        el.style.translate = `0 ${(-(block.bottom + 60) * t * t * (1.6 * t - 0.6)).toFixed(1)}px`;
        return;
      }
      const t = clamp((p - 0.2 - 0.04 * order) / 0.23);
      order++;
      el.style.willChange = t ? 'transform' : '';
      const recoil = Math.sin(Math.PI * clamp(t / 0.3)) * 0.022;
      const e = Math.pow(clamp((t - 0.12) / 0.88), 1.9);
      const x = (body.x - at.x) * e;
      const y = (body.y - at.y) * e;
      const scale = mix(1, 0.08, e) + recoil;
      el.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      el.style.scale = `${(scale * (1 - 0.12 * Math.sin(Math.PI * e))).toFixed(4)} ${(scale * (1 + 0.06 * Math.sin(Math.PI * e))).toFixed(4)}`;
      el.style.rotate = `${(Math.sin(Math.PI * e) * (at.x < view.x ? 9 : -9)).toFixed(2)}deg`;
      el.style.opacity = t === 1 ? 0 : '';
      // La matière s'étend autour du bloc pour l'avaler
      block.grab = smooth((t - 0.65) / 0.25) * Math.min(block.w, block.h) / 2 * scale * 1.15;
      block.x = at.x + x;
      block.y = at.y + y;
    });
  }

  // Remplit la grille avec les gouttes et le corps de la matière
  function pourAll(p, body) {
    grid.field.fill(1000);
    // À la fin, la matière se cache juste sous le bord de la vraie carte
    const under = 2 * smooth((p - 0.62) / 0.06);
    const a = body.a - under;
    const b = body.b - under;
    const corner = Math.max(0, body.corner - under);
    const tremble = body.jelly * (0.008 + melt.size + 0.022 * Math.sin(p * 90) * smooth((p - 0.18) / 0.1) * (1 - smooth((p - 0.42) / 0.08)));
    if (Math.min(a, b) > 1) {
      const small = Math.min(a, b);
      // Molle, elle est ovale ; ferme, c'est un rectangle arrondi
      const kx = mix(1, small / a, body.jelly);
      const ky = mix(1, small / b, body.jelly);
      pour(body.x, body.y, a * 1.1, b * 1.1, 34, function (dx, dy) {
        const qx = Math.abs(dx) * kx - a * kx + corner;
        const qy = Math.abs(dy) * ky - b * ky + corner;
        const d = Math.sqrt(Math.max(qx, 0) ** 2 + Math.max(qy, 0) ** 2) + Math.min(Math.max(qx, qy), 0) - corner;
        if (!body.jelly) return d;
        const angle = Math.atan2(dy, dx);
        return d - small * tremble * (0.6 * Math.sin(3 * angle + melt.time * 2.2) + 0.4 * Math.sin(5 * angle - melt.time * 1.7));
      });
    }
    blocks.forEach(block => { if (block.eaten && block.grab) drop(block.x, block.y, block.grab, 40); });
    const melted = 1 - smooth((p - 0.42) / 0.09);
    items.forEach(function (item) {
      const { t, free, e, at } = item;
      if (!t || !melted) return;
      // La goutte sort de la tuile, reliée par un fil qui s'étire puis casse
      drop(item.home.x, item.home.y, item.size * 0.55 * smooth(t / 0.18) * (1 - smooth(free / 0.42)), 30);
      const radius = view.drop * mix(0.4, 1, smooth(t / 0.3)) * smooth(t / 0.12) * melted;
      const tail = item.along(Math.max(0, e - 0.09));
      drop(tail.x, tail.y, radius * 0.62 * Math.sin(Math.PI * e), 26);
      drop(at.x, at.y, radius, 26);
    });
  }

  // L'ombre portée, la même que celle de la carte quand la matière en a pris la forme
  function drawShade(path) {
    const w = shade.width;
    const h = shade.height;
    shadeCtx.setTransform(1, 0, 0, 1, 0, 0);
    shadeCtx.clearRect(0, 0, w, h);
    shadeCtx.shadowColor = 'rgba(45,62,74,0.2)';
    shadeCtx.shadowBlur = 46 / SHADE;
    shadeCtx.shadowOffsetX = w * 2; // Seule l'ombre est gardée : la forme est dessinée hors du calque
    shadeCtx.shadowOffsetY = 19 / SHADE;
    shadeCtx.translate(-w * 2, 0);
    shadeCtx.scale(1 / SHADE, 1 / SHADE);
    shadeCtx.fill(path);
    ctx.drawImage(shade, 0, 0, w * SHADE, h * SHADE);
  }

  function drawMatter(body, path) {
    ctx.clearRect(0, 0, view.w, view.h);
    drawShade(path);
    ctx.fillStyle = '#f3f6fa';
    ctx.fill(path);
    ctx.save();
    ctx.clip(path);

    // Chaque outil laisse sa couleur dans la matière
    const wide = Math.max(body.a, body.b);
    items.forEach(function (item) {
      const strength = smooth((item.e - 0.6) / 0.4);
      if (!strength) return;
      const { x, y } = item.ink;
      const reach = Math.max(60, wide * 0.62);
      const ink = ctx.createRadialGradient(x, y, 0, x, y, reach);
      ink.addColorStop(0, `rgba(${item.led},${(0.26 * strength).toFixed(3)})`);
      ink.addColorStop(1, `rgba(${item.led},0)`);
      ctx.fillStyle = ink;
      ctx.fillRect(x - reach, y - reach, reach * 2, reach * 2);
    });

    // Le volume : un bord plus sombre en bas, un reflet en haut
    [[26, 0.05], [16, 0.06], [8, 0.07]].forEach(function ([size, alpha]) {
      ctx.lineWidth = size;
      ctx.save();
      ctx.translate(0, -size * 0.22);
      ctx.strokeStyle = `rgba(76,90,130,${alpha})`;
      ctx.stroke(path);
      ctx.restore();
    });
    ctx.lineWidth = 5;
    ctx.translate(0, 2.5);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.stroke(path);
    ctx.restore();
  }

  // L'image du projet s'ouvre au cœur de la matière, puis la remplit
  function openCard(p, body) {
    const open = smooth((p - 0.54) / 0.15);
    container.style.opacity = 0;
    if (!open) return;
    const x = body.x;
    const y = body.y - body.b * 0.36;
    const reach = Math.hypot(body.a, body.b * 1.36) * 1.12 * open;
    const loose = 5 * smooth((p - 0.62) / 0.06); // La vraie carte montre alors son propre bord
    grid.hole.fill(1000);
    for (let j = 1; j < grid.ny - 1; j++) {
      for (let i = 1; i < grid.nx - 1; i++) {
        const at = j * grid.nx + i;
        if (grid.field[at] > CELL * 2) continue;
        const dx = (i - EDGE) * CELL - x;
        const dy = (j - EDGE) * CELL - y;
        const angle = Math.atan2(dy, dx);
        const edge = reach * (1 + 0.07 * Math.sin(3 * angle + p * 18) + 0.025 * Math.sin(5 * angle - p * 25));
        grid.hole[at] = Math.max(grid.field[at] - loose, Math.sqrt(dx * dx + dy * dy) - edge);
      }
    }
    const loops = contours(grid.hole);
    if (!loops.length) return; // Encore plus petite qu'une cellule
    container.style.opacity = '';
    container.style.clipPath = `path("${pathOf(loops, view.card.left, view.card.top)}")`;
    // Un liseré de lumière borde l'ouverture
    const rim = new Path2D(pathOf(loops));
    const light = ctx.createLinearGradient(x - body.a, y - body.b, x + body.a, y + body.b);
    LEDS.forEach((led, i) => light.addColorStop(i / 3, `rgb(${led})`));
    ctx.save();
    ctx.globalAlpha = 1 - smooth((open - 0.7) / 0.3);
    ctx.strokeStyle = light;
    ctx.lineWidth = 9;
    ctx.stroke(rim);
    ctx.restore();
  }

  // Les cartes voisines s'ouvrent en éventail derrière la carte de face, puis tout se pose
  function layOut(p, body) {
    place(ring, body.grown, (body.x - view.card.x) / view.card.zoom, (body.y - view.card.y) / view.card.zoom, `${(body.a / view.card.a).toFixed(4)} ${(body.b / view.card.b).toFixed(4)}`);
    card.others.forEach(function ({ el, angle, rank }) {
      const t = (p - OPEN - 0.006 * (rank - 1)) / 0.28;
      const size = mix(0.8, 1, smooth(t * 1.6)).toFixed(4);
      el.style.visibility = t > 0 ? '' : 'hidden';
      el.style.rotate = t < 1 ? `y ${(-angle * (1 - bouncy(t))).toFixed(2)}deg` : '';
      el.style.scale = t < 1 ? `${size} ${size} ${size}` : '';
    });
    card.parts.forEach(function (el, i) {
      const t = (p - 0.59 - 0.02 * i) / 0.16;
      place(el, t, 0, 26 * (1 - bouncy(t)), '', smooth(t * 2).toFixed(3));
    });
    // Les titres montent de derrière la carte, les commandes en descendent
    titles.forEach(function (el, i) {
      const t = (p - 0.6 - 0.035 * i) / 0.32;
      const e = bouncy(t, 6);
      place(el, t, 0, (view.card.y - view.card.b * 0.55 - el.at.y) * (1 - e), mix(0.55, 1, e).toFixed(4));
    });
    const t = (p - 0.72) / 0.24;
    place(controls, t, 0, -130 * (1 - bouncy(t)), mix(0.7, 1, bouncy(t)).toFixed(4));
  }

  // Sur téléphone, les cartes voisines sortent vite de l'écran : la fin, presque immobile, passe plus vite
  function moment() {
    if (!view.narrow) return melt.p;
    return melt.p < 0.92 ? melt.p * 0.9 : mix(0.828, 1, (melt.p - 0.92) / 0.08);
  }

  // Les projets sont sur fond noir : la barre du menu suit
  function setDusk() {
    const root = document.documentElement;
    const dusk = melt.on && melt.p > 0.4;
    if (root.classList.contains('is-dusk') === dusk) return;
    root.classList.toggle('is-dusk', dusk);
    document.dispatchEvent(new Event('nightchange'));
  }

  function show() {
    setDusk();
    if (melt.p === 0 || melt.p === 1) {
      settle();
      return;
    }
    const p = moment();
    if (!card) pickCard();
    stage.classList.add('is-forging');
    stage.classList.toggle('is-forged', p > OPEN);

    items.forEach(function (item) {
      item.e = Math.pow(clamp((clamp((p - item.start) / 0.25) - 0.18) / 0.82), 2.1);
      item.spread = 1 - 0.7 * smooth((p - 0.44) / 0.12);
    });
    const body = bodyAt(p);
    items.forEach(item => moveItem(item, p, body));
    showItems(p);
    showBlocks(p, body);
    layOut(p, body);
    const dusk = smooth((p - 0.2) / 0.4);
    sky.style.opacity = dusk.toFixed(3);
    stage.style.setProperty('--light', (1 - dusk).toFixed(3));

    if (p > OPEN) {
      ctx.clearRect(0, 0, view.w, view.h);
      container.style.clipPath = container.style.opacity = '';
      return;
    }
    pourAll(p, body);
    drawMatter(body, new Path2D(pathOf(contours(grid.field))));
    openCard(p, body);
  }

  // ========== ANIMATION ==========
  let running = false;
  let last = 0;

  function isPaused() {
    return document.hidden || document.body.style.position === 'fixed' || document.documentElement.classList.contains('no-scroll');
  }

  function wake() {
    if (running || !melt.on || isPaused()) return;
    running = true;
    last = 0;
    requestAnimationFrame(frame);
  }

  function frame(now) {
    running = false;
    if (isPaused() || !melt.on) return;
    const dt = last ? Math.min(0.034, (now - last) / 1000) : 0.016;
    last = now;
    const target = position();
    const before = melt.p;
    melt.p += (target - melt.p) * (1 - Math.exp(-scenes.pace([view.from, view.from + view.length]) * dt));
    if (Math.abs(target - melt.p) < 0.0006) melt.p = target;
    // Plus on défile vite, plus la matière tremble
    const rush = Math.min(1, Math.abs(melt.scroll - melt.before) / dt / 2600);
    melt.before = melt.scroll;
    melt.time += dt;
    melt.speed = (melt.speed + (rush * 0.04 - melt.size) * 90 * dt) * Math.exp(-6 * dt);
    melt.size += melt.speed * dt;
    // À l'arrêt, seule la matière continue de respirer
    if (melt.p === before && (melt.p === 0 || moment() > OPEN)) {
      melt.size = melt.speed = 0;
      return;
    }
    show();
    running = true;
    requestAnimationFrame(frame);
  }

  window.addEventListener('scroll', function () {
    if (isPaused()) return;
    melt.scroll = window.scrollY;
    wake();
  }, { passive: true });
  document.addEventListener('visibilitychange', wake);
  // Une fenêtre ou le menu se ferme : l'animation reprend où elle en était
  new MutationObserver(function () {
    if (isPaused()) return;
    melt.scroll = melt.before = window.scrollY;
    wake();
  }).observe(document.body, { attributes: true, attributeFilter: ['style'] });

  // Au clavier, entrer dans une section y amène la page
  services.addEventListener('focusin', function (e) {
    if (!melt.on || melt.p === 0 || !e.target.matches(':focus-visible')) return;
    const y = centreOf(e.target, services).y - view.h / 2;
    window.scrollTo({ top: view.start + Math.min(view.lead, Math.max(0, y)) });
  });
  section.addEventListener('focusin', function (e) {
    if (melt.on && melt.p < 0.95 && e.target.matches(':focus-visible')) anchor.scrollIntoView();
  });

  // Arrivée directe sur une ancre : la page a grandi depuis, on se replace dessus
  window.addEventListener('load', function () {
    const target = location.hash && document.getElementById(location.hash.slice(1));
    if (!target || performance.getEntriesByType('navigation')[0].type !== 'navigate') return;
    function land() {
      target.scrollIntoView({ behavior: 'instant' });
      melt.scroll = melt.before = window.scrollY;
      if (!melt.on) return;
      melt.p = position();
      show();
    }
    requestAnimationFrame(() => requestAnimationFrame(land)); // Une image plus tard, tout est mesuré
  });

  reduced.addEventListener('change', measure);
  const sizes = new ResizeObserver(measure);
  [document.body, services, section, anchor].forEach(el => sizes.observe(el));
});

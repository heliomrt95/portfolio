/* ========================================
   ONDES ET BARRE LIQUIDE
   Une seule « eau » pour tout le site : les courbes du fond et la bordure
   de la navbar réagissent aux mêmes vagues (curseur, clic, menu, défilement).
   ======================================== */
document.addEventListener('DOMContentLoaded', function () {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2;

  const header = document.querySelector('.header');
  const navbar = document.querySelector('.navbar');
  const links = [...navbar.querySelectorAll('a[href^="#"]:not(.navbar-contact-btn)')];
  const portrait = document.querySelector('.home-img');

  let time = 0;
  let scrollSpeed = 0; // Vitesse de défilement lissée, en pixels par seconde
  let lastScroll = window.scrollY;

  // ========== LES VAGUES, PARTAGÉES PAR TOUTE LA PAGE ==========
  // Positions en pixels depuis le haut de la page, pour suivre le défilement
  const waves = [];
  const WAVE_WIDTH = 70;

  function addWave(x, y, strength, speed = 420, start = 0) {
    if (waves.length > 9) waves.shift();
    waves.push({ x, y, strength, speed, start, age: 0, radius: start, power: 0 });
  }

  function updateWaves(dt) {
    for (let i = waves.length - 1; i >= 0; i--) {
      const wave = waves[i];
      wave.age += dt;
      wave.radius = wave.start + wave.age * wave.speed;
      wave.power = wave.strength * Math.exp(-wave.age * 1.5);
      if (wave.power < 0.25) waves.splice(i, 1);
    }
  }

  // ========== LE CURSEUR ==========
  const pointer = { x: 0, y: 0, vx: 0, vy: 0, glow: 0, inside: false };
  const REACH = 190;

  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return; // Au doigt, ce sont les vagues du toucher qui jouent
    if (pointer.inside) {
      pointer.vx += (e.clientX - pointer.x) * 9;
      pointer.vy += (e.clientY - pointer.y) * 9;
      splashEdge(e.clientX, pointer.y, e.clientY);
    }
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.inside = true;
    wake();
  }, { passive: true });

  document.documentElement.addEventListener('pointerleave', function () { pointer.inside = false; });

  window.addEventListener('pointerdown', function (e) {
    addWave(e.clientX, e.clientY + window.scrollY, 26);
    wake();
  }, { passive: true });

  // ========== LES COURBES DU FOND ==========
  // Chaque section a ses foyers : des anneaux irréguliers, comme des courbes de niveau
  const fields = [];

  // Une ligne fermée, toujours lisse : une somme de quelques sinus
  function shapeOf(angle, ring, seed) {
    const drift = time * 0.16;
    return 1
      + 0.075 * Math.sin(2 * angle + seed + ring * 0.24 + drift)
      + 0.055 * Math.sin(3 * angle - seed * 1.7 + ring * 0.31 - drift * 1.3)
      + 0.032 * Math.sin(5 * angle + seed * 2.3 - ring * 0.2 + drift * 1.7);
  }

  function makeField(section, layout) {
    const canvas = document.createElement('canvas');
    canvas.className = 'waves';
    canvas.setAttribute('aria-hidden', 'true');
    section.prepend(canvas);
    const field = { section, canvas, layout, ctx: canvas.getContext('2d'), rings: [], visible: false, w: 0, h: 0, top: 0, scale: 1 };

    new ResizeObserver(function () { measure(field); }).observe(section);
    new IntersectionObserver(function (entries) {
      field.visible = entries[entries.length - 1].isIntersecting;
      if (field.visible) wake();
    }, { rootMargin: '-5px 0px' }).observe(section); // Une section qui touche juste le bord ne compte pas
    fields.push(field);
    return field;
  }

  function measure(field) {
    const { section, canvas, ctx } = field;
    field.w = section.clientWidth;
    field.h = section.clientHeight;
    field.top = section.getBoundingClientRect().top + pageScroll();
    // Assez net sur un écran Retina, sans dessiner des millions de pixels pour rien
    field.scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(5e6 / (field.w * field.h)));
    canvas.width = Math.round(field.w * field.scale);
    canvas.height = Math.round(field.h * field.scale);

    field.rings = [];
    field.layout(field.w, field.h).forEach(function (source, s) {
      for (let r = 0; r < source.count; r++) {
        const radius = source.first + r * source.gap;
        const count = Math.max(28, Math.min(120, Math.round(radius * TAU / 17)));
        field.rings.push({
          x: source.x, y: source.y, radius, index: r, seed: 1.3 + s * 2.1, count,
          dx: new Float32Array(count), dy: new Float32Array(count),
          vx: new Float32Array(count), vy: new Float32Array(count),
          px: new Float32Array(count), py: new Float32Array(count)
        });
      }
    });

    // Les lignes s'estompent en haut et en bas de la section
    const fade = ctx.createLinearGradient(0, 0, 0, field.h);
    const edge = Math.min(0.18, 160 / field.h);
    fade.addColorStop(0, 'rgba(255,255,255,0.15)');
    fade.addColorStop(edge, 'rgba(255,255,255,0.42)');
    fade.addColorStop(1 - edge, 'rgba(255,255,255,0.42)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    field.fade = fade;
    drawField(field, 0);
    wake();
  }

  function drawField(field, dt) {
    const { ctx, w, h } = field;
    const scroll = pageScroll();
    const viewTop = scroll - field.top;
    // Un peu plus que l'écran, pour qu'un défilement rapide ne montre pas de vide
    const from = Math.max(0, viewTop - 300);
    const to = Math.min(h, viewTop + window.innerHeight + 300);
    if (to <= from) return;

    const mx = pointer.x;
    const my = pointer.y + scroll - field.top;
    const lag = Math.max(-46, Math.min(46, scrollSpeed * 0.02));
    const damping = Math.exp(-dt * 4.2);

    ctx.setTransform(field.scale, 0, 0, field.scale, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.beginPath();

    for (const ring of field.rings) {
      const { count, dx, dy, vx, vy, px, py } = ring;
      const reachY = ring.radius * 1.2 + 60;
      if (ring.y + reachY < from || ring.y - reachY > to) continue;
      // Au défilement, les grands anneaux traînent plus que les petits
      const shift = lag * (0.35 + ring.index * 0.16);

      for (let i = 0; i < count; i++) {
        const angle = i / count * TAU;
        const radius = ring.radius * shapeOf(angle, ring.index, ring.seed);
        const bx = ring.x + Math.cos(angle) * radius;
        const by = ring.y + Math.sin(angle) * radius + shift * (0.7 + 0.3 * Math.sin(angle * 2 + ring.index));

        if (dt) {
          // Le curseur écarte les lignes et les entraîne dans son mouvement
          let fx = -dx[i] * 34;
          let fy = -dy[i] * 34;
          if (pointer.glow > 0.01) {
            const ox = bx + dx[i] - mx;
            const oy = by + dy[i] - my;
            const dist = Math.sqrt(ox * ox + oy * oy) || 1;
            if (dist < REACH) {
              const near = 1 - dist / REACH;
              const pull = near * near * (3 - 2 * near) * pointer.glow;
              fx += ox / dist * pull * 1250 + pointer.vx * pull * 1.9;
              fy += oy / dist * pull * 1250 + pointer.vy * pull * 1.9;
            }
          }
          vx[i] = (vx[i] + fx * dt) * damping;
          vy[i] = (vy[i] + fy * dt) * damping;
          dx[i] += vx[i] * dt;
          dy[i] += vy[i] * dt;
        }

        let x = bx + dx[i];
        let y = by + dy[i];
        for (const wave of waves) {
          const ox = bx - wave.x;
          const oy = by + field.top - wave.y;
          const dist = Math.sqrt(ox * ox + oy * oy) || 1;
          const u = (dist - wave.radius) / WAVE_WIDTH;
          if (u > 2.6 || u < -2.6) continue;
          const push = wave.power * Math.exp(-u * u) * Math.cos(u * 2.2);
          x += ox / dist * push;
          y += oy / dist * push;
        }
        px[i] = x;
        py[i] = y;
      }

      // Courbe lisse passant par le milieu de chaque segment
      ctx.moveTo((px[count - 1] + px[0]) / 2, (py[count - 1] + py[0]) / 2);
      for (let i = 0; i < count; i++) {
        const next = i + 1 === count ? 0 : i + 1;
        ctx.quadraticCurveTo(px[i], py[i], (px[i] + px[next]) / 2, (py[i] + py[next]) / 2);
      }
    }

    ctx.lineWidth = 1.3;
    ctx.strokeStyle = field.fade;
    ctx.stroke();

    // Un reflet accompagne le curseur le long des lignes
    if (pointer.glow > 0.02) {
      const light = ctx.createRadialGradient(mx, my, 0, mx, my, REACH * 1.25);
      light.addColorStop(0, `rgba(255,255,255,${0.75 * pointer.glow})`);
      light.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.lineWidth = 1.9;
      ctx.strokeStyle = light;
      ctx.stroke();
    }
  }

  // ========== LES LOGOS FLOTTENT SUR LES VAGUES ==========
  const floats = [...document.querySelectorAll('.orbit__logo')].map(function (box) {
    return { box, img: box.firstElementChild, x: 0, y: 0, vx: 0, vy: 0 };
  });

  function updateFloats(dt) {
    const rects = floats.map(item => item.box.getBoundingClientRect());
    floats.forEach(function (item, i) {
      const cx = rects[i].left + rects[i].width / 2;
      const cy = rects[i].top + rects[i].height / 2;
      let fx = -item.x * 60;
      let fy = -item.y * 60;

      let ox = cx - pointer.x;
      let oy = cy - pointer.y;
      let dist = Math.sqrt(ox * ox + oy * oy) || 1;
      if (dist < 170) {
        const near = (1 - dist / 170) * pointer.glow;
        fx += ox / dist * near * 3400;
        fy += oy / dist * near * 3400;
      }
      for (const wave of waves) {
        ox = cx - wave.x;
        oy = cy + lastScroll - wave.y;
        dist = Math.sqrt(ox * ox + oy * oy) || 1;
        const u = (dist - wave.radius) / WAVE_WIDTH;
        if (u > 1.6 || u < -1.6) continue;
        const push = wave.power * Math.exp(-u * u) * 70;
        fx += ox / dist * push;
        fy += oy / dist * push;
      }

      const calm = Math.exp(-dt * 5);
      item.vx = (item.vx + fx * dt) * calm;
      item.vy = (item.vy + fy * dt) * calm;
      item.x += item.vx * dt;
      item.y += item.vy * dt;
      item.img.style.transform = `translate(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px) rotate(${(item.vx * 0.05).toFixed(1)}deg)`;
    });
  }

  // ========== LA BORDURE LIQUIDE DE LA NAVBAR ==========
  const OVERFLOW = 34; // Place laissée sous la barre pour les bosses
  const STEP = 14;
  const water = document.createElement('div');
  water.className = 'header-water';
  water.setAttribute('aria-hidden', 'true');
  water.innerHTML = '<div class="header-water__fill"></div><svg class="header-water__line"><path/></svg>';
  header.prepend(water);
  header.classList.add('is-liquid');
  const fill = water.firstElementChild;
  const line = water.querySelector('path');

  const edge = { w: 0, h: 0, count: 0, base: [], y: [], v: [], energy: 0 };
  const dip = { x: 0, vx: 0, depth: 0, vDepth: 0, targetX: 0, targetDepth: 0, ready: false };
  let hovered = null;
  let current = links[0];

  function measureEdge() {
    edge.w = header.clientWidth;
    edge.h = header.offsetHeight;
    edge.count = Math.ceil(edge.w / STEP) + 1;
    edge.y = new Float32Array(edge.count);
    edge.v = new Float32Array(edge.count);
    // Au repos, la barre garde sa forme d'origine : un arrondi à gauche, un plus petit à droite
    const wide = window.innerWidth > 1285;
    const left = { rx: edge.w * 0.25, ry: edge.h * 0.25 };
    const right = { rx: edge.w * (wide ? 0.15 : 0), ry: edge.h * (wide ? 0.15 : 0) };
    edge.base = Array.from({ length: edge.count }, function (_, i) {
      const x = Math.min(edge.w, i * STEP);
      const side = x < left.rx ? { ...left, d: left.rx - x } : { ...right, d: x - (edge.w - right.rx) };
      if (!side.rx || side.d <= 0) return edge.h;
      return edge.h - side.ry + side.ry * Math.sqrt(Math.max(0, 1 - (side.d / side.rx) ** 2));
    });
    aimDip();
    drawEdge();
    wake();
  }

  // Le creux se place sous le lien survolé, sinon sous la section affichée
  function aimDip() {
    const link = hovered || current;
    const rect = link.getBoundingClientRect();
    const shown = window.innerWidth > 1285 && rect.width > 0;
    // Le creux ne touche jamais le bouton ou le lien au-dessus de lui
    dip.targetDepth = shown ? Math.min(hovered ? 19 : 10, edge.h - rect.bottom + header.getBoundingClientRect().top - 4) : 0;
    if (!shown) return;
    dip.targetX = rect.left + rect.width / 2;
    if (!dip.ready) {
      dip.x = dip.targetX;
      dip.ready = true;
    }
  }

  // Le curseur traverse la surface : elle gicle un peu
  function splashEdge(x, fromY, toY) {
    if (toY > edge.h + 60 && fromY > edge.h + 60) return;
    const near = Math.max(0, 1 - Math.abs(toY - edge.h) / 55);
    if (!near) return;
    pushEdge(x, Math.max(-26, Math.min(26, toY - fromY)) * near * 7, 46);
  }

  function pushEdge(x, force, width) {
    const first = Math.max(0, Math.floor((x - width * 2.5) / STEP));
    const last = Math.min(edge.count - 1, Math.ceil((x + width * 2.5) / STEP));
    for (let i = first; i <= last; i++) {
      const u = (i * STEP - x) / width;
      edge.v[i] += force * Math.exp(-u * u);
    }
  }

  function updateEdge(dt) {
    dip.vx = (dip.vx + (dip.targetX - dip.x) * 95 * dt) * Math.exp(-dt * 11);
    dip.x += dip.vx * dt;
    dip.vDepth = (dip.vDepth + (dip.targetDepth - dip.depth) * 150 * dt) * Math.exp(-dt * 9);
    dip.depth += dip.vDepth * dt;

    const { y, v, count } = edge;
    const scroll = pageScroll();
    const swell = Math.max(-1, Math.min(1, scrollSpeed / 1800));
    const calm = Math.exp(-dt * 3.4);
    let energy = 0;

    for (let i = 0; i < count; i++) {
      const x = i * STEP;
      const before = y[i ? i - 1 : 1];
      const after = y[i < count - 1 ? i + 1 : count - 2];
      let force = (before + after - 2 * y[i]) * 520 - y[i] * 42;
      force += swell * 300 * Math.sin(x * 0.0085 + time * 2.2);
      // Les vagues du fond arrivent jusqu'à la barre
      for (const wave of waves) {
        const ox = x - wave.x;
        const oy = edge.h + scroll - wave.y;
        const dist = Math.sqrt(ox * ox + oy * oy) || 1;
        const u = (dist - wave.radius) / WAVE_WIDTH;
        if (u < 1.6 && u > -1.6) force += oy / dist * wave.power * Math.exp(-u * u) * 48;
      }
      v[i] = (v[i] + force * dt) * calm;
    }
    for (let i = 0; i < count; i++) {
      y[i] = Math.max(-26, Math.min(26, y[i] + v[i] * dt));
      energy = Math.max(energy, Math.abs(v[i]), Math.abs(y[i]) * 4);
    }
    edge.energy = Math.max(energy, Math.abs(dip.vx), Math.abs(dip.vDepth), Math.abs(dip.targetX - dip.x) * 2);
  }

  function drawEdge() {
    const { base, y, count, w } = edge;
    const width = 58 + Math.min(34, Math.abs(dip.vx) * 0.045); // Le creux s'étire quand il se déplace
    const limit = edge.h + OVERFLOW - 2;
    const points = [];
    for (let i = 0; i < count; i++) {
      const x = Math.min(w, i * STEP);
      const u = (x - dip.x) / width;
      // Un creux au centre, deux petites bosses autour : l'eau se déplace, elle ne disparaît pas
      const hollow = dip.depth * (1 - 1.15 * u * u) * Math.exp(-u * u * 0.85);
      points.push([x, Math.min(limit, base[i] + y[i] - hollow)]);
    }
    let curve = `L0 ${points[0][1].toFixed(1)}`;
    for (let i = 0; i < count - 1; i++) {
      const [x, py] = points[i];
      const [nx, ny] = points[i + 1];
      curve += `Q${x.toFixed(1)} ${py.toFixed(1)} ${((x + nx) / 2).toFixed(1)} ${((py + ny) / 2).toFixed(1)}`;
    }
    curve += `L${w} ${points[count - 1][1].toFixed(1)}`;
    fill.style.clipPath = `path("M0 0${curve}L${w} 0Z")`;
    line.setAttribute('d', 'M' + curve.slice(1));
  }

  // Survoler un lien creuse la bordure et envoie une vague dans les courbes du fond
  function hoverLink(link) {
    if (hovered === link) return;
    hovered = link;
    aimDip();
    if (link && window.innerWidth > 1285) addWave(dip.targetX, edge.h + pageScroll(), 13, 360);
    wake();
  }
  [...links, document.getElementById('contact-btn')].forEach(function (link) {
    link.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') hoverLink(link); });
    link.addEventListener('focus', function () { if (link.matches(':focus-visible')) hoverLink(link); });
    link.addEventListener('blur', function () { hoverLink(null); });
  });
  header.addEventListener('pointerleave', function () { hoverLink(null); });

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
    aimDip();
  }

  // ========== ANIMATION ==========
  // Elle s'arrête quand rien ne bouge, quand l'onglet est caché ou quand une fenêtre est ouverte
  let running = false;
  let last = 0;
  let beat = 0;

  function isPaused() {
    return document.hidden || document.body.style.position === 'fixed' || document.documentElement.classList.contains('no-scroll');
  }

  function pageScroll() {
    return isPaused() ? lastScroll : window.scrollY;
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
    const jump = last ? window.scrollY - lastScroll : 0;
    last = now;
    lastScroll = window.scrollY;
    time += dt;

    scrollSpeed += (Math.max(-4000, Math.min(4000, jump / dt)) - scrollSpeed) * Math.min(1, dt * 7);
    if (Math.abs(scrollSpeed) < 1) scrollSpeed = 0;
    time += Math.min(0.05, Math.abs(scrollSpeed) * dt * 0.0012); // Le défilement réveille les courbes

    const slow = Math.exp(-dt * 8);
    pointer.vx *= slow;
    pointer.vy *= slow;
    pointer.vx = Math.max(-900, Math.min(900, pointer.vx));
    pointer.vy = Math.max(-900, Math.min(900, pointer.vy));
    pointer.glow += ((pointer.inside ? 1 : 0) - pointer.glow) * Math.min(1, dt * 6);

    updateWaves(dt);
    updateEdge(dt);
    drawEdge();

    let visible = false;
    fields.forEach(function (field) {
      if (!field.visible) return;
      visible = true;
      drawField(field, dt);
    });
    if (fields[0].visible) updateFloats(dt);

    // Le portrait émet une onde régulière, au rythme de son halo
    beat += dt;
    if (beat > 3) {
      beat = 0;
      if (fields[0].visible) {
        const rect = portrait.getBoundingClientRect();
        addWave(rect.left + rect.width / 2, rect.top + rect.height / 2 + lastScroll, 9, 240, rect.width * 0.45);
      }
    }

    if (visible || waves.length || edge.energy > 1.5 || scrollSpeed) requestAnimationFrame(frame);
    else running = false;
  }

  // ========== DÉMARRAGE ==========
  const home = document.querySelector('.home');
  makeField(home, function (w, h) {
    const box = home.getBoundingClientRect();
    const rect = portrait.getBoundingClientRect();
    const size = rect.width;
    const x = rect.left - box.left + size / 2;
    const y = rect.top - box.top + rect.height / 2;
    const wide = w > 899;
    return [
      { x, y, first: size * 0.66, gap: Math.max(30, size * 0.085), count: wide ? 6 : 5 },
      { x: w * (wide ? 0.2 : 0.12), y: h * (wide ? 0.29 : 0.8), first: 36, gap: 46, count: wide ? 8 : 5 }
    ];
  });
  makeField(document.querySelector('.services'), function (w, h) {
    const wide = w > 1000;
    return [
      { x: w * 0.86, y: Math.min(h * 0.2, 420), first: 40, gap: 52, count: wide ? 9 : 5 },
      { x: w * 0.08, y: h * 0.68, first: 40, gap: 52, count: wide ? 9 : 5 }
    ];
  });

  setCurrent();
  measureEdge();
  new ResizeObserver(measureEdge).observe(header);
  document.fonts.ready.then(aimDip);
  window.addEventListener('scroll', function () {
    if (isPaused()) return;
    setCurrent();
    wake();
  }, { passive: true });
  document.addEventListener('visibilitychange', wake);
  // Une fenêtre se ferme : la page reprend son mouvement
  new MutationObserver(function () { if (!isPaused()) wake(); })
    .observe(document.body, { attributes: true, attributeFilter: ['style'] });
});

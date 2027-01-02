/* ========================================
   DU DÉVELOPPEMENT WEB À LA CRÉATION NUMÉRIQUE
   Les cartes se rangent derrière celle de face, qui se retourne : au dos, c'est la première
   création. Puis le nouveau carrousel se déploie depuis elle.
   Tout dépend de l'avancement p (0 : développement, 1 : création), donc on peut revenir en arrière.
   ======================================== */
document.addEventListener('DOMContentLoaded', function () {
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const stage = document.querySelector('.leap');
  const anchor = stage.querySelector('.leap__anchor');

  const clamp = t => Math.min(1, Math.max(0, t));
  const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  // Arrive en dépassant un peu, puis se pose
  function bouncy(t, damp = 5) {
    t = clamp(t);
    const swing = Math.exp(-damp * t) * (Math.cos(7 * t) + damp / 7 * Math.sin(7 * t));
    return 1 - swing * (1 - smooth((t - 0.7) / 0.3));
  }

  // Les deux carrousels ont la même construction
  function sideOf(selector) {
    const section = document.querySelector(selector);
    const find = name => section.querySelector(name);
    return {
      section,
      container: find('.carousel-container'),
      ring: find('.carousel-3d'),
      cards: [...section.querySelectorAll('.carousel-card')],
      label: find('.carousel-section__header'),
      controls: find('.carousel-controls')
    };
  }
  const front = sideOf('.carousel-section--dev');
  const back = sideOf('.carousel-section--creative');
  const heading = front.section.querySelector('.heading');
  const contact = back.section.querySelector('.carousel-cta');
  const hold = front.section.parentElement;

  const view = {};
  let on = false;
  let p = 0;
  let running = false;
  let last = 0;

  const isPaused = () => document.hidden || document.body.style.position === 'fixed' || root.classList.contains('no-scroll');
  const position = () => clamp((window.scrollY - view.top) / view.length);

  // Hauteur de la carte de face et du titre dans l'écran. La perspective agrandit autour du centre du carrousel.
  function measureSide(side, over) {
    const depth = parseFloat(side.container.style.perspective);
    const radius = parseFloat(side.cards[0].style.transform.split('translateZ(')[1]);
    side.zoom = depth / (depth - radius);
    const middle = side.container.offsetHeight / 2;
    const ring = side.ring.offsetTop + side.ring.offsetHeight / 2;
    side.y = side.container.offsetTop + middle + (ring - middle) * side.zoom - over;
    side.half = side.cards[0].offsetHeight * side.zoom / 2;
    side.labelY = side.label.offsetTop + side.label.offsetHeight / 2 - over;
  }

  function measure() {
    if (isPaused()) return;
    root.classList.toggle('has-leap', !reduced.matches);
    on = !reduced.matches;
    if (on) {
      view.h = anchor.offsetHeight; // 100lvh : ne change pas quand la barre du téléphone se replie
      view.over = Math.max(0, front.section.offsetHeight - view.h);
      measureSide(front, view.over);
      measureSide(back, 0);
      on = back.y + back.half * 0.5 < view.h; // Téléphone couché : la carte ne tient pas, la page défile normalement
      root.classList.toggle('has-leap', on);
    }
    if (!on) {
      p = 0;
      settle();
      return;
    }
    view.length = Math.round(view.h * 1.25);
    hold.style.setProperty('--dawn', view.length + 'px');
    stage.style.setProperty('--dawn', view.length + 'px');
    hold.style.setProperty('--dev-over', view.over + 'px');
    view.top = stage.getBoundingClientRect().top + window.scrollY;
    if (!view.ready) p = position();
    view.ready = true;
    show();
    wake();
  }

  scenes.push(() => on && view.ready && [view.top, view.top + view.length]);

  function settle() {
    stage.classList.remove('is-leaping');
    stage.classList.toggle('is-landed', p === 1 || !on);
    hold.classList.toggle('is-behind', on && p === 1); // Sinon ses coins dépassent sous l'arrondi du bas
    [front, back].forEach(function (side) {
      [side.ring, side.label, side.controls, ...side.cards, ...side.cards.map(card => card.firstElementChild)].forEach(clear);
    });
    [heading, contact].forEach(clear);
  }

  function clear(el) {
    el.style.translate = el.style.scale = el.style.rotate = el.style.opacity = el.style.visibility = '';
  }

  // open : 0, les cartes sont rangées derrière celle de face ; 1, elles sont à leur place
  function fan(side, open, shown) {
    const count = side.cards.length;
    const index = side.cards.findIndex(card => card.classList.contains('is-active'));
    side.cards.forEach(function (card, i) {
      if (i === index) return;
      const rank = (i - index + count * 1.5) % count - count / 2;
      const size = mix(0.78, 1, clamp(open)).toFixed(4);
      card.style.visibility = shown ? '' : 'hidden';
      card.style.rotate = `y ${(-rank * 360 / count * (1 - open)).toFixed(2)}deg`;
      card.style.scale = `${size} ${size} ${size}`;
    });
    return side.cards[index].firstElementChild;
  }

  function show() {
    if (p === 0 || p === 1) {
      settle();
      return;
    }
    stage.classList.add('is-leaping');
    stage.classList.remove('is-landed');
    hold.classList.remove('is-behind');

    // La carte prend un peu d'élan à l'envers, se retourne, dépasse et se pose
    const spin = clamp((p - 0.26) / 0.5);
    const angle = spin < 0.16 ? -9 * Math.sin(Math.PI * spin / 0.32) : mix(-9, 180, bouncy((spin - 0.16) / 0.84, 6));
    const turned = angle >= 90;
    const travel = smooth((p - 0.24) / 0.42);
    const y = mix(front.y, back.y, travel);
    const lift = 1 - 0.13 * Math.sin(Math.PI * smooth((p - 0.22) / 0.5));

    const closed = smooth((p - 0.02) / 0.28);
    const opened = bouncy((p - 0.6) / 0.36, 6);
    const face = fan(front, 1 - closed, closed < 1);
    const reverse = fan(back, opened, p > 0.6);
    [[front, face, angle, !turned], [back, reverse, angle - 180, turned]].forEach(function ([side, inner, turn, seen]) {
      side.ring.style.translate = `0 ${((y - side.y) / side.zoom).toFixed(2)}px`;
      side.ring.style.scale = lift.toFixed(4);
      inner.style.rotate = `y ${turn.toFixed(2)}deg`;
      inner.parentElement.style.visibility = seen ? '' : 'hidden';
    });

    // Le titre se retourne avec elle, dans l'autre sens
    const tip = mix(0, 180, smooth((p - 0.34) / 0.3));
    const labelY = mix(front.labelY, back.labelY, travel);
    [[front, tip, tip < 90], [back, tip - 180, tip >= 90]].forEach(function ([side, turn, seen]) {
      side.label.style.translate = `0 ${(labelY - side.labelY).toFixed(2)}px`;
      side.label.style.scale = `1 ${Math.max(0.01, Math.cos(turn / 180 * Math.PI)).toFixed(4)}`;
      side.label.style.opacity = seen ? 1 : 0;
    });

    const leave = smooth(p / 0.24);
    heading.style.translate = `0 ${(-60 * leave).toFixed(1)}px`;
    heading.style.opacity = (1 - leave).toFixed(3);
    front.controls.style.translate = `0 ${(-70 * leave).toFixed(1)}px`;
    front.controls.style.scale = mix(1, 0.7, leave).toFixed(4);
    front.controls.style.opacity = (1 - leave).toFixed(3);
    const come = (p - 0.68) / 0.3;
    back.controls.style.translate = `0 ${(-90 * (1 - bouncy(come))).toFixed(1)}px`;
    back.controls.style.scale = mix(0.7, 1, bouncy(come)).toFixed(4);
    back.controls.style.opacity = smooth(come * 2).toFixed(3);
    contact.style.opacity = smooth((p - 0.8) / 0.18).toFixed(3);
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
  back.section.addEventListener('focusin', function () { if (on && p < 0.95) anchor.scrollIntoView(); });
  front.section.addEventListener('focusin', function (e) {
    if (on && p > 0.02 && e.target.matches(':focus-visible')) window.scrollTo({ top: view.top });
  });

  const sizes = new ResizeObserver(measure);
  [document.body, front.section, back.section, anchor].forEach(el => sizes.observe(el));
});

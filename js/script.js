// Chaque transition y ajoute une fonction qui donne ses positions de défilement [début, fin]
window.scenes = [];
// Vitesse à laquelle une transition rattrape le défilement : plus vive quand la page l'a déjà dépassée
scenes.pace = ([from, to]) => (window.scrollY > to + 30 || window.scrollY < from - 30 ? 26 : 11);

document.addEventListener('DOMContentLoaded', function () {
  const form = document.getElementById('contact-form');
  const overlay = document.getElementById('form-overlay');
  const formStatus = document.getElementById('form-status');
  const submitBtn = form.querySelector('[type="submit"]');
  const menuBtn = document.getElementById('menu-icon');
  const navbar = document.querySelector('.navbar');
  const pageParts = document.querySelectorAll('.header, main, .footer');

  // ========== BLOCAGE DU SCROLL ==========
  let scrollPosition = 0;

  function disableScroll() {
    scrollPosition = window.scrollY;
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollPosition}px`;
    document.body.style.width = '100%';
  }

  function enableScroll(restore = true) {
    document.body.style.position = '';
    document.body.style.top = '';
    document.body.style.width = '';
    if (restore) window.scrollTo({ top: scrollPosition, behavior: 'instant' });
  }

  // ========== OUVERTURE DU FORMULAIRE ==========
  let formOpener = null;
  let closeTimer = null;

  function showForm(e) {
    e.preventDefault();
    if (navbar.classList.contains('active')) hideMenu();
    formOpener = e.currentTarget;
    overlay.style.display = 'block';
    void overlay.offsetHeight; // Recalcul des styles, pour que la transition se joue
    form.classList.add('show');
    overlay.classList.add('show');
    setStatus('');
    disableScroll();
    pageParts.forEach(part => { part.inert = true; }); // Le clavier reste dans le formulaire
    form.elements.name.focus({ preventScroll: true });
  }

  function hideForm() {
    clearTimeout(closeTimer);
    form.classList.remove('show');
    overlay.classList.remove('show');
    pageParts.forEach(part => { part.inert = false; });
    enableScroll();
    if (formOpener) formOpener.focus({ preventScroll: true });
  }

  document.querySelectorAll('#show-form-btn, #contact-btn, #mobile-contact-btn, #carousel-contact-btn')
    .forEach(btn => btn.addEventListener('click', showForm));
  document.getElementById('cancel-form-btn').addEventListener('click', hideForm);
  overlay.addEventListener('click', hideForm);

  // ========== ENVOI DU FORMULAIRE ==========
  if (window.emailjs) {
    emailjs.init({
      publicKey: 'omrEvwwnobHjoxzml', // Clé publique EmailJS (SDK v4)
      blockHeadless: true,            // Refuse les navigateurs automatisés
      limitRate: { id: 'portfolio-contact', throttle: 10000 } // Un envoi toutes les 10 s
    });
  }

  function setStatus(text, type) {
    formStatus.textContent = text;
    formStatus.dataset.type = type || '';
  }

  // Si l'envoi échoue, on propose un email déjà rempli : le message n'est jamais perdu
  function showMailFallback() {
    const data = new FormData(form);
    const link = document.createElement('a');
    link.href = 'mailto:helio.martone13@gmail.com'
      + '?subject=' + encodeURIComponent('Message de ' + data.get('name') + ' (portfolio)')
      + '&body=' + encodeURIComponent(data.get('message'));
    link.textContent = 'Ouvrir mon message dans ma boîte mail';
    setStatus("L'envoi n'a pas fonctionné. ", 'error');
    formStatus.appendChild(link);
  }

  function showSuccess() {
    form.reset();
    setStatus('Merci, votre message est bien envoyé !', 'success');
    closeTimer = setTimeout(hideForm, 2500);
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();

    // Champ piège rempli : c'est un robot, on fait comme si tout allait bien sans rien envoyer
    if (form.elements.website.value) {
      showSuccess();
      return;
    }

    submitBtn.disabled = true;
    setStatus('Envoi en cours…');

    // Si emailjs manque, l'erreur affiche aussi le lien vers la boîte mail
    Promise.resolve()
      .then(() => emailjs.sendForm('service_jb956ot', 'template_clhib1b', form))
      .then(showSuccess)
      .catch(function (error) {
        console.error('EmailJS :', error);
        showMailFallback();
      })
      .finally(function () {
        submitBtn.disabled = false;
      });
  });

  // ========== ÂGE ET ANNÉE AUTOMATIQUES ==========
  // Né le 26 mars 2007 : l'âge augmente de 1 chaque 26 mars
  function getAge(today) {
    const hadBirthday = today.getMonth() > 2 || (today.getMonth() === 2 && today.getDate() >= 26);
    return today.getFullYear() - 2007 - (hadBirthday ? 0 : 1);
  }
  document.getElementById('age').textContent = getAge(new Date());
  document.getElementById('year').textContent = new Date().getFullYear();

  // ========== CHARGEMENT EN AVANCE ==========
  // L'accueil s'affiche d'abord. Dès qu'il est prêt, les images du reste de la page
  // se chargent sans attendre le défilement.
  function loadRemainingImages() {
    document.querySelectorAll('img[loading="lazy"]').forEach(img => { img.loading = 'eager'; });
  }
  if (document.readyState === 'complete') loadRemainingImages();
  else window.addEventListener('load', loadRemainingImages);

  // ========== BARRE DE DÉFILEMENT FLOTTANTE ==========
  // Seulement à la souris : au doigt, le téléphone affiche déjà la sienne
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const root = document.documentElement;
    const thumb = document.createElement('div');
    thumb.className = 'scroll-thumb';
    thumb.setAttribute('aria-hidden', 'true');
    document.body.append(thumb);
    root.classList.add('has-thumb');
    let thumbTimer;
    let grab = null;

    const range = () => root.scrollHeight - window.innerHeight;
    const thumbHeight = () => Math.max(48, window.innerHeight * window.innerHeight / root.scrollHeight);

    function placeThumb() {
      const height = thumbHeight();
      thumb.style.height = height + 'px';
      thumb.style.transform = `translateY(${window.scrollY / Math.max(1, range()) * (window.innerHeight - height)}px)`;
    }

    window.addEventListener('scroll', function () {
      if (document.body.style.position === 'fixed') return;
      placeThumb();
      thumb.classList.add('is-shown');
      clearTimeout(thumbTimer);
      thumbTimer = setTimeout(() => thumb.classList.remove('is-shown'), 900);
    }, { passive: true });
    window.addEventListener('resize', placeThumb);

    thumb.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      grab = { y: e.clientY, scroll: window.scrollY };
      thumb.setPointerCapture(e.pointerId);
      thumb.classList.add('is-dragged');
    });
    thumb.addEventListener('pointermove', function (e) {
      if (!grab) return;
      const ratio = range() / (window.innerHeight - thumbHeight());
      window.scrollTo({ top: grab.scroll + (e.clientY - grab.y) * ratio, behavior: 'instant' });
    });
    thumb.addEventListener('lostpointercapture', function () {
      grab = null;
      thumb.classList.remove('is-dragged');
    });
    placeThumb();
  }

  // ========== MENU MOBILE ==========
  function setMenu(open) {
    navbar.classList.toggle('active', open);
    menuBtn.classList.toggle('is-open', open);
    menuBtn.firstElementChild.className = open ? 'bx bx-x' : 'bx bx-menu';
    menuBtn.setAttribute('aria-expanded', open);
    menuBtn.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
  }

  function showMenu() {
    setMenu(true);
    disableScroll();
  }

  function hideMenu(restoreScroll = true) {
    setMenu(false);
    enableScroll(restoreScroll);
  }

  menuBtn.addEventListener('click', function () {
    if (navbar.classList.contains('active')) hideMenu();
    else showMenu();
  });

  // ========== LIENS VERS UNE SECTION ==========
  // Le défilement avance vite dans les sections et ralentit dans les transitions, pour qu'on les voie
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let trip = 0;

  function travelTo(target) {
    const from = window.scrollY;
    const limit = document.documentElement.scrollHeight - window.innerHeight;
    const to = Math.min(limit, Math.max(0, target.getBoundingClientRect().top + from));
    cancelAnimationFrame(trip);
    if (reduced.matches || Math.abs(to - from) < 2) {
      window.scrollTo({ top: to, behavior: 'instant' });
      return;
    }
    const low = Math.min(from, to);
    const high = Math.max(from, to);
    const inside = scenes.map(scene => scene()).filter(Boolean)
      .map(([a, b]) => [Math.max(a, low), Math.min(b, high)]).filter(([a, b]) => b > a);
    const cuts = [...new Set([low, high, ...inside.flat()])].sort((a, b) => a - b);
    const steps = cuts.slice(1).map(function (end, i) {
      const start = cuts[i];
      const slow = inside.some(([a, b]) => start >= a && end <= b);
      return { start, size: end - start, time: (end - start) * (slow ? 1.35 : 0.4) };
    });
    const total = steps.reduce((sum, step) => sum + step.time, 0);
    const length = Math.min(4500, Math.max(600, total));
    const back = to < from;
    let first = 0;

    trip = requestAnimationFrame(function move(now) {
      first = first || now;
      const t = Math.min(1, (now - first) / length);
      const e = t < 0.15 ? t * t / 0.255 : t > 0.85 ? 1 - (1 - t) * (1 - t) / 0.255 : (t - 0.075) / 0.85;
      let left = (back ? 1 - e : e) * total;
      const step = steps.find(item => left <= item.time || (left -= item.time, false)) || steps[steps.length - 1];
      const y = t === 1 ? to : step.start + step.size * Math.min(1, left / step.time);
      window.scrollTo({ top: y, behavior: 'instant' });
      if (t < 1) trip = requestAnimationFrame(move);
    });
  }

  // Le visiteur garde la main : le moindre geste arrête le défilement
  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(name =>
    window.addEventListener(name, () => cancelAnimationFrame(trip), { passive: true }));

  document.querySelectorAll('a[href^="#"]').forEach(link => {
    const target = link.hash && document.querySelector(link.hash);
    if (!target) return;
    link.addEventListener('click', function (e) {
      e.preventDefault();
      if (navbar.classList.contains('active')) hideMenu(false);
      travelTo(target);
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (form.classList.contains('show')) hideForm();
    else if (navbar.classList.contains('active')) {
      hideMenu();
      menuBtn.focus();
    }
  });

  // ========== SCROLL REVEAL ANIMATIONS ==========
  const scrollRevealElements = document.querySelectorAll('.scroll-reveal');

  // Chaque bloc apparaît une seule fois, juste avant d'entrer dans l'écran
  const revealObserver = new IntersectionObserver(function (entries) {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('revealed');
      revealObserver.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px 10% 0px' });

  scrollRevealElements.forEach(element => revealObserver.observe(element));
});
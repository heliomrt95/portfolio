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

    // emailjs peut manquer si le CDN est bloqué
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

  // ========== REFLET QUI SUIT LA SOURIS SUR LES BLOCS ==========
  document.querySelectorAll('.stack-group').forEach(function (group) {
    group.addEventListener('pointermove', function (e) {
      const rect = group.getBoundingClientRect();
      group.style.setProperty('--mx', (e.clientX - rect.left) + 'px');
      group.style.setProperty('--my', (e.clientY - rect.top) + 'px');
    });
  });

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

  // Un lien du menu ferme le menu, puis défile jusqu'à la section
  navbar.querySelectorAll('a:not(.navbar-contact-btn)').forEach(link => {
    link.addEventListener('click', function (e) {
      e.preventDefault();
      if (navbar.classList.contains('active')) hideMenu(false);
      document.querySelector(this.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth' });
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

  // Options pour l'Intersection Observer
  const revealOptions = {
    threshold: 0.15, // Déclenche quand 15% de l'élément est visible
    rootMargin: '0px 0px -50px 0px' // Déclenche un peu avant que l'élément soit complètement visible
  };

  // Fonction pour révéler les éléments (fonctionne dans les deux sens)
  const revealObserver = new IntersectionObserver(function(entries) {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('revealed');
      } else {
        // Retirer la classe revealed quand l'élément sort du viewport
        // pour que l'animation se déclenche à nouveau quand on remonte
        entry.target.classList.remove('revealed');
      }
    });
  }, revealOptions);

  // Observer tous les éléments avec la classe scroll-reveal
  scrollRevealElements.forEach(element => {
    revealObserver.observe(element);
  });

  // Pour les éléments qui sont déjà visibles au chargement (comme la section home)
  // On les révèle immédiatement
  const checkInitialVisibility = () => {
    scrollRevealElements.forEach(element => {
      const rect = element.getBoundingClientRect();
      const isVisible = rect.top < window.innerHeight && rect.bottom > 0;
      if (isVisible) {
        element.classList.add('revealed');
      }
    });
  };

  // Vérifier après un court délai pour s'assurer que le DOM est complètement chargé
  setTimeout(checkInitialVisibility, 100);
});
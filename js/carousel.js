/* ========================================
   CAROUSEL 3D - JavaScript
   Système de carrousel circulaire réutilisable
   Optimisé pour performance et interactions
   ======================================== */

/**
 * Initialise un carrousel 3D circulaire
 * @param {string} containerSelector - Sélecteur CSS du container .carousel-container
 * @returns {object} API publique du carrousel
 */
function initCarousel(containerSelector) {
  // ========== SÉLECTION DES ÉLÉMENTS ==========
  const container = document.querySelector(containerSelector);
  if (!container) {
    console.warn(`Carousel: Container "${containerSelector}" non trouvé`);
    return null;
  }

  const carousel3D = container.querySelector('.carousel-3d');
  // Peu de cartes : on les double pour que le cercle reste bien rempli
  const originals = container.querySelectorAll('.carousel-card');
  const uniqueCards = originals.length;
  if (carousel3D && uniqueCards > 2 && uniqueCards <= 6) {
    originals.forEach((card, index) => {
      const clone = card.cloneNode(true);
      clone.dataset.index = uniqueCards + index;
      carousel3D.appendChild(clone);
    });
  }
  const cards = container.querySelectorAll('.carousel-card');
  const prevBtn = container.querySelector('.carousel-control--prev');
  const nextBtn = container.querySelector('.carousel-control--next');
  const indicatorsContainer = container.querySelector('.carousel-indicators');

  if (!carousel3D || cards.length === 0) {
    console.warn(`Carousel: Éléments manquants dans "${containerSelector}"`);
    return null;
  }

  // ========== CONFIGURATION ==========
  const totalCards = cards.length;
  const anglePerCard = 360 / totalCards;

  // État du carrousel
  let currentIndex = 0;
  let currentRotation = 0;
  let radius = 0;

  // État du drag/swipe
  const dragState = {
    isDragging: false,
    startX: 0,
    startRotation: 0,
    currentX: 0,
    hasMoved: false,           // Détecte si réel mouvement
    moveThreshold: 10,         // Pixels minimum pour drag
    velocity: 0,               // Vélocité pour l'inertie
    lastX: 0,
    lastTime: 0
  };

  // ========== CALCUL DU RAYON (RESPONSIVE) ==========
  /**
   * Calcule le rayon optimal selon la taille d'écran et nombre de cartes.
   * Garantit un espacement minimum entre cartes voisines pour éviter le chevauchement
   * quand le carrousel contient beaucoup de cartes.
   */
  function calculateRadius() {
    const screenWidth = window.innerWidth;

    // Rayon minimum par breakpoint (pour les carrousels à peu de cartes)
    let baseRadius, cardWidth;
    if (screenWidth <= 480)       { baseRadius = 230; cardWidth = 240; }
    else if (screenWidth <= 768)  { baseRadius = 260; cardWidth = 260; }
    else if (screenWidth <= 1024) { baseRadius = 290; cardWidth = 280; }
    else                          { baseRadius = 320; cardWidth = 288; }

    // Espacement visuel souhaité entre deux cartes voisines
    const gap = screenWidth <= 768 ? 60 : 100;

    // Rayon nécessaire pour que la distance entre centres = cardWidth + gap
    const requiredRadius = (cardWidth + gap) / (2 * Math.sin(Math.PI / totalCards));

    return Math.max(baseRadius, requiredRadius);
  }

  // ========== POSITIONNEMENT DES CARTES ==========
  /**
   * Positionne chaque carte sur le cercle 3D.
   * Ajuste aussi la perspective pour que la carte centrale garde
   * la même taille visuelle quel que soit le rayon.
   */
  function positionCards() {
    radius = calculateRadius();

    // Référence historique : perspective 1200px, radius 320px → ratio 1.3636
    // Pour garder la même taille visuelle : P / (P - R) = ratioRef
    // → P = R * ratioRef / (ratioRef - 1)
    const refPerspective = 1200;
    const refRadius = 320;
    const ratio = refPerspective / (refPerspective - refRadius);
    const perspective = radius * ratio / (ratio - 1);
    container.style.perspective = `${perspective}px`;

    cards.forEach((card, index) => {
      const angle = index * anglePerCard;
      card.style.transform = `rotateY(${angle}deg) translateZ(${radius}px)`;
    });
  }

  // ========== ROTATION DU CARROUSEL ==========
  /**
   * Fait tourner le carrousel vers l'index spécifié
   * @param {number} index - Index de la carte cible
   * @param {boolean} animate - Activer la transition (défaut: true)
   */
  function rotateTo(index, animate = true) {
    const newIndex = ((index % totalCards) + totalCards) % totalCards;
    
    // Calculer la différence d'angle la plus courte
    let diff = newIndex - currentIndex;
    
    // Optimiser le chemin : prendre le plus court
    if (diff > totalCards / 2) {
      diff -= totalCards;
    } else if (diff < -totalCards / 2) {
      diff += totalCards;
    }
    
    // Appliquer la rotation de manière continue
    currentRotation -= diff * anglePerCard;
    currentIndex = newIndex;

    // Activer/désactiver la transition
    carousel3D.style.transition = animate 
      ? 'transform 0.6s cubic-bezier(0.25, 0.46, 0.45, 0.94)' 
      : 'none';

    carousel3D.style.transform = `rotateY(${currentRotation}deg)`;

    updateActiveStates();
    updateIndicators();
  }

  /**
   * Rotation libre (pendant le drag)
   * @param {number} rotation - Angle de rotation en degrés
   */
  function rotateBy(rotation) {
    carousel3D.style.transition = 'none';
    carousel3D.style.transform = `rotateY(${rotation}deg)`;
  }

  function next() {
    // Rotation continue vers la droite (sens négatif)
    currentRotation -= anglePerCard;
    currentIndex = (currentIndex + 1) % totalCards;
    
    carousel3D.style.transition = 'transform 0.6s cubic-bezier(0.25, 0.46, 0.45, 0.94)';
    carousel3D.style.transform = `rotateY(${currentRotation}deg)`;
    
    updateActiveStates();
    updateIndicators();
  }

  function prev() {
    // Rotation continue vers la gauche (sens positif)
    currentRotation += anglePerCard;
    currentIndex = (currentIndex - 1 + totalCards) % totalCards;
    
    carousel3D.style.transition = 'transform 0.6s cubic-bezier(0.25, 0.46, 0.45, 0.94)';
    carousel3D.style.transform = `rotateY(${currentRotation}deg)`;
    
    updateActiveStates();
    updateIndicators();
  }

  // ========== ÉTATS VISUELS ==========
  function updateActiveStates() {
    cards.forEach((card, index) => {
      const isActive = index === currentIndex;
      card.classList.toggle('is-active', isActive);
      // Au clavier et au lecteur d'écran, seule la carte de face est accessible
      card.setAttribute('aria-hidden', !isActive);
      const btn = card.querySelector('.carousel-card__btn');
      if (btn) btn.tabIndex = isActive ? 0 : -1;
    });
  }

  // ========== INDICATEURS ==========
  function createIndicators() {
    if (!indicatorsContainer) return;

    indicatorsContainer.innerHTML = '';

    for (let i = 0; i < uniqueCards; i++) {
      const dot = document.createElement('button');
      dot.classList.add('carousel-indicator');
      dot.setAttribute('aria-label', `Aller au projet ${i + 1}`);
      dot.dataset.index = i;
      dot.addEventListener('click', () => goToUnique(i));
      indicatorsContainer.appendChild(dot);
    }
  }

  /** Va vers la copie la plus proche de la carte demandée */
  function goToUnique(i) {
    const distance = (index) => {
      const d = Math.abs(index - currentIndex);
      return Math.min(d, totalCards - d);
    };
    const twin = i + uniqueCards;
    rotateTo(twin < totalCards && distance(twin) < distance(i) ? twin : i);
  }

  function updateIndicators() {
    if (!indicatorsContainer) return;

    const dots = indicatorsContainer.querySelectorAll('.carousel-indicator');
    dots.forEach((dot, index) => {
      dot.classList.toggle('active', index === currentIndex % uniqueCards);
    });
  }

  // ========== DRAG SOURIS ==========
  /**
   * Début du drag souris
   */
  function handleMouseDown(e) {
    // Ignorer si clic sur contrôles ou boutons
    if (e.target.closest('.carousel-control') || 
        e.target.closest('.carousel-indicator') ||
        e.target.closest('.carousel-card__btn')) return;

    dragState.isDragging = true;
    dragState.hasMoved = false;
    dragState.startX = e.clientX;
    dragState.currentX = e.clientX;
    dragState.startRotation = currentRotation;
    dragState.lastX = e.clientX;
    dragState.lastTime = Date.now();
    dragState.velocity = 0;

    container.style.cursor = 'grabbing';
    carousel3D.style.transition = 'none';
  }

  /**
   * Mouvement pendant le drag
   */
  function handleMouseMove(e) {
    if (!dragState.isDragging) return;

    const deltaX = e.clientX - dragState.startX;
    
    // Détecter si mouvement significatif
    if (Math.abs(deltaX) > dragState.moveThreshold) {
      dragState.hasMoved = true;
    }

    // Calcul de la vélocité pour l'inertie
    const now = Date.now();
    const dt = now - dragState.lastTime;
    if (dt > 0) {
      dragState.velocity = (e.clientX - dragState.lastX) / dt;
    }
    dragState.lastX = e.clientX;
    dragState.lastTime = now;

    // Conversion pixels -> degrés
    const sensitivity = 0.3;
    const rotation = dragState.startRotation + (deltaX * sensitivity);

    rotateBy(rotation);
    dragState.currentX = e.clientX;
  }

  /**
   * Fin du drag souris
   */
  function handleMouseUp() {
    if (!dragState.isDragging) return;

    dragState.isDragging = false;
    container.style.cursor = 'grab';

    applyInertia();
  }

  // ========== SWIPE TACTILE ==========
  /**
   * Début du touch
   */
  function handleTouchStart(e) {
    if (e.target.closest('.carousel-control') || 
        e.target.closest('.carousel-indicator') ||
        e.target.closest('.carousel-card__btn')) return;

    const touch = e.touches[0];
    dragState.isDragging = true;
    dragState.hasMoved = false;
    dragState.startX = touch.clientX;
    dragState.currentX = touch.clientX;
    dragState.startRotation = currentRotation;
    dragState.lastX = touch.clientX;
    dragState.lastTime = Date.now();
    dragState.velocity = 0;

    carousel3D.style.transition = 'none';
  }

  /**
   * Mouvement tactile
   */
  function handleTouchMove(e) {
    if (!dragState.isDragging) return;

    const touch = e.touches[0];
    const deltaX = touch.clientX - dragState.startX;

    if (Math.abs(deltaX) > dragState.moveThreshold) {
      dragState.hasMoved = true;
      // Empêcher le scroll vertical si drag horizontal
      e.preventDefault();
    }

    // Calcul de la vélocité
    const now = Date.now();
    const dt = now - dragState.lastTime;
    if (dt > 0) {
      dragState.velocity = (touch.clientX - dragState.lastX) / dt;
    }
    dragState.lastX = touch.clientX;
    dragState.lastTime = now;

    // Conversion pixels -> degrés
    const sensitivity = 0.3;
    const rotation = dragState.startRotation + (deltaX * sensitivity);

    rotateBy(rotation);
    dragState.currentX = touch.clientX;
  }

  /**
   * Fin du touch
   */
  function handleTouchEnd() {
    if (!dragState.isDragging) return;

    dragState.isDragging = false;
    applyInertia();
  }

  // ========== INERTIE ==========
  /**
   * Applique l'effet d'inertie après le drag
   */
  function applyInertia() {
    // Inertie légère basée sur la vélocité
    const inertiaStrength = 80;
    const velocityRotation = dragState.velocity * inertiaStrength;

    // Rotation actuelle extraite du transform
    const currentTransform = carousel3D.style.transform;
    const match = currentTransform.match(/rotateY\(([-\d.]+)deg\)/);
    const currentAngle = match ? parseFloat(match[1]) : currentRotation;

    // Rotation finale avec inertie
    const finalRotation = currentAngle + velocityRotation;

    // Trouver l'index le plus proche
    const targetIndex = Math.round(-finalRotation / anglePerCard);

    // Animer vers la carte la plus proche
    rotateTo(targetIndex, true);

    // Reset hasMoved après un court délai
    setTimeout(() => {
      dragState.hasMoved = false;
    }, 100);
  }

  // ========== SCROLL HORIZONTAL (PAVÉ TACTILE 2 DOIGTS) ==========
  const wheelState = {
    engaged: false,            // Une carte déjà déclenchée pour le geste en cours
    resetTimeout: null,        // Filet de sécurité si le flux s'arrête net
    fireThreshold: 8,          // Delta mini pour déclencher un mouvement
    releaseThreshold: 4        // Sous ce delta, le geste/inertie est considéré fini
  };

  /**
   * Permet de naviguer dans le carrousel avec un scroll horizontal
   * (2 doigts sur le pavé tactile -> deltaX). On se déplace d'une seule
   * carte par geste, même sur un scroll fort : une fois la carte déclenchée,
   * on ignore le reste du flux (et l'inertie) jusqu'à ce que le delta
   * retombe sous le seuil -> le geste suivant peut alors agir aussitôt.
   * Le scroll vertical est laissé à la page.
   */
  function handleWheel(e) {
    // Ne réagir qu'au défilement horizontal (intention claire)
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;

    // Empêche le swipe « précédent/suivant » du navigateur et le scroll latéral
    e.preventDefault();

    // Normaliser si le delta est exprimé en lignes plutôt qu'en pixels
    const deltaX = e.deltaMode === 1 ? e.deltaX * 16 : e.deltaX;
    const absDelta = Math.abs(deltaX);

    // Filet de sécurité : après un arrêt complet du flux, on réautorise un geste
    clearTimeout(wheelState.resetTimeout);
    wheelState.resetTimeout = setTimeout(() => {
      wheelState.engaged = false;
    }, 200);

    // Geste/inertie en cours de retombée : on attend qu'il faiblisse vraiment
    if (wheelState.engaged) {
      if (absDelta < wheelState.releaseThreshold) wheelState.engaged = false;
      return;
    }

    // Pas encore engagé : il faut une vraie poussée pour bouger d'une carte
    if (absDelta < wheelState.fireThreshold) return;

    wheelState.engaged = true;

    // Scroll vers la droite => carte suivante, vers la gauche => précédente
    if (deltaX > 0) next();
    else prev();
  }

  // ========== RESIZE (DEBOUNCED) ==========
  let resizeTimeout;
  function handleResize() {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
      positionCards();
      // Réappliquer la rotation sans animation
      carousel3D.style.transition = 'none';
      carousel3D.style.transform = `rotateY(${currentRotation}deg)`;
    }, 150);
  }

  // ========== ÉVÉNEMENTS ==========
  function bindEvents() {
    // Boutons de navigation
    if (prevBtn) prevBtn.addEventListener('click', prev);
    if (nextBtn) nextBtn.addEventListener('click', next);

    // Navigation clavier : gérée une seule fois, au niveau du document (voir plus bas)

    // Drag souris
    container.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    // Swipe tactile
    container.addEventListener('touchstart', handleTouchStart, { passive: true });
    container.addEventListener('touchmove', handleTouchMove, { passive: false });
    container.addEventListener('touchend', handleTouchEnd);

    // Scroll horizontal (pavé tactile 2 doigts)
    container.addEventListener('wheel', handleWheel, { passive: false });

    // Resize
    window.addEventListener('resize', handleResize);
  }

  // ========== INITIALISATION ==========
  function init() {
    positionCards();
    createIndicators();
    rotateTo(0);
    bindEvents();
    container.setAttribute('tabindex', '0');
    container.style.cursor = 'grab';
  }

  init();

  // ========== API PUBLIQUE ==========
  return {
    next,
    prev,
    goTo: rotateTo,
    getCurrentIndex: () => currentIndex,
    getTotalCards: () => totalCards,
    isDragging: () => dragState.isDragging,
    hasMoved: () => dragState.hasMoved,
    recalculate: positionCards
  };
}

// ========== INITIALISATION GLOBALE ==========
document.addEventListener('DOMContentLoaded', () => {
  // Initialiser les carrousels
  const devCarousel = initCarousel('[data-carousel="dev-web"]');
  const creativeCarousel = initCarousel('[data-carousel="creation-numerique"]');

  // Initialiser les autres modules
  initTiltEffect();
  initCardClickInteraction();

  // Exposer les instances
  window.carousels = {
    devWeb: devCarousel,
    creativeNumerique: creativeCarousel
  };

  // Navigation clavier globale : détecte quel carrousel est le plus visible
  const carouselEntries = [
    { instance: devCarousel, el: document.querySelector('[data-carousel="dev-web"]'), ratio: 0 },
    { instance: creativeCarousel, el: document.querySelector('[data-carousel="creation-numerique"]'), ratio: 0 }
  ].filter(c => c.el);

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      const found = carouselEntries.find(c => c.el === entry.target);
      if (found) found.ratio = entry.intersectionRatio;
    });
  }, { threshold: Array.from({ length: 11 }, (_, i) => i / 10) });

  carouselEntries.forEach(c => observer.observe(c.el));

  // Un écran avant la section Création, on charge les images des galeries
  const creativeSection = document.getElementById('creation-numerique');
  if (creativeSection && !navigator.connection?.saveData) {
    const warmUp = new IntersectionObserver((entries) => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      warmUp.disconnect();
      GalleryManager.preload();
    }, { rootMargin: '100% 0px' });
    warmUp.observe(creativeSection);
  }

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    // Ne pas interférer si une modal est ouverte ou un input est actif
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (document.querySelector('.gallery-modal.active, .video-modal.active, .gallery-lightbox.is-open, #contact-form.show')) return;

    // Choisir le carrousel le plus visible
    const active = carouselEntries.reduce((a, b) => a.ratio >= b.ratio ? a : b);
    if (active.ratio === 0) return;

    e.preventDefault();
    if (e.key === 'ArrowLeft') active.instance.prev();
    else active.instance.next();
  });
});

/* ========================================
   TILT EFFECT - JavaScript
   Désactivé sur mobile (< 768px)
   Désactivé pendant le drag
   ======================================== */

function initTiltEffect() {
  const config = {
    maxTilt: 10,
    perspective: 1000,
    speed: 400,
    easing: 'cubic-bezier(0.03, 0.98, 0.52, 0.99)'
  };

  /**
   * Vérifie si le tilt est activé (desktop uniquement)
   */
  function isTiltEnabled() {
    return window.innerWidth > 768;
  }

  /**
   * Récupère l'instance du carrousel parent
   */
  function getCarouselInstance(card) {
    const carousel = card.closest('.carousel-container');
    const carouselData = carousel?.dataset.carousel;
    if (carouselData && window.carousels) {
      return carouselData === 'dev-web' 
        ? window.carousels.devWeb 
        : window.carousels.creativeNumerique;
    }
    return null;
  }

  const cards = document.querySelectorAll('.carousel-card');

  cards.forEach(card => {
    const inner = card.querySelector('.carousel-card__inner');
    if (!inner) return;

    // ========== MOUSE MOVE ==========
    card.addEventListener('mousemove', (e) => {
      // Désactivé sur mobile ou si carte non active
      if (!isTiltEnabled() || !card.classList.contains('is-active')) return;

      // Désactivé pendant le drag
      const carouselInstance = getCarouselInstance(card);
      if (carouselInstance?.isDragging()) return;

      const rect = card.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const mouseX = e.clientX - centerX;
      const mouseY = e.clientY - centerY;

      const rotateY = (mouseX / (rect.width / 2)) * config.maxTilt;
      const rotateX = -(mouseY / (rect.height / 2)) * config.maxTilt;

      inner.style.transition = 'transform 0.1s ease-out';
      inner.style.transform = `
        perspective(${config.perspective}px)
        rotateX(${rotateX}deg)
        rotateY(${rotateY}deg)
      `;
    });

    // ========== MOUSE LEAVE ==========
    card.addEventListener('mouseleave', () => {
      if (!isTiltEnabled()) return;

      inner.style.transition = `transform ${config.speed}ms ${config.easing}`;
      inner.style.transform = `
        perspective(${config.perspective}px)
        rotateX(0deg)
        rotateY(0deg)
      `;
    });
  });
}

/* ========================================
   CARD CLICK INTERACTION - JavaScript
   Sécurisé contre les clics accidentels pendant drag
   ======================================== */

function initCardClickInteraction() {
  const config = {
    clickAnimationDuration: 300,
    delayBeforeAction: 350
  };

  /**
   * Récupère l'instance du carrousel parent
   */
  function getCarouselInstance(card) {
    const carousel = card.closest('.carousel-container');
    const carouselData = carousel?.dataset.carousel;
    if (carouselData && window.carousels) {
      return carouselData === 'dev-web' 
        ? window.carousels.devWeb 
        : window.carousels.creativeNumerique;
    }
    return null;
  }

  const cards = document.querySelectorAll('.carousel-card');

  cards.forEach(card => {
    const inner = card.querySelector('.carousel-card__inner');
    if (!inner) return;

    card.addEventListener('click', (e) => {
      // Vidéos et galeries ont leur propre gestionnaire
      if (card.dataset.type !== 'site') return;
      
      // Ignorer si clic sur le bouton
      if (e.target.closest('.carousel-card__btn')) return;

      // Ne réagir que si carte active
      if (!card.classList.contains('is-active')) return;

      // ========== SÉCURITÉ DRAG ==========
      // Bloquer le clic si drag a eu lieu
      const carouselInstance = getCarouselInstance(card);
      if (carouselInstance?.hasMoved()) {
        return;
      }

      // Animation de clic
      inner.classList.add('is-clicking');

      setTimeout(() => {
        inner.classList.remove('is-clicking');
        window.open(card.dataset.link, '_blank', 'noopener');
      }, config.delayBeforeAction);
    });
  });
}

// ========================================
// GALLERY MODAL MANAGER - Système unifié
// Photos et Affiches avec navigation
// ========================================

const GalleryManager = (function() {
  'use strict';
  
  // État
  let currentIndex = 0;
  let currentImages = [];
  let savedScrollPosition = 0;
  let currentMode = 'single'; // 'single' ou 'masonry'
  
  // Images pour la galerie photo
  const photoImages = [
    'assets/img/gallery/photo1.webp',
    'assets/img/gallery/photo2.webp',
    'assets/img/gallery/photo6.webp',
    'assets/img/gallery/photo4.webp',
    'assets/img/gallery/photo5.webp',
    'assets/img/gallery/photo3.webp',
    'assets/img/gallery/photo7.webp',
    'assets/img/gallery/photo10.webp',
    'assets/img/gallery/photo11.webp',
    'assets/img/gallery/photo12.webp'
  ];
  
  // Images pour la galerie affiches
  const affichesImages = [
    'assets/img/affiches/affiche4.webp', // The Last Guardian
    'assets/img/affiches/garorock.webp',
    'assets/img/affiches/garorock-programmation.webp',
    'assets/img/affiches/affiche2.webp',
    'assets/img/affiches/affiche3.webp',
    'assets/img/affiches/affiche1.webp'
  ];
  
  // Références DOM
  let modal = null;
  let overlay = null;
  let closeBtn = null;
  let singleContainer = null;
  let masonryContainer = null;
  let masonryGrid = null;
  let prevBtn = null;
  let nextBtn = null;
  let imageEl = null;
  let currentEl = null;
  let totalEl = null;
  
  // Lightbox
  let lightbox = null;
  let lightboxOverlayEl = null;
  let lightboxImageEl = null;
  let lightboxCloseBtn = null;
  let lightboxPrevBtn = null;
  let lightboxNextBtn = null;
  
  /**
   * Initialise les références DOM
   */
  function cacheDOM() {
    modal = document.getElementById('gallery-modal');
    if (!modal) return false;
    
    overlay = modal.querySelector('.gallery-modal__overlay');
    closeBtn = modal.querySelector('.gallery-modal__close');
    singleContainer = modal.querySelector('.gallery-modal__single');
    masonryContainer = modal.querySelector('.gallery-modal__masonry');
    masonryGrid = modal.querySelector('.gallery-modal__masonry-grid');
    prevBtn = modal.querySelector('.gallery-modal__nav--prev');
    nextBtn = modal.querySelector('.gallery-modal__nav--next');
    imageEl = modal.querySelector('.gallery-modal__image');
    currentEl = modal.querySelector('.gallery-modal__current');
    totalEl = modal.querySelector('.gallery-modal__total');
    
    // Lightbox
    lightbox = document.getElementById('gallery-lightbox');
    if (lightbox) {
      lightboxOverlayEl = lightbox.querySelector('.gallery-lightbox__overlay');
      lightboxImageEl = lightbox.querySelector('.gallery-lightbox__image');
      lightboxCloseBtn = lightbox.querySelector('.gallery-lightbox__close');
      lightboxPrevBtn = lightbox.querySelector('.gallery-lightbox__nav--prev');
      lightboxNextBtn = lightbox.querySelector('.gallery-lightbox__nav--next');
    }
    
    return true;
  }
  
  /**
   * Génère la grille masonry avec les images
   * Optimisation : préchargement progressif pour mobile
   */
  function generateMasonryGrid() {
    if (!masonryGrid) return;
    
    masonryGrid.innerHTML = '';
    
    currentImages.forEach((src, index) => {
      const item = document.createElement('div');
      item.className = 'gallery-modal__masonry-item';
      item.dataset.index = index;
      
      const img = document.createElement('img');
      img.alt = `Photo ${index + 1}`;
      img.decoding = 'async';
      
      img.loading = 'eager';
      img.src = src;
      
      item.appendChild(img);
      masonryGrid.appendChild(item);
      
      // Clic pour ouvrir le lightbox
      item.addEventListener('click', () => {
        openLightbox(index);
      });
    });
  }
  
  /**
   * Ouvre le lightbox sur une image spécifique
   */
  function openLightbox(index) {
    if (!lightbox) return;
    
    currentIndex = index;
    updateLightboxImage();
    lightbox.classList.add('is-open');
  }
  
  /**
   * Ferme le lightbox
   */
  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove('is-open');
  }
  
  /**
   * Met à jour l'image dans le lightbox
   */
  function updateLightboxImage() {
    if (!lightboxImageEl || currentImages.length === 0) return;
    
    lightboxImageEl.style.opacity = '0';
    lightboxImageEl.style.transform = 'scale(0.95)';
    
    setTimeout(() => {
      lightboxImageEl.src = currentImages[currentIndex];
      lightboxImageEl.alt = `Image ${currentIndex + 1}`;
      
      lightboxImageEl.onload = () => {
        lightboxImageEl.style.opacity = '1';
        lightboxImageEl.style.transform = 'scale(1)';
      };
    }, 100);
  }
  
  /**
   * Navigation lightbox
   */
  function goToNextLightbox() {
    currentIndex = (currentIndex + 1) % currentImages.length;
    updateLightboxImage();
  }
  
  function goToPrevLightbox() {
    currentIndex = (currentIndex - 1 + currentImages.length) % currentImages.length;
    updateLightboxImage();
  }
  
  /**
   * Ouvre la galerie
   */
  function openGallery(type) {
    if (!modal) return;
    
    // Sélectionner les images selon le type
    if (type === 'photo') {
      currentImages = photoImages;
      // Photos : masonry sur desktop, single sur mobile
      currentMode = window.innerWidth > 768 ? 'masonry' : 'single';
    } else {
      currentImages = affichesImages;
      // Affiches : toujours en mode single (slide)
      currentMode = 'single';
    }
    currentIndex = 0;
    
    // Sauvegarder la position de scroll AVANT de bloquer
    savedScrollPosition = window.scrollY;
    
    // Bloquer le scroll avec position fixed (évite le jump)
    document.body.style.setProperty('--scroll-position', `-${savedScrollPosition}px`);
    document.documentElement.classList.add('no-scroll');
    
    // Appliquer le mode
    modal.classList.remove('is-single', 'is-masonry');
    modal.classList.add(currentMode === 'masonry' ? 'is-masonry' : 'is-single');
    
    if (currentMode === 'masonry') {
      // Mode masonry : générer la grille
      generateMasonryGrid();
    } else {
      // Mode single : afficher la première image
      updateImage();
    }
    
    // Ouvrir la modal
    modal.classList.add('active');
  }
  
  /**
   * Ferme la galerie
   */
  function closeGallery() {
    if (!modal) return;
    
    // Fermer aussi le lightbox si ouvert
    closeLightbox();
    
    modal.classList.remove('active');
    
    // Capturer la position avant modification
    const scrollY = savedScrollPosition;
    
    // Retirer les styles de blocage
    document.body.style.removeProperty('--scroll-position');
    document.documentElement.classList.remove('no-scroll');
    
    // Restaurer la position instantanément
    window.scrollTo({ top: scrollY, left: 0, behavior: 'instant' });
    
    // Nettoyer
    setTimeout(() => {
      if (imageEl) imageEl.src = '';
      if (masonryGrid) masonryGrid.innerHTML = '';
      modal.classList.remove('is-single', 'is-masonry');
    }, 300);
  }
  
  /**
   * Met à jour l'image affichée
   */
  function updateImage() {
    if (!imageEl || currentImages.length === 0) return;
    
    // Animation de transition
    imageEl.style.opacity = '0';
    imageEl.style.transform = 'scale(0.95)';
    
    setTimeout(() => {
      imageEl.src = currentImages[currentIndex];
      imageEl.alt = `Image ${currentIndex + 1}`;
      // Affiches détourées : leur ombre suit la découpe
      imageEl.classList.toggle('is-cutout', currentImages[currentIndex].includes('garorock'));
      
      // Attendre le chargement
      imageEl.onload = () => {
        imageEl.style.opacity = '1';
        imageEl.style.transform = 'scale(1)';
      };
    }, 150);
    
    // Mettre à jour le compteur
    if (currentEl) currentEl.textContent = currentIndex + 1;
    if (totalEl) totalEl.textContent = currentImages.length;
  }
  
  /**
   * Image suivante
   */
  function nextImage() {
    currentIndex = (currentIndex + 1) % currentImages.length;
    updateImage();
  }
  
  /**
   * Image précédente
   */
  function prevImage() {
    currentIndex = (currentIndex - 1 + currentImages.length) % currentImages.length;
    updateImage();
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
  
  /**
   * Configure les événements
   */
  function bindEvents() {
    // Gestion des clics sur les cartes galerie (clic sur toute la carte)
    document.querySelectorAll('.carousel-card[data-type="gallery"]').forEach(card => {
      card.addEventListener('click', (e) => {
        // Ne réagir que si la carte est active
        if (!card.classList.contains('is-active')) return;
        
        // Bloquer si drag en cours
        const carouselInstance = getCarouselInstance(card);
        if (carouselInstance?.hasMoved()) return;
        
        e.preventDefault();
        
        // Déterminer le type de galerie via data-gallery
        const type = card.dataset.gallery || 'affiches';
        openGallery(type);
      });
    });
    
    // Fermeture : bouton X
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        closeGallery();
      });
    }
    
    // Fermeture : clic overlay
    if (overlay) {
      overlay.addEventListener('click', closeGallery);
    }
    
    // Navigation : boutons
    if (prevBtn) {
      prevBtn.addEventListener('click', (e) => {
        e.preventDefault();
        prevImage();
      });
    }
    
    if (nextBtn) {
      nextBtn.addEventListener('click', (e) => {
        e.preventDefault();
        nextImage();
      });
    }
    
    // Navigation : clavier
    document.addEventListener('keydown', (e) => {
      // Priorité au lightbox s'il est ouvert
      if (lightbox && lightbox.classList.contains('is-open')) {
        switch (e.key) {
          case 'Escape':
            closeLightbox();
            break;
          case 'ArrowLeft':
            goToPrevLightbox();
            break;
          case 'ArrowRight':
            goToNextLightbox();
            break;
        }
        return;
      }
      
      // Sinon gérer la modal principale
      if (!modal.classList.contains('active')) return;
      
      switch (e.key) {
        case 'Escape':
          closeGallery();
          break;
        case 'ArrowLeft':
          if (currentMode === 'single') prevImage();
          break;
        case 'ArrowRight':
          if (currentMode === 'single') nextImage();
          break;
      }
    });
    
    // === ÉVÉNEMENTS LIGHTBOX ===
    if (lightboxCloseBtn) {
      lightboxCloseBtn.addEventListener('click', (e) => {
        e.preventDefault();
        closeLightbox();
      });
    }
    
    if (lightboxOverlayEl) {
      lightboxOverlayEl.addEventListener('click', closeLightbox);
    }
    
    if (lightboxPrevBtn) {
      lightboxPrevBtn.addEventListener('click', (e) => {
        e.preventDefault();
        goToPrevLightbox();
      });
    }
    
    if (lightboxNextBtn) {
      lightboxNextBtn.addEventListener('click', (e) => {
        e.preventDefault();
        goToNextLightbox();
      });
    }
  }
  
  /**
   * Initialisation
   */
  function init() {
    if (!cacheDOM()) {
      console.warn('GalleryManager: Modal non trouvée');
      return;
    }
    bindEvents();
  }
  
  /**
   * Charge les images des galeries avant leur ouverture
   */
  function preload() {
    [...photoImages, ...affichesImages].forEach(src => {
      const img = new Image();
      img.fetchPriority = 'low';
      img.src = src;
    });
  }
  
  return { init, openGallery, closeGallery, preload };
})();

// Initialiser le gestionnaire de galerie
document.addEventListener('DOMContentLoaded', () => {
  GalleryManager.init();
});

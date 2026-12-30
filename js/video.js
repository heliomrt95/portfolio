// ========================================
// VIDEO MODAL MANAGER - Player personnalisé
// Aucune vidéo dans le DOM au chargement
// ========================================

const VideoModalManager = (function() {
  'use strict';
  
  // Références DOM
  let modal = null;
  let overlay = null;
  let closeBtn = null;
  let videoContainer = null;
  let controls = null;
  let playBtn = null;
  let muteBtn = null;
  let progressBar = null;
  let progressFilled = null;
  let currentVideo = null;
  let progressInterval = null;
  let savedScrollPosition = 0;
  
  /**
   * Initialise les références DOM
   */
  function cacheDOM() {
    modal = document.getElementById('video-modal');
    if (!modal) return false;
    
    overlay = modal.querySelector('.video-modal__overlay');
    closeBtn = modal.querySelector('.video-modal__close');
    videoContainer = modal.querySelector('.video-modal__video-container');
    controls = modal.querySelector('.video-modal__controls');
    playBtn = modal.querySelector('.video-modal__btn--play');
    muteBtn = modal.querySelector('.video-modal__btn--mute');
    progressBar = modal.querySelector('.video-modal__progress');
    progressFilled = modal.querySelector('.video-modal__progress-filled');
    
    return true;
  }
  
  /**
   * Met à jour l'icône play/pause
   */
  function updatePlayIcon() {
    if (!playBtn || !currentVideo) return;
    const icon = playBtn.querySelector('i');
    if (currentVideo.paused) {
      icon.className = 'bx bx-play';
    } else {
      icon.className = 'bx bx-pause';
    }
  }
  
  /**
   * Met à jour l'icône mute/unmute
   */
  function updateMuteIcon() {
    if (!muteBtn || !currentVideo) return;
    const icon = muteBtn.querySelector('i');
    if (currentVideo.muted) {
      icon.className = 'bx bx-volume-mute';
    } else {
      icon.className = 'bx bx-volume-full';
    }
  }
  
  /**
   * Met à jour la barre de progression
   */
  function updateProgress() {
    if (!currentVideo || !progressFilled) return;
    const percent = (currentVideo.currentTime / currentVideo.duration) * 100;
    progressFilled.style.width = `${percent}%`;
  }
  
  /**
   * Toggle play/pause
   */
  function togglePlay() {
    if (!currentVideo) return;
    if (currentVideo.paused) {
      currentVideo.play();
    } else {
      currentVideo.pause();
    }
    updatePlayIcon();
  }
  
  /**
   * Toggle mute
   */
  function toggleMute() {
    if (!currentVideo) return;
    currentVideo.muted = !currentVideo.muted;
    updateMuteIcon();
  }
  
  /**
   * Seek sur la barre de progression
   */
  function handleProgressClick(e) {
    if (!currentVideo || !progressBar) return;
    const rect = progressBar.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    currentVideo.currentTime = percent * currentVideo.duration;
    updateProgress();
  }
  
  /**
   * Ouvre la modal et injecte la vidéo
   * @param {string} videoSrc - Chemin vers la vidéo
   */
  function openModal(videoSrc) {
    if (!modal || !videoContainer || !videoSrc) return;
    
    // Créer la balise vidéo dynamiquement (sans controls natifs)
    currentVideo = document.createElement('video');
    currentVideo.className = 'video-modal__video';
    currentVideo.src = videoSrc;
    currentVideo.playsInline = true;
    currentVideo.muted = false;
    
    // Injecter dans le DOM
    videoContainer.innerHTML = '';
    videoContainer.appendChild(currentVideo);
    
    // Reset la barre de progression
    if (progressFilled) {
      progressFilled.style.width = '0%';
    }
    
    // Afficher les contrôles au démarrage
    if (controls) {
      controls.classList.add('visible');
      setTimeout(() => controls.classList.remove('visible'), 3000);
    }
    
    // Sauvegarder la position de scroll AVANT de bloquer
    savedScrollPosition = window.scrollY;
    
    // Bloquer le scroll avec position fixed (évite le jump)
    document.body.style.setProperty('--scroll-position', `-${savedScrollPosition}px`);
    document.documentElement.classList.add('no-scroll');
    
    // Afficher la modal
    modal.classList.add('active');
    
    // Événements vidéo
    currentVideo.addEventListener('play', updatePlayIcon);
    currentVideo.addEventListener('pause', updatePlayIcon);
    currentVideo.addEventListener('timeupdate', updateProgress);
    currentVideo.addEventListener('ended', () => {
      updatePlayIcon();
      if (progressFilled) progressFilled.style.width = '100%';
    });
    
    // Lancer la lecture
    currentVideo.play().then(() => {
      updatePlayIcon();
      updateMuteIcon();
    }).catch(err => {
      console.log('Autoplay prevented:', err.message);
      updatePlayIcon();
    });
  }
  
  /**
   * Ferme la modal et supprime la vidéo du DOM
   */
  function closeModal() {
    if (!modal) return;
    
    // Stopper et supprimer la vidéo
    if (currentVideo) {
      currentVideo.pause();
      currentVideo.removeEventListener('play', updatePlayIcon);
      currentVideo.removeEventListener('pause', updatePlayIcon);
      currentVideo.removeEventListener('timeupdate', updateProgress);
      currentVideo.src = '';
      currentVideo.load();
      currentVideo.remove();
      currentVideo = null;
    }
    
    // Vider le conteneur
    if (videoContainer) {
      videoContainer.innerHTML = '';
    }
    
    // Reset progression
    if (progressFilled) {
      progressFilled.style.width = '0%';
    }
    
    // Reset icônes
    if (playBtn) {
      playBtn.querySelector('i').className = 'bx bx-play';
    }
    if (muteBtn) {
      muteBtn.querySelector('i').className = 'bx bx-volume-full';
    }
    
    // Cacher la modal
    modal.classList.remove('active');
    
    // Capturer la position avant modification
    const scrollY = savedScrollPosition;
    
    // Retirer les styles de blocage
    document.body.style.removeProperty('--scroll-position');
    document.documentElement.classList.remove('no-scroll');
    
    // Restaurer la position instantanément
    window.scrollTo({ top: scrollY, left: 0, behavior: 'instant' });
  }
  
  /**
   * Gère le clic sur une carte vidéo
   */
  function handleCardClick(e) {
    const card = e.currentTarget;
    
    // Ne réagir que si la carte est active
    if (!card.classList.contains('is-active')) return;
    
    // Récupérer le chemin vidéo
    const videoSrc = card.dataset.video;
    if (!videoSrc) return;
    
    // Empêcher la propagation
    e.preventDefault();
    e.stopPropagation();
    
    // Ouvrir la modal
    openModal(videoSrc);
  }
  
  /**
   * Configure les événements
   */
  function bindEvents() {
    // Clic sur les cartes vidéo
    document.querySelectorAll('.carousel-card--video[data-video]').forEach(card => {
      card.addEventListener('click', handleCardClick);
    });
    
    // Contrôles du player
    if (playBtn) {
      playBtn.addEventListener('click', (e) => {
        e.preventDefault();
        togglePlay();
      });
    }
    
    if (muteBtn) {
      muteBtn.addEventListener('click', (e) => {
        e.preventDefault();
        toggleMute();
      });
    }
    
    if (progressBar) {
      progressBar.addEventListener('click', handleProgressClick);
    }
    
    // Fermeture : bouton X
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        closeModal();
      });
    }
    
    // Fermeture : clic sur overlay
    if (overlay) {
      overlay.addEventListener('click', closeModal);
    }
    
    // Fermeture : touche Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal?.classList.contains('active')) {
        closeModal();
      }
    });
    
    // Espace pour play/pause
    document.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && modal?.classList.contains('active')) {
        e.preventDefault();
        togglePlay();
      }
    });
  }
  
  /**
   * Initialise le module
   */
  function init() {
    if (!cacheDOM()) {
      console.warn('VideoModalManager: Modal non trouvée');
      return;
    }
    
    bindEvents();
  }
  
  // API publique
  return {
    init,
    openModal,
    closeModal
  };
  
})();

// Initialiser le gestionnaire de modal vidéo
document.addEventListener('DOMContentLoaded', () => {
  VideoModalManager.init();
});

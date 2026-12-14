/* Заставка при запуске приложения — та же, что на сайте: лес, метель, «ArtS13Studio» и восемь секунд музыки.
   Отключается в настройках. Клик или Esc — пропустить. Если в системе включено
   «уменьшение движения», заставка не показывается. */
(() => {
  'use strict';
  try { if (localStorage.getItem('arts13.intro') === 'false') return; } catch { /* Используем настройки по умолчанию. */ }
  const DURATION = 8000;
  const EXIT = 680;
  const base = 'content/intro/';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const root = document.documentElement;
  root.classList.add('northern-entry-pending');

  const scene = new Image();
  scene.className = 'northern-entry-scene';
  scene.alt = '';
  scene.draggable = false;
  scene.decoding = 'async';
  const soundtrack = new Audio(`${base}poka-gorim-intro.mp3`);
  soundtrack.preload = 'auto';

  let overlay;
  let stopSnow;
  let finishTimer;
  let closing = false;
  let started = false;

  function release() {
    clearTimeout(finishTimer);
    stopSnow?.();
    soundtrack.pause();
    document.removeEventListener('keydown', onKey, true);
    overlay?.remove();
    root.classList.remove('northern-entry-pending');
    window.dispatchEvent(new Event('arts13:intro-done'));
  }

  function finish(immediate = false) {
    if (closing) return;
    closing = true;
    root.classList.remove('northern-entry-pending');
    // Музыка заставки плавно затихает вместе с картинкой.
    const from = soundtrack.volume;
    const t0 = performance.now();
    const fade = () => {
      const k = Math.min(1, (performance.now() - t0) / EXIT);
      soundtrack.volume = from * (1 - k);
      if (k < 1) requestAnimationFrame(fade);
    };
    if (immediate || !started) { release(); return; }
    requestAnimationFrame(fade);
    overlay.classList.add('is-leaving');
    setTimeout(release, EXIT);
  }

  function onKey(event) {
    if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      event.stopPropagation();
      finish();
    }
  }

  function start() {
    if (started || closing || !scene.complete || !scene.naturalWidth) return;
    started = true;
    document.body.append(overlay);
    overlay.focus({ preventScroll: true });
    stopSnow = window.ArtSnow?.start(overlay.querySelector('canvas'), { duration: 8 });
    soundtrack.play().catch(() => { /* звук мог быть заблокирован — заставка всё равно идёт */ });
    finishTimer = setTimeout(() => finish(), DURATION - EXIT);
  }

  overlay = document.createElement('div');
  overlay.className = 'northern-entry';
  overlay.tabIndex = -1;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'ArtS13Studio. Нажмите, чтобы пропустить заставку.');
  overlay.innerHTML = '<canvas class="northern-entry-snow" aria-hidden="true"></canvas>'
    + '<div class="northern-entry-brand"><strong>ArtS<span>13</span>Studio</strong><p>Северная душа. Своя история.</p></div>'
    + '<p class="northern-entry-skip">Нажмите, чтобы пропустить</p>';
  overlay.prepend(scene);
  overlay.addEventListener('pointerup', () => finish());
  document.addEventListener('keydown', onKey, true);

  scene.onload = start;
  scene.onerror = () => finish(true);
  setTimeout(() => { if (!started) finish(true); }, 4000); // картинка не загрузилась — не держим окно
  scene.src = `${base}northern-entry.webp`;
})();

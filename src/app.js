/* ArtS13Studio — логика приложения.
   Работает и как обычная страница (для проверки в браузере), и внутри Tauri:
   там музыка берётся из папки программы, ссылки открываются в браузере,
   трей и горячие клавиши управляют плеером. */
(() => {
  'use strict';
  const T = window.__TAURI__;
  const DATA = window.ARTS13;
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];

  const SITE = 'https://arts13studio.github.io';
  const LINKS = {
    vk: 'https://vk.me/arts13studio',
    vkGroup: 'https://vk.ru/arts13studio',
    site: `${SITE}/`,
    clip: 'https://www.youtube.com/watch?v=NYvNgmOV4XI',
    collabs: `${SITE}/collaborations/`,
    services: `${SITE}/services/`,
    order: `${SITE}/order/`,
    mail: 'mailto:art13studio@vk.com',
  };

  const ICONS = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l12.5-7.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 4h2.5v16H5zM20 4.5v15L8.5 12z"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.5 4H19v16h-2.5zM4 4.5v15L15.5 12z"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
    repeat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>',
    repeatOne: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/><path d="M11 10h1v4"/></svg>',
    volume: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>',
    mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6"/></svg>',
  };
  const icon = (el, name) => { el.innerHTML = ICONS[name]; };
  $$('[data-icon]').forEach((el) => icon(el, el.dataset.icon));

  const store = {
    get(key, fallback) { try { const v = localStorage.getItem(`arts13.${key}`); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; } },
    set(key, value) { try { localStorage.setItem(`arts13.${key}`, JSON.stringify(value)); } catch (e) { /* не критично */ } },
  };

  function openLink(url) {
    if (T?.opener?.openUrl) T.opener.openUrl(url).catch(() => window.open(url, '_blank'));
    else window.open(url, '_blank', 'noopener');
  }
  document.addEventListener('click', (event) => {
    const el = event.target.closest('[data-link]');
    if (el) { event.preventDefault(); openLink(LINKS[el.dataset.link]); }
  });

  /* ---------- Разделы ---------- */
  function showView(name) {
    $$('.nav [data-view]').forEach((b) => b.classList.toggle('is-active', b.dataset.view === name));
    $$('[data-view-panel]').forEach((p) => p.classList.toggle('is-active', p.dataset.viewPanel === name));
    $('.main').scrollTop = 0;
    store.set('view', name);
  }
  $$('.nav [data-view]').forEach((b) => b.addEventListener('click', () => showView(b.dataset.view)));

  /* ---------- Музыка ---------- */
  const tracks = DATA.tracks;
  const albums = DATA.albums;
  const albumOf = (i) => albums.find((a) => a.tracks.includes(i));
  const cover = (t) => `content/covers/${t.cover}`;
  const srcCache = new Map();
  async function audioSrc(t) {
    if (srcCache.has(t.audio)) return srcCache.get(t.audio);
    let src = `../media/audio/${t.audio}`;
    if (T?.core?.convertFileSrc && T?.path?.resolveResource) {
      try { src = T.core.convertFileSrc(await T.path.resolveResource(`audio/${t.audio}`)); } catch (e) { /* остаётся запасной путь */ }
    }
    srcCache.set(t.audio, src);
    return src;
  }

  const audio = $('[data-audio]');
  const ui = {
    cover: $('[data-p-cover]'), title: $('[data-p-title]'), album: $('[data-p-album]'),
    play: $('[data-p-play]'), prev: $('[data-p-prev]'), next: $('[data-p-next]'),
    shuffle: $('[data-p-shuffle]'), repeat: $('[data-p-repeat]'), mute: $('[data-p-mute]'),
    seek: $('[data-p-seek]'), time: $('[data-p-time]'), dur: $('[data-p-dur]'), volume: $('[data-p-volume]'),
  };
  // Если список треков изменился (вышли новые), сохранённые номера треков устарели — сбрасываем их
  // и один раз открываем раздел «Новые релизы».
  const sig = tracks.map((t) => t.audio).join('|');
  if (store.get('dataSig', '') !== sig) {
    ['queue', 'current'].forEach((k) => { try { localStorage.removeItem(`arts13.${k}`); } catch (e) { /* не критично */ } });
    if (albums.some((a) => a.id === 'new')) store.set('album', 'new');
    store.set('dataSig', sig);
  }
  const state = {
    queue: store.get('queue', albums[0].tracks),
    current: store.get('current', -1),
    shuffle: store.get('shuffle', false),
    repeat: store.get('repeat', 'off'), // off | all | one
    volume: store.get('volume', 0.8),
    muted: false,
  };
  let selectedAlbum = store.get('album', albums[0].id);

  const fmt = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');
  const fill = (range) => range.style.setProperty('--fill', `${(range.value - range.min) / (range.max - range.min) * 100}%`);

  function renderAlbums() {
    $('[data-albums]').innerHTML = albums.map((a) => `
      <button type="button" class="album-card${a.id === selectedAlbum ? ' is-active' : ''}" data-album="${a.id}">
        <img src="${cover(tracks[a.tracks[0]])}" alt="" />
        <span><span class="eyebrow">${a.eyebrow || '13 AI the Dark'}</span><strong>${a.title}</strong><small>${a.tracks.length} ${plural(a.tracks.length)}</small></span>
      </button>`).join('');
    $$('[data-album]').forEach((b) => b.addEventListener('click', () => { selectedAlbum = b.dataset.album; store.set('album', selectedAlbum); renderAlbums(); renderAlbum(); }));
  }
  const plural = (n) => (n % 10 === 1 && n % 100 !== 11 ? 'трек' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'трека' : 'треков');

  function renderAlbum() {
    const a = albums.find((x) => x.id === selectedAlbum) || albums[0];
    $('[data-album-detail]').innerHTML = `
      <div class="album-detail-head">
        <img src="${cover(tracks[a.tracks[0]])}" alt="" />
        <div><p class="eyebrow">${a.eyebrow || 'Альбом'}</p><h2>${a.title}</h2><p>${a.about || ''}</p>
          <div class="actions"><button type="button" class="btn btn-red" data-play-album>Слушать</button><button type="button" class="btn" data-shuffle-album>Вперемешку</button></div>
        </div>
      </div>
      <ol class="tracks">${a.tracks.map((i, n) => {
        const t = tracks[i];
        return `<li><button type="button" class="track${i === state.current ? ' is-current' : ''}" data-track="${i}">
          <span class="num">${n + 1}</span><img src="${cover(t)}" alt="" loading="lazy" />
          <span><strong>${t.title}</strong><small>${t.mood || a.title}</small></span><span class="dur">${t.duration || ''}</span></button></li>`;
      }).join('')}</ol>`;
    $('[data-play-album]').addEventListener('click', () => { setShuffle(false); playFrom(a.tracks, a.tracks[0]); });
    $('[data-shuffle-album]').addEventListener('click', () => { setShuffle(true); playFrom(a.tracks, a.tracks[Math.floor(Math.random() * a.tracks.length)]); });
    $$('[data-track]').forEach((b) => b.addEventListener('click', () => {
      const i = Number(b.dataset.track);
      if (i === state.current) toggle(); else playFrom(a.tracks, i);
    }));
  }

  function markCurrent() {
    $$('[data-track]').forEach((b) => b.classList.toggle('is-current', Number(b.dataset.track) === state.current));
  }

  async function load(i, autoplay) {
    const t = tracks[i];
    if (!t) return;
    state.current = i;
    store.set('current', i);
    audio.src = await audioSrc(t);
    ui.cover.src = cover(t);
    ui.title.textContent = t.title;
    ui.album.textContent = albumOf(i)?.title || '13 AI the Dark';
    document.title = `${t.title} — ArtS13Studio`;
    markCurrent();
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: '13 AI the Dark', album: albumOf(i)?.title || '', artwork: [{ src: new URL(cover(t), location.href).href, sizes: '512x512', type: 'image/webp' }] });
    }
    if (autoplay) audio.play().catch(() => {});
  }

  function playFrom(queue, i) { state.queue = queue.slice(); store.set('queue', state.queue); load(i, true); }
  function toggle() {
    if (state.current < 0) { playFrom(state.queue, state.queue[0]); return; }
    if (audio.paused) audio.play().catch(() => {}); else audio.pause();
  }
  function step(dir) {
    const q = state.queue;
    if (!q.length) return;
    if (dir < 0 && audio.currentTime > 4) { audio.currentTime = 0; return; }
    let pos = q.indexOf(state.current);
    if (state.shuffle && q.length > 1) {
      let next; do { next = q[Math.floor(Math.random() * q.length)]; } while (next === state.current);
      load(next, true); return;
    }
    pos += dir;
    if (pos >= q.length) { if (state.repeat === 'all' || dir > 0) pos = 0; }
    if (pos < 0) pos = q.length - 1;
    load(q[pos], true);
  }
  function setShuffle(on) { state.shuffle = on; store.set('shuffle', on); ui.shuffle.setAttribute('aria-pressed', String(on)); }
  function setRepeat(mode) {
    state.repeat = mode; store.set('repeat', mode);
    ui.repeat.setAttribute('aria-pressed', String(mode !== 'off'));
    icon(ui.repeat, mode === 'one' ? 'repeatOne' : 'repeat');
    ui.repeat.title = { off: 'Повтор: выключен', all: 'Повтор: весь список', one: 'Повтор: один трек' }[mode];
  }
  function setVolume(v) {
    state.volume = Math.min(1, Math.max(0, v)); store.set('volume', state.volume);
    audio.volume = state.volume; audio.muted = state.muted;
    ui.volume.value = Math.round(state.volume * 100); fill(ui.volume);
    icon(ui.mute, state.muted || state.volume === 0 ? 'mute' : 'volume');
  }

  ui.play.addEventListener('click', toggle);
  ui.prev.addEventListener('click', () => step(-1));
  ui.next.addEventListener('click', () => step(1));
  ui.shuffle.addEventListener('click', () => setShuffle(!state.shuffle));
  ui.repeat.addEventListener('click', () => setRepeat({ off: 'all', all: 'one', one: 'off' }[state.repeat]));
  ui.mute.addEventListener('click', () => { state.muted = !state.muted; setVolume(state.volume); });
  ui.volume.addEventListener('input', () => { state.muted = false; setVolume(ui.volume.value / 100); });
  let seeking = false;
  ui.seek.addEventListener('input', () => { seeking = true; fill(ui.seek); ui.time.textContent = fmt(ui.seek.value / 1000 * audio.duration); });
  ui.seek.addEventListener('change', () => { if (audio.duration) audio.currentTime = ui.seek.value / 1000 * audio.duration; seeking = false; });

  audio.addEventListener('timeupdate', () => {
    if (seeking || !audio.duration) return;
    ui.seek.value = Math.round(audio.currentTime / audio.duration * 1000); fill(ui.seek);
    ui.time.textContent = fmt(audio.currentTime);
  });
  audio.addEventListener('loadedmetadata', () => { ui.dur.textContent = fmt(audio.duration); });
  audio.addEventListener('play', syncPlaying);
  audio.addEventListener('pause', syncPlaying);
  audio.addEventListener('ended', () => {
    if (state.repeat === 'one') { audio.currentTime = 0; audio.play(); return; }
    const last = state.queue.indexOf(state.current) === state.queue.length - 1;
    if (last && state.repeat === 'off' && !state.shuffle) { syncPlaying(); return; }
    step(1);
  });
  function syncPlaying() {
    const playing = !audio.paused;
    icon(ui.play, playing ? 'pause' : 'play');
    ui.play.setAttribute('aria-label', playing ? 'Пауза' : 'Играть');
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
    const t = tracks[state.current];
    T?.core?.invoke('now_playing', { title: t ? t.title : '', playing }).catch(() => {});
  }

  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('play', () => audio.play());
    navigator.mediaSession.setActionHandler('pause', () => audio.pause());
    navigator.mediaSession.setActionHandler('previoustrack', () => step(-1));
    navigator.mediaSession.setActionHandler('nexttrack', () => step(1));
  }
  // Команды из трея и глобальных горячих клавиш (Rust присылает событие «player»).
  T?.event?.listen('player', (e) => ({ toggle, next: () => step(1), prev: () => step(-1) }[e.payload]?.()));
  // Пробел — пауза, когда фокус не в поле ввода.
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !e.target.closest('input, textarea, select, button, dialog')) { e.preventDefault(); toggle(); }
  });

  /* ---------- Каталог ---------- */
  const catalog = DATA.catalog;
  let filter = 'all';
  function renderCatalog() {
    $('[data-catalog]').innerHTML = catalog.filter((c) => filter === 'all' || c.categories.includes(filter)).map((c) => `
      <article class="item">
        <button type="button" class="item-media" data-open="${c.id}" title="Открыть на сайте"><img src="${c.image}" alt="${c.title}" loading="lazy" /></button>
        <div class="item-copy">
          <span class="kind">${c.kind}</span><strong>${c.title}</strong>
          ${c.badge ? `<span class="badge">${c.badge}</span>` : ''}
          <p>${c.about}</p>
          <div class="item-actions"><button type="button" class="btn btn-red" data-want="${c.id}">Хочу такую</button></div>
        </div>
      </article>`).join('');
    $$('[data-want]').forEach((b) => b.addEventListener('click', () => openSheet(catalog.find((c) => c.id === b.dataset.want), b)));
    $$('[data-open]').forEach((b) => b.addEventListener('click', () => openLink(catalog.find((c) => c.id === b.dataset.open).url)));
  }
  $$('[data-filter]').forEach((b) => b.addEventListener('click', () => {
    filter = b.dataset.filter;
    $$('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    renderCatalog();
  }));

  /* ---------- Заявка ---------- */
  const sheet = $('[data-sheet]');
  const form = $('.sheet-form');
  const status = $('[data-s-status]');
  let item = null;
  let opener = null;
  function openSheet(c, from) {
    item = c; opener = from;
    form.reset(); status.textContent = '';
    $('[data-s-title]').textContent = c.title;
    $('[data-s-ref]').textContent = c.ref ? `Код дизайна: ${c.ref}` : '';
    const lim = $('[data-s-limited]');
    lim.hidden = !c.limited;
    lim.textContent = c.limited === 1 ? 'Limited: всего 3 экземпляра в мире, для заказа остался один.' : 'Limited: всего 3 экземпляра в мире — больше этот дизайн не печатается.';
    form.qty.max = c.limited || 999;
    sheet.showModal();
  }
  sheet.addEventListener('close', () => opener?.focus());
  sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });
  form.qty.addEventListener('change', () => { form.qty.value = Math.min(Number(form.qty.max), Math.max(1, parseInt(form.qty.value, 10) || 1)); });
  function message() {
    const d = new FormData(form);
    const qty = Math.min(item.limited || 999, Math.max(1, parseInt(d.get('qty'), 10) || 1));
    const lines = [`Здравствуйте! Хочу заказать «${item.title}»${item.ref ? ` (${item.ref})` : ''}.`, `Цвет: ${d.get('color')}`, `Размер: ${d.get('size')}`, `Количество: ${qty}`, `Принт: ${d.get('place')}`];
    const note = String(d.get('note') || '').trim(); const name = String(d.get('name') || '').trim();
    if (note) lines.push(`Комментарий: ${note}`);
    lines.push(`Ссылка: ${item.url}`);
    if (name) lines.push(`Меня зовут ${name}.`);
    lines.push('(заявка из приложения ArtS13Studio)');
    return lines.join('\n');
  }
  async function copy(text) {
    try { if (T?.clipboardManager?.writeText) { await T.clipboardManager.writeText(text); return true; } } catch (e) { /* дальше */ }
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* дальше */ }
    const area = Object.assign(document.createElement('textarea'), { value: text }); area.style.cssText = 'position:fixed;opacity:0';
    sheet.append(area); area.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; } area.remove(); return ok;
  }
  $$('[data-send]').forEach((b) => b.addEventListener('click', async () => {
    const text = message();
    if (b.dataset.send === 'mail') {
      openLink(`mailto:art13studio@vk.com?subject=${encodeURIComponent(`Заказ: ${item.title}${item.ref ? ` — ${item.ref}` : ''}`)}&body=${encodeURIComponent(text)}`);
      status.textContent = 'Открываем почту — письмо уже заполнено, осталось нажать «Отправить».';
      return;
    }
    const ok = await copy(text);
    openLink(LINKS.vk);
    status.textContent = ok ? 'Текст заявки скопирован. Вставьте его в сообщение группе во ВКонтакте (Ctrl+V) и отправьте.' : 'Откройте сообщения группы во ВКонтакте и перечислите выбранное: вещь, цвет, размер и количество.';
  }));

  /* ---------- Версия и обновления ---------- */
  async function checkUpdates() {
    if (!T?.app) { $('[data-version]').textContent = 'Версия для просмотра'; return; }
    const version = await T.app.getVersion();
    $('[data-version]').textContent = `Версия ${version}`;
    if (!T.updater?.check) return;
    try {
      const update = await T.updater.check();
      if (!update) return;
      $('[data-update-text]').textContent = `Доступна новая версия ${update.version}. Музыка и данные обновятся вместе с ней.`;
      $('[data-update]').hidden = false;
      $('[data-update-install]').onclick = async (e) => {
        e.target.disabled = true; e.target.textContent = 'Скачиваем…';
        try { await update.downloadAndInstall(); await T.process.relaunch(); } catch (err) { e.target.disabled = false; e.target.textContent = 'Повторить'; $('[data-update-text]').textContent = 'Не удалось скачать обновление. Проверьте интернет (GitHub может открываться только через VPN).'; }
      };
    } catch (e) { /* GitHub недоступен — тихо пропускаем, проверим при следующем запуске */ }
  }
  $('[data-update-close]').addEventListener('click', () => { $('[data-update]').hidden = true; });

  /* ---------- Шапка окна ---------- */
  const win = T?.window?.getCurrentWindow?.();
  if (win) {
    const maxIcon = $('[data-max-icon]');
    const maxBtn = $('[data-win="maximize"]');
    const syncMax = async () => {
      const maximized = await win.isMaximized().catch(() => false);
      maxIcon.innerHTML = maximized
        ? '<rect x="2.2" y="3.8" width="6" height="6" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M4 3.8V2.2h5.8V8H8.2" fill="none" stroke="currentColor" stroke-width="1.2"/>'
        : '<rect x="2.2" y="2.2" width="7.6" height="7.6" fill="none" stroke="currentColor" stroke-width="1.2"/>';
      maxBtn.title = maxBtn.ariaLabel = maximized ? 'Восстановить' : 'Развернуть';
    };
    $('[data-win="minimize"]').addEventListener('click', () => win.minimize());
    maxBtn.addEventListener('click', () => win.toggleMaximize());
    $('[data-win="close"]').addEventListener('click', () => win.close());
    win.onResized(syncMax);
    syncMax();
  } else {
    $('.titlebar').hidden = true; // в обычном браузере своя шапка не нужна
  }

  /* ---------- Старт ---------- */
  setShuffle(state.shuffle); setRepeat(state.repeat); setVolume(state.volume);
  renderAlbums(); renderAlbum(); renderCatalog();
  if (state.current >= 0) load(state.current, false);
  syncPlaying();
  showView(store.get('view', 'music'));
  checkUpdates();
})();

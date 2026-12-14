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
  const stroke = (path) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  Object.assign(ICONS, {
    music: stroke('M9 17V5l12-2v12M9 9l12-2M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0M21 15a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0'),
    shirt: stroke('M8 3a4 4 0 0 0 8 0l6.5 3.5L20 12l-3-1.6V21H7V10.4L4 12 1.5 6.5 8 3Z'),
    grid: stroke('M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'),
    chat: stroke('M21 11.6a9 8.6 0 0 1-12.5 8L3 21l1.5-5A9 8.6 0 1 1 21 11.6ZM8 10h8M8 14h5'),
    heart: stroke('M12 21 3.8 13C-2 6.6 6.4-.2 12 6.4 17.6-.2 26 6.6 20.2 13Z'),
    history: stroke('M3 10a9 9 0 1 1 1 7M3 4v6h6M12 7v5l3 2'),
    left: stroke('m15 5-7 7 7 7'), right: stroke('m9 5 7 7-7 7'),
    close: stroke('M6 6l12 12M6 18 18 6'),
    search: stroke('M17.5 10.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM16 16l5 5'),
    gear: stroke('M9.8 2h4.4l.6 2.4 2 .9 2.3-1.1 3 4.4-2 1.9v3l2 1.9-3 4.4-2.3-1.1-2 .9-.6 2.4H9.8l-.6-2.4-2-.9-2.3 1.1-3-4.4 2-1.9v-3l-2-1.9 3-4.4 2.3 1.1 2-.9ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z'),
    queue: stroke('M3 5h18M3 11h10M3 17h8M16 11l6 4.5-6 4.5z'),
    check: stroke('M4 13l5 5L20 6'),
    vk: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M1 5h3.8c.3 5 2.4 8.5 4.8 9.5V5h3.6v5.5C16 10.2 18 7 18.8 5h3.8c-.7 2.7-3 5.9-5.3 7 2.4 1 5 3.6 5.7 7h-4c-.9-2.5-2.6-4.5-5.8-4.9V19h-.5C5.7 19 1.5 14.2 1 5Z"/></svg>',
  });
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


  /* Оформление. Выбор из фиксированного списка, в Rust передаём только ключ. */
  const settings = $('[data-settings]');
  const styles = [
    ['scarlet', 'Алая луна', 'app-icon.png'],
    ['ice', 'Северный лёд', 'art/ice.png'],
    ['bronze', 'Бронза', 'art/bronze.png'],
    ['ink', 'Гравюра', 'art/ink.png'],
    ['regame', 'RE:GAME', 'art/regame.png'],
  ];
  const findStyle = (name) => styles.find(([key]) => key === name) || styles[0];
  const variants = $('[data-styles]');
  const statusIcon = $('[data-icon-status]');
  variants.innerHTML = styles.map(([key, title, src]) => `
    <label class="variant">
      <input type="radio" name="styleId" value="${key}" />
      <img src="${src}" alt="" width="76" height="76" />
      <strong>${title}</strong><i>${ICONS.check}</i>
    </label>`).join('');
  let applied = findStyle(store.get('icon', 'scarlet'));
  function displayStyle([key, , src]) {
    $('.brand img').src = src;
    $('link[rel="icon"]').href = src;
    $(`input[value="${key}"]`, variants).checked = true;
  }
  // Последовательное обновление ярлыков даже при быстром переключении стрелками.
  let pending = Promise.resolve();
  function selectStyle(style) {
    displayStyle(style);
    statusIcon.textContent = 'Применяем значок…';
    pending = pending.then(async () => {
      if ($(':checked', variants).value !== style[0]) return;
      try {
        const scope = T ? await T.core.invoke('choose_icon', { name: style[0] }) : 'browser';
        applied = style;
        store.set('icon', style[0]);
        statusIcon.textContent = {
          browser: 'В браузере показан предварительный вид значка.',
          updated: 'Значок изменён в окне, трее и ярлыках Windows.',
          app: 'Значок изменён в окне и трее. Ярлыки этой копии не найдены.',
          failed: 'Значок изменён в окне и трее. Проверьте доступ к ярлыкам Windows.',
        }[scope];
      } catch {
        if ($(':checked', variants).value === style[0]) {
          displayStyle(applied);
          statusIcon.textContent = 'Не удалось применить значок. Попробуйте ещё раз.';
        }
      }
    });
  }
  variants.addEventListener('change', (e) => selectStyle(findStyle(e.target.value)));
  selectStyle(applied);
  $('[data-options]').onclick = () => settings.showModal();
  settings.addEventListener('click', (e) => { if (e.target === settings) settings.close(); });
  const intro = $('[data-intro]');
  intro.checked = store.get('intro', true);
  intro.onchange = () => store.set('intro', intro.checked);
  const remember = $('[data-history-enabled]');
  remember.checked = store.get('remember', true);
  remember.onchange = () => store.set('remember', remember.checked);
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
  // и показываем свежий релиз первым.
  const sig = tracks.map((t) => t.audio).join('|');
  if (store.get('dataSig', '') !== sig) {
    ['queue', 'current'].forEach((k) => { try { localStorage.removeItem(`arts13.${k}`); } catch (e) { /* не критично */ } });
    store.set('view', 'music');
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

  const fmt = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');
  const fill = (range) => range.style.setProperty('--fill', `${(range.value - range.min) / (range.max - range.min) * 100}%`);
  const plural = (n) => (n % 10 === 1 && n % 100 !== 11 ? 'трек' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'трека' : 'треков');

  const allTracks = [...new Set(albums.flatMap(a => a.tracks).concat(tracks.map((_, i) => i)))];
  const cleanTitle = (i) => tracks[i].title.replace(/^#Old Norse — /, '');
  const artist = (i) => tracks[i].title.startsWith('#Old Norse') ? '13 AI the Dark · #Old Norse' : '13 AI the Dark';
  const escape = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  if (!Array.isArray(state.queue) || !state.queue.length || !state.queue.every(i => allTracks.includes(i))) state.queue = allTracks;
  if (!state.queue.includes(state.current)) state.queue = allTracks;
  // Имена файлов сохраняют связь с треком при очередной синхронизации с сайтом.
  function readList(key) {
    const saved = store.get(key, []);
    return Array.isArray(saved) ? [...new Set(saved.map(file => tracks.findIndex(t => t.audio === file)).filter(i => i >= 0))] : [];
  }
  const saveList = (key, list) => store.set(key, list.map(i => tracks[i].audio));
  let favorites = readList('favorites');
  let recent = readList('recent');
  const heart = i => `<button class="icon-btn favorite" data-like="${i}">${ICONS.heart}</button>`;
  function syncLikes() {
    const count = $('[data-count]');
    count.hidden = !favorites.length;
    count.textContent = favorites.length;
    $('[data-player-heart]').dataset.like = state.current;
    $$('[data-like]').forEach(b => {
      const liked = favorites.includes(+b.dataset.like);
      b.setAttribute('aria-pressed', String(liked));
      b.title = liked ? 'Убрать из избранного' : 'В избранное';
      b.setAttribute('aria-label', b.title);
    });
  }

  /* Витрина релизов. Заголовки и списки всегда из текущего каталога. */
  const slides = ['new', 'line-07', 'dark-music'].map(id => albums.find(a => a.id === id)).filter(a => a?.tracks.length);
  if (!slides.length) slides.push(albums[0]);
  let slide = 0;
  const feature = $('[data-feature]');
  function renderSlide() {
    const a = slides[slide];
    const i = a.tracks[0];
    const single = a.tracks.length === 1;
    feature.dataset.art = a.id;
    feature.innerHTML = `
      <div class="feature-copy">
        <p class="eyebrow"><i class="bars"><b></b><b></b><b></b><b></b><b></b></i>${a.id === 'new' ? 'Новый релиз' : a.id === 'line-07' ? 'Новый альбом' : 'Альбом'}</p>
        <h1>${escape(single ? cleanTitle(i) : a.title)}</h1>
        <p class="byline">${artist(i)}<span>${single ? tracks[i].duration : a.tracks.length + ' ' + plural(a.tracks.length)}</span></p>
        <div class="actions"><button class="btn btn-red" data-feature-play></button>
          ${single ? heart(i) : `<button class="btn glass" data-album="${a.id}">К альбому</button>`}
        </div>
      </div>
      <div class="slider-controls" ${slides.length === 1 ? 'hidden' : ''}>
        <div class="dots">${slides.map((album, n) => `<button data-slide="${n}" aria-pressed="${n === slide}" aria-label="${escape(album.title)}"></button>`).join('')}</div>
        <button class="icon-btn" data-slide="${(slide + slides.length - 1) % slides.length}" aria-label="Предыдущий релиз">${ICONS.left}</button>
        <button class="icon-btn" data-slide="${(slide + 1) % slides.length}" aria-label="Следующий релиз">${ICONS.right}</button>
      </div>`;
    markCurrent();
  }
  function cards(list) {
    return list.map(a => `<button class="album-card" data-album="${a.id}">
      <span class="album-image"><img src="${cover(tracks[a.tracks[0]])}" alt=""/>${ICONS.right}</span>
      <strong>${escape(a.title)}</strong><small>${a.tracks.length} ${plural(a.tracks.length)}</small>
    </button>`).join('');
  }
  function trackList(indices) {
    return `<ol class="tracks">${indices.map((i, n) => {
      const t = tracks[i];
      return `<li><button class="track" data-track="${i}">
        <span class="num">${n + 1}</span><img src="${cover(t)}" alt="" loading="lazy" />
        <span><strong>${escape(t.title)}</strong><small>${escape(t.mood || artist(i))}</small></span>
        <span class="dur">${t.duration || ''}</span></button>${heart(i)}</li>`;
    }).join('')}</ol>`;
  }
  function markCurrent() {
    for (const b of $$('[data-track]')) {
      const current = +b.dataset.track === state.current;
      b.classList.toggle('is-current', current);
      b.classList.toggle('is-playing', current && !audio.paused);
    }
    const play = $('[data-feature-play]');
    if (play) {
      const on = slides[slide].tracks.includes(state.current) && !audio.paused;
      play.innerHTML = on ? `${ICONS.pause}Пауза` : `${ICONS.play}Слушать`;
    }
    syncLikes();
  }

  /* Библиотека и поиск */
  const libraryNames = { tracks: 'Все треки', queue: 'Очередь', recent: 'Недавние', favorites: 'Избранное' };
  const views = ['music', 'catalog', 'projects', 'contact', ...Object.keys(libraryNames)];
  const search = $('[data-search]');
  const back = $('[data-back]');
  const forward = $('[data-forward]');
  const main = $('.main');
  const historyStack = [];
  let cursor = -1;
  let page = 'music';
  const currentAlbum = () => albums.find(a => page === `album/${a.id}`);
  function renderLibrary() {
    const a = currentAlbum();
    const list = a ? a.tracks : { tracks: allTracks, queue: state.queue, favorites, recent }[page];
    const first = list[0];
    const hint = page === 'favorites' ? 'Нажмите на сердце рядом с треком, чтобы добавить его сюда.' :
      remember.checked ? 'Здесь появятся треки, которые вы слушали.' : 'История прослушивания отключена в настройках.';
    $('[data-library]').innerHTML = `
      <header class="library-head">
        ${a ? `<img src="${cover(tracks[first])}" alt="" />` : ''}
        <div><p class="eyebrow">${escape(a?.eyebrow || 'Моя музыка')}</p>
        <h1>${escape(a?.title || libraryNames[page])}</h1>
        ${a?.about ? `<p class="lead">${escape(a.about)}</p>` : ''}
        ${list.length ? `<div class="actions">
          <button class="btn btn-red" data-start="ordered">${ICONS.play}Слушать</button>
          <button class="btn" data-start="shuffle">${ICONS.shuffle}Вперемешку</button>
          <span>${list.length} ${plural(list.length)}</span></div>` :
          `<p class="lead">${hint}</p><button class="btn" data-go="music">К музыке</button>`}
        </div>
      </header>${trackList(list)}`;
    markCurrent();
  }
  const normalize = s => s.toLowerCase().replaceAll('ё', 'е');
  function results() {
    const query = normalize(search.value.trim());
    const match = (...values) => normalize(values.join(' ')).includes(query);
    const songs = allTracks.filter(i => match(tracks[i].title, tracks[i].mood, artist(i)));
    const releases = albums.filter(a => match(a.title));
    const goods = catalog.filter(c => match(c.title, c.kind, c.ref));
    $('[data-results]').innerHTML =
      (releases.length ? `<h2>Альбомы и синглы</h2><div class="albums">${cards(releases)}</div>` : '') +
      (songs.length ? `<h2>Треки</h2>${trackList(songs)}` : '') +
      (goods.length ? `<h2>Коллекция 13TH</h2><div class="catalog">${productCards(goods)}</div>` : '') ||
      '<h2>Ничего не найдено</h2><p class="lead">Попробуйте часть названия трека, альбома или принта.</p>';
    markCurrent();
  }
  function draw(scroll = 0) {
    const searching = Boolean(search.value.trim());
    const library = currentAlbum() || Object.hasOwn(libraryNames, page);
    const panel = searching ? 'results' : library ? 'library' : page;
    const nav = ['queue', 'tracks'].includes(page) || currentAlbum() ? 'music' : page;
    $$('[data-view]').forEach(b => b.classList.toggle('is-active', !searching && b.dataset.view === nav));
    $$('[data-view-panel]').forEach(p => p.classList.toggle('is-active', p.dataset.viewPanel === panel));
    $('[data-queue-btn]').setAttribute('aria-pressed', String(!searching && page === 'queue'));
    $('[data-clear]').hidden = !search.value;
    $('.search kbd').hidden = !!search.value;
    back.disabled = cursor === 0;
    forward.disabled = cursor === historyStack.length - 1;
    if (searching) results();
    else if (library) renderLibrary();
    main.scrollTop = scroll;
  }
  function navigate(next, delta = 0) {
    if (cursor >= 0) Object.assign(historyStack[cursor], { scroll: main.scrollTop, search: search.value });
    if (delta) {
      if (!historyStack[cursor + delta]) return;
      cursor += delta;
    } else if (cursor < 0 || next !== page || search.value) {
      historyStack.splice(++cursor, Infinity, { page: next, search: '', scroll: 0 });
    } else historyStack[cursor].scroll = 0;
    const entry = historyStack[cursor];
    page = entry.page;
    search.value = entry.search;
    store.set('view', views.includes(page) && page !== 'queue' ? page : 'music');
    draw(entry.scroll);
  }
  back.onclick = () => navigate(null, -1);
  forward.onclick = () => navigate(null, 1);
  search.oninput = () => draw();
  $('[data-clear]').onclick = () => { search.value = ''; draw(); search.focus(); };
  document.addEventListener('keydown', e => {
    if ($('dialog[open]')) return;
    if (e.ctrlKey && e.code === 'KeyK') { e.preventDefault(); search.focus(); search.select(); }
    if (e.key === 'Escape' && (search.value || document.activeElement === search)) {
      e.preventDefault(); search.value = ''; draw(); search.blur();
    }
    if (e.altKey && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault(); navigate(null, e.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.view || d.go) navigate(d.view || d.go);
    if (d.album) navigate(`album/${d.album}`);
    if ('openCurrent' in d) {
      const a = albumOf(state.current);
      navigate(a ? `album/${a.id}` : 'tracks');
      $('.is-active [data-track].is-current')?.scrollIntoView({ block: 'nearest' });
    }
    if ('slide' in d) { slide = +d.slide; renderSlide(); }
    if ('like' in d) {
      const i = +d.like;
      if (!tracks[i]) return;
      favorites = favorites.includes(i) ? favorites.filter(n => n !== i) : [i, ...favorites];
      saveList('favorites', favorites);
      if (page === 'favorites' && !search.value.trim()) renderLibrary();
      syncLikes();
    }
    if ('featurePlay' in d) {
      const list = slides[slide].tracks;
      if (list.includes(state.current)) {
        if (audio.paused && list.length > 1) setQueue(list);
        toggle();
      } else {
        setShuffle(false);
        playFrom(list.length === 1 ? allTracks : list, list[0]);
      }
    }
    if (d.start || 'track' in d) {
      const list = $$('[data-track]', b.closest('.view')).map(el => +el.dataset.track);
      if (d.start) {
        setShuffle(d.start === 'shuffle');
        playFrom(list, list[state.shuffle ? Math.floor(Math.random() * list.length) : 0]);
      } else {
        const i = +d.track;
        if (i !== state.current) playFrom(list, i);
        else { setQueue(list); toggle(); }
      }
    }
    if (d.want) openSheet(catalog.find(c => c.id === d.want), b);
    if (d.open) openLink(catalog.find(c => c.id === d.open).url);
  });
  audio.addEventListener('playing', () => {
    if (!remember.checked) return;
    recent = [state.current, ...recent.filter(i => i !== state.current)].slice(0, 50);
    saveList('recent', recent);
    if (page === 'recent' && !search.value.trim()) renderLibrary();
  });
  settings.addEventListener('close', () => { if (page === 'recent') renderLibrary(); });
  function setQueue(list) { state.queue = list.slice(); store.set('queue', state.queue); }
  function playFrom(queue, i) { setQueue(queue); load(i, true); }
  let request = 0;
  async function load(i, autoplay) {
    const t = tracks[i];
    if (!t) return;
    state.current = i;
    store.set('current', i);
    const id = ++request;
    const src = await audioSrc(t);
    if (id !== request) return;
    audio.src = src;
    ui.time.textContent = '0:00';
    ui.dur.textContent = t.duration || '0:00';
    ui.seek.value = 0;
    fill(ui.seek);
    ui.cover.src = cover(t);
    ui.title.textContent = cleanTitle(i);
    ui.album.textContent = artist(i);
    document.title = `${t.title} — ArtS13Studio`;
    markCurrent();
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: '13 AI the Dark', album: albumOf(i)?.title || '', artwork: [{ src: new URL(cover(t), location.href).href, sizes: '512x512', type: 'image/webp' }] });
    }
    if (autoplay) audio.play().catch(() => {});
  }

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
  audio.addEventListener('loadedmetadata', () => { ui.dur.textContent = fmt(Math.round(audio.duration)); });
  audio.addEventListener('play', syncPlaying);
  audio.addEventListener('pause', syncPlaying);
  audio.addEventListener('ended', () => {
    if (state.repeat === 'one') { audio.currentTime = 0; audio.play(); return; }
    const last = state.queue.indexOf(state.current) === state.queue.length - 1;
    if (last && state.repeat === 'off' && !state.shuffle) { syncPlaying(); return; }
    step(1);
  });
  function syncPlaying() {
    markCurrent();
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
    $('[data-catalog]').innerHTML = productCards(catalog.filter(c => filter === 'all' || c.categories.includes(filter)));
  }
  function productCards(items) {
    return items.map((c) => `
      <article class="item">
        <button type="button" class="item-media" data-open="${c.id}" title="Открыть на сайте"><img src="${c.image}" alt="${c.title}" loading="lazy" /></button>
        <div class="item-copy">
          <span class="kind">${c.kind}</span><strong>${c.title}</strong>
          ${c.badge ? `<span class="badge">${c.badge}</span>` : ''}
          <p>${c.about}</p>
          <div class="item-actions"><button type="button" class="btn btn-red" data-want="${c.id}">Хочу такую</button></div>
        </div>
      </article>`).join('');
  }
  $$('[data-filter]').forEach((b) => b.addEventListener('click', () => {
    filter = b.dataset.filter;
    $$('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    renderCatalog();
  }));

  /* ---------- Заявка ---------- */
  const sheet = $('[data-sheet]');
  const form = $('.sheet-form', sheet);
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
    const ok = await copy(text);
    openLink(LINKS.vk);
    status.textContent = ok ? 'Текст заявки скопирован. Вставьте его в сообщение группе во ВКонтакте (Ctrl+V) и отправьте.' : 'Откройте сообщения группы во ВКонтакте и перечислите выбранное: вещь, цвет, размер и количество.';
  }));

  /* ---------- Версия и обновления ---------- */
  async function checkUpdates() {
    if (!T?.app) { $('[data-version]').textContent = 'Версия для просмотра'; return; }
    const version = await T.app.getVersion();
    $('[data-version]').textContent = `Версия ${version}`;
    if ((await T.app.getIdentifier?.())?.endsWith('.preview')) {
      $('[data-version]').textContent = 'Предпросмотр · ' + version;
      return;
    }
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
  $('[data-albums]').innerHTML = cards(albums);
  $('[data-home-list]').innerHTML = '<div class="section-head"><h2>Все треки</h2></div>' + trackList(allTracks);
  renderSlide();
  renderCatalog();
  load(state.current >= 0 ? state.current : state.queue[0], false);
  syncPlaying();
  const firstView = store.get('view', 'music');
  navigate(views.includes(firstView) ? firstView : 'music');
  checkUpdates();
})();

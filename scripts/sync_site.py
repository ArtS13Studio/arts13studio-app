#!/usr/bin/env python3
"""Переносит музыку, обложки и каталог с сайта ArtS13Studio в приложение.

Запуск из папки приложения (сайт лежит рядом, в ../arts13studio.github.io):
    python scripts/sync_site.py [путь-к-сайту]

Скрипт ничего не меняет на сайте. Он пересобирает src/content/, media/audio/ и src/data.js.
Нужен Pillow: pip install pillow
"""
import html, json, re, shutil, subprocess, sys
from pathlib import Path
from PIL import Image

APP = Path(__file__).resolve().parent.parent
SITE = Path(sys.argv[1]) if len(sys.argv) > 1 else APP.parent / 'arts13studio.github.io'
OUT = APP / 'src' / 'content'
MEDIA = APP / 'media' / 'audio'  # музыка кладётся рядом с программой (bundle.resources), а не внутрь exe
SITE_URL = 'https://arts13studio.github.io'
# Раздел «Новый релиз» в начале приложения — всегда один ключевой трек (имя его MP3).
# Остальные треки, которых на сайте нет ни в одном альбоме, уходят в начало «Синглов».
NEW_RELEASE = 'old-norse-rodnya.mp3'


def text(fragment):
    return html.unescape(re.sub(r'<[^>]+>', '', fragment or '')).strip()


def first(pattern, s, default=''):
    m = re.search(pattern, s, re.S)
    return text(m.group(1)) if m else default


def resize(src, dst, width):
    dst.parent.mkdir(parents=True, exist_ok=True)
    im = Image.open(src).convert('RGB')
    if im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(dst, 'WEBP', quality=80, method=6)


def duration(path):
    """Длительность mp3 через ffprobe; если его нет — пусто, приложение посчитает само."""
    try:
        sec = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(path)],
                                   capture_output=True, text=True, check=True).stdout)
        return f'{int(sec // 60)}:{int(sec % 60):02d}'
    except Exception:
        return ''


def music():
    player = (SITE / 'assets/player.js').read_text(encoding='utf-8')
    tracks = [
        {'title': t, 'cover': c.split('?')[0].replace('music/small/', ''), 'audio': a.split('?')[0].replace('audio/', '')}
        for t, c, a in re.findall(r'\{ title: "([^"]+)", cover: "([^"]+)", src: "([^"]+)" \}', player)
    ]
    page = (SITE / 'music/index.html').read_text(encoding='utf-8')
    for card in re.finditer(r'<article[^>]*data-track-index="(\d+)"[^>]*>(.*?)</article>', page, re.S):
        i, body = int(card.group(1)), card.group(2)
        t = tracks[i]
        t['duration'] = first(r'class="track-duration">([^<]+)<', body)
        t['mood'] = first(r'class="(?:library-track-mood|featured-release-lead)[^"]*">(.*?)</p>', body)
        t['story'] = first(r'class="(?:library-track-story|featured-release-story)[^"]*">(.*?)</p>', body)
        if not t['mood'] and 'Антирелиз' in body:
            t['mood'] = 'Антирелиз'
        t['url'] = f"{SITE_URL}/music/#{card.group(0).split('id=\"')[1].split('\"')[0]}" if 'id="' in card.group(0).split('>')[0] else f'{SITE_URL}/music/'
    albums = []
    for sec in re.finditer(r'<section[^>]*class="album-section"[^>]*id="([^"]+)"[^>]*>(.*?)</section>', page, re.S):
        sid, body = sec.groups()
        idx = sorted({int(x) for x in re.findall(r'data-track-index="(\d+)"', body)})
        if not idx:
            continue
        albums.append({
            'id': sid.replace('album-', ''),
            'title': first(r'<h2[^>]*>(.*?)</h2>', body),
            'eyebrow': first(r'<p class="eyebrow">(.*?)</p>', body),
            'about': first(r'</h2>\s*</div>\s*<p>(.*?)</p>', body) or first(r'<header[^>]*>.*?</div>\s*<p>(.*?)</p>', body),
            'tracks': idx,
        })
    # Треки вне альбомов (новые релизы на первом экране сайта) — отдельным разделом в начале.
    placed = {i for a in albums for i in a['tracks']}
    by_file = {t['audio']: i for i, t in enumerate(tracks)}
    key = by_file.get(NEW_RELEASE)
    for a in albums:                                    # ключевой трек — только в «Новом релизе»
        a['tracks'] = [i for i in a['tracks'] if i != key]
    loose = [i for i in range(len(tracks)) if i not in placed and i != key]
    singles = next((a for a in albums if a['id'] == 'singles'), None)
    if singles and loose:
        singles['tracks'] = loose + singles['tracks']
    if key is not None:
        albums.insert(0, {'id': 'new', 'title': 'Новый релиз', 'eyebrow': '13 AI the Dark · новое',
                          'about': 'Ключевой трек студии прямо сейчас.', 'tracks': [key]})
    # медиа
    if MEDIA.exists():
        shutil.rmtree(MEDIA)
    MEDIA.mkdir(parents=True)
    for t in tracks:
        shutil.copy2(SITE / 'assets/audio' / t['audio'], MEDIA / t['audio'])
        # обложка: берём самый крупный из доступных размеров
        src = next(d / t['cover'] for d in [SITE / 'assets/music/medium', SITE / 'assets/music', SITE / 'assets/music/small'] if (d / t['cover']).exists())
        resize(src, OUT / 'covers' / t['cover'], 512)
        if not t.get('duration'):
            t['duration'] = duration(MEDIA / t['audio'])
    return tracks, albums


def extras(tracks, albums):
    """Альбомы, которых ещё нет на сайте: папки extras/<имя>/ с album.json, MP3 и обложками."""
    root = APP / 'extras'
    for meta in sorted(root.glob('*/album.json')) if root.exists() else []:
        folder = meta.parent
        data = json.loads(meta.read_text(encoding='utf-8'))

        def add(t):
            shutil.copy2(folder / t['audio'], MEDIA / t['audio'])
            resize(folder / t['cover'], OUT / 'covers' / t['cover'], 512)
            tracks.append({'title': t['title'], 'cover': t['cover'], 'audio': t['audio'],
                           'duration': t.get('duration') or duration(folder / t['audio']),
                           'mood': t.get('mood', ''), 'story': t.get('story', ''),
                           'url': t.get('url', f'{SITE_URL}/music/')})
            return len(tracks) - 1

        for a in data.get('albums', []):
            idx = [add(t) for t in a['tracks']]
            album = {k: a.get(k, '') for k in ('id', 'title', 'eyebrow', 'about')} | {'tracks': idx}
            pos = next((i + 1 for i, x in enumerate(albums) if x['id'] == a.get('after')), 0)
            albums.insert(pos, album)
        singles = next((x for x in albums if x['id'] == 'singles'), None)
        for t in data.get('singles', []):
            i = add(t)
            if singles:
                singles['tracks'].insert(0, i)


def catalog():
    page = (SITE / 'clothing/index.html').read_text(encoding='utf-8')
    items = []
    for m in re.finditer(r'<article class="limited-card[^"]*"([^>]*)>(.*?)</article>', page, re.S):
        attrs, body = m.groups()
        a = dict(re.findall(r'([\w-]+)="([^"]*)"', attrs))
        img = re.search(r'<img src="\.\./([^"?]+)', body).group(1)
        name = Path(img).stem + '.webp'
        resize(SITE / img, OUT / 'catalog' / name, 600)
        items.append({
            'id': a.get('id', ''), 'ref': a.get('data-reference', ''),
            'categories': a.get('data-category', '').split(),
            'limited': int(a.get('data-limited', 0) or 0),
            'personal': a.get('data-personal') == 'true',
            'title': first(r'<h2>(.*?)</h2>', body),
            'kind': first(r'<div class="limited-card-copy"><span>(.*?)</span>', body),
            'badge': first(r'class="limited-edition-badge">(.*?)</p>', body),
            'about': first(r'</h2>(?:<p class="limited-edition-badge">.*?</p>)?<p>(.*?)</p>', body),
            'image': f'content/catalog/{name}',
            'url': f"{SITE_URL}/clothing/#{a.get('id', '')}",
        })
    return items


def main():
    if not (SITE / 'assets/player.js').exists():
        sys.exit(f'Не нашёл сайт: {SITE}')
    if OUT.exists():
        shutil.rmtree(OUT)
    tracks, albums = music()
    extras(tracks, albums)
    items = catalog()
    for f in ['CaesarDressingCyrillic.woff2', 'Manrope.woff2']:
        (OUT / 'fonts').mkdir(parents=True, exist_ok=True)
        shutil.copy2(SITE / 'assets/fonts' / f, OUT / 'fonts' / f)
    shutil.copy2(SITE / 'assets/raven-brand-mark.png', OUT / 'raven.png')
    # Заставка при запуске — та же, что на сайте: лес, метель, «ArtS13Studio» и музыка.
    (OUT / 'intro').mkdir(parents=True, exist_ok=True)
    for f in ['atmosphere/northern-entry.webp', 'atmosphere/poka-gorim-intro.mp3', 'snowfall.js', 'northern-entry.css']:
        shutil.copy2(SITE / 'assets' / f, OUT / 'intro' / Path(f).name)
    data = {'tracks': tracks, 'albums': albums, 'catalog': items}
    (APP / 'src/data.js').write_text(
        '// Создано scripts/sync_site.py из сайта ArtS13Studio. Не править вручную.\n'
        f'window.ARTS13 = {json.dumps(data, ensure_ascii=False, indent=1)};\n', encoding='utf-8')
    print(f'Треков: {len(tracks)}, альбомов: {len(albums)}, вещей в каталоге: {len(items)}')


main()

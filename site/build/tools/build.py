#!/usr/bin/env python3
"""Build a static, framework-free copy of the bogemia.ua home page.

Input is the server-rendered HTML of https://bogemia.ua/ (Next.js App Router output).
The Next.js runtime, RSC payload and the Bitrix24 widget are dropped; markup, CSS and
images are kept so the page looks the same. Interactivity lives in app.js (hand-written).

usage:
  python3 -I build.py --html home.html --css a.css --css b.css --assets OPT_DIR \
      --raw RAW_DIR --manifest manifest.json --icons icons.json --flight flight.txt \
      --app-src app.src.js --trackers trackers.js --home-css home.css \
      --swiper swiper-bundle.min.js --copy-source copy-source.js --out OUT_DIR
"""
import argparse, html, json, os, re, shutil, sys, urllib.parse

p = argparse.ArgumentParser()
for a in ('html', 'assets', 'raw', 'manifest', 'icons', 'flight', 'app-src', 'trackers',
          'home-css', 'swiper', 'copy-source', 'out'):
    p.add_argument('--' + a, required=True)
p.add_argument('--css', action='append', required=True)
args = p.parse_args()

OUT = args.out
PREFIX = 'assets/home'
src = open(args.html, encoding='utf-8').read()
manifest = json.load(open(args.manifest, encoding='utf-8'))


def fail(msg):
    sys.exit('BUILD ERROR: ' + msg)


def copy(src_path, rel_out):
    dst = os.path.join(OUT, rel_out)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copyfile(src_path, dst)


# ---------------------------------------------------------------- head (meta) ---
head = src[:src.find('<body')]
title = re.search(r'<title>.*?</title>', head).group(0)
metas = re.findall(r'<meta (?:name|property)="(?:description|og:[^"]+|twitter:[^"]+)"[^>]*/>', head)
canonical = re.search(r'<link rel="canonical"[^>]*/>', head).group(0)
fonts = re.findall(r'/_next/static/media/([0-9a-f]+-s\.p\.woff2)', head)
if len(fonts) != 5:
    fail('expected 5 font preloads, got %d' % len(fonts))

# ---------------------------------------------------------------- body ----------
m = re.search(r'<body([^>]*)>', src)
body_attrs = m.group(1)
body = src[m.end():src.rfind('</body>')]
# drop Next.js runtime + RSC payload; keep JSON-LD
body = re.sub(r'<script(?![^>]*application/ld\+json)[^>]*>.*?</script>', '', body, flags=re.S)
if '__next_f' in body or '_next/static/chunks' in body:
    fail('Next.js runtime left in body')

# ---------------------------------------------------------------- images --------
def original_url(u):
    u = html.unescape(u.strip())
    if u.startswith('/_next/image'):
        q = urllib.parse.parse_qs(urllib.parse.urlparse(u).query)
        u = q['url'][0]
    return u


def raw_rel(u):
    if u.startswith('https://back.bogemia.ua/wp-content/uploads/'):
        return 'wp/' + u[len('https://back.bogemia.ua/wp-content/uploads/'):]
    if u.startswith('/_next/static/media/'):
        return 'media/' + u[len('/_next/static/media/'):]
    if u.startswith('/') and not u.startswith('//'):
        return u[1:]
    fail('unknown image url ' + u)


used_files = set()


def out_path(rel):
    used_files.add(rel)
    return f'{PREFIX}/img/{rel}'


def image_set(u):
    """-> (src, srcset or None) for an original image URL."""
    rel = raw_rel(original_url(u))
    entry = manifest.get(rel)
    if entry is None:
        fail('image not downloaded: ' + rel)
    if 'copy' in entry:
        return out_path(rel), None
    variants = list(entry['variants'])
    # if re-encoding made the full-size file bigger than an original WebP, ship the original
    top = variants[-1]
    if rel.lower().endswith('.webp') and top[2] >= entry['bytes']:
        variants[-1] = [entry['width'], ('ORIG', rel), entry['bytes']]
    parts, chosen = [], None
    for w, vrel, _ in variants:
        path = out_path(vrel[1]) if isinstance(vrel, list) or isinstance(vrel, tuple) else out_path(vrel)
        parts.append(f'{path} {w}w')
        if chosen is None or w <= 1080:
            chosen = path
    return chosen, ', '.join(parts)


ATTR = re.compile(r'([a-zA-Z_:][-a-zA-Z0-9_:.]*)="([^"]*)"')


def rewrite_tag(tag_html, tag):
    attrs = ATTR.findall(tag_html)
    d = {}
    order = []
    for k, v in attrs:
        if k not in d:
            order.append(k)
        d[k] = v
    srcset_key = 'srcSet' if 'srcSet' in d else ('srcset' if 'srcset' in d else None)
    base = d.get('src') or (d[srcset_key].split(',')[0].split(' ')[0] if srcset_key else None)
    if not base:
        return tag_html
    if not (base.startswith('/') or base.startswith('https://back.bogemia.ua')):
        return tag_html
    new_src, new_set = image_set(base)
    if tag == 'img':
        d['src'] = new_src
    if srcset_key:
        del d[srcset_key]
        order.remove(srcset_key)
    if new_set:
        d['srcset'] = new_set
        order.append('srcset')
    elif tag == 'source':
        d['srcset'] = new_src
        order.append('srcset')
    if 'fetchPriority' in d:
        d['fetchpriority'] = d.pop('fetchPriority')
        order[order.index('fetchPriority')] = 'fetchpriority'
    if 'data-nimg' in d:
        del d['data-nimg']
        order.remove('data-nimg')
    out = '<' + tag + ''.join(f' {k}="{d[k]}"' for k in order if k in d) + '/>'
    return out


body = re.sub(r'<img\b[^>]*/?>', lambda mm: rewrite_tag(mm.group(0), 'img'), body)
body = re.sub(r'<source\b[^>]*/?>', lambda mm: rewrite_tag(mm.group(0), 'source'), body)

# any other static references (inline styles, links)
body = body.replace('"/logo_400x400px_transparent.gif"', f'"{out_path("logo_400x400px_transparent.gif")}"')
for mm in set(re.findall(r'/_next/static/media/[^"\'&) ]+', body)):
    body = body.replace(mm, out_path('media/' + mm.split('/')[-1]))
if '/_next/' in body:
    fail('leftover /_next/ reference: ' + body[body.find('/_next/') - 80: body.find('/_next/') + 80])

# ---------------------------------------------------------------- JS hooks ------
def add_attr_nth(s, start, end, pattern, n, attr):
    """Insert attr into the n-th (0-based) match of pattern between start and end."""
    found = list(re.finditer(pattern, s[start:end]))
    if len(found) <= n:
        fail(f'hook pattern {pattern!r} #{n} not found')
    pos = start + found[n].start()
    tag_end = s.find('>', pos)
    if s[tag_end - 1] == '/':
        tag_end -= 1
    return s[:tag_end] + ' ' + attr + s[tag_end:]


def add_attr_all(s, needle, attr, expect):
    count = s.count(needle)
    if count != expect:
        fail(f'expected {expect} x {needle!r}, found {count}')
    return s.replace(needle, needle[:-1] + ' ' + attr + '>')


hdr_end = body.find('</header>')
# header action buttons, in DOM order (see layout chunk, component `y`)
btn = r'<button\b'
hdr_buttons = [mm.start() for mm in re.finditer(btn, body[:hdr_end])]
roles = {}
for idx, pos in enumerate(hdr_buttons):
    cls = re.search(r'class="([^"]*)"', body[pos:body.find('>', pos)]).group(1).split()
    roles[idx] = cls
# identify by class signature instead of fixed index (robust against menu size changes)
def find_btn(pred, label):
    hits = [i for i, c in roles.items() if pred(c)]
    if len(hits) != 1:
        fail(f'header button {label}: {len(hits)} candidates')
    return hits[0]

i_search_d = find_btn(lambda c: 'bg-c-white' in c and 'hidden' in c and 'lg:flex' in c and 'xl:flex' not in c, 'search-desktop')
i_search_m = find_btn(lambda c: 'lg:hidden' in c and 'no-shadow-mobile' in c, 'search-mobile')
i_burger = find_btn(lambda c: 'lg:hidden' in c and 'bg-c-white' in c and 'no-shadow-mobile' not in c, 'burger')
two = [i for i, c in roles.items() if 'no-shadow-mobile' in c and 'lg:hidden' not in c]
if len(two) != 2:
    fail('cart/favourites buttons not found')
i_cart, i_fav = two
hooks = {i_search_d: 'data-js="search-open"', i_search_m: 'data-js="search-open"',
         i_burger: 'data-js="burger"', i_cart: 'data-js="cart"', i_fav: 'data-js="favourites"'}
for idx in sorted(hooks, reverse=True):
    pos = hdr_buttons[idx]
    tag_end = body.find('>', pos)
    body = body[:tag_end] + ' ' + hooks[idx] + body[tag_end:]
hdr_end = body.find('</header>')

body = body.replace('<li class="relative hidden lg:block">',
                    '<li class="relative hidden lg:block" data-js="dropdown" data-menu="catalog">', 1)
body = add_attr_all(body, '<li class="relative">', 'data-js="dropdown"', 3)
body = add_attr_all(body, '<div class="pointer-events-none absolute left-0 top-[100%] z-[2] opacity-0 transition-all duration-200">',
                    'data-js="dropdown-panel"', 4)

# category cards: the original navigates with router.push(); give each card its URL
flight = open(args.flight, encoding='utf-8').read()
i = flight.find('"categories":[{')
cats, _ = json.JSONDecoder().raw_decode(flight[i + len('"categories":'):])
special = {'radiatory-aliuminiievi-ferroli': '/products/aliuminiievyi-radiator-ferroli-proteo-hp-600-na-10-sektsii'}
card_re = r'<div class="group/block relative cursor-pointer'
cards = [mm.start() for mm in re.finditer(card_re, body)]
if len(cards) != len(cats):
    fail(f'{len(cards)} category cards vs {len(cats)} categories')
for pos, cat in reversed(list(zip(cards, cats))):
    href = special.get(cat['slug'], '/' + cat['slug'])
    tag_end = body.find('>', pos)
    body = body[:tag_end] + f' data-js="category-card" data-href="{href}"' + body[tag_end:]

forms = body.count('<form ')
if forms != 1:
    fail('expected one form')
body = body.replace('<form ', '<form data-js="consult-form" novalidate ', 1)
if body.count('<button class="fixed bottom-[15px] left-[20px]') != 1:
    fail('scroll-top button not found')
body = body.replace('<button class="fixed bottom-[15px] left-[20px]',
                    '<button data-js="scroll-top" aria-label="Нагору" class="fixed bottom-[15px] left-[20px]', 1)

# footer "консультація" opens the consultation modal in the original
mm = re.search(r'<button class="flex">', body)
if not mm:
    fail('footer consultation button not found')
body = body[:mm.start()] + '<button class="flex" data-js="consult-modal">' + body[mm.end():]

# ---------------------------------------------------------------- assemble ------
preloads = ''.join(f'<link rel="preload" href="{PREFIX}/fonts/{f}" as="font" type="font/woff2" crossorigin>' for f in fonts)
doc = f'''<!DOCTYPE html>
<html class="scroll-smooth" lang="uk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
{title}
{canonical}
{''.join(metas)}
<link rel="icon" href="/favicon.ico" type="image/x-icon" sizes="32x33">
{preloads}
<link rel="preload" as="image" href="{PREFIX}/img/logo_400x400px_transparent.gif">
<link rel="stylesheet" href="{PREFIX}/css/site.css">
<link rel="stylesheet" href="{PREFIX}/css/home.css">
<script src="{PREFIX}/js/trackers.js" defer></script>
<script src="{PREFIX}/vendor/swiper-bundle.min.js" defer></script>
<script src="{PREFIX}/js/app.js" defer></script>
</head>
<body{body_attrs}>
{body}
</body>
</html>
'''
used_files.add('logo_400x400px_transparent.gif')
os.makedirs(OUT, exist_ok=True)
open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(doc)

# images
for rel in sorted(used_files):
    srcf = os.path.join(args.assets, rel)
    if not os.path.exists(srcf):
        srcf = os.path.join(args.raw, rel)
    if not os.path.exists(srcf):
        fail('missing asset ' + rel)
    copy(srcf, f'{PREFIX}/img/{rel}')
# favicon + og image at their original public paths
copy(os.path.join(args.raw, 'favicon.ico'), 'favicon.ico')
copy(os.path.join(args.raw, 'assets/img/bogemia-opengraph.png'), 'assets/img/bogemia-opengraph.png')

# css: merge + rewrite urls
css = '\n'.join(open(c, encoding='utf-8').read() for c in args.css)
def css_url(mm):
    u = mm.group(1).strip('"\'')
    if u.startswith('data:'):
        return mm.group(0)
    name = u.split('/')[-1]
    if name.endswith('.woff2'):
        copy(os.path.join(args.raw, 'media', name), f'{PREFIX}/fonts/{name}')
        return f'url(../fonts/{name})'
    copy(os.path.join(args.raw, 'media', name), f'{PREFIX}/img/media/{name}')
    return f'url(../img/media/{name})'
css = re.sub(r'url\(([^)]+)\)', css_url, css)
for f in fonts:
    copy(os.path.join(args.raw, 'media', f), f'{PREFIX}/fonts/{f}')
os.makedirs(os.path.join(OUT, PREFIX, 'css'), exist_ok=True)
open(os.path.join(OUT, PREFIX, 'css/site.css'), 'w', encoding='utf-8').write(css)
copy(args.home_css, f'{PREFIX}/css/home.css')

# js
icons = json.load(open(args.icons, encoding='utf-8'))
app = open(args.app_src, encoding='utf-8').read()
if '/*__ICONS__*/' not in app:
    fail('icons placeholder missing in app.src.js')
app = app.replace('/*__ICONS__*/{}', json.dumps(icons, ensure_ascii=False))
os.makedirs(os.path.join(OUT, PREFIX, 'js'), exist_ok=True)
open(os.path.join(OUT, PREFIX, 'js/app.js'), 'w', encoding='utf-8').write(app)
copy(args.trackers, f'{PREFIX}/js/trackers.js')
copy(args.copy_source, f'{PREFIX}/js/copy-source.js')
copy(args.swiper, f'{PREFIX}/vendor/swiper-bundle.min.js')

size = os.path.getsize(os.path.join(OUT, 'index.html'))
print(f'index.html: {size/1024:.0f} KB, images: {len(used_files)}')

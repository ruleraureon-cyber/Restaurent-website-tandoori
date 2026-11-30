#!/usr/bin/env python3
"""Build the static website into _site/.

  python3 tools/build.py            # builds _site/
  SITE_URL=https://example.com python3 tools/build.py

Creates: the home page (src/index.body.html wrapped in a full <head>),
one search-friendly page per menu section, redirects from the old
WordPress addresses, sitemap.xml, robots.txt and 404.html.
Opening hours, payments and prices are NOT baked in here: the site reads
data/settings.json and data/menu.json when it loads, so editing those files
is enough.
"""
import html, json, os, re, shutil
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = os.path.join(ROOT, 'src'), os.path.join(ROOT, '_site')
SITE = os.environ.get('SITE_URL', 'https://indiancottagetandoori.com').rstrip('/')
esc = lambda s: html.escape(str(s), quote=True)
money = lambda n: '£%.2f' % n

SLUGS = {  # menu section -> clean URL, plus the old WordPress address it replaces
    'Starters': ('starters', 'starters'),
    'Tandoori': ('tandoori', 'tandoori-dishes'),
    'Chicken Tikka': ('chicken-tikka', 'chickentikkadishes'),
    'Jalfrazi, Khorai & Chatoki': ('jalfrazi-khorai-chatoki', 'jalfrazi-khorai-chatoki-dishes'),
    'Vegetarian': ('vegetarian', 'vegetarian-dishes'),
    'Mossala & Passanda': ('mossala-passanda', 'mossala-and-passanda-dishes'),
    "Balti & Chef's Selection": ('balti-chefs-selection', 'balti-dishes-chefs-selection'),
    'Curries': ('curries', 'curry-main-dishes'),
    'Dansak & Patia': ('dansak-patia', 'dansak-patia-dishes'),
    'Biriany': ('biriany', 'biriany-dishes'),
    'Cottage Specials & Thali': ('cottage-specials-thali', 'cottage-specials-thali-dishes'),
    'Rice, Nan & Sides': ('rice-nan-sides', 'ricenan-side-dishes'),
}
OLD_TO_HOME = {'welcome': '#restaurant', 'contact': '#visit', 'take-away-deliveries': '#order',
               'special-set-meal': '#setmeal', 'christmas-day-boxing-day': '#season', 'sample-page': ''}
IN_PAGE = lambda name: 'm-' + re.sub(r'^-|-$', '', re.sub(r'[^a-z0-9]+', '-', name.lower()))

def head(title, desc, path, extra=''):
    url = SITE + path
    return f'''<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{url}">
<meta name="theme-color" content="#0e0c0b">
<meta property="og:type" content="restaurant.restaurant">
<meta property="og:site_name" content="Indian Cottage Tandoori">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/img/og.jpg">
<meta property="og:locale" content="en_GB">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{'../' * path.count('/', 1)}img/icon-32.png" sizes="32x32">
<link rel="apple-touch-icon" href="{'../' * path.count('/', 1)}img/icon-180.png">
{extra}</head>
'''

def build():
    shutil.rmtree(OUT, ignore_errors=True)
    shutil.copytree(SRC, OUT, ignore=shutil.ignore_patterns('index.body.html'))
    open(os.path.join(OUT, '.nojekyll'), 'w').close()
    menu = json.load(open(os.path.join(SRC, 'data', 'menu.json'), encoding='utf-8'))
    body = open(os.path.join(SRC, 'index.body.html'), encoding='utf-8').read()
    body = re.sub(r'<title>.*?</title>\s*|<meta name="claude:[^>]*>\s*', '', body)
    desc_m = re.search(r'<meta name="description" content="([^"]*)">\s*', body)
    desc = desc_m.group(1) if desc_m else ''
    body = body.replace(desc_m.group(0), '') if desc_m else body
    title = 'Indian Cottage Tandoori | Indian Restaurant & Takeaway in Shoreham-by-Sea'
    open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(head(title, desc, '/') + '<body>\n' + body + '\n</body>\n</html>\n')

    css = '<link rel="stylesheet" href="{r}css/site.css?v=20261130b"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Manrope:wght@400;500;700&family=UnifrakturMaguntia&display=swap">\n'
    def page(path, title, desc, inner, ld=None):
        r = '../' * path.count('/', 1)
        ldj = f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>\n' if ld else ''
        nav = f'<header class="nav solid"><a class="logo" href="{r}"><span>The</span>Indian Cottage Tandoori</a><nav class="links"><a href="{r}menu/">Menu</a><a href="{r}#setmeal">Set meal</a><a href="{r}#book">Book</a><a href="{r}#visit">Find us</a></nav><a class="basket-btn" href="{r}#menu">Order online</a></header>'
        foot = f'<footer class="band foot"><div class="in fgrid"><div><b class="flogo">Indian Cottage Tandoori</b><p>74–76 High Street, Shoreham-by-Sea, West Sussex BN43 5DB<br><a href="tel:+441273453379">01273 453379</a> · <a href="tel:+441273455288">01273 455288</a></p></div><div><p>Indian restaurant and takeaway in Shoreham-by-Sea. Eat in, collection (10% off orders over £10) or free delivery within 3 miles (minimum £15). Open 7 days, including bank holidays.</p></div></div></footer>'
        d = os.path.join(OUT, path.strip('/'))
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(head(title, desc, path, css.format(r=r) + ldj) + f'<body>{nav}<main class="band sec" style="padding-top:calc(var(--nav) + 48px)"><div class="in">{inner}</div></main>{foot}</body></html>\n')

    pages = ['/', '/menu/']
    all_sections = []
    for c in menu['categories']:
        name = c['name']; slug, _ = SLUGS[name]
        items = [i for i in menu['items'] if i['cat'] == name]
        rows, g = '', None
        for i in items:
            if i['group'] != g:
                if g is not None: rows += '</div>'
                g = i['group']; note = menu['groupNotes'].get(g, '')
                if g: rows += f'<h3 class="mgroup">{esc(g)}<small>{esc(note)}</small></h3>'
                rows += '<div class="dishes">'
            d = i['desc'] if i.get('desc') and i['desc'] != i.get('heat') else ''
            rows += f'<div class="dish"><span class="dn">{esc(i["name"])}{(" <span class=hb>" + esc(i["heat"]) + "</span>") if i.get("heat") else ""}</span><span class="pr">{money(i["price"])}</span><span></span>{f"<span class=dd>{esc(d)}</span>" if d else ""}</div>'
        rows += '</div>'
        lo, hi = min(i['price'] for i in items), max(i['price'] for i in items)
        desc = f'{name} at Indian Cottage Tandoori, Shoreham-by-Sea: {len(items)} dishes from {money(lo)}. Eat in, collect for 10% off or get free local delivery.'
        ld = {'@context': 'https://schema.org', '@type': 'MenuSection', 'name': name, 'hasMenuItem': [{'@type': 'MenuItem', 'name': i['name'], **({'description': i['desc']} if i.get('desc') else {}), 'offers': {'@type': 'Offer', 'price': '%.2f' % i['price'], 'priceCurrency': 'GBP'}} for i in items]}
        inner = f'<p class="fine"><a href="../">Menu</a> / {esc(name)}</p><h1 style="font-size:clamp(2.4rem,6vw,4.2rem)">{esc(name)} in Shoreham-by-Sea</h1><p class="lead">{esc(c.get("note") or "")} {len(items)} dishes, {money(lo)} to {money(hi)}.</p><div class="cta" style="margin:24px 0 8px"><a class="btn p" href="../../#{IN_PAGE(name)}">ORDER {esc(name.upper())}</a><a class="btn s" href="tel:+441273453379">CALL 01273 453379</a></div>{rows}<p class="fine">Please tell us about any allergies when you order.</p>'
        page(f'/menu/{slug}/', f'{name} | Indian Cottage Tandoori, Shoreham-by-Sea', desc, inner, ld)
        pages.append(f'/menu/{slug}/')
        all_sections.append((name, slug, len(items), lo))

    links = ''.join(f'<a class="way" href="{s}/" style="text-decoration:none;color:inherit"><h2 style="font-size:1.8rem">{esc(n)}</h2><p>{k} dishes · from {money(lo)}</p></a>' for n, s, k, lo in all_sections)
    page('/menu/', 'Menu | Indian Cottage Tandoori, Shoreham-by-Sea', f'The full menu of Indian Cottage Tandoori, Shoreham-by-Sea: {len(menu["items"])} dishes across {len(all_sections)} sections, from tandoori and biriany to balti and vegetarian.',
         f'<h1 style="font-size:clamp(2.4rem,6vw,4.2rem)">Our Menu</h1><p class="lead">Indian restaurant and takeaway on Shoreham High Street. Browse by section, then order online or call.</p><div class="ways" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))">{links}</div><div class="cta" style="margin-top:28px"><a class="btn p" href="../#menu">ORDER ONLINE</a><a class="btn s" href="../#setmeal">SPECIAL SET MEAL £18.95</a></div>',
         {'@context': 'https://schema.org', '@type': 'Menu', 'name': 'Indian Cottage Tandoori menu', 'hasMenuSection': [{'@type': 'MenuSection', 'name': n, 'url': f'{SITE}/menu/{s}/'} for n, s, _, _ in all_sections]})

    def redirect(old, target):
        d = os.path.join(OUT, old); os.makedirs(d, exist_ok=True)
        rel = '../' + target.lstrip('/')
        open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(f'<!doctype html><meta charset="utf-8"><title>Moved</title><link rel="canonical" href="{SITE}{target}"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url={rel}"><p>This page has moved: <a href="{rel}">{SITE}{target}</a></p>\n')
    for name, (slug, old) in SLUGS.items():
        redirect(old, f'/menu/{slug}/')
    for old, anchor in OLD_TO_HOME.items():
        redirect(old, '/' + anchor)

    open(os.path.join(OUT, '404.html'), 'w', encoding='utf-8').write(head('Page not found | Indian Cottage Tandoori', 'This page has moved.', '/404.html', css.format(r='/')) + '<body><main class="band" style="min-height:70vh;display:grid;place-items:center;text-align:center"><div><h1 style="font-size:3rem">This page has moved</h1><p class="lead" style="margin:16px auto">Our new website has the full menu, online ordering and table bookings.</p><div class="cta" style="justify-content:center"><a class="btn p" href="/">HOME</a><a class="btn s" href="/menu/">MENU</a></div></div></main></body></html>\n')
    today = date.today().isoformat()
    open(os.path.join(OUT, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{SITE}{p}</loc><lastmod>{today}</lastmod></url>\n' for p in pages) + '</urlset>\n')
    open(os.path.join(OUT, 'robots.txt'), 'w').write(f'User-agent: *\nAllow: /\nSitemap: {SITE}/sitemap.xml\n')
    if os.environ.get('CNAME'):
        open(os.path.join(OUT, 'CNAME'), 'w').write(os.environ['CNAME'].strip() + '\n')
    print(f'built {len(pages)} pages + {len(SLUGS) + len(OLD_TO_HOME)} redirects into _site/')

if __name__ == '__main__':
    build()

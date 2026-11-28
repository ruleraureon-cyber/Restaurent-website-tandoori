#!/usr/bin/env python3
"""Give every dish in src/data/menu.json a photo ("img" field).

Dishes are matched to a dish *type* (madras, korma, naan, ...) by the rules
below, first match wins. If that type has no photo in src/img/dish/, the
FALLBACK chain is followed. Re-run after adding photos or dishes:

    python3 tools/assign_images.py
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MENU = os.path.join(ROOT, 'src', 'data', 'menu.json')
DISH = os.path.join(ROOT, 'src', 'img', 'dish')

SIDES = [  # Rice, Nan & Sides section
    (r'nugget', 'nuggets'), (r'fried chicken', 'nuggets'), (r'chips', 'chips'),
    (r'mossala papadom|papadom', 'papadum'), (r'chutney|pickle|mint sauce', 'chutneys'),
    (r'raitha|dhai|yoghurt', 'raita'), (r'chapati|roothi', 'chapati'), (r'paratha', 'paratha'),
    (r'puree', 'puri'), (r'peshwari', 'peshwari'), (r'garlic', 'garlic-naan'), (r'\bnan\b', 'naan'),
    (r'plain rice', 'basmati'), (r'rice', 'pilau'),
    (r'aloo gobi|cauliflower', 'aloo-gobi'), (r'bombay aloo', 'bombay-aloo'), (r'bhindi', 'bhindi'),
    (r'brinjol', 'brinjal'), (r'mushroom', 'mushroom'), (r'sag ponir', 'saag-paneer'), (r'\bsag\b', 'saag'),
    (r'ponir', 'matar-paneer'), (r'channa', 'chana'), (r'keema', 'keema'), (r'dhall|\bdall\b', 'dal'),
    (r'onion bhajee', 'onion-bhaji'), (r'vegetable', 'mixed-veg'),
]
STARTERS = [
    (r'prawn cocktail', 'prawn-cocktail'), (r'butterfly', 'butterfly-prawn'), (r'cham chom', 'tandoori-prawn'),
    (r'puree', 'puri'), (r'soup', 'soup'), (r'samosa', 'samosa'), (r'pakora', 'pakora'), (r'\bchat\b', 'chaat'),
    (r'onion bhajee', 'onion-bhaji'), (r'shami', 'shami-kebab'), (r'sheek|mixed kebab', 'kebab-fire'),
    (r'poneer', 'paneer-tikka'), (r'shashlik', 'shashlik'), (r'fish', 'fish-tikka'), (r'king prawn', 'tandoori-prawn'),
    (r'lamb tikka', 'lamb-tikka'), (r'tandoori', 'tandoori-chicken'), (r'tikka', 'chicken-tikka'),
]
TANDOORI = [
    (r'mixed grill', 'mixed-grill'), (r'shashlik', 'shashlik'), (r'fish', 'fish-tikka'), (r'king prawn', 'tandoori-prawn'),
    (r'lamb tikka', 'lamb-tikka'), (r'tandoori chicken', 'tandoori-chicken'), (r'.', 'chicken-tikka'),
]
MAINS = [
    (r'thali', 'thali'), (r'biriany', 'chicken-biryani'),
    (r'butter chicken', 'butter-chicken'), (r'mossala|masala', 'tikka-masala'),
    (r'kurma|passanda|badami|delight|moushmi', 'korma'), (r'kashmir|malaya', 'korma'),
    (r'naga', 'naga'), (r'phall|vindaloo', 'vindaloo'), (r'madras', 'madras'), (r'bhuna', 'bhuna'),
    (r'dupiaza', 'dopiaza'), (r'rogan', 'rogan'), (r'dansak|patia', 'dhansak'), (r'garlic chilli', 'chilli-chicken'),
    (r'jalfrazi', 'jalfrezi'), (r'khorai|chatoki', 'karahi'), (r'\bsag\b|almashriqi', 'saag'), (r'bombay', 'bombay-aloo'),
    (r'muglai', 'mughlai'), (r'ceylon', 'coconut-curry'), (r'methi', 'methi'), (r'channa', 'chana'), (r'balti', 'balti'),
    (r'king prawn|prawn', 'prawn-curry'), (r'lamb|special', 'lamb-curry'), (r'vegetable', 'mixed-veg'), (r'.', 'chicken-curry'),
]
FALLBACK = {
    'naga': 'vindaloo', 'vindaloo': 'madras', 'madras': 'chicken-curry', 'bhuna': 'lamb-curry', 'dopiaza': 'bhuna',
    'rogan': 'lamb-curry', 'dhansak': 'dal', 'karahi': 'jalfrezi', 'balti': 'karahi', 'mughlai': 'korma',
    'coconut-curry': 'korma', 'methi': 'chicken-curry', 'chana': 'mixed-veg', 'mixed-veg': 'dal', 'chicken-curry': 'lamb-curry',
    'butter-chicken': 'tikka-masala', 'korma': 'tikka-masala', 'chilli-chicken': 'jalfrezi', 'egg-curry': 'chicken-curry',
    'fish-tikka': 'chicken-tikka', 'tandoori-prawn': 'prawn-curry', 'shashlik': 'chicken-tikka', 'mixed-grill': 'tandoori-chicken',
    'lamb-tikka': 'kebab-fire', 'shami-kebab': 'kebab-fire', 'pakora': 'onion-bhaji', 'samosa': 'onion-bhaji', 'chaat': 'samosa',
    'prawn-cocktail': 'prawn-curry', 'butterfly-prawn': 'pakora', 'puri': 'paratha', 'soup': 'dal', 'paneer-tikka': 'chicken-tikka',
    'chicken-biryani': 'biryani', 'thali': 'chutneys', 'pilau': 'biryani', 'basmati': 'pilau', 'peshwari': 'naan',
    'garlic-naan': 'naan', 'chapati': 'paratha', 'paratha': 'naan', 'raita': 'chutneys', 'papadum': 'chutneys',
    'aloo-gobi': 'mixed-veg', 'bombay-aloo': 'aloo-gobi', 'bhindi': 'mixed-veg', 'brinjal': 'mixed-veg', 'mushroom': 'mixed-veg',
    'saag-paneer': 'saag', 'matar-paneer': 'saag-paneer', 'keema': 'lamb-curry', 'chips': 'nuggets', 'nuggets': 'chips',
    'saag': 'lamb-curry', 'jalfrezi': 'lamb-curry',
}

def kind(i):
    t = (i['name'] + ' ' + i.get('desc', '')).lower()
    rules = SIDES if i['cat'] == 'Rice, Nan & Sides' else STARTERS if i['cat'] == 'Starters' else TANDOORI if i['cat'] == 'Tandoori' else MAINS
    for pat, k in rules:
        if re.search(pat, t):
            return k
    return 'chicken-curry'

def main():
    have = {f[:-9] for f in os.listdir(DISH) if f.endswith('-1200.jpg')} if os.path.isdir(DISH) else set()
    menu = json.load(open(MENU, encoding='utf-8'))
    used, missing = {}, set()
    for i in menu['items']:
        k, seen = kind(i), []
        while 'own-' + k not in have and k not in have and k in FALLBACK and k not in seen:
            seen.append(k); missing.add(k); k = FALLBACK[k]
        i['kind'] = seen[0] if seen else k
        i['own'] = 'own-' + k in have  # the restaurant's own photo beats a stock one
        i['img'] = 'own-' + k if i['own'] else k if k in have else ''
        used[k] = used.get(k, 0) + 1
    json.dump(menu, open(MENU, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    no = [i['name'] for i in menu['items'] if not i['img']]
    print(f'{len(menu["items"])} dishes ({sum(i["own"] for i in menu["items"])} with the restaurant\'s own photo), {len(used)} photos used; types without their own photo: {sorted(missing - have)}; dishes with no photo: {len(no)}')

if __name__ == '__main__':
    main()

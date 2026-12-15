"""OVERHUMAN — builds the two data files behind Location (docs/redesign/location.md).

  public/data/cities.json      the towns of 1 000 people or more, from GeoNames (geonames.org),
                               CC BY 4.0: the dump's cities1000.txt, unchanged, from
                               https://download.geonames.org/export/dump/cities1000.zip.
                               Coordinates to 0.01 degree. (Until 15 Dec it was cities15000 via the
                               geonamescache package, and a town like Voss, 6 000 people, was not in it.)
  public/js/data/tz-country.js which country a phone's time zone is in, from the IANA tz
                               database's zone.tab (public domain) and the old names in
                               tzdata.zi that link to a zone in it (Europe/Kiev -> UA).

  python3 -I docs/redesign/location-data.py <cities1000.txt> <zone.tab> <tzdata.zi> <repo root>

Ukrainian names: GeoNames' alternate names in the dump carry no language, so a Cyrillic one
is never taken on trust (it may be Russian or Belarusian). Inside Ukraine the English name is the
national transliteration of the Ukrainian one, so the Cyrillic name that transliterates back to it
exactly is taken; outside Ukraine only the hand-written names in HAND below. Everything else is
shown under its English name in both languages.
"""
import json, sys, re, os
src, ztab, tzzi, root = sys.argv[1:5]
# cities1000.txt: one place per line, tab-separated (readme.txt of the dump): 0 geonameid, 1 name,
# 2 asciiname, 3 alternatenames (comma-separated), 4 latitude, 5 longitude, 8 country code, 14 population
d = []
for line in open(src, encoding='utf-8'):
    f = line.rstrip('\n').split('\t')
    if len(f) < 15: continue
    d.append({'geonameid': f[0], 'name': f[1], 'alternatenames': [a for a in f[3].split(',') if a],
              'latitude': f[4], 'longitude': f[5], 'countrycode': f[8], 'population': int(f[14] or 0)})
CYR = re.compile(r'^[Ѐ-ӿ’\'\- ]+$')

import unicodedata
UKONLY = set('їєґЇЄҐ')
BAD = set('ыэёъўЫЭЁЪЎјљњћђџЈЉЊЋЂЏ')
# Ukrainian national transliteration (Cabinet of Ministers resolution 55, 2010); г may stand for h or g in a foreign name
MID = {'а':'a','б':'b','в':'v','г':'(?:h|g|gh)','ґ':'g','д':'d','е':'e','є':'(?:ie|ye)','ж':'zh','з':'z','и':'y','і':'i','ї':'(?:i|yi)','й':'(?:i|y)',
       'к':'k','л':'l','м':'m','н':'n','о':'o','п':'p','р':'r','с':'s','т':'t','у':'u','ф':'f','х':'(?:kh|h)','ц':'ts','ч':'ch',
       'ш':'sh','щ':'shch','ь':'','ю':'(?:iu|yu)','я':'(?:ia|ya)','\'':'','’':''}
FIRST = {'є':'ye','ї':'yi','й':'y','ю':'yu','я':'ya'}
def pattern(word):
    out=[]; start=True
    for ch in word.lower():
        if ch in ' -':
            start=True; continue
        if ch not in MID: return None
        out.append(FIRST.get(ch, MID[ch]) if start else MID[ch]); start=False
    return re.compile('^'+''.join(out)+'$')
def latin(s):
    s=unicodedata.normalize('NFD', s)
    return re.sub(r'[^a-z]', '', ''.join(c for c in s if not unicodedata.combining(c)).lower())
VOW = set('аеєиіїоуюяАЕЄИІЇОУЮЯ\'’ -')
def ortho_ok(a):
    # ї is written only at the start of a word, after a vowel or after an apostrophe
    a = a.lower()
    # and a soft sign never follows ч, ш, щ or ж (Russian Керчь, Ukrainian Керч)
    return all(ch != 'ї' or i == 0 or a[i-1] in VOW for i, ch in enumerate(a)) and not re.search('[чшщж]ь', a)
# Ukrainian names of cities outside Ukraine, written by hand (GeoNames id: name). Inside Ukraine the
# English name is the national transliteration of the Ukrainian one, so it is matched back instead.
HAND = {3143244:'Осло',3161732:'Берген',3133880:'Тронгейм',3137115:'Ставангер',3141310:'Ру',
        2673730:'Стокгольм',2711537:'Гетеборг',2618425:'Копенгаген',658225:'Гельсінкі',
        756135:'Варшава',3094802:'Краків',3081368:'Вроцлав',3099434:'Гданськ',
        2950159:'Берлін',2867714:'Мюнхен',2911298:'Гамбург',2643743:'Лондон',2988507:'Париж',
        2761369:'Відень',3067696:'Прага',3169070:'Рим',3173435:'Мілан',3117735:'Мадрид',3128760:'Барселона',
        2759794:'Амстердам',2800866:'Брюссель',2657896:'Цюрих',2660646:'Женева',2267057:'Лісабон',
        264371:'Афіни',3054643:'Будапешт',683506:'Бухарест',618426:'Кишинів',593116:'Вільнюс',456172:'Рига',
        588409:'Таллінн',745044:'Стамбул',2964574:'Дублін',5128581:'Нью-Йорк',6167865:'Торонто'}
def uk_name(alts, name, cc, gid):
    if gid in HAND: return HAND[gid]
    if cc != 'UA': return ''
    target = latin(name)
    hits = []
    for a in set(alts):
        if not CYR.match(a) or set(a) & BAD or not ortho_ok(a): continue
        p = pattern(a)
        if p and p.match(target): hits.append(a)
    hits = sorted(set(hits))
    if len(hits) > 1:
        # two spellings that read the same: the Ukrainian one has і/ї/є/ґ, or the soft sign Russian drops (-ськ, Умань)
        score = lambda a: (len(set(a.lower()) & set('іїєґ')) > 0, a.count('ь'))
        best = max(score(a) for a in hits)
        hits = [a for a in hits if score(a) == best]
    return hits[0] if len(set(hits)) == 1 else ''
rows = []
for v in d:
    if not v.get('name') or not v.get('countrycode'):
        continue
    rows.append([int(v['geonameid']), v['name'], round(float(v['latitude']), 2), round(float(v['longitude']), 2),
                 v['countrycode'], uk_name(v.get('alternatenames') or [], v['name'], v['countrycode'], int(v['geonameid'])), int(round((v.get('population') or 0) / 1000))])
rows.sort(key=lambda r: (-r[6], r[0]))
# The file is lean, 172 000 towns: rows are grouped by country (the code is said once), sorted by id
# inside it with each id written as the step from the one before, and the coordinates are whole
# hundredths of a degree. locRows() in public/js/domain/geo.js turns it back into
# [id, name, lat, lon, cc, uk, popK], biggest first. Raw 5.8 MB, 2.1 MB gzipped (JSON as before: 7.9 / 2.9).
by = {}
for r in sorted(rows, key=lambda r: (r[4], r[0])):
    prev = by.setdefault(r[4], [0, []])
    prev[1].append([r[0] - prev[0], r[1], int(round(r[2] * 100)), int(round(r[3] * 100)), r[5], r[6]])
    prev[0] = r[0]
meta = {'source': 'GeoNames cities1000 (geonames.org), https://download.geonames.org/export/dump/cities1000.zip',
        'licence': 'CC BY 4.0, https://creativecommons.org/licenses/by/4.0/',
        'fields': ['idStep', 'name', 'lat100', 'lon100', 'uk', 'popK'], 'grouped': 'cc'}
json.dump({'meta': meta, 'cc': {cc: by[cc][1] for cc in sorted(by)}},
          open(os.path.join(root, 'public', 'data', 'cities.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, separators=(',', ':'))

zones = {}
for line in open(ztab, encoding='utf-8'):
    if line.startswith('#') or not line.strip(): continue
    cc, _, tz = line.split('\t')[:3]
    zones[tz.strip()] = cc
for line in open(tzzi, encoding='utf-8'):
    if line.startswith('L '):
        _, target, alias = line.split()
        if alias not in zones and target in zones: zones[alias] = zones[target]
body = ',\n'.join("'%s':'%s'" % (k, zones[k]) for k in sorted(zones))
open(os.path.join(root, 'public', 'js', 'data', 'tz-country.js'), 'w', encoding='utf-8').write(
    "/* OVERHUMAN — which country a phone's time zone is in (Location, docs/redesign/location.md).\n"
    "   The IANA tz database's zone.tab (public domain), one country per zone, plus the old names that\n"
    "   link to a zone in it (Europe/Kiev -> UA). Written by docs/redesign/location-data.py; not edited by hand. */\n"
    "const LOC_TZ={\n" + body + "};\n")

print(len(rows), sum(1 for r in rows if r[5]), len(zones))

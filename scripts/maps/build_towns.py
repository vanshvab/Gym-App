#!/usr/bin/env python3
"""My map for the towns of one country, shipped inside the app (public/data/explore/), so nothing is stored or paid for
outside it (Ivan, 28 Dec: «по країнах на телефоні, щоб ми нічого не платили»).

    python3 scripts/maps/build_towns.py --work /tmp/maps --out public/data

For each town: Overture's streets in the box of its municipality (overture_extract.py), then build_explore.py, then one
index.json naming them. Needs: pip install pyarrow shapely. The districts of the whole country are read once.
"""
import argparse, json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
# Norway's largest towns by population (SSB, 2025), with the name a Ukrainian reader knows.
NO = [('oslo', 'Oslo', 'Осло'), ('bergen', 'Bergen', 'Берген'), ('trondheim', 'Trondheim', 'Тронгейм'), ('stavanger', 'Stavanger', 'Ставангер'),
      ('drammen', 'Drammen', 'Драммен'), ('fredrikstad', 'Fredrikstad', 'Фредрікстад'), ('kristiansand', 'Kristiansand', 'Крістіансанн'),
      ('sandnes', 'Sandnes', 'Саннес'), ('tromso', 'Tromsø', 'Тромсе'), ('sarpsborg', 'Sarpsborg', 'Сарпсборг'), ('skien', 'Skien', 'Шієн'),
      ('alesund', 'Ålesund', 'Олесунн'), ('bodo', 'Bodø', 'Буде'), ('tonsberg', 'Tønsberg', 'Тенсберг'), ('haugesund', 'Haugesund', 'Гаугесунн'),
      ('moss', 'Moss', 'Мосс'), ('lillehammer', 'Lillehammer', 'Ліллегаммер'), ('hamar', 'Hamar', 'Гамар')]


def run(*a): subprocess.run([sys.executable, '-I'] + list(a), check=True)


def box(areas, name):
    import pyarrow.parquet as pq, shapely
    g = max((shapely.from_wkb(r['geometry']) for r in pq.read_table(areas).to_pylist()
             if r['subtype'] == 'county' and r['names']['primary'] == name and (r['region'] or '').startswith('NO') and r['is_land']), key=lambda g: g.area)
    return ','.join('%.3f' % v for v in g.bounds)


a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
a.add_argument('--work', required=True); a.add_argument('--out', required=True); a.add_argument('--only', default='')
o = a.parse_args()
areas = os.path.join(o.work, 'no', 'division_area.parquet')
if not os.path.exists(areas): run(os.path.join(HERE, 'overture_extract.py'), '--bbox', '4.5,57.9,31.2,71.2', '--out', os.path.join(o.work, 'no'), '--types', 'division_area', '--cache', os.path.join(o.work, 'cache'))
done = []
for id, n, uk in NO:
    if o.only and id not in o.only.split(','): continue
    d = os.path.join(o.work, id); seg = os.path.join(d, 'segment.parquet')
    if not os.path.exists(seg): run(os.path.join(HERE, 'overture_extract.py'), '--bbox', box(areas, n), '--out', d, '--types', 'segment', '--cache', os.path.join(o.work, 'cache'))
    run(os.path.join(HERE, 'build_explore.py'), '--id', id, '--name', n, '--kind', 'city', '--segments', seg, '--areas', areas, '--muni', n, '--out', o.out)
    b = json.load(open(os.path.join(o.out, 'explore', id + '.json')))['box']
    done.append({'id': id, 'n': n, 'uk': uk, 'box': b})      # so the phone knows which towns a track touches before it reads one
ix = os.path.join(o.out, 'explore', 'index.json')
old = json.load(open(ix)) if os.path.exists(ix) else {'v': 1, 'explore': []}
have = {x['id'] for x in done}; keep = [x for x in old['explore'] if x['id'] not in have]
order = [x[0] for x in NO]; allx = sorted(keep + done, key=lambda x: order.index(x['id']) if x['id'] in order else 99)
json.dump({'v': 1, 'explore': allx}, open(ix, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(allx), 'places in', ix)

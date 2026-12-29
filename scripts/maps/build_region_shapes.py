#!/usr/bin/env python3
"""The regions a person downloads whole (Ivan, 29 Dec: «областями завантажувати»): a fylke in Norway, an oblast in Ukraine,
picked by a tap on a map of the country. Writes, per region, its simplified outline for that map and the squares of the
route graph and the addresses it covers, with their bytes once (a square on a border is listed under both regions).

The list of regions is the country's own ISO 3166-2 codes (for Ukraine its 27 units: 24 oblasts, Crimea UA-43, Kyiv UA-30,
Sevastopol UA-40), matched to Overture's division areas by their `region` code, so no unit is filed under another country.
A code in HELD is listed with no squares and "held": true: shown, not offered for download.

  python3 scripts/maps/build_region_shapes.py --cc UA --divisions DIR/division_area.parquet --route OUT/route \
      [--addr ADDR_DIR] [--held UA-43,UA-40] --out regions-UA.json
Needs: pip install pyarrow shapely.
"""
import argparse, gzip, json, math, os
import pyarrow.parquet as pq, shapely

SQ_LAT, SQ_LON = 0.25, 0.5
OUTLINE = 0.02   # degrees an outline may move when simplified for the tap map, about 2 km: enough to tap, small to load

def gz(p): return len(gzip.compress(open(p, 'rb').read(), 6)) if os.path.exists(p) else 0
def keys(g):
    w, s, e, n = g.bounds
    for la in range(math.floor(s / SQ_LAT), math.floor(n / SQ_LAT) + 1):
        for lo in range(math.floor(w / SQ_LON), math.floor(e / SQ_LON) + 1):
            box = shapely.box(lo * SQ_LON, la * SQ_LAT, (lo + 1) * SQ_LON, (la + 1) * SQ_LAT)
            if g.intersects(box): yield '%.2f_%.2f' % (la * SQ_LAT, lo * SQ_LON)
def ring(g):
    g = shapely.simplify(g, OUTLINE, preserve_topology=True)
    ps = list(g.geoms) if g.geom_type == 'MultiPolygon' else [g]
    ps = [p for p in ps if p.area > OUTLINE * OUTLINE * 4] or ps[:1]   # islands smaller than a tap are left off the outline
    return [[[round(x, 3), round(y, 3)] for x, y in p.exterior.coords] for p in ps]

def main():
    a = argparse.ArgumentParser(); [a.add_argument(x) for x in ('--cc', '--divisions', '--route', '--out')]
    a.add_argument('--addr'); a.add_argument('--held', default='')
    o = a.parse_args(); held = set(filter(None, o.held.split(',')))
    t = pq.read_table(o.divisions, columns=['subtype', 'region', 'names', 'is_land', 'geometry']).to_pydict()
    regions, sq = [], {}
    for st, rg, nm, land, geom in zip(t['subtype'], t['region'], t['names'], t['is_land'], t['geometry']):
        if st != 'region' or not rg or not rg.startswith(o.cc + '-') or land is False: continue
        g = shapely.from_wkb(geom); cm = (nm or {}).get('common') or []; cm = dict(cm) if isinstance(cm, list) else cm
        name = {'local': nm['primary'], 'en': cm.get('en') or nm['primary'], 'uk': cm.get('uk') or nm['primary'], 'no': cm.get('no') or cm.get('nb') or nm['primary']}
        ks = [] if rg in held else sorted(k for k in keys(g) if os.path.exists(os.path.join(o.route, k + '.json')))
        for k in ks:
            if k not in sq:
                e = {'route': gz(os.path.join(o.route, k + '.json'))}
                if o.addr and gz(os.path.join(o.addr, k + '.json')): e['addr'] = gz(os.path.join(o.addr, k + '.json'))
                sq[k] = e
        r = {'id': rg, 'name': name, 'outline': ring(g), 'squares': ks, 'bytes': sum(sum(sq[k].values()) for k in ks)}
        if rg in held: r['held'] = True
        regions.append(r)
    regions.sort(key=lambda r: r['id'])
    json.dump({'v': 1, 'cc': o.cc, 'grid': [SQ_LAT, SQ_LON], 'regions': regions, 'squares': sq}, open(o.out, 'w'), ensure_ascii=False, separators=(',', ':'))
    for r in regions: print(r['id'], r['name']['en'], len(r['squares']), round(r['bytes'] / 1e6, 1), 'MB', 'held' if r.get('held') else '')
    print(len(regions), 'regions', len(sq), 'squares', round(sum(sum(e.values()) for e in sq.values()) / 1e6, 1), 'MB')

if __name__ == '__main__': main()

#!/usr/bin/env python3
"""The whole world, small: the sea and the big towns, for the map before anybody zooms into an area of ours.

    npm pack world-atlas@2 && tar xzf world-atlas-2*.tgz
    python3 scripts/maps/build_world.py --land package/land-10m.json --cities public/data/cities.json --out world.pmtiles

Land: Natural Earth 1:10m (public domain), as redistributed by world-atlas (ISC). Towns: GeoNames (CC BY 4.0), the file the
app already has. No borders are drawn: which line is a border is not ours to say, and a route does not need one.
Zoom 0–6. Needs what build_map.py needs.
"""
import argparse, json, os, sys
import numpy as np, shapely
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_map as M


def land(path):
    t = json.load(open(path)); (sx, sy), (tx, ty) = t['transform']['scale'], t['transform']['translate']
    arcs = [np.cumsum(np.array(a), axis=0) * [sx, sy] + [tx, ty] for a in t['arcs']]
    ring = lambda ids: np.vstack([(arcs[i] if i >= 0 else arcs[~i][::-1])[0 if k == 0 else 1:] for k, i in enumerate(ids)])
    out = []
    for g in t['objects']['land']['geometries']:
        for p in (g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']]):
            q = shapely.Polygon(ring(p[0]), [ring(h) for h in p[1:]]); out.append(q if q.is_valid else shapely.make_valid(q))
    return shapely.union_all(out)


def main(o):
    sea = shapely.box(-180, -85, 180, 85).difference(land(o.land)); fs = []
    for x in range(-180, 180, 5):                                      # in squares: a tile then clips a small shape, not the ocean
        for y in range(-85, 85, 5):
            g = shapely.clip_by_rect(sea, x, y, x + 5, y + 5)
            if not g.is_empty: fs.append(('sea', 0, 6, g, {}))
    for cc, rows in json.load(open(o.cities))['cc'].items():
        for r in rows:
            k = r[5]
            if k >= 100: fs.append(('town', 3 if k >= 1000 else 4 if k >= 300 else 5, 6, shapely.Point(r[3] / 100, r[2] / 100), {'n': r[1], 'r': -k}))
    M.ZMIN, M.ZMAX = 0, 6
    M.write_tiles(fs, [-180, -85, 179.99, 85], o.out, 'Natural Earth · GeoNames CC BY 4.0')
    print(o.out, round(os.path.getsize(o.out) / 1e6, 2), 'MB')


if __name__ == '__main__':
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for k in ('land', 'cities', 'out'): a.add_argument('--' + k, required=True)
    main(a.parse_args())

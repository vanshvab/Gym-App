#!/usr/bin/env python3
"""One area's base map as our own files: vector tiles, and heights for the shading.

    python3 scripts/maps/overture_extract.py --bbox W,S,E,N --out DIR
    python3 scripts/maps/build_map.py --in DIR --bbox W,S,E,N --out oslo --dem CACHE

Writes <out>.pmtiles (land cover, water, roads, paths, contour lines, names; zoom 6–14) and
<out>-dem.pmtiles (heights, zoom 6–12). One file each on R2, read by the phone in parts.
No tippecanoe: the encoder is below, so any machine with Python can run it.
Needs: pip install numpy pillow shapely pyarrow contourpy pmtiles.
Sources and credits: LICENSES.md, "Maps". The result is made from OpenStreetMap: ODbL.
"""
import argparse, gzip, io, json, math, os, re, struct, sys
from multiprocessing import Pool
import numpy as np, shapely, pyarrow.parquet as pq
from PIL import Image
from pmtiles.writer import Writer
from pmtiles.tile import zxy_to_tileid, TileType, Compression
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dem import Dem, world

ZMIN, ZMAX, DEMMAX, EXT, BUF = 6, 14, 12, 4096, 80
CREDIT = '© OpenStreetMap contributors, Overture Maps Foundation · © ESA WorldCover · © Kartverket'

# ---------- the vector tile format (Mapbox Vector Tile 2.1), by hand ----------
def vi(n):
    out = bytearray()
    while n > 127: out.append(n & 127 | 128); n >>= 7
    out.append(n); return bytes(out)
def ld(f, b): return vi(f << 3 | 2) + vi(len(b)) + b
def zz(n): return n << 1 if n >= 0 else (-n << 1) - 1

def path(xy, cur, close):
    """one line or ring as commands; None when it falls into a point"""
    q = np.rint(xy).astype(np.int64)
    if close: q = q[:-1]
    keep = np.ones(len(q), bool); keep[1:] = (np.diff(q, axis=0) != 0).any(1); q = q[keep]
    if len(q) < (3 if close else 2): return None
    d = np.diff(np.vstack([[cur], q]), axis=0); d = ((d << 1) ^ (d >> 63)).ravel().tolist()
    out = [9, d[0], d[1], (len(q) - 1) << 3 | 2] + d[2:]
    if close: out.append(15)
    return out, tuple(q[-1])

def geom(g):
    t = shapely.get_type_id(g); cur, cmd = (0, 0), []
    if t in (0, 4):
        for p in shapely.get_parts(g):
            x, y = round(p.x), round(p.y); cmd += [9, zz(x - cur[0]), zz(y - cur[1])]; cur = (x, y)
        return 1, cmd
    if t in (1, 5):
        for l in shapely.get_parts(g):
            r = path(shapely.get_coordinates(l), cur, False)
            if r: cmd += r[0]; cur = r[1]
        return 2, cmd
    for p in shapely.get_parts(g):
        if shapely.get_type_id(p) != 3: continue
        for i, ring in enumerate([p.exterior] + list(p.interiors)):
            c = shapely.get_coordinates(ring)
            if shapely.is_ccw(ring) != (i == 0): c = c[::-1]      # y grows downwards in a tile
            r = path(c, cur, True)
            if r: cmd += r[0]; cur = r[1]
            elif i == 0: break
    return 3, cmd

def layer(name, feats):
    keys, vals, body = {}, {}, b''
    for g, props in feats:
        kind, cmd = geom(g)
        if not cmd: continue
        tags = []
        for k, v in props.items():
            if v is None or v == '': continue
            tags += [keys.setdefault(k, len(keys)), vals.setdefault((type(v), v), len(vals))]
        body += ld(2, ld(2, b''.join(map(vi, tags))) + vi(3 << 3) + vi(kind) + ld(4, b''.join(map(vi, cmd))))
    if not body: return b''
    enc = lambda v: ld(1, v.encode()) if isinstance(v, str) else vi(6 << 3) + vi(zz(int(v)))
    return ld(3, vi(15 << 3) + vi(2) + ld(1, name.encode()) + body + b''.join(ld(3, k.encode()) for k in keys) +
              b''.join(ld(4, enc(v)) for _, v in vals) + vi(5 << 3) + vi(EXT))

# ---------- what goes on the map ----------
ROAD = {'motorway': ('big', 6), 'trunk': ('big', 6), 'primary': ('big', 7), 'secondary': ('mid', 9), 'tertiary': ('mid', 10),
        'residential': ('small', 12), 'unclassified': ('small', 11), 'living_street': ('small', 13), 'pedestrian': ('small', 13), 'service': ('small', 13),
        'cycleway': ('cycle', 12), 'track': ('track', 11), 'path': ('path', 11), 'footway': ('foot', 13), 'bridleway': ('path', 12), 'steps': ('foot', 14)}
HUT = re.compile(r'hytt|h[uü]tte|\bhut\b|refug|rifug|fjellst|turist|[a-zæøå](bu|heim|stulen|bøen)$', re.I)
PEAKS = {'peak', 'hill', 'volcano', 'cliff', 'saddle', 'ridge'}

def nm(r): return ((r.get('names') or {}).get('primary') or '')

def rows(src, t, cols=None):
    p = os.path.join(src, t + '.parquet')
    if not os.path.exists(p): return []
    a = pq.read_table(p).to_pylist()
    g = shapely.from_wkb([r['geometry'] for r in a])
    for r, q in zip(a, g): r['g'] = q
    return a

def features(src):
    """[(layer, first zoom, last zoom, geometry, facts)]"""
    out = []
    for r in rows(src, 'land_cover'):
        c = r['cartography'] or {}
        out.append(('cover', c.get('min_zoom') or 0, c.get('max_zoom') or 15, r['g'], {'c': r['subtype']}))
    for r in rows(src, 'land'):
        k, n, t = r['class'], nm(r), shapely.get_type_id(r['g'])
        if k == 'glacier' and t in (3, 6):
            out.append(('ice', 6, 14, r['g'], {}))
            if n: out.append(('name', 11, 14, shapely.point_on_surface(r['g']), {'k': 'ice', 'n': n}))
        elif k == 'wetland' and t in (3, 6): out.append(('wet', 12, 14, r['g'], {}))
        elif k in PEAKS and n and t == 0:
            e = r['elevation']; z = 8 if (e or 0) >= 2000 else 9 if (e or 0) >= 1500 else 11 if k == 'peak' and e else 12 if k == 'peak' or e else 13
            out.append(('peak', z, 14, r['g'], {'n': n, 'e': round(e) if e else None, 'r': -round(e or 0)}))
    for r in rows(src, 'water'):
        n, t = nm(r), shapely.get_type_id(r['g'])
        if t in (3, 6) and r['subtype'] not in ('human_made',):
            a = r['g'].area * math.cos(math.radians(60)) * 111 ** 2                 # km²
            out.append(('water', 6 if a > 2 else 9 if a > .1 else 11 if a > .01 else 13, 14, r['g'], {}))
            if n and a > .003: out.append(('name', 8 if a > 5 else 10 if a > 1 else 11 if a > .5 else 12 if a > .05 else 13, 14, shapely.point_on_surface(r['g']), {'k': 'water', 'n': n, 'r': -int(a * 1000)}))
        elif t in (1, 5) and r['class'] in ('river', 'stream', 'canal'):
            out.append(('stream', 9 if r['class'] == 'river' else 12, 14, r['g'], {'c': r['class'], 'n': n}))
        elif t == 0 and r['class'] == 'waterfall' and n: out.append(('name', 12, 14, r['g'], {'k': 'fall', 'n': n}))
    for r in rows(src, 'land_use'):
        if r['class'] in ('park', 'cemetery', 'pitch', 'golf_course') and shapely.get_type_id(r['g']) in (3, 6):
            out.append(('green', 11, 14, r['g'], {'c': r['class']}))
            if r['class'] == 'park' and nm(r): out.append(('name', 13, 14, shapely.point_on_surface(r['g']), {'k': 'park', 'n': nm(r)}))
    for r in rows(src, 'segment'):
        if r['subtype'] == 'rail':
            if r['class'] in ('standard_gauge', 'subway', 'narrow_gauge', 'tram'): out.append(('road', 9 if r['class'] == 'standard_gauge' else 12, 14, r['g'], {'c': 'rail'}))
            continue
        if r['subtype'] == 'water': out.append(('road', 9, 14, r['g'], {'c': 'ferry'})); continue
        c, z = ROAD.get(r['class'], ('small', 13))
        if r.get('subclass') in ('sidewalk', 'crosswalk', 'parking_aisle', 'driveway'): continue
        flags = {v for f in (r['road_flags'] or []) for v in (f['values'] or [])}
        if 'is_indoor' in flags or ('is_tunnel' in flags and c in ('foot', 'path')): continue
        if c in ('path', 'track'):                                          # from far, the long ones: a city's thousand short paths would only be noise
            l = shapely.length(shapely.transform(r['g'], lambda q: q * [math.cos(math.radians(r['g'].bounds[1])) * 111.3, 111.2])); z = 9 if l > 1 else 10 if l > .3 else max(z, 11)
        out.append(('road', z, 14, r['g'], {'c': c, 'n': nm(r), 't': 1 if 'is_tunnel' in flags else None}))
    for r in rows(src, 'division'):
        k = {'city': (6, 0), 'town': (8, 1), 'village': (9, 2), 'hamlet': (12, 4)}.get(r['class']) or ({'macrohood': (12, 3), 'neighborhood': (13, 5)}.get(r['subtype']))
        if k and nm(r): out.append(('name', k[0], 14, r['g'], {'k': 'place', 'n': nm(r), 'r': k[1] * 10_000_000 - (r['population'] or 0)}))
    huts = {}
    for r in rows(src, 'place'):                                            # a bed on the way: huts, and lodges named like one
        c, n = (r.get('taxonomy') or {}).get('primary') or '', re.split(r'\s*[|,(]', nm(r))[0]
        if (r['confidence'] or 0) < .85 or not n or not (c in ('lodge', 'cabin', 'mountain_hut', 'hut') or c in ('hotel', 'cottage', 'hostel') and HUT.search(n)): continue
        if n not in huts or r['confidence'] > huts[n]['confidence']: huts[n] = r
    for n, r in huts.items(): out.append(('name', 9, 14, r['g'], {'k': 'hut', 'n': n, 'r': 0}))
    return out

def contours(box, dem):
    """height lines every 20 m, each fifth marked, from the zoom 12 heights smoothed twice"""
    import contourpy
    z = 12; n = 1 << z; (x0, y1), (x1, y0) = world(box[0], box[1]), world(box[2], box[3])
    out, step = [], 6
    for tx in range(int(x0 * n), int(x1 * n) + 1, step):
        for ty in range(int(y0 * n), int(y1 * n) + 1, step):
            ids = [(z, i, j) for i in range(tx - 1, tx + step + 1) for j in range(ty - 1, ty + step + 1)]; dem.fetch(ids)
            a = np.vstack([np.hstack([dem.tile(i, j, z) for i in range(tx - 1, tx + step + 1)]) for j in range(ty - 1, ty + step + 1)])
            for _ in range(2):
                p = np.pad(a, 1, mode='edge'); a = sum(p[1 + i:p.shape[0] - 1 + i, 1 + j:p.shape[1] - 1 + j] * w for i in (-1, 0, 1) for j in (-1, 0, 1) for w in [(4 if i == j == 0 else 2 if i * j == 0 else 1) / 16])
            a = a[255:-255, 255:-255]; k = step * 256
            ax = (tx * 256 + np.arange(a.shape[1]) - .5) / 256 / n; ay = (ty * 256 + np.arange(a.shape[0]) - .5) / 256 / n
            cell = shapely.box(tx / n, ty / n, (tx + step) / n, (ty + step) / n)
            gen = contourpy.contour_generator(ax, ay, a)
            for e in range(max(20, int(a.min() // 20 + 1) * 20), int(a.max()) + 1, 20):
                ls = [shapely.LineString(l) for l in gen.lines(e) if len(l) > 6]
                if ls: out.append(('contour', 11 if e % 100 == 0 else 13, 14, shapely.clip_by_rect(shapely.MultiLineString(ls), *cell.bounds), {'e': e, 'm': 1 if e % 100 == 0 else 0}))
    return out

# ---------- cutting into tiles ----------
F = {}
def one(job):
    z, x, y, ids = job; n = 1 << z; b = BUF / EXT; by = {}
    for lay, i in ids:
        g = shapely.clip_by_rect(F['g'][z][i], (x - b) / n, (y - b) / n, (x + 1 + b) / n, (y + 1 + b) / n)
        if g.is_empty: continue
        by.setdefault(lay, []).append((shapely.transform(g, lambda c: (c * n - [x, y]) * EXT), F['p'][i]))
    raw = b''.join(layer(k, v) for k, v in by.items())
    return z, x, y, gzip.compress(raw, 9, mtime=0) if raw else b''

def merc(c):
    s = np.sin(np.radians(np.clip(c[:, 1], -85.0511, 85.0511))); return np.column_stack([(c[:, 0] + 180) / 360, .5 - np.log((1 + s) / (1 - s)) / (4 * np.pi)])

def meta(box, z, x):
    return {'min_zoom': ZMIN, 'max_zoom': z, 'min_lon_e7': int(box[0] * 1e7), 'min_lat_e7': int(box[1] * 1e7), 'max_lon_e7': int(box[2] * 1e7), 'max_lat_e7': int(box[3] * 1e7),
            'center_zoom': min(z, 11), 'center_lon_e7': int((box[0] + box[2]) / 2 * 1e7), 'center_lat_e7': int((box[1] + box[3]) / 2 * 1e7), **x}

def write_tiles(fs, box, path, credit, flat=()):
    """[(layer, from zoom, to zoom, geometry in degrees, properties)] cut into one PMTiles file; flat: more of them, already in map units"""
    g = np.concatenate([shapely.transform(np.array([f[3] for f in fs], dtype=object), merc), np.array([f[3] for f in flat], dtype=object)]); fs = fs + list(flat)
    F['p'] = [f[4] for f in fs]; lay = [f[0] for f in fs]; F['g'] = {}
    z0, z1 = np.array([f[1] for f in fs]), np.array([f[2] for f in fs]); area = np.isin(shapely.get_type_id(g), (3, 6))
    (wx0, wy1), (wx1, wy0) = world(box[0], box[1]), world(box[2], box[3])
    jobs = []
    for z in range(ZMIN, ZMAX + 1):
        n = 1 << z; px = 1 / n / 512
        at = np.where((z0 <= z) & ((z1 >= z) | (z == ZMAX)))[0]
        h = np.full(len(g), None, dtype=object)
        h[at] = shapely.simplify(g[at], px * (.35 if z == ZMAX else .6), preserve_topology=False)
        bad = at[area[at] & ~shapely.is_valid(h[at])]; h[bad] = shapely.make_valid(h[bad])
        at = at[~(area[at] & (shapely.area(h[at]) < (px * 2) ** 2)) & ~shapely.is_empty(h[at])]
        F['g'][z] = h; bb = shapely.bounds(h[at]); b = BUF / EXT; tiles = {}
        lim = [int(wx0 * n), int(wy0 * n), int(wx1 * n), int(wy1 * n)]
        lo = np.maximum(np.floor(bb[:, :2] * n - b), lim[:2]).astype(int); hi = np.minimum(np.floor(bb[:, 2:] * n + b), lim[2:]).astype(int)
        for i, a, c in zip(at, lo, hi):
            for x in range(a[0], c[0] + 1):
                for y in range(a[1], c[1] + 1): tiles.setdefault((x, y), []).append((lay[i], i))
        jobs += [(z, x, y, v) for (x, y), v in tiles.items()]
    print(len(jobs), 'tiles', flush=True)
    with Pool(4) as p: done = p.map(one, jobs, chunksize=8)
    with open(path, 'wb') as f:
        w = Writer(f)
        for z, x, y, b in sorted(done, key=lambda t: zxy_to_tileid(*t[:3])):
            if b: w.write_tile(zxy_to_tileid(z, x, y), b)
        w.finalize(meta(box, ZMAX, {'tile_type': TileType.MVT, 'tile_compression': Compression.GZIP}),
                   {'attribution': credit, 'vector_layers': [{'id': k, 'fields': {}} for k in sorted(set(lay))]})

def build(src, box, out, cache):
    dem = Dem(cache, 12); (wx0, wy1), (wx1, wy0) = world(box[0], box[1]), world(box[2], box[3])
    print('reading', flush=True); fs = features(src); ct = contours(box, dem)
    print(len(fs) + len(ct), 'things on the map', flush=True)
    write_tiles(fs, box, out + '.pmtiles', CREDIT, ct)
    with open(out + '-dem.pmtiles', 'wb') as f:
        w = Writer(f); ids = []
        for z in range(ZMIN, DEMMAX + 1):
            n = 1 << z; ids += [(z, x, y) for x in range(int(wx0 * n), int(wx1 * n) + 1) for y in range(int(wy0 * n), int(wy1 * n) + 1)]
        dem.fetch(ids)
        for t in sorted(ids, key=lambda t: zxy_to_tileid(*t)):
            v = np.rint(dem.tile(t[1], t[2], t[0])).astype(np.int32) + 32768            # whole metres: a third of the size, the shading is the same
            im = io.BytesIO(); Image.fromarray(np.dstack([v >> 8, v & 255, np.zeros_like(v)]).astype(np.uint8)).save(im, 'WEBP', lossless=True, method=6)
            w.write_tile(zxy_to_tileid(*t), im.getvalue())
        w.finalize(meta(box, DEMMAX, {'tile_type': TileType.WEBP, 'tile_compression': Compression.NONE}), {'attribution': CREDIT, 'encoding': 'terrarium'})
    for s in ('.pmtiles', '-dem.pmtiles'): print(out + s, round(os.path.getsize(out + s) / 1e6, 2), 'MB', flush=True)


if __name__ == '__main__':
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('--in', dest='src', required=True); a.add_argument('--bbox', required=True); a.add_argument('--out', required=True); a.add_argument('--dem', required=True)
    o = a.parse_args(); build(o.src, [float(v) for v in o.bbox.split(',')], o.out, o.dem)

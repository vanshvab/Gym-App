#!/usr/bin/env python3
"""What there is to explore in one place: the lines a person can pass, by part of the place, for "My map".

    # a city: its public streets, by district
    python3 scripts/maps/build_explore.py --id oslo --name Oslo --kind city --segments DIR/segment.parquet --areas DIR/division_area.parquet --out DIR
    # a mountain area: its marked trails and its summits
    python3 scripts/maps/build_explore.py --id jotunheimen --name Jotunheimen --kind hills --trails kv.jsonl --land-use DIR/land_use.parquet
        --park "Jotunheimen nasjonalpark" --water DIR/water.parquet --land DIR/land.parquet --out DIR

Writes explore/<id>.json: {v, id, n, kind, box, by, units: [{n, o: outline}], s: [[unit, lat, lon, dlat, dlon ...]], p: [[name, metres, lat, lon]]}
in hundred-thousandths of a degree. The lengths are summed on the phone, by the code that also counts what was passed.

What is a street here (S330): Overture's classes below, open to somebody on foot. Left out: motorways and trunk roads with their
ramps, tunnels, service roads and driveways, private roads, and the pavements, crossings, cycle and foot ways that run beside a
street already counted. A city's forest (Oslo's Marka) is no district and is left out.
Trails: Kartverket's marked foot routes, each stretch once however many routes use it; a line over a lake is a boat and is left out.
Needs: pip install pyarrow shapely.
"""
import argparse, json, os
import pyarrow.parquet as pq, shapely
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree

STREETS = ('primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'pedestrian')
OSLO = ['Alna', 'Bjerke', 'Frogner', 'Gamle Oslo', 'Grorud', 'Grünerløkka', 'Nordre Aker', 'Nordstrand', 'Sagene', 'St. Hanshaugen',
        'Stovner', 'Søndre Nordstrand', 'Ullern', 'Vestre Aker', 'Østensjø', 'Sentrum']
DISTRICTS = {'oslo': OSLO}
SUMMIT = 2000        # metres: the height a summit of the mountain list has
FLAT = 1.5e-5        # degrees: how much a line may move when it is thinned, about 1.5 m
HOODS = .8           # share of a town's street length its districts must hold to be shown as its parts
HOOD_KM2 = 111.2 * 111.2 * .5   # square degrees to km² near 60° N, only to drop districts under 1 km²


def closed(r):
    """private, or shut for people on foot. A ban for one direction only is a one-way street."""
    for a in r['access_restrictions'] or []:
        w = a['when'] or {}; mode = w.get('mode') or []
        if a['access_type'] == 'denied' and not w.get('heading') and not w.get('using') and not w.get('during') and (not mode or 'foot' in mode): return True
        if a['access_type'] == 'allowed' and not mode and set(w.get('recognized') or ()) & {'as_private', 'as_employee', 'as_permitted'}: return True
    return False


def flags(r): return {v for f in r['road_flags'] or [] for v in f['values']}


def pack(line, unit):
    out, py, px = [unit], 0, 0
    for x, y in line.simplify(FLAT).coords:
        y, x = round(y * 1e5), round(x * 1e5)
        if len(out) > 1 and (y, x) == (py, px): continue
        out += [y - py, x - px]; py, px = y, x
    return out if len(out) > 3 else None


def lines(g): return [g] if g.geom_type == 'LineString' else [q for q in getattr(g, 'geoms', []) if q.geom_type == 'LineString']


def outline(g):
    g = max(getattr(g, 'geoms', [g]), key=lambda q: q.area).simplify(1.5e-4)
    return pack(LineString(g.exterior.coords), 0)[1:]


def streets(o):
    for r in pq.read_table(o.segments).to_pylist():
        if r['subtype'] != 'road' or r['class'] not in STREETS or r['subclass'] or closed(r): continue
        if flags(r) & {'is_link', 'is_tunnel', 'is_under_construction', 'is_abandoned', 'is_indoor'}: continue
        yield shapely.from_wkb(r['geometry'])


def town(o):
    """Any other town: its municipality, and its districts where the open data draws enough of them (HOODS) to hold
    nearly all of its streets; otherwise the town is one part. A street outside every district goes to the nearest one."""
    rows = pq.read_table(o.areas).to_pylist(); no = lambda r: (r['region'] or '').startswith(o.region)
    muni = max((shapely.from_wkb(r['geometry']) for r in rows if r['subtype'] == 'county' and r['names']['primary'] == o.muni and r['is_land'] and no(r)), key=lambda g: g.area)
    hoods = {}
    for r in rows:
        if r['subtype'] not in ('macrohood', 'neighborhood') or not no(r) or not r['is_land']: continue
        g = shapely.from_wkb(r['geometry']); n = r['names']['primary']
        if g.area * HOOD_KM2 < 1 or not g.representative_point().within(muni) or n in ('Marka',): continue
        if n not in hoods or g.area > hoods[n].area: hoods[n] = g
    lines_in = [g for g in streets(o) if g.interpolate(.5, normalized=True).within(muni)]
    units = sorted(hoods.items()); tree = STRtree([g for _, g in units]) if units else None
    at = [tree.query(g.interpolate(.5, normalized=True), predicate='within') if tree else [] for g in lines_in]
    held = sum(g.length for g, a in zip(lines_in, at) if len(a)) / max(1e-9, sum(g.length for g in lines_in))
    if len(units) < 3 or held < HOODS:
        return [(o.name, muni)], [x for x in (pack(g, 0) for g in lines_in) if x], []
    s = []
    for g, a in zip(lines_in, at):
        i = int(a[-1]) if len(a) else int(tree.nearest(g.interpolate(.5, normalized=True)))
        s.append(pack(g, i))
    return units, [x for x in s if x], []


def city(o):
    if o.id not in DISTRICTS: return town(o)
    want = DISTRICTS[o.id]; got = {}
    for r in pq.read_table(o.areas).to_pylist():
        n = r['names']['primary']; g = shapely.from_wkb(r['geometry'])
        if n in want and r['is_land'] and (n not in got or g.area > got[n].area): got[n] = g
    assert not set(want) - set(got), set(want) - set(got)
    units = [(n, got[n]) for n in want]; tree = STRtree([g for _, g in units]); s = []
    for r in pq.read_table(o.segments).to_pylist():
        if r['subtype'] != 'road' or r['class'] not in STREETS or r['subclass'] or closed(r): continue
        if flags(r) & {'is_link', 'is_tunnel', 'is_under_construction', 'is_abandoned', 'is_indoor'}: continue
        g = shapely.from_wkb(r['geometry']); at = tree.query(g.interpolate(.5, normalized=True), predicate='within')
        if len(at): s.append(pack(g, int(at[-1])))
    return units, [x for x in s if x], []


def hills(o):
    park = max((shapely.from_wkb(r['geometry']) for r in pq.read_table(o.land_use).to_pylist() if (r['names'] or {}).get('primary') == o.park), key=lambda g: g.area)
    lakes = [g for g in (shapely.from_wkb(r['geometry']) for r in pq.read_table(o.water).to_pylist()) if 'Polygon' in g.geom_type]
    wet = STRtree(lakes); seen, s = set(), []
    for l in open(o.trails):
        x = json.loads(l)
        if x['k'] != 'Fotrute' or x['marked'] != 'JA' or len(x['p']) < 2: continue
        g = LineString(x['p'])
        if not g.intersects(park): continue
        key = tuple(sorted([tuple(x['p'][0]), tuple(x['p'][-1])])) + (len(x['p']),)
        if key in seen: continue
        seen.add(key)
        if sum(g.intersection(lakes[i]).length for i in wet.query(g)) > g.length / 2: continue
        s += [pack(q, 0) for q in lines(g.intersection(park))]
    tops = {}
    for r in pq.read_table(o.land).to_pylist():
        n = (r['names'] or {}).get('primary')
        if r['class'] == 'peak' and n and (r['elevation'] or 0) >= SUMMIT:
            q = shapely.from_wkb(r['geometry']).centroid
            if q.within(park): tops[n, r['elevation']] = [n, r['elevation'], round(q.y * 1e5), round(q.x * 1e5)]
    return [(o.name, park)], [x for x in s if x], sorted(tops.values(), key=lambda t: -t[1])


a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
for k in ('id', 'name', 'kind', 'out'): a.add_argument('--' + k, required=True)
for k in ('segments', 'areas', 'trails', 'land-use', 'park', 'water', 'land', 'muni'): a.add_argument('--' + k)
a.add_argument('--region', default='NO')
if __name__ == '__main__':
    o = a.parse_args(); units, s, p = (city if o.kind == 'city' else hills)(o)
    b = shapely.unary_union([g for _, g in units]).bounds
    d = {'v': 1, 'id': o.id, 'n': o.name, 'kind': o.kind, 'box': [round(v, 4) for v in b], 'by': ['osm', 'ovt'] if o.kind == 'city' else ['kv', 'osm', 'ovt'],
         'units': [{'n': n, 'o': outline(g)} for n, g in units], 's': s, 'p': p}
    os.makedirs(os.path.join(o.out, 'explore'), exist_ok=True); f = os.path.join(o.out, 'explore', o.id + '.json')
    json.dump(d, open(f, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(o.id, len(s), 'lines', len(p), 'summits', os.path.getsize(f), 'bytes')

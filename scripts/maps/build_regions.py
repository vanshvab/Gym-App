#!/usr/bin/env python3
"""regions.json for the map download screen: country > county > kommune > squares, and the bytes of each square's files.

Squares are the 0.25 deg lat x 0.5 deg lon cells of the route graph and the addresses (build_route_graph.py,
build_addresses.py), named '<lat>_<lon>' by their south-west corner. A kommune lists every square that holds one of its
addresses in Kartverket's Matrikkelen (CC BY 4.0); a county is the first two digits of the kommune number. A square on a
border is listed under each kommune it touches but has one entry under squares, so a download sums it once.
Bytes are gzipped, as they travel.

  python3 scripts/maps/build_regions.py MATRIKKELEN_CSV ROUTE_DIR ADDR_DIR OUT.json
"""
import csv, gzip, json, math, os, sys

COUNTY = {  # id: (en/no, uk)
  '03': ('Oslo', 'Осло'), '11': ('Rogaland', 'Ругаланн'), '15': ('Møre og Romsdal', 'Мере-ог-Ромсдал'),
  '18': ('Nordland', 'Нурланн'), '31': ('Østfold', 'Естфолл'), '32': ('Akershus', 'Акерсгус'),
  '33': ('Buskerud', 'Бускеруд'), '34': ('Innlandet', 'Іннландет'), '39': ('Vestfold', 'Вестфолл'),
  '40': ('Telemark', 'Телемарк'), '42': ('Agder', 'Агдер'), '46': ('Vestland', 'Вестланн'),
  '50': ('Trøndelag', 'Трендела'), '55': ('Troms', 'Тромс'), '56': ('Finnmark', 'Фіннмарк')}

def key(lat, lon): return '%.2f_%.2f' % (math.floor(lat * 4) / 4, math.floor(lon * 2) / 2)
def gz(path): return len(gzip.compress(open(path, 'rb').read(), 6)) if os.path.exists(path) else 0
def nice(s): return '-'.join(' '.join(w[:1].upper() + w[1:].lower() for w in p.split(' ')) for p in s.split('-'))

def main(src, route, addr, out):
  kom, names = {}, {}
  with open(src, encoding='utf-8-sig') as f:
    r = csv.reader(f, delimiter=';'); h = next(r); K, N, LA, LO = h.index('kommunenummer'), h.index('kommunenavn'), h.index('Nord'), h.index('Øst')
    for row in r:
      try: la, lo = float(row[LA]), float(row[LO])
      except ValueError: continue
      kom.setdefault(row[K], set()).add(key(la, lo)); names[row[K]] = row[N]
  sq = {}
  for s in sorted(set().union(*kom.values())):
    e = {k: b for k, b in (('route', gz(os.path.join(route, s + '.json'))), ('addr', gz(os.path.join(addr, s + '.json')))) if b}
    if e: sq[s] = e
  counties = []
  for c in sorted({k[:2] for k in kom}):
    if c not in COUNTY: continue   # 21 = Svalbard: no roads in the graph
    ks = [{'id': k, 'name': nice(names[k]), 'squares': sorted(s for s in kom[k] if s in sq)} for k in sorted(kom) if k[:2] == c]
    ks = [k for k in ks if k['squares']]
    counties.append({'id': c, 'name': {'en': COUNTY[c][0], 'no': COUNTY[c][0], 'uk': COUNTY[c][1]}, 'kommuner': ks})
  doc = {'v': 1, 'grid': [.25, .5], 'all': {'addr/streets.json': gz(os.path.join(addr, 'streets.json'))},
         'countries': [{'cc': 'NO', 'name': {'en': 'Norway', 'no': 'Norge', 'uk': 'Норвегія'}, 'counties': counties}], 'squares': sq}
  json.dump(doc, open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
  print(len(counties), 'counties', sum(len(c['kommuner']) for c in counties), 'kommuner', len(sq), 'squares',
        round(sum(sum(e.values()) for e in sq.values()) / 1e6, 1), 'MB')

if __name__ == '__main__': main(*sys.argv[1:5])

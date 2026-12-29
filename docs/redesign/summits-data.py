"""OVERHUMAN — builds the list of named mountains a walk is matched against (domain/summits.js).

  public/data/summits-<cc>.json   the mountains and peaks of one country from GeoNames (geonames.org),
                                CC BY 4.0: the rows of the country's dump with feature code T.MT or T.PK,
                                https://download.geonames.org/export/dump/<CC>.zip

  python3 -I docs/redesign/summits-data.py <CC.txt> <cc> <repo root>

A row is [name, latitude x 10000, longitude x 10000, height] with, where the place is only known to a
whole minute of arc (up to about a kilometre off), a fifth value 1. The height is GeoNames' own `elevation`
column, 0 where it is empty: its other column, `dem`, is the mean of a terrain cell and stands well under a
sharp summit, so it is never shown as a height.
"""
import json, os, sys
src, cc, root = sys.argv[1:4]
minute = lambda x: abs(x * 60 - round(x * 60)) < 0.0011
rows = []
for line in open(src, encoding='utf-8'):
    f = line.rstrip('\n').split('\t')
    if f[6] != 'T' or f[7] not in ('MT', 'PK'):
        continue
    la, lo = float(f[4]), float(f[5])
    r = [f[1], round(la * 1e4), round(lo * 1e4), int(f[15]) if f[15] and int(f[15]) > 0 else 0]
    if minute(la) and minute(lo):
        r.append(1)
    rows.append(r)
rows.sort(key=lambda r: (r[1], r[2], r[0]))
json.dump({'src': 'GeoNames, CC BY 4.0', 'cc': cc.upper(), 'rows': rows},
          open(os.path.join(root, 'public', 'data', 'summits-%s.json' % cc.lower()), 'w', encoding='utf-8'),
          ensure_ascii=False, separators=(',', ':'))
print(len(rows))

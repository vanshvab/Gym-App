#!/usr/bin/env python3
"""Every address in Norway, for the route search on the phone (Ivan, 29 Dec: «Воно всі маршрути має, правильно, всі адреси
має»). The search runs on the phone: nothing typed is sent anywhere.

    curl -O https://nedlasting.geonorge.no/geonorge/Basisdata/MatrikkelenAdresse/CSV/Basisdata_0000_Norge_4258_MatrikkelenAdresse_CSV.zip
    python3 scripts/maps/build_addresses.py --csv matrikkelenAdresse.csv --out OUT

Source: Kartverket, Matrikkelen - Adresse (kartkatalog.geonorge.no, f7df7a18-b30f-4745-bd64-d0863812350c), CC BY 4.0,
credit "© Kartverket". Read on 29 Dec 2026.

Writes, in OUT/addr/:
  streets.json   one row per street in a post town, fetched once: [name, post town, municipality, lat, lon] (1e-5 degrees,
                 the middle of its numbers), sorted by name, so the phone finds "Nobels gate" before it knows the numbers
  <sq>.json      the numbers of the streets whose middle lies in one square of the route squares (SQ_LAT x SQ_LON, as
                 build_route_graph.py): {street row: [[number, lat, lon], ...]}, fetched with that square
"""
import argparse, csv, json, math, os, collections

SQ_LAT, SQ_LON = 0.25, 0.5


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--csv', required=True); p.add_argument('--out', required=True)
    o = p.parse_args()
    by = collections.defaultdict(list)
    with open(o.csv, encoding='utf-8-sig') as f:
        for r in csv.DictReader(f, delimiter=';'):
            if r['adressetype'] != 'vegadresse' or not r['adressenavn'] or r['EPSG-kode'] != '4258': continue
            try: lat, lon = float(r['Nord']), float(r['Øst'])
            except ValueError: continue
            nr = r['nummer'] + r['bokstav']
            town = (r['poststed'] or '').title()
            by[(r['adressenavn'], town, r['kommunenavn'].title())].append((nr, round(lat * 1e5), round(lon * 1e5)))
    rows, sq = [], collections.defaultdict(dict)
    for (name, town, muni), nums in sorted(by.items(), key=lambda kv: (kv[0][0].lower(), kv[0][1])):
        nums.sort(key=lambda n: (int(''.join(c for c in n[0] if c.isdigit()) or 0), n[0]))
        lat = sorted(n[1] for n in nums)[len(nums) // 2]; lon = sorted(n[2] for n in nums)[len(nums) // 2]
        i = len(rows); rows.append([name, town, muni, lat, lon])
        key = '%.2f_%.2f' % (math.floor(lat / 1e5 / SQ_LAT) * SQ_LAT, math.floor(lon / 1e5 / SQ_LON) * SQ_LON)
        sq[key][i] = [[n[0], n[1] - lat, n[2] - lon] for n in nums]
    d = os.path.join(o.out, 'addr'); os.makedirs(d, exist_ok=True)
    json.dump({'v': 1, 'by': 'kv', 'rows': rows}, open(os.path.join(d, 'streets.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
    for key, s in sq.items():
        json.dump({'v': 1, 'sq': key, 's': s}, open(os.path.join(d, key + '.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
    print(len(rows), 'streets,', sum(len(v) for v in by.values()), 'addresses,', len(sq), 'squares')


if __name__ == '__main__':
    main()

# Recorded tracks and the named mountains round them

Real recordings published in open-source projects; only latitude, longitude and height are kept (no times, names,
descriptions or contacts). The mountains are GeoNames rows (CC BY 4.0) within 0.2 degree, in the shape of
`public/data/summits-<cc>.json`.

| File | Track from | Licence |
|---|---|---|
| `blue-hills.json` | placemark/togeojson, `test/data/blue_hills.gpx`: a ride over Great Blue Hill, USA | BSD 2-Clause, (c) 2019 Tom MacWright, Mapbox |
| `mojstrovka.json` | tkrajina/gpxpy, `test_files/Mojstrovka.gpx`: a climb from the Vršič pass, Slovenia | Apache 2.0 |
| `zbevnica.json` | tkrajina/gpxpy, `test_files/korita-zbevnica.gpx`: a walk over Žbevnica, Croatia | Apache 2.0 |

The expected results in `test/summits.test.js` were worked out by a separate slow Python search over the original
files (every point that stands 20 m over the lowest point on each side before anything higher), not by the app.

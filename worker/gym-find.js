/* OVERHUMAN — Worker: find a gym on the map by its name or street (ui/screen-gyms.js, «Знайти зал на карті»).

   Vanshvab, 28 Dec: a gym is added by hand as before, or picked from a list, and the address and the opening hours fill
   in. The list is OpenStreetMap's, through the public Nominatim server, under its rules
   (https://operations.osmfoundation.org/policies/nominatim/, read 28 Dec 2026):
     · no search as you type: the phone asks only when the person presses Search (searchDef 'gymFind', submit);
     · at most one request a second for the whole app: the answers are cached for 30 days, shared by everybody who types
       the same words, and one isolate sends no two requests closer than NOM_GAP_MS;
     · the app says who it is (NOM_UA) and the phone shows «© OpenStreetMap contributors» under every list (ODbL).
   Google's Places were not used: their terms forbid keeping a place's name or address.

   Privacy: only the words typed and the language go out. No position, no user id, no account: the cache is by the words. */

export const NOM_URL = 'https://nominatim.openstreetmap.org/search';
export const NOM_UA = 'OVERHUMAN/1.0 (+https://overhuman.app; hello@overhuman.app)';
export const NOM_GAP_MS = 1100;
export const NOM_CACHE_S = 30 * 24 * 3600;
export const GYM_FIND = { q: 80, results: 10, name: 80, addr: 120, hours: 120 };
/* What OpenStreetMap calls an indoor gym. An outdoor station (leisure=fitness_station) is not a gym. */
const GYM_TAGS = { 'leisure/fitness_centre': 1, 'leisure/sports_centre': 1, 'amenity/gym': 1 };

/* The words as typed: one line, letters, digits, spaces and a few marks; null when it cannot be a name or a street. */
export function gymFindQuery(q, lang) {
  const raw = String(q == null ? '' : q);
  if (/[\u0000-\u001f\u007f]/.test(raw)) return null;
  const s = raw.trim().replace(/\s+/g, ' ');
  if (s.length < 2 || s.length > GYM_FIND.q || !/^[\p{L}\p{N}][\p{L}\p{N} .,'’&\-/#()]*$/u.test(s)) return null;
  return { q: s, lang: lang === 'en' ? 'en' : 'uk', key: s.toLowerCase() };
}

const cut = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
/* One place as the phone draws it. gym: the map says it is a gym; the others are addresses, for a gym the map lacks. */
export function gymFindRow(x) {
  if (!x || typeof x !== 'object') return null;
  const a = x.address || {}, kind = String(x.category || x.class || '') + '/' + String(x.type || '');
  const street = [a.road || a.pedestrian || a.footway, a.house_number].filter(Boolean).join(' ');
  const town = a.city || a.town || a.village || a.municipality || '';
  const name = cut(x.name || street || String(x.display_name || '').split(',')[0], GYM_FIND.name);
  const addr = cut([street, a.suburb && a.suburb !== town ? a.suburb : '', town].filter(Boolean).join(', ') ||
    String(x.display_name || '').split(',').slice(1, 4).join(',').trim(), GYM_FIND.addr);
  const osm = /^(node|way|relation)$/.test(x.osm_type) && /^\d{1,12}$/.test(String(x.osm_id)) ? x.osm_type + '/' + x.osm_id : '';
  if (!name || !osm) return null;
  return { name, addr, hours: cut(x.extratags && x.extratags.opening_hours, GYM_FIND.hours), osm, gym: !!GYM_TAGS[kind] };
}
/* Gyms first, in the map's own order, then the rest; the same place once, and one row for a street the map keeps in
   several pieces (Bogstadveien is nine of them: the same name and address read the same). */
export function gymFindRows(list) {
  const seen = {}, once = k => !seen[k] && (seen[k] = 1);
  const rows = (Array.isArray(list) ? list : []).map(gymFindRow).filter(r => r && once(r.osm) && once(r.name + '\n' + r.addr));
  return rows.filter(r => r.gym).concat(rows.filter(r => !r.gym)).slice(0, GYM_FIND.results);
}

let nomLast = 0, nomChain = Promise.resolve();
/* One request at a time, NOM_GAP_MS apart, from this isolate. */
function nomTurn() {
  const turn = nomChain.then(async () => {
    const wait = nomLast + NOM_GAP_MS - Date.now();
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    nomLast = Date.now();
  });
  nomChain = turn.catch(() => {});
  return turn;
}

const out = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
/* GET /api/gym/find?q=…&lang=… → {rows:[{name, addr, hours, osm, gym}]}. `fetchFn` is there for the tests. */
export async function gymFindRoute(url, fetchFn = fetch) {
  const d = gymFindQuery(url.searchParams.get('q'), url.searchParams.get('lang'));
  if (!d) return out({ error: 'gymfind.query' }, 400);
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const ck = new Request('https://gymfind.cache/' + d.lang + '/' + encodeURIComponent(d.key));
  if (cache) { const hit = await cache.match(ck); if (hit) return out({ rows: (await hit.json()).rows || [] }); }
  const ask = NOM_URL + '?format=jsonv2&addressdetails=1&extratags=1&limit=' + GYM_FIND.results +
    '&accept-language=' + d.lang + '&q=' + encodeURIComponent(d.q);
  let list;
  try {
    await nomTurn();
    const r = await fetchFn(ask, { headers: { 'user-agent': NOM_UA, accept: 'application/json' }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return out({ error: 'gymfind.map' }, r.status === 429 ? 429 : 502);
    list = await r.json();
  } catch (e) { return out({ error: 'gymfind.map' }, 502); }
  const rows = gymFindRows(list);
  if (cache) await cache.put(ck, new Response(JSON.stringify({ rows }), {
    headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=' + NOM_CACHE_S } })).catch(() => {});
  return out({ rows });
}

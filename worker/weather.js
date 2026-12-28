/* OVERHUMAN — Worker: the forecast for a ride, a run or a swim outside (ui/weather.js, domain/weather.js).

   Ivan, 28 Dec: «погода клас». The data is MET Norway's Locationforecast 2.0, CC BY 4.0 and NLOD 2.0, commercial use
   allowed with credit. Its terms (https://api.met.no/doc/TermsOfService, revision of 2026-11-05, read 28 Dec 2026) and
   where each one is kept:
     · identify the app, with a way to reach its maker ....... WX_UA (the public site; never a person)
     · never ask again before Expires; If-Modified-Since ...... wxAsk
     · wait half of the update interval: 1 h in the Nordics,
       6 h elsewhere (the Locationforecast FAQ) ............... wxWait
     · at most 4 decimals ..................................... two decimals, wxCell
     · under 20 requests a second for the whole app ........... one shared answer per cell; nothing on a timer; WX_PER_S
     · stop at once on 429 .................................... wxQuiet
     · 203 means the version is being retired: log it ......... wxAsk
     · phones go through a server, so their address stays here . this file

   Privacy. The phone sends a place rounded to 0.01 of a degree (about 1 km north to south; Ivan, 28 Dec: «якщо у людини
   вмикнена локація, можна показувати точно») and nothing else goes on: no account, no address. Finer would gain nothing:
   MET's finest grid is 1 km, the temperature in the Nordics (the Locationforecast FAQ and data model, read 28 Dec 2026). It comes in the body, not in the URL, so it stands in no request log. It is written to no table
   and to no log line here; the cache is by the cell, the same for everybody in it. */

export const WX_URL = 'https://api.met.no/weatherapi/locationforecast/2.0/complete';
export const WX_UA = 'OVERHUMAN/1.0 (+https://overhuman.app)';
/* The address of the request is the Worker's own: the one Cloudflare names for requests between its zones. */
export const WX_FROM = '2a06:98c0:3600::103';
export const WX_KEEP_S = 24 * 3600;               // how long an answer may stand in while the service is down
export const WX_HALF = { nordic: 30 * 60e3, world: 3 * 3600e3 };
const WX_QUIET_MS = 10 * 60e3;
const WX_PER_S = 5;                               // to the service from one running copy of this Worker: a burst waits its turn

/* The place as sent on, or null when it is not one. */
export function wxCell(b) {
  const lat = b && b.lat, lon = b && b.lon;
  if (typeof lat !== 'number' || typeof lon !== 'number' || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) return null;
  const r = v => { const x = Math.round(v * 100) / 100; return x === 0 ? 0 : x; };
  return { lat: r(lat), lon: r(lon) };
}

const num = v => typeof v === 'number' && isFinite(v) ? v : null;
/* The reply cut to what the app reads. A field the service did not send is null, never a guess: outside the Nordics there
   are no gusts and no chance of thunder. n: 1 for an hour, 6 for the six-hour steps after about two and a half days. */
export function wxTrim(j) {
  const p = j && j.properties, l = p && Array.isArray(p.timeseries) ? p.timeseries : null;
  if (!l) return null;
  const units = (p.meta && p.meta.units) || {}, rows = [];
  l.forEach(x => {
    const d = x && x.data, i = d && d.instant && d.instant.details, t = Date.parse(x && x.time), o = d && (d.next_1_hours || d.next_6_hours);
    if (!i || !isFinite(t) || !o || num(i.air_temperature) == null || num(i.wind_speed) == null) return;
    const e = o.details || {};
    if (num(e.precipitation_amount) == null) return;
    rows.push({ t, n: d.next_1_hours ? 1 : 6, c: i.air_temperature, f: num(i.apparent_air_temperature), h: num(i.relative_humidity),
      w: i.wind_speed, g: num(i.wind_speed_of_gust), p: e.precipitation_amount, pp: num(e.probability_of_precipitation), th: num(e.probability_of_thunder),
      lo: num(e.air_temperature_min), hi: num(e.air_temperature_max), s: String((o.summary && o.summary.symbol_code) || '').replace(/[^a-z_]/g, '').slice(0, 40) });
  });
  return rows.length ? { upd: Date.parse(p.meta && p.meta.updated_at) || null, nordic: 'wind_speed_of_gust' in units, rows } : null;
}
/* When the same cell may be asked again. */
export const wxWait = (expires, nordic, now) => Math.max(Date.parse(expires || '') || 0, now + (nordic ? WX_HALF.nordic : WX_HALF.world));

let quietTill = 0, sec = 0, inSec = 0;
const out = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const say = (e, now) => out({ exp: e.exp, upd: e.fc.upd, rows: e.fc.rows, old: e.exp <= now });

/* POST /api/weather {lat, lon} → {rows, upd, exp, old}. `fetchFn` and `now` are there for the tests. */
export async function weatherRoute(body, fetchFn = fetch, now = Date.now()) {
  const c = wxCell(body);
  if (!c) return out({ error: 'weather.place' }, 400);
  const cache = typeof caches !== 'undefined' ? caches.default : null, ck = new Request('https://weather.cache/' + c.lat + '/' + c.lon);
  let e = null;
  if (cache) { const hit = await cache.match(ck); if (hit) e = await hit.json().catch(() => null); }
  if (e && e.exp > now) return say(e, now);
  /* The last answer stands in, marked old, while the service cannot be asked; with none there is no forecast. */
  const down = status => e ? say(e, now) : out({ error: 'weather.none' }, status);
  if (now < quietTill) return down(429);
  const s = Math.floor(now / 1000); if (s !== sec) { sec = s; inSec = 0; }
  if (++inSec > WX_PER_S) return down(429);
  let r, fc;
  try {
    const headers = { 'user-agent': WX_UA, accept: 'application/json', 'cf-connecting-ip': WX_FROM };
    if (e && e.lm) headers['if-modified-since'] = e.lm;
    r = await fetchFn(WX_URL + '?lat=' + c.lat + '&lon=' + c.lon, { headers, signal: AbortSignal.timeout(10000) });
    if (r.status === 429) { quietTill = now + WX_QUIET_MS; console.log('weather: throttled'); return down(429); }
    if (r.status === 203) console.log('weather: this version of the forecast service is being retired');
    if (r.status === 304 && e) fc = e.fc;
    else if (r.status === 200 || r.status === 203) fc = wxTrim(await r.json());
    else { console.log('weather: status', r.status); return down(502); }
  } catch (x) { return down(502); }
  if (!fc) return down(502);
  e = { fc, lm: r.headers.get('last-modified') || (e && e.lm) || '', exp: wxWait(r.headers.get('expires'), fc.nordic, now) };
  if (cache) await cache.put(ck, new Response(JSON.stringify(e), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=' + WX_KEEP_S } })).catch(() => {});
  return say(e, now);
}
export const wxReset = () => { quietTill = 0; sec = 0; };    // the tests start each case from a service that was not throttled

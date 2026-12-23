/* The map's files out of the R2 bucket (binding MAPS): map and height tiles in PMTiles, read by range, and the routes by
   square. Open data made by scripts/maps/, the same bytes for everyone, so the route is public and nothing about the
   caller is read, kept or logged. With no bucket bound the map is simply not there: 404, and the app says so.

   Files that never change under one name (a .pmtiles carries its version in the name) are cached for a month; the JSON
   that names them, for an hour. */
const RANGE_MAX = 4 * 1024 * 1024;       // one range: far more than any tile or directory of ours

/* 'bytes=a-b' → {offset, length}; null when it is not one closed range of a sensible size. */
export function mapRange(h) {
  const m = /^bytes=(\d{1,15})-(\d{1,15})$/.exec(h || '');
  if (!m) return null;
  const offset = +m[1], length = +m[2] - offset + 1;
  return length > 0 && length <= RANGE_MAX ? { offset, length } : null;
}
/* m: the match of the route's path (worker/index.js): [, the file's name, its extension]. */
export async function mapFile(env, req, m) {
  const none = () => new Response('', { status: 404, headers: { 'cache-control': 'no-store' } });
  if (!env.MAPS) return none();
  const tiles = m[2].toLowerCase() === 'pmtiles', range = tiles ? mapRange(req.headers.get('range')) : null;
  if (tiles && !range) return new Response('', { status: 416 });        // a whole map file is never sent
  let o; try { o = await env.MAPS.get(m[1], range ? { range } : undefined) } catch (e) { return new Response('', { status: 503, headers: { 'cache-control': 'no-store' } }) }   // the store failed: the phone uses its kept copy
  if (!o || !o.body) return none();
  const h = { 'content-type': tiles ? 'application/octet-stream' : 'application/json; charset=utf-8', etag: o.httpEtag,
    'cache-control': 'public, max-age=' + (tiles ? 2592000 : 3600) };
  if (!range) return new Response(o.body, { headers: h });
  const last = Math.min(range.offset + range.length, o.size) - 1;
  return new Response(o.body, { status: 206, headers: Object.assign(h, { 'accept-ranges': 'bytes', 'content-range': `bytes ${range.offset}-${last}/${o.size}`, 'content-length': String(last - range.offset + 1) }) });
}

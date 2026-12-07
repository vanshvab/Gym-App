'use strict';
/* Reads public/_headers the way Cloudflare's asset layer does, so the tests
   serve a static file with exactly the headers a phone gets.

   The asset layer answers the page, its scripts and its images before the
   Worker runs (only /api/* is sent to the Worker first), so the Worker's own
   secure() never touches them: whatever a static file carries comes from
   _headers alone. Format (developers.cloudflare.com/workers/static-assets/headers):
   an unindented line is a URL pattern, the indented "Name: value" lines under
   it are its headers; "*" in a pattern matches any run of characters; every
   rule whose pattern matches applies, and their headers are joined. */
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'public', '_headers');

function parseHeaders(text) {
  const rules = [];
  let cur = null;
  for (const raw of text.split('\n')) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    if (!/^\s/.test(raw)) { cur = { pattern: raw.trim(), headers: {} }; rules.push(cur); continue; }
    const m = raw.trim().match(/^([^:]+):\s*(.*)$/);
    if (!m || !cur) throw new Error('_headers: cannot read the line "' + raw + '"');
    const name = m[1].trim().toLowerCase();
    // Cloudflare joins a repeated header with a comma.
    cur.headers[name] = name in cur.headers ? cur.headers[name] + ', ' + m[2] : m[2];
  }
  return rules;
}

function matches(pattern, pathname) {
  const re = new RegExp('^' + pattern.split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');
  return re.test(pathname);
}

function headersFor(pathname, rules) {
  rules = rules || parseHeaders(fs.readFileSync(FILE, 'utf8'));
  const out = {};
  for (const r of rules) {
    if (!matches(r.pattern, pathname)) continue;
    for (const [k, v] of Object.entries(r.headers)) out[k] = k in out ? out[k] + ', ' + v : v;
  }
  return out;
}

module.exports = { parseHeaders, headersFor, FILE };

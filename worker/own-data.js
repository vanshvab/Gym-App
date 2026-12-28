/* OVERHUMAN — a person's own records, read out of the account's synced snapshot (user_state).

   One reader per kind of record, for everything on the server that hands a person their own data: the Claude connector
   (worker/mcp.js) and the personal key (worker/own-api.js). Pure reads of a parsed state; nothing here writes, asks the
   network or knows who is asking. Deleted records (ST.gone, ST.extGone) are never in an answer, and neither are friends,
   photos, messages, drafts, settings, the cycle, supplements or location: no reader here looks at them.

   What came through a connected service is marked `via` (docs/legal/connection-terms.md):
     both rules       nothing from ANY connection, the owner's own Garmin key included. Every `via`, not a list of
                      names, so a service added later is out by itself.
     default          the connector's rule: of a day the Starter connection touched, what it did not bring stays (gk says
                      which readings it brought)
     {services:false} the personal key's rule: a day a connection has touched is left out whole
   A file the person exported from a service and imported here is their own file and carries no `via`. */

export const DAY = /^\d{4}-\d{2}-\d{2}$/;
const iso = d => d.toISOString().slice(0, 10);
export const addD = (s, n) => iso(new Date(Date.parse(s + 'T00:00:00Z') + n * 86400000));
export const inR = (d, r) => typeof d === 'string' && DAY.test(d) && (!r.from || d >= r.from) && (!r.to || d <= r.to);
export const r1 = v => Math.round(+v * 10) / 10;
const list = v => (Array.isArray(v) ? v : []).filter(x => x && typeof x === 'object');
const newest = (x, y) => x.date < y.date ? 1 : x.date > y.date ? -1 : 0;
const goneOf = st => { const g = st.gone && typeof st.gone === 'object' ? st.gone : {}; return (k, id) => !!g[k + ':' + id]; };

/* The snapshot as worker/index.js readState gives it → the parsed state, or null when the account keeps none. */
export async function openState(s) {
  if (!s || !s.data) return null;
  if (s.enc !== 'gzip64') return JSON.parse(s.data);
  const bin = Uint8Array.from(atob(s.data), c => c.charCodeAt(0));
  return JSON.parse(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
}

/* cat: the app's catalogue (domain/catalog.js CAT), so a catalogue movement reads as the app and the program name it
   ("Iso-Lateral Row"), not as its id. Without it, the id in words, as the personal key has always given it. */
export function exName(st, cat) {
  const custom = {}; list(st.customEx).forEach(e => { if (e.id) custom[e.id] = e.name || e.en || e.id; });
  const known = {}; (Array.isArray(cat) ? cat : []).forEach(e => { if (e && e.id && e.name) known[e.id] = e.name; });
  return id => custom[id] || known[id] || String(id || '').replace(/^s_/, '').replace(/_/g, ' ');
}
export function sessionsOf(st, r) {
  const isGone = goneOf(st);
  return list(st.sessions).filter(s => DAY.test(s.date || '') && !isGone('sess', s.id) && (!r || inR(s.date, r)));
}
/* more: an exercise done for time or distance keeps its seconds and kilometres. notes: with what the person wrote under it.
   cat: names from the catalogue (exName). */
export function sessionOut(st, s, o) {
  const nm = exName(st, o && o.cat), more = o && o.more;
  return { date: s.date, name: s.dayName || null, duration_min: +s.durationMin || null,
    exercises: list(s.entries).map(e => ({ exercise: nm(e.exId), id: e.exId,
      sets: list(e.sets).filter(x => x.done !== false).map(x => Object.assign({ kg: +x.w || 0, reps: +x.reps || 0 }, x.rir != null && x.rir !== '' ? { rir: +x.rir } : {}, x.warm ? { warmup: true } : {},
        more && +x.sec > 0 ? { seconds: +x.sec } : {}, more && +x.km > 0 ? { km: +x.km } : {})),
      note: (o && o.notes && e.note) || undefined })) };
}

/* One row a day with something logged, newest first. entries: each food too; more: with its carbs and fat. */
export function foodDays(st, r, o) {
  const isGone = goneOf(st), days = {}, entries = o && o.entries, more = o && o.more;
  list(st.food && st.food.log).forEach(x => {
    if (!inR(x.date, r) || isGone('food', x.id) || !x.per) return;
    const k = (+x.g || 0) / 100, d = days[x.date] || (days[x.date] = { date: x.date, kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, items: 0, entries: entries ? [] : undefined });
    const kc = (+x.per.kcal || 0) * k, p = (+x.per.p || 0) * k, c = (+x.per.c || 0) * k, f = (+x.per.f || 0) * k;
    d.kcal += kc; d.protein_g += p; d.carbs_g += c; d.fat_g += f; d.items++;
    if (entries) d.entries.push(Object.assign({ name: x.name, g: +x.g, meal: x.meal || null, kcal: Math.round(kc), protein_g: r1(p) }, more ? { carbs_g: r1(c), fat_g: r1(f) } : {}));
  });
  return Object.values(days).sort(newest).map(d => Object.assign(d, { kcal: Math.round(d.kcal), protein_g: r1(d.protein_g), carbs_g: r1(d.carbs_g), fat_g: r1(d.fat_g) }));
}

export const weighIns = (st, r) => list((st.profile || {}).bw).filter(b => inR(b.date, r) && +b.kg > 0).map(b => ({ date: b.date, kg: +b.kg })).sort(newest);
/* The tape: one row a day, a field per place (domain/training.js MEASURE). Named here once more because that file is a
   browser script; test/worker-own-api.test.js holds the two lists equal. Centimetres. */
export const TAPE = ['neck', 'shoulder', 'chest', 'bicepL', 'bicepR', 'forearmL', 'forearmR', 'abdomen', 'waist', 'hips', 'thighL', 'thighR', 'calfL', 'calfR'];
export const tapeRows = (st, r) => list((st.profile || {}).ms).filter(m => inR(m.date, r)).sort(newest)
  .flatMap(m => TAPE.filter(k => +m[k] > 0).map(k => ({ date: m.date, what: k, value: +m[k] })));

/* A night the person typed over the watch's (domain/activities.js dayRead): their own words, not a service's data. */
const typedNight = f => f && f.on ? { sleep: { total: ((+f.to - +f.from) % 1440 + 1440) % 1440 || 1440, typed_by_hand: true } } : {};
/* What came through Garmin's Starter connection is left out: Garmin's Developer Program Agreement (§5.2(o)) forbids
   passing it to a third party's product without Garmin's written approval. The phone marks those readings (via
   'garmin_starter', gk = which fields). A day another connection wrote names no fields, so none of it is given. With
   services:false a day a connection has touched is left out whole: a file
   imported over it later cannot be told apart field by field. */
const GK = ['rhr', 'steps', 'akcal', 'stress', 'im', 'sleep', 'hrv', 'bb'];
function strip(o, services) {
  if (o.via && o.via !== 'garmin_starter' || !services && (o.via || Array.isArray(o.gk))) return {};
  const c = Object.assign({}, o);
  if (c.via === 'garmin_starter' || Array.isArray(c.gk)) { (Array.isArray(c.gk) ? c.gk : GK).forEach(k => { delete c[k]; }); if (c.via === 'garmin_starter') delete c.dev; }
  delete c.via; delete c.at; delete c.gk; return c;
}
export function dailyRows(st, r, o) {
  const services = !o || o.services !== false, d = st.daily && typeof st.daily === 'object' ? st.daily : {}, fix = st.sleepFix && typeof st.sleepFix === 'object' ? st.sleepFix : {};
  return [...new Set(Object.keys(d).concat(Object.keys(fix).filter(k => fix[k] && fix[k].on)))].filter(k => inR(k, r)).sort().reverse()
    .map(k => Object.assign({ date: k }, strip(d[k] || {}, services), typedNight(fix[k]))).filter(x => Object.keys(x).length > 1);
}

/* The cycle, for whoever the person let see it: the days of a period, flow, tests and temperature. How she felt, symptoms
   and a mark of pregnancy are not here. The state arrives without a cycle at all unless its own consent stands
   (worker/index.js readState). */
export function cycleOut(st, r) {
  const c = st.cycle && typeof st.cycle === 'object' ? st.cycle : {}, isGone = goneOf(st), live = (l, k) => list(l).filter(x => !isGone(k, x.id) && inR(x.date || x.id, r));
  return { note: 'Not for contraception.', periods: live(c.periods, 'cyc').map(p => ({ first_day: p.date || p.id, last_day: DAY.test(p.end || '') ? p.end : null })).sort((x, y) => x.first_day < y.first_day ? 1 : -1),
    days: live(c.days, 'cycday').map(d => Object.assign({ date: d.date || d.id }, d.flow > 0 ? { flow: Math.min(3, +d.flow) } : {}, d.lh === 'pos' || d.lh === 'neg' ? { ovulation_test: d.lh === 'pos' ? 'positive' : 'negative' } : {}, d.temp > 30 && d.temp < 45 ? { temperature_c: +d.temp } : {}))
      .filter(d => Object.keys(d).length > 1).sort(newest) };
}
/* A connected service's workouts too: Wahoo's agreement forbids passing them to anyone, with consent as well; the
   others wait for a question of their own (docs/legal/connection-terms.md). What one filled in on another workout is
   left out of that workout. */
export function activityRows(st, r) {
  const isGone = goneOf(st), xg = new Set(Array.isArray(st.extGone) ? st.extGone : []);
  const own = x => { const c = Object.assign({}, x); list(x.srcs).forEach(q => { if (q.via) (q.keys || []).forEach(k => { delete c[k]; }); }); return c; };
  return list(st.activities).filter(x => !x.via && inR(x.date, r) && !isGone('act', x.id) && !xg.has(x.ext)).map(own).sort(newest);
}
export const activityOut = x => ({ date: x.date, time: x.t || null, type: x.type || null, name: x.name || null, duration_min: x.dur || null, distance_km: x.dist || null, avg_hr: x.hr || null, kcal: x.kcal || null, source: x.source || null, device: x.dev || null });

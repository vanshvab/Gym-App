/* A stand-in for the iPhone app's way to the Apple Watch (native/ios/App/App/Watch/WatchPlugin.swift), for the tests and the
   pictures: the same questions and the same answers, kept in window.__watch. It is NOT WorkoutKit: that a watch really shows
   the workout can only be seen on a watch. What WorkoutKit takes (`lost`) is as it answered on a Mac, see watch-workout.test.js.
     o.perm    'ask' | 'ok' | 'no'     what the phone's own question would answer; before it is asked the state is 'ask'
     o.asked   true: the permission was answered before
     o.max     how many planned workouts it holds; 15 is what Apple named in 2023, a Mac with macOS 26 answers 50
     o.refuse  {sport: reason}         a sport this iOS does not take
     o.slow    ms an answer takes */
module.exports = o => {
  const store = window.localStorage, KEY = '__watch';
  const w = window.__watch = Object.assign({ asked: !!o.asked, there: [], calls: [] }, JSON.parse(store.getItem(KEY) || '{}'), { calls: [] });
  const keep = () => store.setItem(KEY, JSON.stringify({ asked: w.asked, there: w.there }));
  window.Capacitor = { getPlatform: () => 'ios' };
  window.OverhumanShell = { watch: { sync: async q => {
    w.calls.push({ ask: q.ask, ids: q.list.map(p => p.id) });
    if (o.slow) await new Promise(r => setTimeout(r, o.slow));
    if (o.none) return { state: 'unsupported' };
    if (!w.asked && q.ask) w.asked = true;
    if (!w.asked) return { state: 'ask' };
    if (o.perm === 'no') return { state: 'denied' };
    const want = q.list.map(p => p.id), lost = {}, refused = {};
    w.there = w.there.filter(p => want.includes(p.id));
    q.list.forEach(p => {
      if ((o.refuse || {})[p.sport]) { refused[p.id] = o.refuse[p.sport]; return; }
      const l = new Set(); [p.warm, p.cool].concat(...p.blocks.map(b => b.steps)).forEach(s => { if (s && s.tgt && ((o.lost || {})[p.sport] || []).includes(s.tgt.t)) l.add(s.tgt.t); });
      lost[p.id] = [...l];
      if (w.there.some(q => q.id === p.id)) return;
      if (w.there.length >= (o.max || 15)) { refused[p.id] = 'full'; return; }
      w.there.push(p);
    });
    keep();
    return { state: 'ok', named: o.named !== false, on: want.filter(i => w.there.some(p => p.id === i)), lost, refused, max: o.max || 15 };
  } } };
};

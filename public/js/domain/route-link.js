/* OVERHUMAN — where a shared or pasted link points, for planning a route (Ivan, 29 Dec: «пересилати з Гугла на застосунок.
   Тобто з Google Maps або будь-куди на застосунок»).

   One reader for every way a place reaches the app: the link pasted into the route search today, and the system's
   "Share → OVERHUMAN" once the App Store app exists (docs/team/handoffs/store-app.md, "Shared places and routes"). Both hand
   the shared text to routeLinkRead() and nothing else, so the share button cannot grow a second, different reader.

   What is taken is the PLACE the person chose — never Google's route: Google's terms keep its directions inside Google Maps,
   so the way there is laid by our own router. A route made elsewhere comes as a GPX file, not through here.

   Answers one of:
     {kind:'point', lat, lon, name}   coordinates read from the link; name '' when it carries none
     {kind:'query', q, name}          a name or an address to look up in our own place search
     {kind:'short', url, name}        a short link (maps.app.goo.gl, goo.gl/maps) that only Google can open; it says nothing
                                      by itself. Opening it is a decision not taken yet (it would pass through a server)
     null                             nothing here is a place
   'dest' links (Google's directions) give their destination; their waypoints come along as `via`, each read the same way.

   Formats: Google's documented Maps URLs (developers.google.com/maps/documentation/urls: search `query`, directions
   `destination` and `waypoints`, map `center`), the older links its apps still share (`?q=`, `/place/<name>/@lat,lon` with the
   pin in `!3d…!4d…`, `/@lat,lon,zoom`), Apple Maps (`ll`, `q`, `daddr`, `address`, `coordinate`) and `geo:` (RFC 5870).
   Pure: no DOM, no network. */

/* "59.9270,10.7006" or "59.9270, 10.7006" → [lat, lon], or null when it is not a pair of coordinates on the Earth. */
function routeLinkPair(s){
  const m=/^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(String(s||''));
  if(!m)return null;
  const lat=+m[1], lon=+m[2];
  return Math.abs(lat)<=90&&Math.abs(lon)<=180?[lat,lon]:null;
}

/* A text value of a link: '+' is a space in a query string. */
function routeLinkWord(s){
  try{return decodeURIComponent(String(s||'').replace(/\+/g,' ')).trim()}catch(e){return String(s||'').trim()}
}

/* One value (a `query`, a `destination`, a `q`) as a place. */
function routeLinkValue(v,name){
  const w=routeLinkWord(v); if(!w)return null;
  const p=routeLinkPair(w);
  return p?{kind:'point',lat:p[0],lon:p[1],name:name||''}:{kind:'query',q:w,name:name||w};
}

/* The text as it was shared: often a name, an address and the link on lines of their own. The name is the first line that is
   not the link itself. */
function routeLinkRead(text){
  const t=String(text||'').trim(); if(!t)return null;
  const um=/(?:https?:\/\/|geo:)[^\s<>"']+/i.exec(t);
  const rest=um?t.replace(um[0],'').split(/\n/).map(s=>s.trim()).filter(Boolean):[];
  const name=rest[0]||'';
  if(!um){const p=routeLinkPair(t);return p?{kind:'point',lat:p[0],lon:p[1],name:''}:null}
  let raw=um[0].replace(/[.,;]+$/,'');
  /* A closing bracket ends the link only when it has no opening one in it: "(see https://…)" against geo:…(Name). */
  while(/\)$/.test(raw)&&(raw.match(/\)/g)||[]).length>(raw.match(/\(/g)||[]).length)raw=raw.slice(0,-1).replace(/[.,;]+$/,'');
  /* geo:lat,lon;u=…?q=label (RFC 5870, and the Android form) */
  if(/^geo:/i.test(raw)){
    const body=raw.slice(4), q=/[?&]q=([^&]*)/.exec(body), lbl=q?routeLinkWord(q[1]):'';
    const lm=/^(.*?)\(([^)]*)\)$/.exec(lbl);
    const at=routeLinkPair(body.split(/[;?]/)[0]);
    if(at&&!(at[0]===0&&at[1]===0))return{kind:'point',lat:at[0],lon:at[1],name:name||(lm?lm[2].trim():lbl)};
    if(lm){const p=routeLinkPair(lm[1]);if(p)return{kind:'point',lat:p[0],lon:p[1],name:name||lm[2].trim()}}
    return lbl?routeLinkValue(lbl,name):null;
  }
  let u; try{u=new URL(raw)}catch(e){return null}
  const host=u.hostname.toLowerCase(), q=k=>u.searchParams.get(k);
  if(host==='maps.app.goo.gl'||(host==='goo.gl'&&/^\/maps/.test(u.pathname)))return{kind:'short',url:raw,name:name};
  if(host==='maps.apple.com'||host==='maps.apple'){
    const nm=name||routeLinkWord(q('q')||q('name')||'');
    const at=routeLinkPair(q('coordinate')||q('ll')||'');
    if(at)return{kind:'point',lat:at[0],lon:at[1],name:nm};
    const v=q('daddr')||q('destination')||q('address')||q('q');
    return v?routeLinkValue(v,name):null;
  }
  const google=/(^|\.)google\.[a-z.]+$/.test(host)&&(/^\/maps/.test(u.pathname)||/^maps\./.test(host));
  if(!google)return null;
  /* Documented Maps URLs */
  if(q('api')==='1'){
    if(/\/dir\/?$/.test(u.pathname)){
      const d=routeLinkValue(q('destination'),name); if(!d)return null;
      const via=(q('waypoints')||'').split('|').map(w=>routeLinkValue(w,'')).filter(Boolean);
      return via.length?Object.assign(d,{via:via}):d;
    }
    if(q('query'))return routeLinkValue(q('query'),name);
    const c=routeLinkPair(q('center')||q('viewpoint')||'');
    return c?{kind:'point',lat:c[0],lon:c[1],name:name}:null;
  }
  /* What the apps still share: the place's own pin first, then a ?q=, then the middle of the view */
  const path=routeLinkWord(u.pathname);
  const pin=/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(u.pathname+u.search);
  const placeName=(/\/maps\/place\/([^/@]+)/.exec(path)||[])[1]||'';
  if(pin){const p=routeLinkPair(pin[1]+','+pin[2]);if(p)return{kind:'point',lat:p[0],lon:p[1],name:name||placeName.trim()}}
  const qq=q('q')||q('daddr')||q('query');
  if(qq)return routeLinkValue(qq,name);
  if(/\/maps\/dir\//.test(path)){const parts=path.split('/maps/dir/')[1].split('/').filter(s=>s&&s[0]!=='@'&&s.indexOf('data=')!==0);
    if(parts.length)return routeLinkValue(parts[parts.length-1],name)}
  const at=/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(path);
  if(at){const p=routeLinkPair(at[1]+','+at[2]);if(p)return{kind:'point',lat:p[0],lon:p[1],name:name||placeName.trim()}}
  return placeName?{kind:'query',q:placeName.trim(),name:name||placeName.trim()}:null;
}

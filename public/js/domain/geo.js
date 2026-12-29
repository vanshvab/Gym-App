/* OVERHUMAN — Location: where a person is from (docs/redesign/location.md).

   Ivan, 14 Dec: «Ще має бути локація. Щоб розуміти хто звідки. Береться раз. Не постійно трекати.
   Перевіряти раз на місяць чи кілька.» and «Локація для профілю. Щоб давати якісні поради навколо
   щодо турів чи якісь локальні знижки.»

   What is kept is a country and at most a city — never coordinates, never a history of places.
   Three records, all in the synced state, all decisions in the sense of data/sync.js:

     ST.profile.loc     the place, one decision taken whole:
                        {country, city, cityUk, cityId, source, confirmed, at, checkedAt}
                        city is the English name (GeoNames) or what was typed; cityUk the
                        Ukrainian name where the list has one.
                        source: 'net' (guessed from the connection, at:0 — the app's guess is
                        not a decision), 'gps', 'list', 'typed', or 'none' (removed: a value,
                        never a missing field, so it is never guessed over).
                        checkedAt: the last monthly check; moving it does not move `at`.
     ST.profile.locShare, .locOffers, .locCoach
                        the switches, each its own decision {on, at}, each directly on the
                        profile (a parent object of their own would be lost whole by an old
                        backup, and with it the decisions inside — data/sync.js guards a
                        decision only where its parent exists):
                        locShare  — visible to friends (off until turned on)
                        locOffers — offers and tips from local partners and clubs (on unless stored off; no switch
                                    on screen since Ivan, 15 Dec: they are part of the terms;
                                    an "off" stored before still holds. Objecting: remove the
                                    location, or write to us — privacy.html)
                        locCoach  — whether a coach the athlete links may see it, asked when
                                    the coach is linked (docs/team/specs/coach-accounts.md);
                                    absent until then.

   Absent records read as their defaults; only the writers below create them (a read never
   writes). Pure: no DOM, no network. */

/* Ivan, 14 Dec: «Перевіряти раз на місяць» — checked at most once in 30 days (a product decision).
   @source S25 */
const LOC_RECHECK_MS=30*24*3600*1000;
/* The connection and the time zone disagreed (a VPN): try again tomorrow, not on every open. @source S25 */
const LOC_RETRY_MS=24*3600*1000;
/* "Use my location" finds no city further away than this: the person picks it instead. @source S25 */
const LOC_NEAR_KM=300;
/* The mean Earth radius (IUGG), for the haversine distance. @source S25 */
const LOC_EARTH_KM=6371.0088;
const LOC_PREF_DEF={share:false,offers:true};
const LOC_PREF_KEY={share:'locShare',offers:'locOffers',coach:'locCoach'};

/* ---------- reading ---------- */
function locRec(st){const p=((st||ST)||{}).profile;const l=p&&p.loc;return l&&typeof l==='object'&&!Array.isArray(l)?l:null}
/* The place, or null when nothing is set (never asked, or removed). */
function locPlace(st){const l=locRec(st);return l&&l.source!=='none'&&l.country?l:null}
function locPref(k,st){
  const p=((st||ST)||{}).profile, v=p&&LOC_PREF_KEY[k]&&p[LOC_PREF_KEY[k]];
  return v&&typeof v==='object'&&typeof v.on==='boolean'?v.on:LOC_PREF_DEF[k];
}
/* The selector a future offers card reads: on unless the person said no (an "off"
   stored before 15 Dec still holds; there is no switch on screen since then).
   Off, and not offered, for anyone known to be under 18 (domain/age-policy.js,
   Ivan 15 Dec: the app opens at 16, marketing stays 18+).
   @todo where offers get picked and shown: every offer a partner pays for is labelled as an
   offer / ad and names that partner (DSA Art. 26; the Unfair Commercial Practices
   Directive's ban on hidden advertising). No user-visible text for it yet. */
function localOffersOn(st){
  if(typeof ageMinorNow==='function'&&ageMinorNow())return false;
  return locPref('offers',st)!==false;
}
/* What a friend may see: what the person set, only while sharing is on. */
function locShared(st){const p=locPlace(st);return p&&locPref('share',st)===true?{country:p.country,city:p.city||''}:null}
/* The coach's answer, for coach accounts: true, false, or null while never asked. */
function locCoachAnswer(st){const v=locPref('coach',st);return typeof v==='boolean'?v:null}
/* One account's location in one plain object — the shape the owner's admin panel reads
   (a separate spec). Nothing in it but what the person can see on their own screen. */
function locSummary(st){
  const l=locRec(st), p=locPlace(st);
  return{country:p?p.country:'',city:p?p.city||'':'',cityId:p?p.cityId||0:0,
    source:l?l.source:'',confirmed:!!(l&&l.confirmed),at:l?l.at||0:0,
    share:locPref('share',st)===true,offers:localOffersOn(st),coach:locCoachAnswer(st)};
}

/* ---------- the two signals ---------- */
/* The country of an IANA time zone (data/tz-country.js), '' when it has none (UTC, Etc/…). */
function locTzCountry(tz){tz=String(tz||'');return typeof LOC_TZ!=='undefined'&&Object.prototype.hasOwnProperty.call(LOC_TZ,tz)?LOC_TZ[tz]:''}
/* A country code as the network gives it: two capital letters; XX (unknown) and T1 (Tor) are none. */
function locCc(x){x=String(x||'').toUpperCase();return /^[A-Z]{2}$/.test(x)&&x!=='XX'&&x!=='T1'?x:''}
/* Whether the app-open check is due now. `lastTry` is the last time the two signals disagreed. */
function locDue(st,now,lastTry){
  const l=locRec(st);
  if(l&&l.source==='none')return false;
  if(now-(+lastTry||0)<LOC_RETRY_MS)return false;
  return !l||!l.country||now-(+l.checkedAt||0)>=LOC_RECHECK_MS;
}
/* What the check does with the network's country and the time zone's:
     'guess'   nothing is stored yet and both say the same country
     'checked' the stored country still fits one of them
     'ask'     both agree on another country: the person is asked, never changed silently
     'retry'   the signals disagree with each other, or one is missing (a VPN): nothing now */
function locVerdict(st,net,tz){
  net=locCc(net);tz=locCc(tz);
  const l=locRec(st);
  if(!l||!l.country)return net&&net===tz?'guess':'retry';
  if(net===l.country||tz===l.country)return'checked';
  return net&&net===tz?'ask':'retry';
}

/* ---------- the nearest city, on the phone ---------- */
/* Great-circle distance in km (haversine). */
function locKm(lat1,lon1,lat2,lon2){
  const r=Math.PI/180, dLa=(lat2-lat1)*r, dLo=(lon2-lon1)*r;
  const a=Math.sin(dLa/2)*Math.sin(dLa/2)+Math.cos(lat1*r)*Math.cos(lat2*r)*Math.sin(dLo/2)*Math.sin(dLo/2);
  return 2*LOC_EARTH_KM*Math.asin(Math.min(1,Math.sqrt(a)));
}
/* public/data/cities.json as it arrives (docs/redesign/location-data.py): grouped by country, each
   row [idStep, name, lat100, lon100, uk, popK] with the id written as the step from the one before.
   Back into the rows the search reads, [id, name, lat, lon, cc, uk, popK], biggest town first,
   each with its two names already folded for the search behind them (172 000 towns: folding them
   on every keystroke is what would make typing slow). */
function locRows(d){
  const out=[], by=d&&d.cc;
  if(!by||typeof by!=='object')return out;
  for(const cc of Object.keys(by)){
    let id=0;
    for(const r of by[cc]||[]){id+=+r[0]||0;const uk=r[4]||'';out.push([id,r[1],r[2]/100,r[3]/100,cc,uk,+r[5]||0,locFold(r[1]),uk?locFold(uk):''])}
  }
  return out.sort((a,b)=>b[6]-a[6]||a[0]-b[0]);
}
/* rows: locRows(public/data/cities.json), [id, name, lat, lon, cc, uk, popK]. */
function locNearest(rows,lat,lon){
  let best=null,bd=Infinity;
  for(const c of rows||[]){const d=locKm(lat,lon,c[2],c[3]);if(d<bd){bd=d;best=c}}
  return best&&bd<=LOC_NEAR_KM?best:null;
}
/* Search the list: name or Ukrainian name, start of a word first, then the country already
   chosen, then the bigger city. At most `max` rows. */
/* Letters that carry no accent to strip (ø is not o with a mark in Unicode): they read as the
   letters a keyboard without them would type, so «Tromso» finds Tromsø. */
const LOC_PLAIN={'\u00f8':'o','\u00e6':'ae','\u0153':'oe','\u00df':'ss','\u0142':'l','\u0111':'d','\u00f0':'d','\u00fe':'th','\u0131':'i'};
function locFold(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[\u2019'\u02bc`]/g,'').replace(/\u0451/g,'\u0435')   // ё reads as е to a search
  .replace(/[\u00f8\u00e6\u0153\u00df\u0142\u0111\u00f0\u00fe\u0131]/g,ch=>LOC_PLAIN[ch])}
function locFind(rows,q,cc,max){
  q=locFold(q).trim(); if(!q)return[];
  max=max||30;
  /* rows come biggest first (locRows), so each of the four ranks keeps that order as it fills,
     and once the best rank holds `max` towns nothing later can come before them. */
  const rank=[[],[],[],[]];
  for(const c of rows||[]){
    const a=c.length>7?c[7]:locFold(c[1]), b=c.length>7?c[8]:c[5]?locFold(c[5]):'';
    const ia=a.indexOf(q), ib=b?b.indexOf(q):-1;
    if(ia<0&&ib<0)continue;
    const start=ia===0||ib===0||(ia>0&&/[\s-]/.test(a[ia-1]))||(ib>0&&/[\s-]/.test(b[ib-1]));
    rank[(start?0:2)+(cc&&c[4]===cc?0:1)].push(c);
    if(rank[0].length>=max)break;
  }
  return rank[0].concat(rank[1],rank[2],rank[3]).slice(0,max);
}

/* The countries of Europe (UN M49, with Cyprus and Kosovo). */
const LOC_EUROPE=' AL AD AT AX BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SJ SK SM UA VA XK ';
const locEurope=cc=>LOC_EUROPE.indexOf(' '+cc+' ')>=0;
/* Places to look at on a map (Ivan, 23 Dec: «європа, норвегія»). at: {lat, lon} of the person or null; home: the country the
   map begins with. The start of a word before the middle of one; then, with no place known, `home`, the rest of Europe, the
   others, bigger first; from a place in Europe, Europe and what is within LOC_NEAR_KM, then the others, and from a place
   outside it everything, nearest first. In each of these a full name stands before a beginning, and the biggest place
   whose full name was typed is never crowded out of the list. */
function locPlaces(rows,q,at,home,max){
  const f=locFold(q).trim(); if(!f)return[];
  const key=at?at.lat+','+at.lon:'', was=locPlaces.near;                                  // found once for a place, not on every letter
  if(at&&!(was&&was.key===key&&was.rows===rows)){const me=locNearest(rows,at.lat,at.lon);locPlaces.near={key:key,rows:rows,far:!(me&&locEurope(me[4]))}}
  const far=at&&locPlaces.near.far;
  const hit=locFind(rows,q,'',1e9).map(function(c){
    const names=[c[7],c[8]], d=at?locKm(at.lat,at.lon,c[2],c[3]):-c[6];
    return{c:c,d:d,mid:names.some(n=>n&&(n.indexOf(f)===0||/[\s-]/.test(n[n.indexOf(f)-1]||'')))?0:1,full:names.indexOf(f)>=0?0:1,
      g:at?(far||d<=LOC_NEAR_KM||locEurope(c[4])?0:2):c[4]===home?0:locEurope(c[4])?1:2};
  }).sort((a,b)=>a.mid-b.mid||a.g-b.g||a.full-b.full||a.d-b.d);
  const top=hit.slice(0,max), full=hit.filter(x=>!x.full).sort((a,b)=>b.c[6]-a.c[6])[0];
  if(full&&!top.some(x=>!x.full&&x.c[6]===full.c[6]))top[top.length-1]=full;
  return top.map(x=>x.c);
}

/* ---------- writing: the only places the records are made ---------- */
/* A place the person chose. Coordinates never come here: only what the person can read. */
function locSetPlace(o){
  const now=Date.now(), cc=locCc(o&&o.country);
  if(!cc)return false;
  const src=['gps','list','typed'].indexOf(o.source)>=0?o.source:'list';
  ST.profile.loc={country:cc,city:String(o.city||'').trim().slice(0,80),cityUk:String(o.cityUk||'').slice(0,80),
    cityId:+o.cityId||0,source:src,confirmed:1,at:now,checkedAt:now};
  save();return true;
}
/* Removed: a value with its time, so it travels and is never guessed over. */
function locClear(){
  const now=Date.now();
  ST.profile.loc={country:'',city:'',cityUk:'',cityId:0,source:'none',confirmed:1,at:now,checkedAt:now};
  save();
}
/* The guess from the connection, only where nothing was ever decided. Not stamped: at 0, any
   decision of the person's on another device is newer. */
function locGuess(cc,now){
  cc=locCc(cc); if(!cc||locRec())return false;
  ST.profile.loc={country:cc,city:'',cityUk:'',cityId:0,source:'net',confirmed:0,at:0,checkedAt:now||Date.now()};
  save();return true;
}
/* The monthly check found it still fits, or the question was put: not asked again for 30 days.
   `confirm`: the person said "Yes, still here" — a decision, so it is stamped. */
function locChecked(now,confirm){
  const l=locRec(); if(!l)return;
  now=now||Date.now();
  const n=Object.assign({},l,{checkedAt:now});
  if(confirm){n.confirmed=1;n.at=now}
  ST.profile.loc=n; save();
}
/* A switch: share, offers, coach. Stored as a value with `at`, never deleted. */
function locPrefSet(k,on){
  if(!LOC_PREF_KEY[k])return;
  ST.profile[LOC_PREF_KEY[k]]={on:!!on,at:stampAt()};
  save();
}

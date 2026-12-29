/* OVERHUMAN — finding an address for a route on the phone (Ivan, 29 Dec: «знайти на карті… всі адреси має»).

   The streets of Norway (Kartverket's address register, scripts/maps/build_addresses.py) are fetched once as one list;
   the numbers of a street come with its square. What is typed never leaves the phone.

   routeFindParse(text)            {words, nr, town}: "Nobels gate 32B, Oslo" -> words "nobels gate", nr "32B", town "oslo"
   routeFind(index, text, near)    up to 8 streets [{row, name, town, muni, lat, lon, nr}] best first; near [lat, lon] or null
   routeFindNumber(sq, row, nr, ix) [lat, lon] of that house number in its square file (ix: the street list), or null

   Pure: no DOM, no network. */

/* Streets shown for one search. @source S602 */
const ROUTE_FIND_MAX=8;

/* Lower case, and the letters people type without: å a, ø o, æ ae, é e. Ukrainian letters stay as typed. */
function routeFindFold(s){
  return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/ø/g,'o').replace(/æ/g,'ae').replace(/ß/g,'ss').replace(/\s+/g,' ').trim();
}

function routeFindParse(text){
  const raw=String(text||'').trim(), parts=raw.split(',');
  let head=parts[0], town=parts.slice(1).join(' ');
  const m=/^(.*?)\s+(\d+\s?[a-zA-Z]?)$/.exec(head.trim());
  const nr=m?m[2].replace(/\s/g,'').toUpperCase():'';
  if(m)head=m[1];
  return{words:routeFindFold(head),nr:nr,town:routeFindFold(town)};
}

function routeFind(index,text,near){
  const q=routeFindParse(text); if(q.words.length<2||!index||!index.rows)return[];
  const words=q.words.split(' '), out=[];
  index.rows.forEach(function(r,i){
    const name=routeFindFold(r[0]);
    if(!words.every(w=>name.split(' ').some(p=>p.indexOf(w)===0)||name.indexOf(w)===0))return;
    const town=routeFindFold(r[1]), muni=routeFindFold(r[2]);
    if(q.town&&town.indexOf(q.town)!==0&&muni.indexOf(q.town)!==0)return;
    const lat=r[3]/1e5, lon=r[4]/1e5;
    const d=near?routeDist(near,[lat,lon]):Infinity;
    /* the name as typed first, then the one that starts so, then the nearer, then by name */
    const score=name===q.words?0:name.indexOf(q.words)===0?1:2;
    out.push({row:i,name:r[0],town:r[1],muni:r[2],lat:lat,lon:lon,nr:q.nr,score:score,d:d});
  });
  out.sort((a,b)=>a.score-b.score||a.d-b.d||a.name.localeCompare(b.name)||a.town.localeCompare(b.town));
  return out.slice(0,ROUTE_FIND_MAX).map(x=>({row:x.row,name:x.name,town:x.town,muni:x.muni,lat:x.lat,lon:x.lon,nr:x.nr}));
}

function routeFindNumber(sq,row,nr,index){
  const list=sq&&sq.s&&sq.s[row]; if(!list)return null;
  const want=String(nr||'').toUpperCase(), r=index&&index.rows[row];
  const hit=list.find(n=>String(n[0]).toUpperCase()===want); if(!hit||!r)return null;
  return[(r[3]+hit[1])/1e5,(r[4]+hit[2])/1e5];
}

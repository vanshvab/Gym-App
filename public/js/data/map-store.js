/* OVERHUMAN — the map's files: where they come from and what stays on the phone

   One PMTiles file for the map, one for the heights, and small files of routes by square, all ours, on our own address
   (/api/map/…, worker/map.js). The phone reads the parts it needs with range requests; nothing about the person goes
   with them, and the position never does.

   Offline: a saved route keeps its line and every tile round it in IndexedDB. A tile is looked for there first. The own
   GPX files live there too, per owner of the phone's state, as the photos do (data/photos.js).

   No DOM here. */
const MAP_BASE='/api/map/';
const MAP_PMJS='/js/vendor/pmtiles-4.5.0.js';
const MAP_DB='overhuman-maps';
const MAP_Z={base:[6,14],dem:[6,12]};

/* ---------- the phone's own store ---------- */
function mapDB(){
  if(!mapDB.p)mapDB.p=new Promise(function(ok,no){
    if(typeof indexedDB==='undefined'){no(new Error('no indexedDB'));return}
    const r=indexedDB.open(MAP_DB,1);
    r.onupgradeneeded=function(){r.result.createObjectStore('tiles');r.result.createObjectStore('kv')};
    r.onsuccess=function(){ok(r.result)};
    r.onerror=function(){mapDB.p=null;no(r.error)};
  });
  return mapDB.p;
}
function mapTx(store,mode,fn){
  return mapDB().then(db=>new Promise(function(ok,no){
    const tx=db.transaction(store,mode), rq=fn(tx.objectStore(store));
    tx.oncomplete=()=>ok(rq&&rq.result); tx.onerror=tx.onabort=()=>no(tx.error);
  }));
}
const mapKv=k=>mapTx('kv','readonly',s=>s.get(k)).catch(()=>undefined);
const mapKvPut=(k,v)=>mapTx('kv','readwrite',s=>s.put(v,k));
const mapKvDel=k=>mapTx('kv','readwrite',s=>s.delete(k)).catch(()=>{});
const mapKeys=()=>mapTx('kv','readonly',s=>s.getAllKeys()).catch(()=>[]);

/* ---------- files by name, network first, the kept copy without it ---------- */
const MAP_MEM={};
function mapJson(name){
  if(!MAP_MEM[name])MAP_MEM[name]=fetch(MAP_BASE+name).then(function(r){
    if(r.status===404)return null;
    if(!r.ok)throw new Error('map '+r.status);
    return r.json();
  }).then(function(d){if(d)mapKvPut('f/'+name,d).catch(()=>{});return d},
    e=>mapKv('f/'+name).then(function(d){MAP_MEM[name]=null;if(d)return d;throw e}));
  return MAP_MEM[name];
}
/* {v, world: the whole world far out, areas:[{id, box:[w,s,e,n], base, dem}], cells:['osm/10_119'…]} */
const mapIndex=()=>mapJson('index.json');

/* The rows of every square round a place, each with its credit and square. */
async function mapRoutes(at){
  const ix=await mapIndex(); if(!ix)return[];
  const want=routeCells(at), names=[];
  (ix.cells||[]).forEach(c=>{if(want.indexOf(c.split('/')[1])>=0)names.push(c)});
  const got=await Promise.all(names.map(c=>mapJson('routes/'+c+'.json')));
  const seen={}, out=[];
  got.forEach((d,i)=>((d&&d.rows)||[]).forEach(o=>{if(!seen[o.id]){seen[o.id]=1;out.push(Object.assign({c:names[i].split('/')[1],by:d.by},o))}}));
  return out;
}
/* One route by its id and square: the kept copy, else its file. */
async function mapRoute(id,c){
  const kept=await mapKv('off/'+id); if(kept&&kept.row)return kept.row;
  if(String(id).indexOf('own:')===0)return(await mapKv(mapOwnKey(id)))||null;
  if(!c)return null;
  const d=await mapJson('routes/'+String(id).split(':')[0]+'/'+c+'.json');
  const o=((d&&d.rows)||[]).find(x=>x.id===id);
  return o?Object.assign({c:c,by:d.by},o):null;
}
/* Every route's name, for the search: [{id, n, k, c, km, up, lvl, f, near:{lat, lon}}] */
async function mapNames(){
  const d=await mapJson('routes/names.json');
  if(!mapNames.d||mapNames.d!==d){mapNames.d=d;mapNames.r=((d&&d.rows)||[]).map(r=>({id:r[0],n:r[1],k:r[2],c:r[3],km:r[4],up:r[5],lvl:r[6],f:r[7]?[r[8],r[7]-1]:null,easy:r[9],lon:r[10],lat:r[11],down:r[12],at:r[13]||'',key:searchFold(r[1]+' '+(r[8]||'')+' '+(r[13]||''))}))}
  return mapNames.r;
}
const searchFold=s=>String(s).toLowerCase().replace(/ø/g,'o').replace(/æ/g,'ae').replace(/å/g,'a').normalize('NFD').replace(/[\u0300-\u036f]/g,'');

/* ---------- own files ---------- */
const mapOwnKey=id=>'own/'+(photoOwner()?'@'+photoOwner()+'/':'')+id;
const mapOwnPut=row=>mapKvPut(mapOwnKey(row.id),row);
const mapOwnDel=id=>mapKvDel(mapOwnKey(id));

/* ---------- tiles ---------- */
const mapTileXY=(lon,lat,z)=>{const n=1<<z,s=Math.sin(Math.max(-85,Math.min(85,lat))*Math.PI/180);
  return[Math.min(n-1,Math.max(0,Math.floor((lon+180)/360*n))),Math.min(n-1,Math.max(0,Math.floor((.5-Math.log((1+s)/(1-s))/(4*Math.PI))*n)))]};
function mapInBox(b,z,x,y){const a=mapTileXY(b[0],b[3],z),c=mapTileXY(b[2],b[1],z);return x>=a[0]&&x<=c[0]&&y>=a[1]&&y<=c[1]}
const MAP_PM={};
const mapPm=file=>MAP_PM[file]||(MAP_PM[file]=new pmtiles.PMTiles(new URL(MAP_BASE+file,location.href).href));
/* One tile, unpacked: kept on the phone, else from the file of the area it lies in; null where there is none. */
async function mapTile(kind,z,x,y,signal){
  const k=kind+'/'+z+'/'+x+'/'+y;
  const kept=await mapTx('tiles','readonly',s=>s.get(k)).catch(()=>null); if(kept)return kept;
  const ix=await mapIndex();
  if(kind==='world'){const r=ix&&ix.world?await mapPm(ix.world).getZxy(z,x,y,signal):null;return r&&r.data||null}
  for(const a of (ix&&ix.areas)||[])if(a[kind]&&mapInBox(a.box,z,x,y)){
    const r=await mapPm(a[kind]).getZxy(z,x,y,signal); if(r&&r.data&&r.data.byteLength)return r.data;
  }
  return null;
}
/* Every tile the line runs through, and the ones beside it on the closest zooms, so the edge of the screen is not empty. */
function mapTilesOf(pts){
  const out=[];
  Object.keys(MAP_Z).forEach(kind=>{for(let z=MAP_Z[kind][0];z<=MAP_Z[kind][1];z++){
    const set={}, w=z>=11?1:1, n=1<<z;
    pts.forEach((p,i)=>{
      const q=pts[i+1]||p, m=Math.max(1,Math.ceil(locKm(p.lat,p.lon,q.lat,q.lon)*4));
      for(let j=0;j<m;j++){const t=mapTileXY(p.lon+(q.lon-p.lon)*j/m,p.lat+(q.lat-p.lat)*j/m,z);
        for(let a=-w;a<=w;a++)for(let b=-w;b<=w;b++)if(t[0]+a>=0&&t[0]+a<n&&t[1]+b>=0&&t[1]+b<n)set[(t[0]+a)+'/'+(t[1]+b)]=1}
    });
    Object.keys(set).forEach(s=>out.push(kind+'/'+z+'/'+s));
  }});
  return out;
}
/* Keep a route and its map on this phone. step(0…1) as it goes. → bytes kept. Fails whole: with a hole in it the
   record is not written, and the tiles that came are only a warmer cache. */
async function mapSave(row,pts,step){
  await loadScript(MAP_PMJS,'pmtiles');
  const keys=mapTilesOf(pts); let i=0,n=0,bytes=0;
  const one=async function(){
    while(i<keys.length){
      const k=keys[i++], p=k.split('/'), d=await mapTile(p[0],+p[1],+p[2],+p[3]);
      if(d){await mapTx('tiles','readwrite',s=>s.put(d,k));bytes+=d.byteLength}
      n++; if(step)step(n/keys.length);
    }
  };
  await Promise.all([one(),one(),one(),one()]);
  await mapKvPut('off/'+row.id,{row:row,keys:keys,bytes:bytes});
  return bytes;
}
/* Let a saved route go: its tiles too, but not the ones another saved route still needs. */
async function mapDrop(id){
  const me=await mapKv('off/'+id); if(!me)return;
  const rest={};
  for(const k of await mapKeys())if(String(k).indexOf('off/')===0&&k!=='off/'+id){const o=await mapKv(k);((o&&o.keys)||[]).forEach(x=>{rest[x]=1})}
  await mapTx('tiles','readwrite',s=>{me.keys.forEach(k=>{if(!rest[k])s.delete(k)})});
  await mapKvDel('off/'+id);
}
const mapSaved=async()=>(await mapKeys()).filter(k=>String(k).indexOf('off/')===0).map(k=>String(k).slice(4));

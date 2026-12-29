/* OVERHUMAN — the files a planned route is laid on, and the addresses searched for one (Ivan, 29 Dec: «Воно всі маршрути
   має, правильно, всі адреси має»).

   Both are open data built by scripts/maps/ and served as they are from /api/map/ (worker/map.js): the roads, cycle
   paths and trails of a square (build_route_graph.py, © OpenStreetMap contributors, ODbL, via Overture) and Kartverket's
   address register (build_addresses.py, CC BY 4.0). The phone fetches whole squares, so nothing says where in a square
   the person is or goes; a fetched square is kept for the next time and for no connection (mapJson, data/map-store.js).

   No DOM here. */
const RTF_SQ=[0.25,0.5], RTF_PAD=0.03, RTF_MAX=16;
const rtfKey=(lat,lon)=>(Math.floor(lat/RTF_SQ[0])*RTF_SQ[0]).toFixed(2)+'_'+(Math.floor(lon/RTF_SQ[1])*RTF_SQ[1]).toFixed(2);
/* The squares round a few points, a little past them so a road that bends out of the box is still there. */
function rtfKeys(pts){
  const la=pts.map(p=>p.lat), lo=pts.map(p=>p.lon), out=[];
  const s=Math.min.apply(null,la)-RTF_PAD, n=Math.max.apply(null,la)+RTF_PAD, w=Math.min.apply(null,lo)-RTF_PAD*2, e=Math.max.apply(null,lo)+RTF_PAD*2;
  for(let y=Math.floor(s/RTF_SQ[0])*RTF_SQ[0];y<n;y+=RTF_SQ[0])
    for(let x=Math.floor(w/RTF_SQ[1])*RTF_SQ[1];x<e;x+=RTF_SQ[1])out.push(rtfKey(y+1e-9,x+1e-9));
  return out;
}
let RTF_G=null;    // one graph, grown square by square; {g, has:{key:1}}
/* A route through the points, by 'bike' or 'run'. Throws 'far' (more squares than a phone should hold), 'none' (no
   square there yet: outside the map) or the fetch's error; null when the points are not joined by any way. */
async function rtfLay(pts,profile){
  const keys=rtfKeys(pts); if(keys.length>RTF_MAX)throw new Error('far');
  const ix=await mapJson('route/index.json'); if(!ix||!ix.files)throw new Error('none');
  if(pts.some(p=>!ix.files[rtfKey(p.lat,p.lon)]))throw new Error('none');      // a start or finish off our map
  const want=keys.filter(k=>ix.files[k]);
  if(!RTF_G||Object.keys(RTF_G.has).length+want.length>RTF_MAX*2)RTF_G={g:routeGraph(),has:{}};
  const G=RTF_G, got=await Promise.all(want.filter(k=>!G.has[k]).map(k=>mapJson('route/'+k+'.json').then(d=>[k,d])));
  got.forEach(x=>{if(x[1]&&!G.has[x[0]]){routeGraphAdd(G.g,x[1]);G.has[x[0]]=1}});
  let all=null;
  for(let i=1;i<pts.length;i++){
    const r=routePlan(G.g,[pts[i-1].lat,pts[i-1].lon],[pts[i].lat,pts[i].lon],profile); if(!r)return null;
    if(!all){all=r;continue}
    const off=all.m; all={pts:all.pts.concat(r.pts.slice(1)),m:all.m+r.m,ele:all.ele&&r.ele?all.ele.concat(r.ele.slice(1)):null,
      steps:all.steps.filter(s=>s.dir!=='arrive').concat(r.steps.map(s=>Object.assign({},s,{at:s.at+off})))};
  }
  return all;
}
/* the streets of Norway, one list; the numbers of a street come with its square */
const rtfStreets=()=>mapJson('addr/streets.json');
async function rtfNumber(street,nr){
  const ix=await rtfStreets(), r=ix&&ix.rows[street.row]; if(!r||!nr)return null;
  const sq=await mapJson('addr/'+rtfKey(r[3]/1e5,r[4]/1e5)+'.json');
  return routeFindNumber(sq,street.row,nr,ix);
}

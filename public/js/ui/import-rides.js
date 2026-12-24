/* OVERHUMAN — workout files in the import: the card before writing, and the result
   The rest of the import screen is ui/screen-import.js; this draws the one kind
   of file that is not a table. Text: data/strings/imp.js. */

Object.defineProperty(KIND_N,'rides',{enumerable:true,get:function(){return t('imp.ridesKind')}});

const RIDE_SPORTS=['bike','run','swim','hike','walk','other'];
const rideLine=a=>fmtD(a.date)+(a.t?' '+a.t:'')+' · '+tr((ACT[a.type]||ACT.other).n)+' · '+(a.dist?t('acts.km',{v:fmtNum(Math.round(a.dist*10)/10)})+' · ':'')+actTime(a.dur);
function ridesPreviewCard(f,pf){
  const n=pf.n, p=f.parcel, no=p.no, line=(s,cls)=>s?'<div class="tiny '+(cls||'muted')+'">'+esc(s)+'</div>':'';
  const types=Object.keys(p.n.byType).sort((a,b)=>p.n.byType[b]-p.n.byType[a]).map(k=>tr((ACT[k]||ACT.other).n)+': '+p.n.byType[k]).join(' · ');
  const parts=['<b class="sm">'+esc(p.n.files>1?t('imp.ridesTitleN'):t('imp.ridesTitle'))+' · '+esc(f.app)+'</b>',
    '<div class="tiny dim" style="overflow-wrap:anywhere">'+esc(f.name)+(p.from?' · '+esc(fmtSpan(p.from,p.to)):'')+'</div>'];
  if(types)parts.push(line(types));
  parts.push(line(n.acts?t('imp.ridesAdd',{n:n.acts}):t('imp.ridesNone'),''));
  if(n.filled)parts.push(line(t('imp.ridesFilled',{n:n.filled})));
  if(n.same)parts.push(line(t('imp.ridesSame',{n:n.same})));
  if(n.charts)parts.push(line(t('imp.ridesCharts',{n:n.charts}),''));
  if(n.twice)parts.push(line(t('imp.ridesTwice',{n:n.twice})));
  if(n.nosport)parts.push(line(t('imp.ridesSport',{n:n.nosport})),uiChips(RIDE_SPORTS.map(k=>[k,tr(ACT[k].n)]),IMP.choices['rides:sport']||'other','ridesSport'));
  if(n.maybe)parts.push(line(t('imp.ridesMaybe',{n:n.maybe}),''),
    pf.maybe.slice(0,3).map(m=>line(t('imp.ridesPair',{a:rideLine(m.a),b:rideLine(m.was)}))).join(''),
    uiChips([['skip',t('imp.ridesSkip')],['join',t('imp.ridesJoin')],['add',t('imp.ridesBoth')]],IMP.choices['rides:maybe']||'skip','ridesMaybe'));
  if(n.gone)parts.push(line(t('imp.ridesGone',{n:n.gone})));
  if(p.n.strength)parts.push(line(t('imp.ridesStrength')));
  if(no.date)parts.push(line(t('imp.ridesNo_date',{n:no.date})));
  if(no.other)parts.push(line(t('imp.ridesNo_other',{n:no.other})));
  if(no.skip)parts.push(line(t('imp.ridesNo_skip',{n:no.skip})));
  if(no.short)parts.push(line(t('imp.ridesNo_short',{n:no.short})));
  if(no.cut)parts.push(line(t('imp.ridesCut',{n:no.cut})));
  if(no.unread)parts.push(line(t('imp.ridesNo_unread',{n:no.unread})));
  return'<div class="card" id="imp_rides" style="margin-top:12px">'+uiStack.apply(null,parts)+'</div>';
}
function ridesSport(k){if(!IMP)return;IMP.choices['rides:sport']=k;importPreviewSheet()}
function ridesMaybe(k){if(!IMP)return;IMP.choices['rides:maybe']=k;importPreviewSheet()}
/* something to write: new workouts, or details for those already here */
const ridesNews=n=>n.acts+n.filled+(n.charts||0);
function ridesResultHtml(r){
  const n=r.n;
  return'<div class="card" id="imp_rides_done" style="margin-top:12px">'+uiStack('<b class="sm">'+esc(t('imp.ridesAdded',{n:n.acts}))+'</b>',
    n.filled?'<div class="tiny muted">'+esc(t('imp.ridesFilledDone',{n:n.filled}))+'</div>':'',
    n.charts?'<div class="tiny muted">'+esc(t('imp.ridesChartsDone',{n:n.charts}))+'</div>':'')+'</div>';
}

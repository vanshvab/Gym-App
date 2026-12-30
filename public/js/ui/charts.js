/* OVERHUMAN — charts
   Hand-drawn SVG. No chart library ships with the app.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- svg charts ---------- */
function lineChart(pts,opt){
  opt=opt||{};
  if(pts.length<2)return'<p class="muted sm center" style="padding:18px 0">Потрібно щонайменше 2 записи</p>';
  const W=opt.w||320,H=opt.h||130,L=38,R=8,T=12,B=22;   // w, h: the box's own size where it has one (ui/desk-pages.js)
  const vals=pts.map(p=>p.v), mx=Math.max.apply(null,vals), mn=Math.min.apply(null,vals);
  /* The axis never spans less than 6% of the values it shows. Fitted tight
     to the data, a 1% rise in an e1RM filled the whole height and read as a
     breakthrough; the slope has to be honest about how big the change is. */
  const mid=(mx+mn)/2, minSpan=Math.max(Math.abs(mid)*0.06,1);
  const span=Math.max(mx-mn,minSpan), lo=mid-span/2, hi=mid+span/2, pad=span*0.12;
  const y0=lo-pad,y1=hi+pad;
  const X=i=>L+i*(W-L-R)/(pts.length-1);
  const Y=v=>T+(1-(v-y0)/(y1-y0))*(H-T-B);
  const d=pts.map((p,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(p.v).toFixed(1)).join(' ');
  const area=d+' L '+X(pts.length-1).toFixed(1)+' '+(H-B)+' L '+L+' '+(H-B)+' Z';
  /* Enough decimals to tell the three gridlines apart. Bodyweight over two
     weeks spans about a kilogram, and rounding to whole numbers printed
     "85 / 84 / 84" — two labels claiming the same value at two heights. */
  const dec=(y1-y0)>=6?0:((y1-y0)>=1.2?1:2);
  let g='';[0,.5,1].forEach(f=>{const v=y0+(y1-y0)*f,y=Y(v).toFixed(1);
    g+='<line x1="'+L+'" y1="'+y+'" x2="'+(W-R)+'" y2="'+y+'" stroke="currentColor" stroke-width=".5" opacity=".18"/>'+
       '<text x="'+(L-5)+'" y="'+(+y+3.5)+'" font-size="12" text-anchor="end" fill="var(--fg-3)">'+fmtFix(v,dec)+'</text>'});
  let lbl='';[0,pts.length-1].forEach(i=>{if(pts.length<2)return;
    lbl+='<text x="'+X(i).toFixed(1)+'" y="'+(H-6)+'" font-size="12" text-anchor="'+(i?'end':'start')+'" fill="var(--fg-3)">'+esc(pts[i].l)+'</text>'});
  const dots=pts.map((p,i)=>'<circle cx="'+X(i).toFixed(1)+'" cy="'+Y(p.v).toFixed(1)+'" r="'+(i===pts.length-1?3.4:2)+'" fill="var(--hi)"/>').join('');
  /* Marks: a vertical line at the points named in opt.mark, by index. The
     cycle uses them to put the first day of a period on the weight chart,
     which is the only honest way to show the relation — the reader sees the
     bump land on the mark, or sees that it does not, rather than being told
     a number the evidence does not support. */
  let mk='';
  (opt.mark||[]).forEach(function(m){
    const i=typeof m==='number'?m:m.i;
    if(!(i>=0&&i<pts.length))return;
    const x=X(i).toFixed(1);
    mk+='<line x1="'+x+'" y1="'+T+'" x2="'+x+'" y2="'+(H-B)+'" stroke="'+(m.c||'var(--bad)')+
      '" stroke-width="1" stroke-dasharray="2 3" opacity=".75"/>';
  });
  return'<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(opt.label||'Графік')+'" style="color:var(--fg-2)">'+
    g+/* A flat slab under the line read as a bar; the line is the data. */
    '<path d="'+area+'" fill="var(--hi)" opacity=".06"/>'+
    mk+'<path d="'+d+'" fill="none" stroke="var(--hi)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>'+dots+lbl+'</svg>';
}
/* A column chart that can be read at arm's length on a phone.
   What was wrong with the old one, all of it a matter of size: a 320x120
   viewBox stretched to 358px wide renders 8px type at about 9px, and ten
   x-labels on a 320-unit axis collide into a grey smear. The reader could
   see that something went up and could not tell by how much or when.

   So: taller, type at a size that survives the scaling, labels thinned to
   what fits rather than all of them, and the value written on the bar —
   because the question is almost always "how many" and reading it off an
   axis is work the chart can do instead. */
function barChart(items,opt){
  opt=opt||{};
  if(!items.length)return'<p class="muted sm center">Немає даних</p>';
  const n=items.length;
  /* No left gutter any more. The y-axis used to carry its own numbers, which
     said the same thing as the number written on top of each bar and cost 30
     units of a 320-unit width to say it. The bars got that width instead. */
  const W=320,H=opt.h||148,L=2,R=2,T=18,B=22;
  const mx=Math.max.apply(null,items.map(i=>i.v))||1;
  const step=(W-L-R)/n, bw=Math.min(step*0.64,22);
  const y0=H-B, span=y0-T;
  let g='<line x1="'+L+'" y1="'+y0+'" x2="'+(W-R)+'" y2="'+y0+'" stroke="currentColor" stroke-width=".7" opacity=".22"/>';
  [0.5,1].forEach(f=>{const y=(T+(1-f)*span).toFixed(1);
    g+='<line x1="'+L+'" y1="'+y+'" x2="'+(W-R)+'" y2="'+y+'" stroke="currentColor" stroke-width=".5" opacity=".11"/>'});
  /* Labels are thinned from the RIGHT, not the left. Keeping the first and
     the last and then every Nth from the start put a label next to the last
     one whenever n-1 was not a multiple of N, and the two collided into a
     smear — "23 лис30 лист." is what that looks like. Anchoring the run at
     the last bar cannot produce a neighbour. */
  const everyN=Math.max(1,Math.ceil(n/(W/58)));
  const bars=items.map((it,i)=>{
    const h=Math.max(it.v>0?2:0,(it.v/mx)*span), x=L+i*step+(step-bw)/2, y=y0-h;
    const show=(n-1-i)%everyN===0;
    const lab=it.v>0&&(opt.values!==false)
      ? '<text x="'+(x+bw/2).toFixed(1)+'" y="'+(y-5).toFixed(1)+'" font-size="12" text-anchor="middle" fill="currentColor" opacity=".9">'+it.v+'</text>'
      : '';
    /* The end labels are pulled inside the box so they are not half cut off
       by it: the first hangs off the left edge and the last off the right. */
    const cx=x+bw/2, anch=i===0&&cx<22?'start':(i===n-1&&cx>W-22?'end':'middle');
    const lx=anch==='start'?L:(anch==='end'?W-R:cx);
    return'<rect x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+Math.max(0,h).toFixed(1)+
      '" rx="3" fill="'+(it.c||'var(--hi)')+'"/>'+lab+
      (show?'<text x="'+lx.toFixed(1)+'" y="'+(H-7)+'" font-size="12" text-anchor="'+anch+'" fill="var(--fg-3)">'+esc(it.l)+'</text>':'');
  }).join('');
  return'<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(opt.label||'Графік')+'" style="color:var(--fg-2)">'+g+bars+'</svg>';
}

/* ---------- bento components ---------- */

/* Progress ring with the figure inside it. pct is 0..100. */
function ring(pct,label,col){
  const r=26, C=2*Math.PI*r, p=clamp(pct,0,100);
  return'<div class="ring"><svg viewBox="0 0 62 62" width="62" height="62" aria-hidden="true">'+
    '<circle cx="31" cy="31" r="'+r+'" fill="none" stroke="var(--tile-2)" stroke-width="4"/>'+
    '<circle cx="31" cy="31" r="'+r+'" fill="none" stroke="'+(col||'var(--hi)')+'" stroke-width="4"'+
    ' stroke-linecap="round" stroke-dasharray="'+C.toFixed(1)+'" stroke-dashoffset="'+(C*(1-p/100)).toFixed(1)+'"/>'+
    '</svg><b>'+esc(label)+'</b></div>';
}

/* Three months of activity as a dot grid: one dot per day, four rows. */
/* The last n months of days, a week to a column and a weekday to a row —
   the shape every calendar heat map has, because the eye reads the pattern
   off the rows: training on Mondays and Thursdays looks like two stripes.
   The old grid packed each month into four rows of its own, which put
   Tuesday under Friday and made the picture mean nothing. */
function dotMonths(n){
  const now=new Date(), end=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const first=new Date(now.getFullYear(),now.getMonth()-(n-1),1);
  const start=new Date(first); start.setDate(start.getDate()-((start.getDay()+6)%7)); // back to Monday
  const weeks=[]; let cur=[];
  for(const d=new Date(start); d<=end; d.setDate(d.getDate()+1)){
    cur.push(new Date(d));
    if(cur.length===7){weeks.push(cur);cur=[]}
  }
  if(cur.length)weeks.push(cur);
  const days={}, moved={};
  ST.sessions.forEach(s=>{days[s.date]=1});
  if(typeof acts==='function')acts().forEach(a=>{moved[a.date]=1});
  let cells='',labs='',seen=-1;
  weeks.forEach(function(w){
    /* One label per month, over the column where that month starts. */
    const m=w.find(d=>d.getDate()<=7);
    if(m&&m.getMonth()!==seen){seen=m.getMonth();
      labs+='<div class="mo">'+m.toLocaleDateString(LOC(),{month:'short'}).replace(/\.$/,'')+'</div>'}
    else labs+='<div class="mo"></div>';
    for(let i=0;i<7;i++){
      const d=w[i];
      if(!d){cells+='<i class="gap"></i>';continue}
      const ds=iso(d);
      cells+='<i class="'+(days[ds]?'on':(moved[ds]?'mv':''))+'" title="'+ds+'"></i>';
    }
  });
  /* The weekday column down the left, the way the reference cards carry it:
     without it the rows are seven anonymous stripes and the pattern — which
     days of the week this person actually trains — cannot be read off. */
  const WD=['Пн','','Ср','','Пт','','Нд'];
  const side=WD.map(x=>'<span>'+(x?esc(tr(x)):'')+'</span>').join('');
  const cols='repeat('+weeks.length+',1fr)';
  return'<div class="dots"><div class="dotwrap">'+
    '<div class="dotside">'+side+'</div>'+
    '<div><div class="molabels" style="grid-template-columns:'+cols+'">'+labs+'</div>'+
    '<div class="dotgrid">'+cells+'</div></div></div></div>';
}

/* One bento tile. The number comes first and large, the name under it, the
   aside under that in the dim colour — the order every one of the reference
   screens uses, and the opposite of what this was doing: a 13px white
   caption and a grey sub-line at the top with the figure pushed to the
   bottom of the box, which made the label the loudest thing on a tile whose
   whole point is the number. */
function tile(opt){
  const has=opt.value!==undefined;
  return'<div class="tile '+(opt.cls||'')+'"'+(opt.onclick?' onclick="'+opt.onclick+'" role="button" tabindex="0"':'')+'>'+
    (opt.aside?'<div class="gear">'+opt.aside+'</div>':'')+
    (has?'<div class="big num'+(opt.small?' sm':'')+'">'+esc(opt.value)+
      (opt.unit?'<span class="unit">'+esc(opt.unit)+'</span>':'')+'</div>':'')+
    (opt.body||'')+
    '<div class="cap">'+esc(opt.cap)+(opt.capInfo?abbrInfo(opt.capInfo):'')+'</div>'+
    (opt.sub?'<div class="sub">'+esc(opt.sub)+'</div>':'')+
    '</div>';
}

/* ---------- muscle distribution: zone bars ----------
   Ivan, 13 Dec: «we have one lousy option — not stylish, not pretty, not
   convenient»; 14 Dec, on look C: «це оффігенно» (claude/design/
   muscle-distribution.md). One row per group: its name, its state in words,
   its direct sets a week, and a capsule track cut into the zones of its own
   scale — under MEV, the growth zone with the MAV tick, over MRV hatched —
   with the bar to where the group sits and a hollow ring where it sat in the
   period before. A tap on a row opens its muscles, each on its own track.

   The numbers are distSets / distShape (domain/distribution.js): a muscle's
   position on its own scale (1 MEV, 2 MAV, 3 MRV), a group by the mean of its
   muscles, reported by its worst. Drawn piecewise so a real week does not
   collapse into the first fifth: under MEV 42 % of the track, MEV→MAV and
   MAV→MRV 24 % each, past MRV 10 %.

   Kit-clean: the track is an svg whose lengths are percentages of its own
   width (nothing is positioned by hand); the scale over the tracks is a grid
   whose columns are the same four zones. */
const DZ_EDGE=[.42,.66,.90];             // MEV, MAV, MRV on the track (drawing only)
const DZ_ORDER=['chest','shoulders','arms','core','legs','back'];
const DZ_PER=['week','block','year'];
/* Every key written out, so test/strings.test.js can see each one used. */
const DZ_LEAD={week:['dist.lead.week.one','dist.lead.week.two'],block:['dist.lead.block.one','dist.lead.block.two'],
  year:['dist.lead.year.one','dist.lead.year.two'],month:['dist.lead.month.one','dist.lead.month.two'],q:['dist.lead.q.one','dist.lead.q.two'],all:['dist.lead.all.one','dist.lead.all.two']};
const DZ_PERKEY={week:'dist.per.week',block:'dist.per.block',year:'dist.per.year'};
let DZ_OPEN=null;                        // the row opened, in memory like RADAR_OPEN
let DZ_SEEN='';                          // what was drawn last: the bars fill only when it changes

const CHART_REF='gridroquinbri22h4f';
const dzPer=()=>{const v=viewOf('dist.period','week');return DZ_PER.indexOf(v)<0?'week':v==='year'&&!statsOpen(365)?'block':v};   // a year: domain/stats.js statsOpen
function dzSetPer(v){if(DZ_PER.indexOf(v)<0||v===dzPer())return;
  if(v==='year'&&!statsOpen(365)){proOpen('stats');return}
  viewSet('dist.period',v);DZ_OPEN=null;render()}
function dzTap(k){DZ_OPEN=DZ_OPEN===k?null:k;render()}

/* Where a position (0 … DIST_MAX) lands on the track, 0 … 1. */
function dzX(p){
  p=Math.max(0,+p||0);
  if(p<=1)return DZ_EDGE[0]*p;
  if(p<=2)return DZ_EDGE[0]+(DZ_EDGE[1]-DZ_EDGE[0])*(p-1);
  if(p<=3)return DZ_EDGE[1]+(DZ_EDGE[2]-DZ_EDGE[1])*(p-2);
  return DZ_EDGE[2]+(1-DZ_EDGE[2])*Math.min(1,(p-3)/(DIST_MAX-3));
}
/* The days a period covers, ending on `to`: the week of the report; the block
   from the active mesocycle's start (the last 28 days when there is none, or
   it started after `to` or more than a year before); the year. The period
   before is the same length, just before it. */
function dzWindow(per,to){
  let from=addDays(to,-6);
  if(per==='year')from=addDays(to,-364);
  if(per==='block')from=volBlockFrom(to);          // domain/vol-period.js
  const len=Math.round((Date.parse(to)-Date.parse(from))/864e5)+1;
  const pTo=addDays(from,-1);
  return{from:from,to:to,pFrom:addDays(pTo,-(len-1)),pTo:pTo};
}
/* Direct sets a week over [from, to]: a week is one week; a longer period is
   averaged from its first workout, so a block that began on Wednesday is not
   divided by days nobody could have trained in. */
function dzSets(per,from,to){
  const ss=(ST.sessions||[]).filter(function(s){return s.date>=from&&s.date<=to});
  const first=ss.reduce(function(m,s){return s.date<m?s.date:m},to);
  const w=per==='week'?1:Math.max(1,(Math.round((Date.parse(to)-Date.parse(first))/864e5)+1)/7);
  return distSets(ss,w);
}
/* A period named by its dates, for a headline that is not about now: "7–13 Dec", "30 Nov – 6 Dec",
   "18 Apr 2025 – 17 Apr 2026" (Ivan, 14 Dec: «виправ заголовок Зон» — a past week said "this week"). */
function dzSpan(from,to){
  const a=new Date(from+'T00:00:00'), b=new Date(to+'T00:00:00'), yr=a.getFullYear()!==b.getFullYear();
  const f=fmtDateOf(LOC(),yr?{day:'numeric',month:'short',year:'numeric'}:{day:'numeric',month:'short'});
  if(!yr&&a.getMonth()===b.getMonth())return a.getDate()+'–'+f.format(b);
  return f.format(a)+' – '+f.format(b);
}
function dzLead(rows,per,mode,span){
  const s=rows.slice().sort(function(a,b){return b.pos-a.pos});
  if(!s.length||!(s[0].pos>0))return t('dist.lead.none');
  const uk=LANGUAGE()==='uk', nm=k=>radarName(k,mode);
  const a=uk?radarLow(nm(s[0].k)):nm(s[0].k), keys=span?['dist.lead.at.one','dist.lead.at.two']:DZ_LEAD[per];
  if(s[1]&&s[1].pos>0&&s[1].pos>=s[0].pos*.85)return t(keys[1],{a:a,b:radarLow(nm(s[1].k)),p:span});
  return t(keys[0],{a:a,p:span});
}
/* The hatch of "too much", once on the page and outside the screens: a track that carried its own needed an id, and an id
   inside a screen is a new one on every drawing (a background redraw made each row anew) or is taken off the old page as
   it slides away (ui/transition.js ntQuiet), and the hatch went with it. */
function dzHatch(){
  if(!domReady()||document.getElementById('dzhatch'))return;
  const d=document.createElement('div');
  d.innerHTML='<svg class="spritebox" width="0" height="0" aria-hidden="true" focusable="false"><defs>'+
    '<pattern id="dzhatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2" height="5" class="dz-hatch"/></pattern></defs></svg>';
  document.body.appendChild(d.firstChild);
}
/* One capsule track. `was` is the position in the period before, or null. Its two ends are round without a clip: each is
   a small picture of its own that cuts off the other, longer half. */
function dzTrack(pos,tone,was,big){
  dzHatch();
  const h=big?10:8, y=(16-h)/2, r=h/2, kr=big?7:6, pc=v=>Math.round(v*1000)/10+'%';
  /* a mark at zero would hang half off the start of the track */
  const at=(v,rad)=>v>0?pc(v):String(rad);
  const x=dzX(pos), e0=pc(DZ_EDGE[0]), e1=pc(DZ_EDGE[1]), e2=pc(DZ_EDGE[2]);
  const end=(a,w,from,c,more)=>'<svg x="'+a+'" y="'+y+'" width="'+w+'" height="'+h+'" style="overflow:hidden;width:'+w+';height:'+h+'px"><rect x="'+from+'" width="200%" height="'+h+'" rx="'+r+'" class="'+c+'"'+(more||'')+'/></svg>';
  return'<svg class="dz-trk" width="100%" height="16" aria-hidden="true" focusable="false">'+
    end(0,e0,0,'dz-under')+
    '<rect x="'+e0+'" y="'+y+'" width="'+pc(DZ_EDGE[2]-DZ_EDGE[0])+'" height="'+h+'" class="dz-grow"/>'+
    end(e2,pc(1-DZ_EDGE[2]),'-100%','dz-over',' fill="url(#dzhatch)"')+
    '<rect x="'+e1+'" y="'+(y-3)+'" width="2" height="'+(h+6)+'" rx="1" class="dz-mav" transform="translate(-1 0)"/>'+
    '<rect x="0" y="'+y+'" width="'+pc(x)+'" height="'+h+'" rx="'+r+'" class="dz-fill"/>'+
    (was!=null?'<circle cx="'+at(dzX(was),5)+'" cy="8" r="4" class="dz-was"/>':'')+
    '<circle cx="'+at(x,kr)+'" cy="8" r="'+kr+'" class="dz-knob '+tone+'"/></svg>';
}
/* The scale over the tracks: MEV, MAV and MRV each on its own edge, each with
   its (i). A label is drawn symmetric about its word (a spacer the width of
   the (i) on its left), so the word, not the label, sits on the edge. */
function dzScale(){
  const tick=k=>'<span class="dz-tick"><span class="dz-tsp" aria-hidden="true"></span><span class="dz-tw">'+k+'</span>'+abbrInfo(k)+'</span>';
  return'<div class="dz-scale"><span></span>'+tick('MEV')+tick('MAV')+tick('MRV')+'</div>';
}
function dzMuscles(a,mode,was,vs){
  const one=mode==='muscle';
  return'<div class="dz-open">'+(vs||'')+(one?'':'<p class="k-sec dz-osec">'+esc(t('dist.each',{g:radarName(a.k,mode)}))+'</p>')+
    a.parts.map(function(x){
      return'<div class="dz-mus">'+
        '<div class="dz-l1"><span class="dz-mn">'+esc(mnIn(x.k))+'</span>'+
          '<span class="dz-st wk-'+radarTone(x.state)+'">'+esc(t(RADAR_ST[x.state]))+'</span>'+
          '<span class="dz-mr">'+esc(t('dist.ofRange',{v:x.n,lo:x.mev,hi:x.mrv}))+'</span></div>'+
        dzTrack(x.pos,radarTone(x.state),was&&was[x.k]!=null?was[x.k]:null)+
        '<p class="k-sub dz-adv">'+(x.ind>0?esc(t('dist.indirect',{v:x.ind}))+'. ':'')+esc(tr(vcAdvice(x.k,x.n,x.ind,x.hip,ST.mesos.find(function(o){return o.active}),x.all)))+'</p></div>';
    }).join('')+'</div>';
}

/* The bars fill once the card stands on the page, before it is painted. The class is not in the markup: the next
   background redraw would find the card drawn differently and replace all of it, the pictures of the hatch included. */
function dzGrow(){
  if(!domReady()||typeof queueMicrotask!=='function')return;
  queueMicrotask(function(){const c=$('#dzcard'); if(!c)return; c.classList.remove('dz-anim'); void c.offsetWidth; c.classList.add('dz-anim')});
}
/* The card. o: {to, title}: the weekly report, with the card's own Week / Block / Year. Analytics brings the period
   chosen over the card instead, already read: o.vol {P, R, C, V, per, span, names} (musVolProg). */
function dzCard(o){
  const X=o.vol, mode=radarMode(), per=X?X.per:dzPer(), w=X?{from:X.P.from,to:X.P.to}:dzWindow(per,o.to);
  const cur=X?X.R:dzSets(per,w.from,w.to), pre=X?X.V||{dir:{}}:dzSets(per,w.pFrom,w.pTo);
  const shape=distShape(cur.dir,cur.ind,mode,cur.hip,cur.all);
  const rows=mode==='group'?DZ_ORDER.map(function(k){return shape.find(function(a){return a.k===k})}).filter(Boolean)
    .concat(shape.filter(function(a){return DZ_ORDER.indexOf(a.k)<0})):shape;
  /* The period before is drawn only when there was training in it. */
  const had=Object.keys(pre.dir).some(function(k){return pre.dir[k]>0});
  const was={}, wasMus={}, wasN={};
  if(had){
    distShape(pre.dir,null,mode).forEach(function(a){was[a.k]=a.pos;wasN[a.k]=a.n;a.parts.forEach(function(x){wasMus[x.k]=x.pos})});
    /* a muscle trained now and not then was at zero */
    rows.forEach(function(a){if(was[a.k]==null)was[a.k]=0;a.parts.forEach(function(x){if(wasMus[x.k]==null)wasMus[x.k]=0})});
  }
  const key=[per,mode,w.from,w.to].concat(X?X.names[1]:[]).join('|'), anim=key!==DZ_SEEN; DZ_SEEN=key;
  if(anim)dzGrow();
  if(DZ_OPEN&&!rows.some(function(a){return a.k===DZ_OPEN}))DZ_OPEN=null;
  const one=mode==='muscle';
  const list=rows.map(function(a,i){
    const on=DZ_OPEN===a.k, tone=radarTone(a.state);
    const word=one||a.parts.length===1?t(RADAR_ST[a.state]):t(RADAR_GR[a.state]);
    return'<button type="button" class="k-row dz-row'+(on?' on':'')+'" aria-expanded="'+on+'" style="--i:'+i+'" onclick="dzTap(\''+esc(a.k)+'\')">'+
      '<span class="dz-l1"><span class="dz-name">'+esc(radarName(a.k,mode))+'</span>'+
        '<span class="dz-st wk-'+tone+'">'+esc(word)+'</span>'+
        '<span class="dz-n">'+esc(t('dist.sets',{n:a.n}))+'</span></span>'+
      dzTrack(a.pos,tone,had?was[a.k]:null,true)+'</button>'+
      (on?dzMuscles(a,mode,had?wasMus:null,X&&had?radarVs(X.names,a.n,wasN[a.k]||0):''):'');
  }).join('');
  const seg=X?'':'<div class="dz-segw">'+uiSeg({items:DZ_PER.map(function(p){return[p,t(DZ_PERKEY[p])]}),cur:per,
    id:'dzper',label:t('dist.per.label'),act:'dzSetPer({v})'})+'</div>';
  const bal=radarBalHTML(cur.dir);
  return(o.title?'<div class="k-sec">'+esc(o.title)+'</div>':'')+
    '<div class="k-list dz-card" id="dzcard">'+
      '<div class="dz-head"><p class="dz-lead">'+esc(X&&!X.R.any?t(X.P.now?'dist.emptyNow':'dist.emptyPast'):dzLead(rows,per,mode,X?X.span:o.now===false?dzSpan(w.from,w.to):''))+'</p>'+
        '<p class="k-sub dz-sub">'+esc(t('dist.sub'))+'</p>'+
        (had?'<p class="k-sub dz-sub">'+esc(X?t('dist.mark.at',{p:X.low}):t('dist.prevMark'))+'</p>':'')+
        (X&&X.note?'<p class="k-sub dz-sub">'+esc(X.note)+'</p>':'')+'</div>'+
      seg+dzScale()+list+
      uiRow({label:t('dist.what'),chev:true,onclick:"abbrSheet('MEV')"})+
    '</div>'+
    uiChips([['group',t('dist.modeGroup')],['muscle',t('dist.modeMuscle')]],mode,'radarSetMode')+
    (bal?'<div class="k-list">'+bal+'</div>':'');
}

/* ---------- muscle volume: three looks, the person's choice ----------
   Ivan, 14 Dec, on the zone bars beside the weekly volume columns: «Візуально
   гарно. Але що робити з цією? Вона ж ідентична. Дай тоді інший варіант як
   опційний / на вибір користувача … Також схема теж треба, шестикутник той.
   Як опція #3». One card, three looks — the columns (ui/volchart.js), the zone
   bars (dzCard) and the radar (ui/radar.js), each drawn whole with every
   feature it has — and one switch over it. The choice is one view choice for
   every place it appears ('mus.look'); until the person picks, or where the
   look picked is not offered, a place opens on the zone bars. */
/* Analytics has two: Ivan, 28 Dec, «Окей. Згоден.» to taking the Columns tab out of it, on the picture of what is left.
   What only the columns had there stands under the zone bars (musRest). The weekly report keeps all three. */
const MUS_LOOKS={weekly:['cols','zones','radar'],prog:['zones','radar']};
const MUS_LOOK_KEY={cols:'dist.look.cols',zones:'dist.look.zones',radar:'dist.look.radar'};
const MUS_LOOK_ICON={cols:'lookCols',zones:'lookZones',radar:'lookRadar'};
function musLook(place){
  const v=viewOf('mus.look','');
  return MUS_LOOKS[place].indexOf(v)>=0?v:'zones';
}
function musLookSet(v,place){
  if(MUS_LOOKS[place].indexOf(v)<0||v===musLook(place))return;
  if(!viewOf('vol.per',''))viewSet('vol.per',volPer());     // the look must not take the period with it (volPer)
  viewSet('mus.look',v); DZ_OPEN=null; render();
}
function musLookSeg(place){
  return'<div class="ml-seg">'+uiSeg({items:MUS_LOOKS[place].map(function(l){return[l,t(MUS_LOOK_KEY[l]),MUS_LOOK_ICON[l]]}),
    cur:musLook(place),id:'muslook-'+place,label:t('dist.look.label'),act:"musLookSet({v},'"+place+"')"})+'</div>';
}
/* The muscles a column chart shows: every one with work, and every one that is not optional. */
const musColKeys=(dir,ind)=>Object.keys(MUS).filter(function(k){return(dir&&dir[k])||(ind&&ind[k])||!MUS[k].opt});

/* The weekly report: its period is the report's week, stepped by the report's
   own ‹ ›. The zone bars add their Block / Year ending on that week; the
   columns and the radar draw that week as they always did. */
function musVolWeekly(f,prev,title){
  const look=musLook('weekly'), d=f.dist;
  let card;
  if(look==='cols')card='<div class="card ml-cols">'+volChart(d.dir,d.ind,musColKeys(d.dir,d.ind),{hip:d.hip,all:d.all,m:ST.mesos.find(function(o){return o.active})})+'</div>';
  else if(look==='radar')card=radarCard({dir:d.dir,ind:d.ind,hip:d.hip,prev:prev&&prev.dist?prev.dist.dir:null,weeks:1,
    names:radarWeekNames(f.to===weeklyWindow(new Date()).to)});
  else card=dzCard({to:f.to,now:f.to===weeklyWindow(new Date()).to});
  return'<div class="k-sec">'+esc(title)+'</div>'+musLookSeg('weekly')+card;
}
/* Analytics · Gym and Overall: the period chosen over the card (ui/volchart.js volNow), its numbers read once, and the
   same ‹ › on top of both looks. */
function musVolProg(look,P,R,head){
  const how=volHow(look), own=volOwnDates(), vs=volVs(P.per), C=vs==='none'?null:volAgainst(P,vs,own), W=C?volRead(C,how):null, V=W&&W.any?W:null;
  const names=volNames(P,V?C:null), low=V?(P.per==='w'?radarLow(names[1]):volName(C,true)):'';
  const note=[how.gym?t('dist.only',{x:volGymName(how.gym)}):'',how.prog?t('dist.only',{x:volProgName(how.prog)}):'',R.any&&R.idle?t('dist.idle',{n:R.idle}):'',
    vs==='none'||V?'':vs==='usual'&&!C?t('dist.noUsual'):vs!=='prev'?t('dist.noVs'):''].filter(Boolean).join(' ');
  const top='<div class="k-list ml-week">'+head+'</div>';
  if(look==='radar'){
    const plain=how.met!=='sets'||how.assist||!!how.gym||!!how.prog;
    return top+radarCard({dir:plain?R.val:R.dir,ind:R.ind,all:R.all,hip:R.hip,prev:V?(plain?V.val:V.dir):null,names:names,
      vol:{plain:plain,at:plain?R.at:null,was:plain&&V?V.at:null,fmt:volFmt(how.met),note:note,P:P,empty:!R.any,bal:!plain}});
  }
  const per={w:'week',m:'month',q:'q',y:'year',a:'all',b:'block'}[P.per];
  const span=P.now&&per?'':P.per==='m'&&P.from.slice(0,4)===today().slice(0,4)?t('dist.inMonth',{m:recapIn(P.from.slice(0,7))}):
    P.per==='y'?t('dist.inYear',{y:P.from.slice(0,4)}):volName(P);
  return top+dzCard({vol:{P:P,R:R,V:V,per:per||'week',span:span,names:names,low:low,note:note}})+musRest(P,R);
}
/* Under the zone bars, what the columns had and the bars have not: how many muscles stand where, the body (a tap on a
   muscle answers, the ones with no minimum of their own too), and one muscle with its assisting sets, its scale and the
   way to its own limits. It opens by itself on the muscle that most needs a look, as the columns did, but only while the
   bars show groups: where they already spell the muscles out, it waits for a tap instead of saying a number twice. */
function musRest(P,R){
  if(!$('#vcdetail'))VCDH=0;
  const keys=vcPrep(R.dir,R.ind,musColKeys(R.dir,R.ind),{hip:R.hip,all:R.all,m:ST.mesos.find(function(o){return o.active}),
    none:R.any?t('dist.tapMus'):t(P.now?'dist.emptyNow':'dist.emptyPast')+'.'});
  const k=VUSER||radarMode()==='group'&&!DZ_OPEN?VSEL:null;
  return'<div class="card vol-rest">'+vcChips(R.dir,R.ind,keys,R.hip)+'<div class="vcbody">'+progBody()+'</div><div class="vcdetail" id="vcdetail">'+vcDetail(k)+'</div></div>';
}

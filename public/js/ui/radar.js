/* OVERHUMAN — the muscle distribution radar.

   What a muscle's sets mean against its own MEV / MAV / MRV is in
   domain/distribution.js and is said in words in the rows under the chart.
   The chart itself is the Hevy kind (Ivan, 14 Dec): how the sets were
   spread, this period in violet over the one before in grey, both on one
   scale, so "more or less than last time" is answered by looking rather than
   by reading two columns of numbers.

   ok / warn / bad appear only where a word says what the colour means — the
   state in the list under the chart.

   The axis names are drawn inside the svg as text, and the tap target for an
   axis is its row in the list below, not the name on the chart. A 44 px
   button per axis around a 170 px circle cannot fit seven labels on an
   iPhone SE, let alone fourteen in the detailed view, and the layout lint is
   right to insist on 44. The list is where the numbers and the advice are
   anyway: a row opens the axis and shows every muscle in it.               */

/* The drawing (Ivan, 14 Dec, his pick of variant A: «А - топ варіант»): a plain
   hexagon in the Hevy manner. The radius of a spoke is that axis's direct sets
   as a share of the largest axis in EITHER period on screen, so the figure
   always fills the chart and the two periods are drawn on one scale. That is
   a drawing scale only: where a muscle sits against MEV / MAV / MRV is still
   distPos / volStatus, and the rows under the chart say it in words.

   Sizes are viewBox units, and the viewBox is as wide as the card's inside
   on this phone (the window less the page's and the card's padding, 330 at
   most — the box's max-width), so a unit is a pixel and a name is 14 px on an
   SE as on a Pro Max, not scaled down to the floor. The radius is what is
   left once the widest name beside a side spoke fits. */
const RADAR_GAP=10, RADAR_RMAX=128, RADAR_RMIN=44;
const radarW=()=>Math.max(240,Math.min(330,Math.floor((window.innerWidth||390)-60)));
const RADAR_FONT={group:14,muscle:14};
let RADAR_OPEN=null;                     // the axis opened in the list, in memory like VSEL

/* The keys written out in full, not built from pieces: a key assembled at
   runtime cannot be seen by test/strings.test.js, which is how a string ends
   up defined and never used, or used and never defined. */
const RADAR_ST={none:'dist.st.none',low:'dist.st.low',slow:'dist.st.slow',below:'dist.st.below',prod:'dist.st.prod',over:'dist.st.over',above:'dist.st.above'};
/* The same five states said about a GROUP. The worst member decides, so
   "below" means one of its muscles is under MEV while the others may be fine,
   and "prod" means every one of them is at least in the zone. Saying "not
   trained" about arms that logged eight sets is a sentence that contradicts
   the number beside it, which is what this exists to avoid. */
const RADAR_GR={none:'dist.gr.none',low:'dist.gr.low',slow:'dist.gr.slow',below:'dist.gr.below',prod:'dist.gr.prod',over:'dist.gr.over',above:'dist.gr.above'};
const RADAR_BAL={
  pushpull:{a:'dist.bal.pushpull.a',b:'dist.bal.pushpull.b',why:'dist.balWhy.pushpull'},
  updown:  {a:'dist.bal.updown.a',  b:'dist.bal.updown.b',  why:'dist.balWhy.updown'},
  delts:   {a:'dist.bal.delts.a',   b:'dist.bal.delts.b',   why:'dist.balWhy.delts'}
};

const radarMode=()=>ST.settings&&ST.settings.distMode==='muscle'?'muscle':'group';
/* The key is built first and then handed to t(), the way mnIn() does it: a
   key assembled inside the t() call reads as the literal 'mus.group.' to
   test/strings.test.js. The family itself is checked there against
   MUS_GROUPS, so a group added without its name fails the suite. */
const radarName=(k,mode)=>{
  if(mode==='muscle')return mnIn(k);
  const key='mus.group.'+k;
  return t(key);
};
/* Lower case inside a sentence, the way the weekly report names muscles. */
/* A name on the chart has the room its angle leaves it; the row under the
   chart always carries the name in full. Fourteen spokes in the detailed view
   is where this bites, and a cut name beside the right dot still says which
   muscle it is. */
/* What fits beside the circle (see RADAR_PAD). A name longer
   than that is cut HERE rather than by the card's edge, which is what was
   happening: the card hides its overflow, so "Біцепс стегна" simply lost its
   first letters and read as a different muscle. */
const RADAR_NAME_MAX={group:10,muscle:12};
const radarShort=(x,mode)=>{
  const max=RADAR_NAME_MAX[mode]||RADAR_NAME_MAX.group;
  return x.length>max?x.slice(0,max-1).trim()+'…':x;
};
/* A name as the lines it is drawn in. In the detailed view a two-word name
   ("Біцепс стегна", "Rear delts") goes on two lines rather than being cut:
   fourteen names round the chart leave it the width of one word, not two. */
function radarLines(x,mode){
  const i=x.indexOf(' ');
  if(mode!=='muscle'||i<0)return[radarShort(x,mode)];
  return[radarShort(x.slice(0,i),mode),radarShort(x.slice(i+1),mode)];
}
const radarLow=x=>x.charAt(0).toLocaleLowerCase(LOC())+x.slice(1);

const radarAng=(j,n)=>-Math.PI/2+j*2*Math.PI/n;
const radarR1=x=>Math.round(x*10)/10;
const radarPath=pts=>pts.map(function(p,i){return(i?'L':'M')+radarR1(p[0])+' '+radarR1(p[1])}).join(' ')+' Z';
/* The width of a name in the font it is drawn in. Measured, not guessed from
   its length: "Плечі" and "Shoulders" need very different room. */
let RADAR_CV=null;
function radarTextW(s,px){
  RADAR_CV=RADAR_CV||document.createElement('canvas');
  const c=RADAR_CV.getContext('2d');
  c.font='600 '+px+'px '+(getComputedStyle(document.documentElement).getPropertyValue('--font-ui')||'sans-serif');
  return c.measureText(s).width;
}
/* The scale: each axis's sets over the largest in either period. `prev` is
   read onto the axes of `cur` (a muscle trained before and not now keeps its
   spoke, at zero, which is the point). All zero draws nothing at the centre. */
function radarRel(cur,prev){
  const was={}; (prev||[]).forEach(function(x){was[x.k]=x});
  const pn=cur.map(function(a){return was[a.k]?was[a.k].n:0});
  const max=Math.max.apply(null,cur.map(function(a){return a.n}).concat(pn,[0]));
  const r=x=>max>0?x/max:0;
  return{max:max,cur:cur.map(function(a){return r(a.n)}),prev:pn.map(r),prevN:pn};
}

/* Where a name goes: its anchor, its first baseline and its box. Above a top
   vertex, below a bottom one, and its lines centred on a side one. */
function radarLabelAt(j,n,R,cx,cy,lines,fs){
  const ang=radarAng(j,n), c=Math.cos(ang), sn=Math.sin(ang), r=R+RADAR_GAP;
  const x=cx+c*r, py=cy+sn*r, lh=fs+1, up=(lines.length-1)*lh;
  const anc=Math.abs(c)<0.15?'middle':(c>0?'start':'end');
  const y=sn<-0.9?py-3-up:(sn>0.9?py+fs:py+fs*0.36-up/2);
  const wd=Math.max.apply(null,lines.map(function(x){return radarTextW(x,fs)}));
  const l=anc==='middle'?x-wd/2:(anc==='start'?x:x-wd);
  return{x:x,y:y,anc:anc,l:l,r:l+wd,t:y-fs*0.95,b:y+up+fs*0.3};
}
/* The size of the chart: the largest name size, from `fs` down to 11 (the
   floor), at which every name fits beside its spoke with at least RADAR_RMIN
   of radius left and keeps clear of its neighbours. Ten or fourteen names
   round an SE-wide chart is where the size has to give; six group names
   never do. */
function radarFit(label,n,W,fs){
  let g=null;
  for(let f=fs;f>=11;f--){
    let R=RADAR_RMAX;
    label.forEach(function(ls,j){
      const c=Math.abs(Math.cos(radarAng(j,n)));
      if(c<0.15)return;                                 // top and bottom: room above and below instead
      R=Math.min(R,(W/2-4-Math.max.apply(null,ls.map(function(x){return radarTextW(x,f)})))/c-RADAR_GAP);
    });
    const fits=R>=RADAR_RMIN;
    R=Math.max(RADAR_RMIN,Math.floor(R));
    const top=RADAR_GAP+f+6+(Math.max.apply(null,label.map(function(ls){return ls.length}))-1)*(f+1);
    const h=Math.round(2*(R+top));
    const box=label.map(function(ls,j){return radarLabelAt(j,n,R,W/2,h/2,ls,f)});
    let clash=false;
    for(let i=0;i<n&&!clash;i++)for(let k=i+1;k<n;k++){
      const a=box[i],b=box[k];
      if(a.l<b.r+2&&b.l<a.r+2&&a.t<b.b+1&&b.t<a.b+1){clash=true;break}
    }
    g={fs:f,R:R,h:h};
    if(fits&&!clash)break;
  }
  return g;
}

/* Nothing at all is drawn at a small ring round the centre, not at the centre
   itself, where the card brings its own period (x.hub, Analytics): with two
   groups at the very centre the figure folded into a spike and looked broken
   (Ivan's photo of 28 Dec). The ring is part of the scale, zero is on it, and
   every value keeps its share of the way from it to the edge. */
const RADAR_HUB=.14;
/* `cur` and `prev` are what distShape() returned; `names` the two periods.
   x: {hub, fmt: how a number is said, plain: no verdict in the spoken label}. */
function radarSvg(cur,prev,mode,names,x){
  x=x||{};
  const n=cur.length;
  if(n<3)return'';
  const rel=radarRel(cur,prev), W=radarW();
  const label=cur.map(function(a){return radarLines(radarName(a.k,mode),mode)});
  const g=radarFit(label,n,W,RADAR_FONT[mode]||RADAR_FONT.group);
  const fs=g.fs, R=g.R, w=W, h=g.h, cx=w/2, cy=h/2;
  const hub=x.hub?RADAR_HUB:0, val=v=>R*(hub+(1-hub)*v), flat=!cur.some(function(a){return a.n>0});
  const at=(j,r)=>[cx+Math.cos(radarAng(j,n))*r, cy+Math.sin(radarAng(j,n))*r];
  const poly=rs=>radarPath(rs.map(function(r,j){return at(j,r)}));

  let s='<svg class="rdr'+(hub?' tap':'')+(hub&&flat?' solo':'')+'" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+uiAttr(radarAlt(cur,mode,prev,names,x))+'">';
  (hub?[0]:[]).concat([0.25,0.5,0.75,1]).forEach(function(k){
    s+='<path d="'+poly(cur.map(function(){return val(k)}))+'" class="rdrring'+(k===1?' edge':'')+'"/>';
  });
  cur.forEach(function(_,j){
    const p=at(j,R), z=at(j,R*hub);
    s+='<line x1="'+radarR1(z[0])+'" y1="'+radarR1(z[1])+'" x2="'+radarR1(p[0])+'" y2="'+radarR1(p[1])+'" class="rdrspoke"/>';
  });
  /* The period before underneath, quieter: grey, a thinner edge. */
  if(prev&&prev.length)s+='<path d="'+poly(rel.prev.map(val))+'" class="rdrprev"/>';
  if(!hub||!flat)s+='<path d="'+poly(rel.cur.map(val))+'" class="rdrnow"/>';
  /* The names at the vertices: top and bottom centred, the rest hanging off
     their own side so nothing crosses the chart. */
  cur.forEach(function(a,j){
    const q=radarLabelAt(j,n,R,cx,cy,label[j],fs), lh=fs+1;
    s+='<text class="rdrname'+(RADAR_OPEN===a.k?' on':'')+'" font-size="'+fs+
      '" x="'+radarR1(q.x)+'" y="'+radarR1(q.y)+'" text-anchor="'+q.anc+'">'+
      label[j].map(function(x,i){return i?'<tspan x="'+radarR1(q.x)+'" dy="'+lh+'">'+esc(x)+'</tspan>':esc(x)}).join('')+'</text>';
  });
  if(hub)RADAR_SEE={cur:cur,prev:prev&&prev.length?rel.prevN:null,mode:mode,fmt:x.fmt,cx:cx,cy:cy,sel:-1,
    p:cur.map(function(_,j){return at(j,val(rel.cur[j]))}),q:cur.map(function(_,j){return at(j,val(rel.prev[j]))})};
  return s+'</svg>';
}
/* A corner tapped, in Analytics: its numbers take the legend's place, beside the same two colours, and its two points
   are marked; the same corner again, or the middle, puts the legend back. Nothing is drawn anew and nothing moves. The
   chart is a picture to VoiceOver (its label says every number) and each corner has its row in the list below. */
let RADAR_SEE=null;
function radarCorner(svg,x,y){
  const S=RADAR_SEE, key=document.querySelector('#rdrcard .rdrkey'); if(!S||!key)return;
  const b=svg.getBoundingClientRect(), k=b.width/svg.viewBox.baseVal.width, dx=(x-b.left)/k-S.cx, dy=(y-b.top)/k-S.cy, n=S.cur.length;
  const j=Math.hypot(dx,dy)<18?-1:((Math.round((Math.atan2(dy,dx)+Math.PI/2)/(2*Math.PI)*n)%n)+n)%n;
  if(S.key==null)S.key=key.innerHTML;
  S.sel=j===S.sel?-1:j;
  svg.querySelectorAll('.rdrdot').forEach(function(e){e.remove()});
  svg.querySelectorAll('.rdrname').forEach(function(e,i){e.classList.toggle('on',i===S.sel)});
  if(S.sel<0){key.innerHTML=S.key;return}
  const a=S.cur[S.sel], dot=(p,c)=>{const e=document.createElementNS('http://www.w3.org/2000/svg','circle');
    e.setAttribute('cx',p[0]);e.setAttribute('cy',p[1]);e.setAttribute('r',5);e.setAttribute('class','rdrdot'+c);svg.appendChild(e)};
  if(S.prev)dot(S.q[S.sel],' was');
  if(!svg.classList.contains('solo'))dot(S.p[S.sel],'');
  key.innerHTML='<b>'+esc(radarName(a.k,S.mode))+'</b><span><i class="now"></i>'+esc(S.fmt(a.n))+'</span>'+(S.prev?'<span><i class="was"></i>'+esc(S.fmt(S.prev[S.sel]))+'</span>':'');
}
if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('click',function(e){
  const s=e.target&&e.target.closest&&e.target.closest('#rdrcard svg.rdr');if(s&&RADAR_SEE)radarCorner(s,e.clientX,e.clientY);
});
/* "This week: 8 sets. Last week: 24 sets." */
const radarVs=(nm,x,y,fmt)=>{const f=fmt||(n=>t('dist.sets',{n:n}));return'<p class="rdrvs">'+esc(t('dist.vsLine',{a:nm[0],x:f(x),b:nm[1],y:f(y)}))+'</p>'};
/* What the chart says, for a reader who cannot see it: the axes that need
   something, in the order the list shows them, then each period by name with
   the sets of every axis — the picture is those two lists side by side. */
function radarAlt(cur,mode,prev,names,x){
  const fmt=x&&x.fmt||(n=>t('dist.sets',{n:n}));
  const bad=cur.filter(function(a){return a.state==='none'||a.state==='below'||a.state==='low'||a.state==='slow'});
  const over=cur.filter(function(a){return a.state==='above'});
  const part=[];
  if(bad.length)part.push(t('dist.altLow',{v:bad.map(function(a){return radarLow(radarName(a.k,mode))}).join(', ')}));
  if(over.length)part.push(t('dist.altHigh',{v:over.map(function(a){return radarLow(radarName(a.k,mode))}).join(', ')}));
  let h=x&&x.plain?'':part.length?t('dist.alt')+' '+part.join(' '):t('dist.alt')+' '+t('dist.altAll');
  const nm=radarNames(names), rel=radarRel(cur,prev);
  const list=ns=>cur.map(function(a,j){return t('dist.altItem',{g:radarName(a.k,mode),sets:fmt(ns[j])})}).join(', ');
  h+=' '+t('dist.altPer',{p:nm[0],list:list(cur.map(function(a){return a.n}))});
  if(prev&&prev.length)h+=' '+t('dist.altPer',{p:nm[1],list:list(rel.prevN)});
  return h.trim();
}
/* The two periods' names for the legend; a caller that does not say gets the
   plain "this period / the period before". */
const radarNames=names=>names&&names[0]?names:[t('dist.leg.cur'),t('dist.leg.prev')];
/* The names of a week and the one before it: "this week / last week" while it
   is the week still going, "that week / the week before" for an earlier one. */
const radarWeekNames=now=>now?[t('dist.leg.thisWeek'),t('dist.leg.lastWeek')]:[t('dist.leg.thatWeek'),t('dist.leg.weekBefore')];

/* ---------- the card ----------
   o: {dir, ind, prev, weeks, title, names}. `dir` and `ind` are weekly sets
   per muscle (distSets); `prev` is the period before, direct sets only;
   `names` the two periods as the legend says them.
   vol: Analytics, where the period and what is counted are chosen (musVolProg)
   — {plain, at, was, fmt, note, empty, bal}. `plain`: what is drawn is not
   direct sets of every workout, so nothing is held against MEV / MRV: a row
   says the number and what it was, and gives no verdict. */
function radarCard(o){
  const mode=radarMode(), X=o.vol||{};
  RADAR_SEE=null;
  const cur=distShape(o.dir,o.ind,mode,o.hip,o.all,o.vol?o.prev:null);
  /* The period before is drawn only when there was training in it. An empty
     one draws a shape collapsed into the middle and a legend promising a
     comparison that is not on the chart. */
  const had=o.prev&&Object.keys(o.prev).some(function(k){return o.prev[k]>0});
  const prev=had?distShape(o.prev,null,mode):[];
  if(X.at)cur.forEach(function(a){a.n=X.at(a.mus)});             // a workout with chest and back is one workout for the group
  if(X.was)prev.forEach(function(a){a.n=X.was(a.mus)});
  const wasN={}; prev.forEach(function(a){wasN[a.k]=a.n});
  const nm=radarNames(o.names);
  const chips=uiChips([['group',t('dist.modeGroup')],['muscle',t('dist.modeMuscle')]],mode,'radarSetMode');
  const rows=cur.slice().sort(function(a,b){return X.plain?b.n-a.n:a.pos-b.pos}).map(function(a){return radarRows(a,mode,o.vol&&{x:X,nm:nm,was:had?wasN[a.k]||0:null})});
  const bal=X.plain?'':radarBalHTML(o.dir), few=o.vol&&cur.length<3;
  return(o.title?'<div class="k-sec">'+esc(o.title)+'</div>':'')+
    '<div class="k-list rdrcard" id="rdrcard">'+
      '<div class="rdrbox">'+(few?'<p class="k-sub rdrnote">'+esc(t('dist.fewAxes'))+'</p>':radarSvg(cur,prev,mode,nm,o.vol&&{hub:true,fmt:X.fmt,plain:X.plain}))+'</div>'+
      /* The legend replaces the old "Rings: MEV, MAV, MRV · dashed" line: the
         drawing has neither any more (Ivan, 14 Dec, variant A). */
      (few?'':'<div class="rdrkey"'+(o.vol?' role="status"':'')+'>'+(X.empty?'':'<span><i class="now"></i>'+esc(nm[0])+'</span>')+
        (prev.length?'<span><i class="was"></i>'+esc(X.empty?t('dist.vsAlone',{p:nm[1]}):nm[1])+'</span>':'')+'</div>')+
      (X.note?'<p class="k-sub rdrnote">'+esc(X.note)+'</p>':'')+
      (o.weeks>1?'<p class="k-sub rdrnote">'+esc(t('dist.perWeek'))+'</p>':'')+
    '</div>'+
    chips+
    /* The three abbreviations are explained a tap away, in the sheet that
       explains all of them, rather than by the small circled (i): inside a
       row that circle is a 17 px tap target and the layout lint is right to
       refuse it. A row is 44. */
    '<div class="k-list" id="rdrlist">'+rows.join('')+
      uiRow({label:t('dist.what'),chev:true,onclick:"abbrSheet('MEV')"})+'</div>'+
    (bal?'<div class="k-list">'+bal+'</div>':'');
}
function radarSetMode(v){
  if(radarMode()===v)return;
  ST.settings.distMode=v==='muscle'?'muscle':'group';
  RADAR_OPEN=null;
  save(); render();
}
function radarTap(k){
  RADAR_OPEN=RADAR_OPEN===k?null:k;
  render();
}

/* One axis: the row, and under it — when it is open — a line per muscle with
   its own numbers and what to do about them. */
function radarRows(a,mode,V){
  const P=V&&V.x.plain, open=RADAR_OPEN===a.k, name=radarName(a.k,mode);
  /* The row carries the direct sets, which is what the radius is drawn from.
     The indirect half-sets are inside, on the muscle they belong to: beside
     the group total they only made the number too long to read. */
  const sets=P?V.x.fmt(a.n):t('dist.sets',{n:a.n});
  const one=mode==='muscle'||a.parts.length===1;
  const word=one?t(RADAR_ST[a.state]):t(RADAR_GR[a.state]);
  /* The weakest muscle is named only where the word is about a muscle that
     needs something. "All in the growth zone · traps" points at a muscle with
     nothing wrong with it. */
  const point=a.state==='none'||a.state==='below'||a.state==='low'||a.state==='slow'||a.state==='above';
  const sub=P?(V.was!=null?esc(V.nm[1]+': '+V.x.fmt(V.was)):''):'<span class="wk-'+radarTone(a.state)+'">'+esc(word)+'</span>'+
    (one?' · '+esc(t('dist.range',{lo:a.parts[0].mev,hi:a.parts[0].mrv}))
        :(point?' · '+esc(radarLow(mnIn(a.worst))):''));
  let h=uiRow({label:esc(name),sub:sub,raw:true,cls:'rdrrow'+(open?' on':''),
    end:'<span class="wk-num">'+esc(sets)+'</span>',onclick:"radarTap('"+esc(a.k)+"')"});
  if(open)h+='<div class="rdrdet">'+(V&&!P&&V.was!=null?radarVs(V.nm,a.n,V.was):'')+(P?a.parts.slice().sort(function(x,y){return y.n-x.n}):a.parts).map(function(x){
    if(P)return'<p class="rdrmus"><b>'+esc(mnIn(x.k))+'</b> <span class="num">'+esc(V.x.fmt(x.n))+'</span>'+
      (V.x.was?' <span class="k-sub">'+esc(V.nm[1]+': '+V.x.fmt(V.x.was([x.k])))+'</span>':'')+'</p>';
    return'<p class="rdrmus"><b>'+esc(mnIn(x.k))+'</b> <span class="num">'+esc(t('dist.ofRange',{v:x.n,lo:x.mev,hi:x.mrv}))+'</span>'+
      (x.ind>0?' <span class="k-sub">'+esc(t('dist.indirect',{v:x.ind}))+'</span>':'')+
      '<span class="rdradv">'+esc(tr(vcAdvice(x.k,x.n,x.ind,x.hip,ST.mesos.find(function(o){return o.active}),x.all)))+'</span></p>';
  }).join('')+'</div>';
  return h;
}
/* The three accents the design allows, from the states volZone gives.
   'over' is the top of the range, which is where a hard week is supposed to
   be: it is not a warning on its own, so it reads as in the zone. */
/* 'low' (too little) and 'slow' (slow growth from assisting work) are both
   in the warning colour: Ivan, 15 Dec, «А, підсвічувати». */
const radarTone=st=>st==='above'?'bad':(st==='none'||st==='below'||st==='low'||st==='slow'?'warn':'ok');

/* The balance lines. distBalance says nothing unless the difference is real,
   so an empty answer draws nothing rather than "balanced", which would be a
   verdict on data that cannot carry it. */
function radarBalHTML(dir){
  const list=distBalance(dir);
  if(!list.length)return'';
  return list.map(function(b){
    const hi=b.lead==='a'?b.a:b.b, lo=b.lead==='a'?b.b:b.a;
    const K=RADAR_BAL[b.k];
    return uiRow({label:esc(t(K[b.lead],{hi:hi,lo:lo})),sub:esc(t(K.why)),raw:true,cls:'wk-wrap'});
  }).join('');
}

/* OVERHUMAN — the muscle distribution radar.

   What the shape means is in domain/distribution.js; this draws it. Three
   rings, and they are the only thing on the chart that carries a number: MEV,
   MAV, MRV. A spoke inside the first ring is a muscle that is not being
   trained. One that reaches the second is where most of the growth is. Past
   the third is work that cannot be recovered from.

   The period being looked at is filled; the one before it is a dashed outline
   over the top, so "more or less than last time" is answered by looking
   rather than by reading two columns of numbers.

   Monochrome, like the rest of the app: the chart is the foreground colour
   and ok / warn / bad appear only where a word says what the colour means —
   the dot on a spoke and the state in the list under it.

   The axis names are drawn inside the svg as text, and the tap target for an
   axis is its row in the list below, not the name on the chart. A 44 px
   button per axis around a 170 px circle cannot fit seven labels on an
   iPhone SE, let alone fourteen in the detailed view, and the layout lint is
   right to insist on 44. The list is where the numbers and the advice are
   anyway: a row opens the axis and shows every muscle in it.               */

/* The circle, and the room the names need around it. Both are viewBox units:
   the svg is scaled to the card's width, so a name that fits here fits on
   every phone. The box (.rdrbox) is at most as wide as the viewBox, so on a
   phone a unit is a pixel and the names are drawn at their real size: 12 px
   for the groups, 11 px for the fourteen muscles (they were 10 and 8.5
   units scaled down to 9.4 and 8 px — under the 11 px floor; recheck N2).
   A name starts 12 units out from the circle, so it has PAD − 12 = 70 units:
   about 6.4 a character at 12 px (10 characters), 5.8 at 11 px (12). */
const RADAR_R=70, RADAR_PAD=82;
let RADAR_OPEN=null;                     // the axis opened in the list, in memory like VSEL

/* The keys written out in full, not built from pieces: a key assembled at
   runtime cannot be seen by test/strings.test.js, which is how a string ends
   up defined and never used, or used and never defined. */
const RADAR_ST={none:'dist.st.none',below:'dist.st.below',prod:'dist.st.prod',over:'dist.st.over',above:'dist.st.above'};
/* The same five states said about a GROUP. The worst member decides, so
   "below" means one of its muscles is under MEV while the others may be fine,
   and "prod" means every one of them is at least in the zone. Saying "not
   trained" about arms that logged eight sets is a sentence that contradicts
   the number beside it, which is what this exists to avoid. */
const RADAR_GR={none:'dist.gr.none',below:'dist.gr.below',prod:'dist.gr.prod',over:'dist.gr.over',above:'dist.gr.above'};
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
const radarLow=x=>x.charAt(0).toLocaleLowerCase(LOC())+x.slice(1);

function radarPoint(cx,cy,i,n,r){
  const a=-Math.PI/2+i*2*Math.PI/n;
  return[cx+Math.cos(a)*r, cy+Math.sin(a)*r];
}
const radarR1=x=>Math.round(x*10)/10;
const radarPath=pts=>pts.map(function(p,i){return(i?'L':'M')+radarR1(p[0])+' '+radarR1(p[1])}).join(' ')+' Z';

/* `cur` and `prev` are what distShape() returned. The axes come from `cur`,
   so a muscle trained before and not now still has its spoke — at zero,
   which is the point. */
function radarSvg(cur,prev,mode){
  const n=cur.length;
  if(n<3)return'';
  const w=(RADAR_R+RADAR_PAD)*2, cx=w/2, cy=w/2;
  const scale=r=>RADAR_R*Math.min(r,DIST_MAX)/3;    // the third ring is MRV
  const ring=i=>radarPath(cur.map(function(_,j){return radarPoint(cx,cy,j,n,scale(i))}));
  const was={}; (prev||[]).forEach(function(x){was[x.k]=x});

  let h='<svg class="rdr" viewBox="0 0 '+w+' '+w+'" role="img" aria-label="'+uiAttr(radarAlt(cur,mode))+'">';
  [1,2,3].forEach(function(i){
    h+='<path d="'+ring(i)+'" class="rdrring'+(i===3?' edge':'')+'"/>';
  });
  cur.forEach(function(_,j){
    const p=radarPoint(cx,cy,j,n,scale(3));
    h+='<line x1="'+cx+'" y1="'+cy+'" x2="'+radarR1(p[0])+'" y2="'+radarR1(p[1])+'" class="rdrspoke"/>';
  });
  /* The period before, drawn first so the filled one reads as the answer and
     this as the reference. */
  if(prev&&prev.length){
    const pts=cur.map(function(a,j){const b=was[a.k];return radarPoint(cx,cy,j,n,scale(b?b.pos:0))});
    h+='<path d="'+radarPath(pts)+'" class="rdrprev"/>';
  }
  const pts=cur.map(function(a,j){return radarPoint(cx,cy,j,n,scale(a.pos))});
  h+='<path d="'+radarPath(pts)+'" class="rdrnow"/>';
  /* A dot on each spoke, so a shape with one tall point is still readable
     where two spokes nearly meet. */
  cur.forEach(function(a,j){
    h+='<circle cx="'+radarR1(pts[j][0])+'" cy="'+radarR1(pts[j][1])+'" r="3.2" class="rdrdot '+a.state+'"/>';
  });
  /* The names, placed by their angle: the two at the top and bottom are
     centred, the rest hang off their own side so nothing crosses the chart. */
  cur.forEach(function(a,j){
    const p=radarPoint(cx,cy,j,n,RADAR_R+12), dx=p[0]-cx;
    const anc=Math.abs(dx)<6?'middle':(dx>0?'start':'end');
    h+='<text class="rdrname'+(mode==='muscle'?' sm':'')+(RADAR_OPEN===a.k?' on':'')+
      '" x="'+radarR1(p[0])+'" y="'+radarR1(p[1]+(mode==='muscle'?4:4.4))+
      '" text-anchor="'+anc+'">'+esc(radarShort(radarName(a.k,mode),mode))+'</text>';
  });
  h+='</svg>';
  return h;
}
/* What the chart says, for a reader who cannot see it: the axes that need
   something, in the order the list shows them. */
function radarAlt(cur,mode){
  const bad=cur.filter(function(a){return a.state==='none'||a.state==='below'});
  const over=cur.filter(function(a){return a.state==='above'});
  const part=[];
  if(bad.length)part.push(t('dist.altLow',{v:bad.map(function(a){return radarLow(radarName(a.k,mode))}).join(', ')}));
  if(over.length)part.push(t('dist.altHigh',{v:over.map(function(a){return radarLow(radarName(a.k,mode))}).join(', ')}));
  return part.length?t('dist.alt')+' '+part.join(' '):t('dist.alt')+' '+t('dist.altAll');
}

/* ---------- the card ----------
   o: {dir, ind, prev, weeks, title}. `dir` and `ind` are weekly sets per
   muscle (distSets); `prev` is the period before, direct sets only. */
function radarCard(o){
  const mode=radarMode();
  const cur=distShape(o.dir,o.ind,mode);
  /* The period before is drawn only when there was training in it. An empty
     one draws a dashed shape collapsed into the middle and a legend promising
     a comparison that is not on the chart. */
  const had=o.prev&&Object.keys(o.prev).some(function(k){return o.prev[k]>0});
  const prev=had?distShape(o.prev,null,mode):[];
  const chips=uiChips([['group',t('dist.modeGroup')],['muscle',t('dist.modeMuscle')]],mode,'radarSetMode');
  const rows=cur.slice().sort(function(a,b){return a.pos-b.pos}).map(function(a){return radarRows(a,mode)});
  const bal=radarBalHTML(o.dir);
  return(o.title?'<div class="k-sec">'+esc(o.title)+'</div>':'')+
    '<div class="k-list rdrcard" id="rdrcard">'+
      '<div class="rdrbox">'+radarSvg(cur,prev,mode)+'</div>'+
      '<p class="k-sub rdrkey">'+esc(t('dist.rings'))+(prev.length?' · '+esc(t('dist.prevRing')):'')+
        (o.weeks>1?' · '+esc(t('dist.perWeek')):'')+'</p>'+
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
function radarRows(a,mode){
  const open=RADAR_OPEN===a.k, name=radarName(a.k,mode);
  /* The row carries the direct sets, which is what the radius is drawn from.
     The indirect half-sets are inside, on the muscle they belong to: beside
     the group total they only made the number too long to read. */
  const sets=t('dist.sets',{n:a.n});
  const one=mode==='muscle'||a.parts.length===1;
  const word=one?t(RADAR_ST[a.state]):t(RADAR_GR[a.state]);
  /* The weakest muscle is named only where the word is about a muscle that
     needs something. "All in the growth zone · traps" points at a muscle with
     nothing wrong with it. */
  const point=a.state==='none'||a.state==='below'||a.state==='above';
  const sub='<span class="wk-'+radarTone(a.state)+'">'+esc(word)+'</span>'+
    (one?' · '+esc(t('dist.range',{lo:a.parts[0].mev,hi:a.parts[0].mrv}))
        :(point?' · '+esc(radarLow(mnIn(a.worst))):''));
  let h=uiRow({label:esc(name),sub:sub,raw:true,cls:'rdrrow'+(open?' on':''),
    end:'<span class="wk-num">'+esc(sets)+'</span>',onclick:"radarTap('"+esc(a.k)+"')"});
  if(open)h+='<div class="rdrdet">'+a.parts.map(function(x){
    return'<p class="rdrmus"><b>'+esc(mnIn(x.k))+'</b> <span class="num">'+esc(t('dist.ofRange',{v:x.n,lo:x.mev,hi:x.mrv}))+'</span>'+
      (x.ind>0?' <span class="k-sub">'+esc(t('dist.indirect',{v:x.ind}))+'</span>':'')+
      '<span class="rdradv">'+esc(tr(vcAdvice(x.k,x.n)))+'</span></p>';
  }).join('')+'</div>';
  return h;
}
/* The three accents the design allows, from the five states volStatus gives.
   'over' is the top of the range, which is where a hard week is supposed to
   be: it is not a warning on its own, so it reads as in the zone. */
const radarTone=st=>st==='above'?'bad':(st==='none'||st==='below'?'warn':'ok');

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

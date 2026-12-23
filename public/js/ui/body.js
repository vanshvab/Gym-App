/* OVERHUMAN — the body map, drawn
   The designer's figures from the Figma file "Muscle Map", one vector per
   muscle, rendered as inline SVG and tinted from the week's volume.

   What this replaced: a vendored 209KB web component with twenty coarse
   muscle groups, loaded on demand, hydrated a frame late, and carrying
   shapes its own group list did not cover (which painted black and had to be
   repainted by hand). The figures here are ours, they are about 60KB of path
   data for both sexes, they name every muscle the designer drew, and they go
   into the HTML string with the rest of the screen — so there is no loading
   state, no hydration pass and nothing to repaint.

   The data modules (data/body-male.js, data/body-female.js) hold geometry and
   nothing else; the layer-to-group dictionary and the volume bands are in
   domain/body-map.js. This file is the only one that knows about SVG.
*/

/* Which figure. The profile's own answer, and male when it has not been
   answered — a map has to draw somebody. Both figures are complete, so the
   answer is the only thing that decides. */
function bodyData(sex){
  const s=sex||(typeof SEX==='function'?SEX():'');
  return s==='f'?BODY_FEMALE:BODY_MALE;
}

/* The frame holds both figures side by side; the front one is the left half.
   A layer belongs to the figure whose half its own box sits in, which is how
   the silhouette pieces (two bodies, one group) get sorted without the data
   having to say which is which. */
function bodySide(fig,ent){
  const a=ent.split(','), x=+a[0]+(+a[2])/2;
  return x<fig.w/2?'f':'b';
}

/* The extent of one side, silhouette and muscles together. */
function bodySpan(fig,side){
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  ['s',side].forEach(function(p){
    Object.keys(fig[p]).forEach(function(id){
      const ent=fig[p][id]; if(bodySide(fig,ent)!==side)return;
      const a=ent.split(','), x=+a[0], y=+a[1];
      if(x<x0)x0=x; if(y<y0)y0=y;
      if(x+(+a[2])>x1)x1=x+(+a[2]); if(y+(+a[3])>y1)y1=y+(+a[3]);
    });
  });
  return [x0,y0,x1-x0,y1-y0];
}
/* One box size for both figures, so the two are drawn at the same scale the
   way they are in the frame: a back that came out a tenth larger than the
   front reads as a different body, and the switch between them flickers. */
function bodyScale(fig){
  if(fig._vb)return fig._vb;
  const f=bodySpan(fig,'f'), b=bodySpan(fig,'b'), pad=24;
  return fig._vb=[Math.max(f[2],b[2])+pad*2, Math.max(f[3],b[3])+pad*2];
}

/* One figure: the silhouette underneath, then its muscles, each tinted by the
   strongest of the groups that claim it. */
function bodyFig(fig,side,w){
  const sil=[], mus=[], lit=[];
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  function take(id,ent,into,attr){
    if(bodySide(fig,ent)!==side)return;
    const a=ent.split(','), x=+a[0], y=+a[1], bw=+a[2], bh=+a[3];
    const d=a.slice(4).join(',');
    if(x<x0)x0=x; if(y<y0)y0=y;
    if(x+bw>x1)x1=x+bw; if(y+bh>y1)y1=y+bh;
    into.push('<path transform="translate('+x+' '+y+')" d="'+d+'"'+(attr||'')+'/>');
  }
  Object.keys(fig.s).forEach(function(id){take(id,fig.s[id],sil,'')});
  Object.keys(fig[side]).forEach(function(id){
    /* The strongest claim wins: the two deltoid shapes answer to three of our
       groups and the glute shape to two, so a lateral raise and a press do
       not have to agree about how bright the shoulder is. */
    let best=null, isSel=false;
    bodyGroups(id).forEach(function(g){
      if(SELG&&SELG===g)isSel=true;
      const v=w&&w[g]; if(v===undefined||v===null)return;
      const st=bodyState(v);
      if(st&&(!best||st.o>best.o))best=st;
    });
    /* Every muscle is drawn in the base colour first and the lit ones again
       on top. Painting the highlight at an opacity straight onto the card
       would blend it towards the card instead: on a dark screen a muscle at
       a third of the way up would come out DARKER than an untrained one,
       which says the opposite of what it means. Over the base it only ever
       goes from grey towards the highlight. */
    const pg=BODYPICK?bodyGroups(id).filter(g=>MUS[g]):[], tag=pg.length?' data-g="'+(pg.indexOf(SELG)>=0?SELG:pg[0])+'"':'';
    take(id,fig[side][id],mus,tag);
    if(best)take(id,fig[side][id],lit,tag+
      (best.c?' fill="'+best.c+'"':'')+
      ' fill-opacity="'+best.o+'"'+
      /* Past MRV is not more of the same colour. It is the one band that
         means stop, so it is outlined in the colour the rest of the app
         uses to say exactly that. */
      (best.over?' stroke="var(--bad)" stroke-width="9" stroke-linejoin="round"':(isSel?' stroke="var(--fg)" stroke-width="10" stroke-linejoin="round"':'')));
    else if(isSel)take(id,fig[side][id],lit,tag+' fill="none" stroke="var(--fg)" stroke-width="10" stroke-linejoin="round" stroke-dasharray="18 14"');
  });
  /* The shared box, centred on this side's own content. */
  const sc=bodyScale(fig);
  const vb=[(x0+x1)/2-sc[0]/2,(y0+y1)/2-sc[1]/2,sc[0],sc[1]].join(' ');
  return '<svg viewBox="'+vb+'" preserveAspectRatio="xMidYMid meet" aria-hidden="true">'+
    '<g fill="var(--bm-sil)">'+sil.join('')+'</g>'+
    '<g fill="var(--bm-base)">'+mus.join('')+'</g>'+
    '<g fill="var(--bm-hi)">'+lit.join('')+'</g></svg>';
}

/* A weight into a paint state. Two kinds of caller: a week of training passes
   a band name from domain/body-map.js, and a single exercise or session
   passes a plain 0..1 strength, because "this movement trains that" has
   nothing to do with landmarks. */
function bodyState(v){
  if(typeof v==='string'){
    /* What hurts is not a quantity of anything, so it does not belong on the
       volume scale: it gets the colour the rest of the app uses for a stop. */
    if(v==='hurt')return{k:'hurt',o:0.9,c:'var(--bad)'};
    if(v==='near')return{k:'near',o:0.4,c:'var(--bad)'};
    if(v==='sec')return{k:'sec',o:0.3};
    for(let i=0;i<BODY_BANDS.length;i++)if(BODY_BANDS[i].k===v)return BODY_BANDS[i];
    return null;
  }
  const n=Math.max(0,Math.min(1,+v||0));
  return n>0?{k:'ex',o:(0.34+0.66*n).toFixed(2)}:null;
}

let BODYN=0, SELG=null, BODYPICK=null;
/* Both figures, and under them a switch for the screens too narrow to hold
   the two at a readable size. The switch is CSS, not script: the container
   query decides, so it is right on the first frame and stays right if the
   card around it changes width. */
/* Which side to open on. On a narrow screen only one figure is shown, and
   it used to be the front always — so a Nordic curl, a row, a hip hinge
   opened on a picture with nothing lit on it at all, and the person had to
   guess that the answer was behind the other tab. The side showing more of
   what is lit opens; a tie keeps the front. */
function bodyBestSide(fig,w){
  let f=0,b=0; const lit={};
  ['f','b'].forEach(function(side){
    Object.keys(fig[side]||{}).forEach(function(id){
      /* One drawn shape can serve two groups (the rear deltoid is rdelt and
         sdelt, the glute glutes and abduct): the strongest one counts. Read as
         one name it matched nothing, and a glute or a rear delt alone opened
         on a front with nothing lit. */
      let n=0; bodyGroups(id).forEach(function(g){
        const v=w[g]; if(!v)return; lit[side]=1; n=Math.max(n,Math.abs(+v||0))});
      if(side==='f')f+=n; else b+=n;
    });
  });
  /* A named band or state ('mev', 'hurt') has no number to weigh: it moves the
     map to the back only when the front shows nothing at all. */
  return b>f||(!lit.f&&lit.b)?'b':'f';
}
function bodyMap(weights,o){
  o=o||{};
  const fig=bodyData(o.sex), id='bm'+(++BODYN), w=weights||{};
  const side=o.side||bodyBestSide(fig,w);
  /* One group can be singled out — the muscle opened under the volume chart —
     and is outlined wherever it is drawn. */
  SELG=o.sel||null; BODYPICK=o.pick||null;
  /* o.place: where the map stands (BODY_PLACES, ui/body-figure.js). There the sculpted figure takes the drawing's
     place once its file has loaded, with the same muscle singled out and the same taps. */
  const plate=function(s,how){return function(){SELG=o.sel||null; BODYPICK=o.pick||null; const h=bplFig(s,w,undefined,how); SELG=null; BODYPICK=null; return h}};
  /* Until then its silhouette stands, whole and with the same taps (Ivan, 22 Dec, of the old drawing: «Старого ніде не має бути»). */
  const draw=(s,now)=>domReady()&&bodyPlaceOn(o.place)&&fig===bodyData()?bplOr(bplKind(w),plate(s,'still')(),plate(s)):now;
  const fv=bodyFig(fig,'f',w), bv=bodyFig(fig,'b',w);
  SELG=null; BODYPICK=null;
  const f0=draw('f',fv), b0=draw('b',bv);
  /* With a pick handler every muscle is a button: a tap opens that group. */
  return'<div class="bm'+(o.cls?' '+o.cls:'')+(o.pick?' pick':'')+'" id="'+id+'" data-side="'+side+'"'+
    /* A picking map is a group VoiceOver can find and name (audit D14). */
    (o.pick?' role="group" aria-label="'+esc(t('a11y.bodyMap'))+'" onclick="bodyTap(event,\''+o.pick+'\')"':'')+'>'+
    '<div class="bmrow">'+
      '<div class="bmfig" data-s="f">'+f0+'</div>'+
      '<div class="bmfig" data-s="b">'+b0+'</div>'+
    '</div>'+
    /* the kit's one switch (uiSeg): 44 px items, the shared pill. Its id keeps
       the map's number as a word of its own (seg-bm3-sw): VIEW_VOLATILE (app.js)
       reads 'bm' + n as the same drawing, so a background redraw keeps the
       nodes; 'bm3sw' was a new node on every redraw. */
    /* o.sw 'plain': the finish screen keeps its two buttons as they look on
       main (plates 32 px, 44 to the finger, test/finish-layout.test.js); moving
       it onto uiSeg changes its look, which is Ivan's to decide. */
    (o.sw==='plain'
      ?'<div class="bmsw plain" role="tablist">'+
        '<button type="button"'+(side==='f'?' class="on"':'')+' onclick="bodyFlip(\''+id+'\',\'f\',this)">'+esc(t('body.front'))+'</button>'+
        '<button type="button"'+(side==='b'?' class="on"':'')+' onclick="bodyFlip(\''+id+'\',\'b\',this)">'+esc(t('body.back'))+'</button></div>'
      :'<div class="bmsw">'+uiSeg({id:id+'-sw',label:t('a11y.bodyMap'),cur:side,act:"bodyFlip('"+id+"',{v},this)",
        items:[['f',t('body.front')],['b',t('body.back')]]})+'</div>')+
    '</div>';
}
function bodyTap(e,fn){
  const p=e.target.closest&&e.target.closest('[data-g]');
  if(p&&typeof window[fn]==='function')window[fn](p.getAttribute('data-g'));
}
/* Front and back can differ in height; the switch stays under the finger. */
function bodyFlip(id,s,btn){
  const el=document.getElementById(id); if(!el)return;
  uiKeep(btn,function(){
    el.setAttribute('data-side',s);
    const plain=el.querySelectorAll('.bmsw.plain>button');
    if(plain.length){plain[0].classList.toggle('on',s==='f');plain[1].classList.toggle('on',s==='b');return}
    const b=el.querySelectorAll('.bmsw [role=tab]'), i=s==='f'?0:1, pill=el.querySelector('.bmsw .k-segpill');
    b.forEach(function(x,k){x.setAttribute('aria-selected',String(k===i))});
    if(pill)pill.style.gridColumn=String(i+1);
  });
}

/* ---------- what to light ----------

   A week against the landmarks, in DIRECT sets — the count MEV, MAV and MRV are
   written on and the bars beside the picture use (volStatus). Indirect sets
   only decide whether an untrained muscle is drawn faint.
   Nothing trained is left at the base colour: a group that was not touched is
   a fact worth seeing, and so is one that was touched once. */
/* Two kinds of "trained": a muscle that got sets of its own is drawn in its
   volume band, saturated; one that only came along as the secondary muscle
   of other lifts is drawn faint, whatever those half-sets add up to — the
   difference between what was trained and what was merely used. */
function bodyForWeek(vol,ind){
  const w={};
  bodyDrawn().forEach(function(k){
    const d=vol[k]||0, i=(ind&&ind[k])||0;
    if(d>0){const b=bodyBand(k,d); if(b)w[k]=b.k}
    else if(i>0)w[k]='sec';
  });
  return w;
}
/* What one session touched. Primary muscles full, assisting ones under half,
   and a muscle hit by two exercises is not lit twice. */
function bodyForSets(entries){
  const w={};
  (entries||[]).forEach(function(en){
    const ex=exById(en.exId); if(!ex)return;
    (ex.sec||[]).forEach(function(k){if(!(w[k]>0.1))w[k]=0.1});
    (ex.pri||[]).forEach(function(k){w[k]=1});
  });
  return w;
}
/* The two weights a movement gets: what it is for, and what it also uses. */
function bodyForEx(ex){
  const w={};
  (ex.sec||[]).forEach(function(k){w[k]=0.1});
  (ex.pri||[]).forEach(function(k){w[k]=1});
  return w;
}

/* What hurts, for the map. The area's own muscles are marked; the ones it
   sits next to are marked faintly, because that is exactly the distinction
   the planner makes — a tear takes the neighbours out of the plan too, a
   tweak does not. */
function bodyForInjuries(){
  const w={};
  (typeof injuries==='function'?injuries():[]).forEach(function(x){
    const a=(typeof INJURY_AREAS!=='undefined')&&INJURY_AREAS[x.area]; if(!a)return;
    (a.near||[]).forEach(function(k){if(!w[k])w[k]='near'});
    (a.pri||[]).forEach(function(k){w[k]='hurt'});
  });
  return w;
}

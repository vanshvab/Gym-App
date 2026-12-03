/* OVERHUMAN — the body map
   Which muscles a movement trains, and which ones a week has actually hit.

   The alternative was a photograph per muscle group, which is what the
   reference images are: a stock anatomy series. Twenty of those is tens of
   megabytes in an app that is currently under one, none of it is licensed
   for publishing, and a raster cannot be recoloured — the accent changed
   once already today, and in the light theme the cut-outs would read as
   pieces of a different app.

   This is @lucawahlen/human-muscle (MIT, vendored in vendor/): one 209KB
   module carrying a front and a back body with twenty named muscle groups,
   each of which takes its own fill and opacity. It is loaded on demand, the
   first time a screen asks for a body, so it costs nothing on the screens
   that do not.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* Our muscle keys against theirs. Twenty of our twenty-one have a shape;
   the tibialis does not exist in the model, so it is left off the body and
   stays where it already is, in the volume chart. */
const BODY_MUS={
  chest:'chest', back:'lats', traps:'traps', neck:'neck',
  sdelt:'sideDelts', rdelt:'rearDelts', fdelt:'frontDelts',
  biceps:'biceps', triceps:'triceps', forearm:'forearms',
  quads:'quads', hams:'hamstrings', glutes:'glutes',
  abduct:'abductors', adduct:'adductors', calves:'calves',
  abs:'abs', obliques:'obliques', erectors:'lowerBack', cuff:'rotatorCuffs'
};
let BODYN=0, BODYMOD=null;
function bodyLoad(){
  if(BODYMOD)return BODYMOD;
  /* Resolved against the page, explicitly. A dynamic import inside a classic
     script takes its base URL from the SCRIPT, not the document, so a plain
     './vendor/...' here asks for /js/ui/vendor/... and the server answers
     with index.html — which fails MIME checking and looks like a missing
     module rather than a wrong path. */
  const url=new URL('vendor/human-muscle.js',document.baseURI).href;
  BODYMOD=import(url).catch(function(e){BODYMOD=null;throw e});
  return BODYMOD;
}

/* A placeholder the renderer fills in later. The weights are a map of our
   muscle keys to 0..1 — how strongly to light that group. */
function bodyMap(weights,o){
  o=o||{};
  const id='bm'+(++BODYN);
  return'<div class="bodymap'+(o.cls?' '+o.cls:'')+'" id="'+id+'" '+
    'data-w="'+esc(JSON.stringify(weights||{}))+'"'+
    (o.sex?' data-sex="'+esc(o.sex)+'"':'')+'></div>';
}
/* A week against the landmarks: nothing at all is unlit, and everything else
   runs from a quarter to full as the sets climb towards MRV. The floor is
   there because one set and twenty sets must not look the same, but one set
   must still be visible — "I did touch this" is the question the picture is
   answering. */
function bodyForWeek(vol,ind){
  const w={};
  Object.keys(BODY_MUS).forEach(function(k){
    const n=(vol[k]||0)+((ind&&ind[k])||0)*0.5, L=lm(k);
    if(!(n>0)||!L)return;
    w[k]=0.25+0.75*Math.min(1,n/(L.mrv||20));
  });
  return w;
}
/* What one session touched. Primary muscles full, assisting ones under half,
   and a muscle hit by two exercises is not lit twice. */
function bodyForSets(entries){
  const w={};
  (entries||[]).forEach(function(en){
    const ex=exById(en.exId); if(!ex)return;
    (ex.sec||[]).forEach(function(k){if(!(w[k]>0.42))w[k]=0.42});
    (ex.pri||[]).forEach(function(k){w[k]=1});
  });
  return w;
}

/* The two weights a movement gets: what it is for, and what it also uses. */
function bodyForEx(ex){
  const w={};
  (ex.sec||[]).forEach(function(k){w[k]=0.42});
  (ex.pri||[]).forEach(function(k){w[k]=1});
  return w;
}

function hydrateBodies(){
  const list=Array.prototype.slice.call(document.querySelectorAll('.bodymap:not([data-on])'));
  if(!list.length)return;
  list.forEach(function(el){el.setAttribute('data-on','1')});
  bodyLoad().then(function(){
    const cs=getComputedStyle(document.documentElement);
    const accent=cs.getPropertyValue('--accent').trim()||'#7C5CFF';
    const rest=cs.getPropertyValue('--body-rest').trim()||'rgba(242,242,244,.15)';
    list.forEach(function(el){
      let w={};
      try{w=JSON.parse(el.getAttribute('data-w')||'{}')}catch(e){}
      const styles={};
      Object.keys(w).forEach(function(k){
        const g=BODY_MUS[k]; if(!g)return;
        const v=Math.max(0,Math.min(1,+w[k]||0));
        if(v>0)styles[g]={fill:accent,opacity:0.3+0.7*v};
      });
      const n=document.createElement('human-muscle');
      n.setAttribute('gender',el.getAttribute('data-sex')==='f'?'female':'male');
      n.setAttribute('background-color',rest);
      n.setAttribute('default-muscle-color',rest);
      el.innerHTML='';
      el.appendChild(n);
      n.muscleStyles=styles;
      /* The model has shapes its own list of muscle groups does not cover —
         "shins" is one, and there is at least one more with no id at all.
         Nothing ever styles them, so they paint black: two gashes down the
         shins and a wedge in the lower back. Rather than name them, paint
         whatever came out black in the colour of an unlit muscle. Elements
         that carry their own fill are left alone, which is every group the
         map actually lights. */
      requestAnimationFrame(function(){
        const r=n.shadowRoot; if(!r)return;
        r.querySelectorAll('path,polygon,g').forEach(function(x){
          if(x.getAttribute('style'))return;
          if(getComputedStyle(x).fill==='rgb(0, 0, 0)')x.style.fill=rest;
        });
      });
    });
  }).catch(function(){
    /* The body is an illustration of something the screen already says in
       words, so a module that will not load leaves no hole and no message. */
    list.forEach(function(el){el.remove()});
  });
}

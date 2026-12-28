/* OVERHUMAN — text size: Standard, Larger, Largest (Settings, "Theme, language, units")

   Ivan, 28 Dec, of the picture of the three sizes: «Ну, окей, хай буде.»

   The style sheet writes its letters in px, about 850 through the --fs-* tokens and 700 by number. Rather than a second set
   of rules, the sizes in the sheet itself are multiplied: every font-size and line-height in px, and the tokens. Standard
   puts back exactly what was written, so nobody who does not choose sees a difference, and a new rule needs nothing.
   Text up to 17 px grows whole; a headline or a large figure grows by as many px as 17 does: it is easy to read as it is.
   What does not grow: the bar of tabs (its label fills the pill), the bar over a workout (three figures and a button in
   one line), the names a training day's card fits to itself, the labels drawn inside a chart (its margins are cut to
   them), and on a phone narrower than 375 px the player of a running workout: it is drawn large to be read from the
   handlebar, and fills that screen. A rule for html[data-text] is meant for the larger sizes already and is left alone.
   A size written on an element itself says
   calc(28px + 17px*(var(--ts,1) - 1)). */
const TEXT_SIZES={'':1,l:1.12,xl:1.25}, TEXT_FULL=17;
const textGrow=(n,f)=>+(n+Math.min(n,TEXT_FULL)*(f-1)).toFixed(2);
const TEXT_TOKENS=['--fs-xs','--fs-sm','--fs-md','--fs-lg','--fs-xl','--fs-2xl','--fs-3xl'];
let TEXTNOW='', TEXTRULES=null;
const textSize=()=>{const v=ST.settings.textSize;return TEXT_SIZES[v]?v:''};
/* Every size of the sheet as it was written, found once and only when somebody asks for another size. */
function textRules(){
  if(TEXTRULES)return TEXTRULES;
  TEXTRULES=[];
  /* A `font` with a var() in it is read whole: its size has no value of its own yet. */
  const narrow=typeof matchMedia==='function'&&matchMedia('(max-width:374px)').matches, keep=narrow?/nav\.tabbar|\[data-text\]|\.(plr|plt)(?![a-z])/:/nav\.tabbar|\[data-text\]/;
  const walk=function(list){
    for(const r of list){
      if(r.style&&!keep.test(r.selectorText||''))(r.style.getPropertyValue('font-size')||!r.style.getPropertyValue('font')?['font-size','line-height']:['font']).concat(TEXT_TOKENS).forEach(function(k){
        const v=r.style.getPropertyValue(k);
        if(/\dpx/.test(v))TEXTRULES.push([r.style,k,v,r.style.getPropertyPriority(k)]);
      });
      if(r.cssRules)walk(r.cssRules);
    }
  };
  for(const s of document.styleSheets){try{walk(s.cssRules)}catch(e){}}      // a sheet of another origin cannot be read
  return TEXTRULES;
}
function applyTextSize(){
  const v=textSize(), f=TEXT_SIZES[v], h=document.documentElement;
  if(v===TEXTNOW)return;       // every redraw asks (render)
  TEXTNOW=v;
  textRules().forEach(function(x){
    x[0].setProperty(x[1],f===1?x[2]:x[2].replace(/(\d*\.?\d+)px/g,(m,n)=>textGrow(+n,f)+'px'),x[3]);
  });
  if(v){h.setAttribute('data-text',v);h.style.setProperty('--ts',f)}
  else{h.removeAttribute('data-text');h.style.removeProperty('--ts')}
}
function setTextSize(v){ST.settings.textSize=TEXT_SIZES[v]?v:'';save();applyTextSize();appSheet()}
const textSizeRows=()=>stGroup(t('set.text'),[['','set.textStd'],['l','set.textL'],['xl','set.textXl']].map(o=>
  stCheck(t(o[1]),textSize()===o[0],"setTextSize('"+o[0]+"')")));

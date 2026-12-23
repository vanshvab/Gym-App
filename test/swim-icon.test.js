/* OVERHUMAN — the Swim icon of the Sport and Analytics switches (ui/icons.js, 🎨 design zone).

   Ivan, 14 Dec: «Іконку swim треба замінити». The old glyph was a zigzag arm over two waves. Of four
   drawings he picked a swimmer with an arm, a body and two waves. On 23 Dec the whole line set was redrawn
   («А, але трошки жирніше», «Випускай іконки»), so the swimmer is drawn in it: head, bent arm, two waves.
   This test reads the icon the switch actually draws, in both switches, in the running app.

   The expected strokes are copied here by hand from the drawing he approved. The sprite is never filled,
   so the head is a stroked ring (r 2.2), like the Run head.

     node test/swim-icon.test.js
*/
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+'\n    '+e.message)}}

/* the approved swimmer: every stroke, in order */
const SWIMMER=['m3.5 9 5.5-3.3 6 6.3','M9.5 12.8 12 9',
  'M2 16.2c1.7-1.6 3.3-1.6 5 0s3.3 1.6 5 0 3.3-1.6 5 0 3.3 1.6 5 0','M2 20.7c1.7-1.6 3.3-1.6 5 0s3.3 1.6 5 0 3.3-1.6 5 0 3.3 1.6 5 0'];
/* the zigzag arm of the glyph Ivan asked to replace */
const OLD_ARM='m4 12 4.5-3.5 3.5 2.5 3-2';

(async function(){
  for(const [where,key,tab,list] of [['Sport','sport.scope','train','SPORT_SCOPES'],['Analytics','stats.scope','prog','STATS_SCOPES']])
  for(const on of [true,false])
  await t('the Swim icon in '+where+(on?' (Swim chosen)':' (Swim not chosen)')+' is the approved swimmer, not the old zigzag',async function(){
    const p=await boot({lang:'en',seed:'lifter',clock:'2026-12-09T12:00:00',
      state:"ST.settings.newDesign=true;viewSet('"+key+"','"+(on?'swim':'gym')+"');NAV=[];TAB='"+tab+"'"});
    if(!p)throw new Error('SKIP: playwright is not installed');
    try{
      const L=await p.value(list);
      const r=await p.page.evaluate(function(L){
        const tabs=[...document.querySelectorAll('.appbar [role=tab]')], b=tabs[L.indexOf('swim')];
        if(!b)return{n:tabs.length,L:L.length};
        const svg=b.querySelector('svg');
        return{n:tabs.length,L:L.length,sel:b.getAttribute('aria-selected'),
          paths:[...svg.querySelectorAll('path')].map(x=>x.getAttribute('d')),
          circles:[...svg.querySelectorAll('circle')].map(c=>({r:+c.getAttribute('r'),fill:c.getAttribute('fill')})),svgFill:svg.getAttribute('fill'),
          stroke:svg.getAttribute('stroke-width')};
      },L);
      must(r.n===r.L&&r.paths,where+' switch has '+r.n+' items, expected '+r.L+' with Swim among them');
      must(r.sel===String(on),'Swim aria-selected is '+r.sel+', expected '+on);
      if(r.paths.indexOf(OLD_ARM)>=0)throw new Error('the old zigzag glyph is still drawn');
      if(JSON.stringify(r.paths)!==JSON.stringify(SWIMMER))throw new Error('the strokes are not those of the approved swimmer: '+JSON.stringify(r.paths));
      if(r.circles.length!==1||r.circles[0].r!==2.2)throw new Error('the head is not one ring of r 2.2: '+JSON.stringify(r.circles));
      /* The sprite fills nothing itself (the chosen item's 28 % tint is the switch's
         own CSS, the same on every icon) */
      if(r.circles[0].fill!==null||r.svgFill!=='none')throw new Error('the head carries its own fill ('+r.circles[0].fill+', svg '+r.svgFill+'): the sprite is never filled');
      if(r.stroke!==(on?'2.25':'2'))throw new Error('stroke '+r.stroke+', expected '+(on?'2.25 (chosen)':'2'));
      must(p.clean(),'page errors: '+p.errors.join(' | '));
    }finally{await p.close()}
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();

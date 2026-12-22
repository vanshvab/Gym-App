/* OVERHUMAN — the pictures of the movements that name no muscle (ui/icons.js EX_ICON, ui/muscle-icon.js EX_ART;
   🎨 design zone).

   What the person saw (media audit, 14 Dec): the treadmill, the bike, the rower and the other cardio machines showed
   a weight stack; the warm-up, the swim, the rope and the foam roller a medicine ball; stretching, mobility, walk and
   running a push-up. Our own replacement drawings were rejected («Жахливо», Ivan, 15 Dec). Each now shows a Tabler
   Icons outline glyph (MIT) whose paths are copied verbatim from @tabler/icons 3.59.0, icons/outline/<name>.svg —
   the expected paths below were copied by hand from those files, not read off the app. The six drills #94 took
   off the muscle count (downward dog, high knees, high knee skips, jumping jack, spiderman, toe touch) had fallen
   back to the push-up too; four get a glyph, the two done on the floor keep it.

   The test reads the tile the exercise list draws (exPic(e,48,{fig:1})) and the logger's (exPic(e,40)) in the
   running app and follows its <use> to the symbol on the page.

     node test/exercise-icons.test.js
*/
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+'\n    '+e.message)}}

/* @tabler/icons 3.59.0, icons/outline: the first path of each glyph, which is what tells them apart */
const FIRST={
  treadmill:'M9 4a2 2 0 1 0 4 0a2 2 0 1 0 -4 0', bike:'M2 18a3 3 0 1 0 6 0a3 3 0 0 0 -6 0',
  footsteps:'M4 16.5a2.5 2.5 0 0 0 5 0a1.5 1.5 0 0 0 -1.5 -1.5h-2a1.5 1.5 0 0 0 -1.5 1.5',
  kayak:'M6.414 6.414a2 2 0 0 0 0 -2.828l-1.414 -1.414l-2.828 2.828l1.414 1.414a2 2 0 0 0 2.828 0',
  'stairs-up':'M22 6h-5v5h-5v5h-5v5h-5', 'ski-jumping':'M17 17.5l-5 -4.5v-6l5 4',
  'jump-rope':'M6 14v-6a3 3 0 1 1 6 0v8a3 3 0 0 0 6 0v-6', ripple:'M3 7c3 -2 6 -2 9 0s6 2 9 0', massage:'M3 16a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
  swimming:'M14 8a2 2 0 1 0 4 0a2 2 0 1 0 -4 0', snowflake:'M10 4l2 1l2 -1',
  flame:'M12 10.941c2.333 -3.308 .167 -7.823 -1 -8.941c0 3.395 -2.235 5.299 -3.667 6.706c-1.43 1.408 -2.333 3.294 -2.333 5.588c0 3.704 3.134 6.706 7 6.706c3.866 0 7 -3.002 7 -6.706c0 -1.712 -1.232 -4.403 -2.333 -5.588c-2.084 3.353 -3.257 3.353 -4.667 2.235',
  stretching:'M14 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0', yoga:'M4 20h4l1.5 -3',
  walk:'M11 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0', run:'M11.007 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
  'stretching-2':'M6.5 21l3.5 -5', 'run-sprint':'M14.007 5a2 2 0 1 0 4 0a2 2 0 0 0 -4 0'
};
const WANT={s_treadmill:'treadmill',s_stationary_bike:'bike',s_assault_bike:'bike',s_elliptical:'footsteps',
  s_rowing_machine:'kayak',s_stair_climber:'stairs-up',s_ski_erg:'ski-jumping',s_jump_rope:'jump-rope',
  s_foam_rolling:'massage',s_swimming:'swimming',s_warm_up:'flame',s_cool_down:'snowflake',
  s_stretching:'stretching',s_mobility:'yoga',s_walk:'walk',s_running:'run',
  s_downward_dog:'yoga',s_high_knees:'run-sprint',s_high_knee_skips:'run-sprint',s_jumping_jack:'stretching-2',
  s_battle_ropes:'ripple'};   /* a block of minutes since the stand-ins audit: two ropes in waves */
/* no honest Tabler glyph and no muscle: the figure itself, unlit (Ivan, 22 Dec, on a row with no known muscle:
   «Чому там немає іконки? Чому ти не намалював туди нічого?»); it was the bodyweight drawing until then */
const FLOOR=['s_spiderman','s_toe_touch'];

(async function(){
  const p=await boot({lang:'uk',seed:'none'});
  if(!p){console.log('FAIL playwright is not installed\n0 passed, 1 failed');process.exit(1)}
  try{
    const got=await p.page.evaluate(function(ids){
      const out={};
      ids.forEach(function(id){
        const e=exById(id), d=document.createElement('div');
        d.innerHTML=exPic(e,48,{fig:1})+exPic(e,40);
        out[id]={pri:e.pri.length,tiles:[...d.querySelectorAll('.exthumb')].map(function(s){
          const u=s.querySelector('use'), href=u&&u.getAttribute('href'), sym=href&&document.querySelector(href);
          const pa=sym&&sym.querySelector('path'), g=sym&&sym.querySelector('g');
          return{href:href,first:pa?pa.getAttribute('d'):null,stroke:g?g.getAttribute('stroke'):null,fill:g?g.getAttribute('fill'):null};
        })};
      });
      return out;
    },Object.keys(WANT));
    for(const id of Object.keys(WANT))
    await t(id+' shows the Tabler '+WANT[id]+' icon in the list and the logger, not a weight stack, a ball or a push-up',async function(){
      const g=got[id];
      must(g&&g.pri===0,id+' names a muscle now, so it would show the mannequin and this row means nothing');
      if(g.tiles.length!==2)throw new Error('expected two tiles, got '+g.tiles.length);
      g.tiles.forEach(function(x,i){
        const at=(i?'logger':'list')+': ';
        if(x.href!=='#exi-'+WANT[id])throw new Error(at+'points at '+x.href);
        if(x.first!==FIRST[WANT[id]])throw new Error(at+'the symbol is not Tabler '+WANT[id]+': '+x.first);
        if(x.fill!=='none'||x.stroke!=='var(--bm-hi)')throw new Error(at+'not a monochrome outline: fill '+x.fill+', stroke '+x.stroke);
      });
    });
    await t('every catalogue movement that names no muscle has its icon (a new drill would fall back to the push-up)',async function(){
      const miss=await p.page.evaluate(function(F){return CAT.filter(function(e){return !musIconKey(e)&&!exArtKey(e)&&F.indexOf(e.id)<0}).map(function(e){return e.id})},FLOOR);
      if(miss.length)throw new Error('no icon: '+miss.join(', '));
      const extra=await p.page.evaluate(function(a){return CAT.filter(function(e){return !musIconKey(e)}).map(function(e){return e.id}).filter(function(id){return !a[0][id]&&a[1].indexOf(id)<0})},[WANT,FLOOR]);
      if(extra.length)throw new Error('not checked by this test: '+extra.join(', '));
    });
    await t('the plank spiderman and the lying toe touch are the figure, unlit (no honest Tabler glyph)',async function(){
      const r=await p.page.evaluate(function(F){return F.map(function(id){const d=document.createElement('div');d.innerHTML=exPic(exById(id),48,{fig:1});
        const f=d.querySelector('.exthumb.mt .mtfig,.exthumb.mt .bpl-t');
        return!!f&&!d.querySelector('use[href^="#eqs-"]')&&!d.querySelector('[fill="var(--pick)"]')&&!/,/.test(f.style.backgroundImage||'')})},FLOOR);
      if(r.some(function(h){return!h}))throw new Error(JSON.stringify(r));
    });
    await t('the icon sprite takes no line under the page (it lifted the SE bottom bar 22 px off its edge)',async function(){
      const r=await p.page.evaluate(function(){exIconUse('walk');const s=document.getElementById('exisprite'),b=s.getBoundingClientRect();
        return{display:getComputedStyle(s).display,h:b.height}});
      if(r.display!=='block'||r.h!==0)throw new Error(JSON.stringify(r));
    });
    await t('a movement that names a muscle still shows the mannequin, not an icon',async function(){
      const r=await p.page.evaluate(function(){const d=document.createElement('div');d.innerHTML=exPic(exById('s_bench_press')||EX.find(function(e){return e.pri.length}),48,{fig:1});
        return{mt:!!d.querySelector('.exthumb.mt'),icon:!!d.querySelector('use[href^="#exi-"]')}});
      if(!r.mt||r.icon)throw new Error(JSON.stringify(r));
    });
    must(!p.errors.length,'page errors: '+p.errors.join(' | '));
  }finally{await p.close()}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();

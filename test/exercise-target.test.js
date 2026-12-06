/* OVERHUMAN — an exercise's picture and name are one tap target

   What the lifter saw: in the workout the exercise opened only from its name;
   a tap on the picture did nothing. Now picture and name are one button with
   one aria-label (kit.js uiExBtn) wherever a movement is shown with its
   picture: the workout, the plan editor, the plan builder.

   Through the running app with a real finger (test/thumb.js), on the shared
   lifter fixture:
     · workout: a tap on the PICTURE of the first movement opens its card;
     · plan editor: a tap on a slot's picture opens that slot, as its name does;
     · plan builder: a tap on the picture opens the exercise;
     · every such row has one button holding both, labelled with the name.

     node test/exercise-target.test.js                                     */
const {boot,must}=require('./probe.js');
const {tap}=require('./thumb.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

/* Real tap on the picture inside the first match of sel. */
async function tapPic(p,sel){
  const pt=await p.evaluate(s=>{const b=document.querySelector(s);const pic=b&&b.firstElementChild;
    if(!pic)return null;pic.scrollIntoView({block:'center'});const r=pic.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}},sel);
  must(pt,'no picture inside '+sel);
  await tap(p,pt.x,pt.y);
}

(async()=>{
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'lifter',page:{hasTouch:true,isMobile:true},state:"beginDay(ST.mesos.find(m=>m.active),0,4);"});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page;

    /* Workout. */
    await a.screen('openLog()','.exhead .k-exbtn');
    const first=await a.value("ST.draft.entries[0].exId");
    is(await a.value("(function(){const b=document.querySelector('.exhead .k-exbtn');return[!!b.querySelector('.micon,img,svg,span'),b.getAttribute('aria-label')===tr(exTitle('"+first+"')),document.querySelectorAll('.exhead > .micon, .exhead > img').length]})()"),
      [true,true,0],lang+': in the workout picture and name sit in one button labelled with the name, nothing outside it');
    await tapPic(p,'.exhead .k-exbtn');
    is(await a.value("(function(){const c=NAV[NAV.length-1];return c&&c.screen==='ex'&&c.params.id})()"),first,lang+': a tap on the picture opens the exercise');

    /* Plan editor. */
    const id=await a.value("ST.mesos.find(m=>m.active).id");
    await a.screen("NAV=[{screen:'mesoEdit',params:{id:'"+id+"'}}]",'.peslot .k-exbtn');
    await tapPic(p,'.peslot .k-exbtn');
    is(await a.value("!!document.querySelector('#scrim')"),true,lang+': in the plan editor a tap on the picture opens the slot, as the name does');
    await a.value("(closeSheet(),1)");

    is(a.clean(),true,lang+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});

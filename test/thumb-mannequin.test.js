/* Every exercise thumbnail is the mannequin, for now (Ivan, 15 Dec).

   What Ivan saw: the "Exercise order" sheet of a workout, most rows a photo of
   a person (Dumbbell Bench Press, Lat Pulldown…), two rows the mannequin
   (Weighted Pull Up, Smith Machine Shrug). He wrote «Всюди поки має бути
   манекен» — for now it is the mannequin everywhere, the target muscle lit.

   The photo host is answered with a real JPEG (the fixture), so a row that
   asked for a photo would show it, as on his phone. Then every place a
   movement's thumbnail is drawn is opened — the logger, the movement's menu,
   the order sheet, the swap screen, a plan's movement sheet, the exercise
   list — and every .exthumb on it must be the mannequin (or, for a movement
   that names no muscle, its equipment drawing): no <img>, no photo box. Our own
   picture of the mannequin on a cardio machine (img/eq/cardio, Ivan, 22 Dec)
   is the mannequin too and is not counted as a photo. Last,
   exPic itself, the one place a thumbnail is made, is asked for every
   movement the photo set covers, at every size the screens use (the weekly
   report and the kit's exercise button included).

     node test/thumb-mannequin.test.js                                    */
const fs=require('fs'), path=require('path');
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

/* What the thumbnails on the page are: how many, and the ones that are not the mannequin or the equipment drawing. */
const READ="(function(sel){const b=[...document.querySelectorAll(sel+' .exthumb')];"+
  "return{n:b.length,photo:b.filter(x=>x.querySelector('img:not([src^=\"/img/eq/cardio/\"])')||(x.classList.contains('ph')&&!x.querySelector('img'))).length,"+
  "other:b.filter(x=>!x.querySelector('i.exart')).length}})";

(async()=>{
  const jpg=fs.readFileSync(path.join(__dirname,'fixtures/avatar-256.jpg'));
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},serviceWorkers:'block'}});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(1)}
    const p=a.page;
    await p.route('https://cdn.jsdelivr.net/**',r=>r.fulfill({status:200,contentType:'image/jpeg',body:jpg,headers:{'access-control-allow-origin':'*'}}));
    const look=async(what,sel)=>{
      await p.waitForTimeout(300);
      const r=await a.value(READ+"("+JSON.stringify(sel)+")");
      must(r.n>0,what+': no thumbnail found under '+sel+' — the screen did not open');
      is({photo:r.photo,other:r.other},{photo:0,other:0},lang+': '+what+' — every one of its '+r.n+' thumbnails is the mannequin, none a photo');
    };

    /* the workout Ivan was in: the lifter's active plan, a day with photographed movements */
    await a.screen("NAV=[];ST.draft=null;beginDay(ST.mesos.find(x=>x.active),0,4)",'.exhead .exthumb');
    const photographed=await a.value("ST.draft.entries.filter(e=>EXIMG[e.exId]).length");
    must(photographed>=2,'premise: the workout should hold movements the photo set covers, got '+photographed);
    await look('the logger','#view');
    await a.value("(exMenu(0),1)");
    await look('the movement menu','#scrim');
    await a.value("(reorderSheet(),1)");
    await look('the exercise order sheet','#scrim');
    await a.value("(closeSheet(),1)");
    await a.screen("go('swap',{ei:0})",'.exthumb');
    await look('the swap screen','#view');
    await a.screen("NAV=[{screen:'mesoEdit',params:{id:ST.mesos.find(m=>m.active).id}}];render();peSlot(0,0)",'#scrim .exthumb');
    await look('a plan\'s movement sheet','#scrim');
    await a.value("(closeSheet(),1)");
    await a.screen("NAV=[{screen:'exList',params:{}}];render()",'.k-list .exthumb');
    await look('the exercise list','#view');

    /* the one maker of thumbnails, for every photographed movement, at the sizes the screens ask for */
    const all=await a.value("(function(){const ids=Object.keys(EXIMG).filter(id=>exById(id));let bad=[];"+
      "ids.forEach(id=>[32,34,36,40,44,48,64].forEach(s=>{const h=exPic(exById(id),s);if(EX_FIG[id]?/<img src=\"(?!\\/img\\/eq\\/cardio\\/)/.test(h):/<img|\\bph\\b/.test(h))bad.push(id+'@'+s)}));return{n:ids.length,bad:bad.slice(0,5),nbad:bad.length}})()");
    must(all.n>=100,'premise: the photo set covers 100+ movements, got '+all.n);
    is({nbad:all.nbad,bad:all.bad},{nbad:0,bad:[]},lang+': exPic draws no photo for any of the '+all.n+' photographed movements');

    /* Ivan, 28 Dec: «Фото які ми робили на рекрафт… То на іконку», then «Але поки лиши як було»: our own pictures of the
       mannequin doing the movement are kept, switched off (EX_ICON_OWN_ON). Off, no movement shows one; on, the 8 he
       approved show theirs at every size, and a movement without one does not */
    const own=await a.value("(function(){const off=EX_ICON_OWN.filter(id=>exPic(exById(id),40).indexOf('/media/ex/icon/')>=0);"+
      "EX_ICON_OWN_ON=true;let bad=[];EX_ICON_OWN.forEach(id=>[32,40,44,64].forEach(s=>{const h=exPic(exById(id),s);"+
      "if(h.indexOf('/media/ex/icon/'+id+'.webp')<0||h.indexOf('free-exercise-db')>=0)bad.push(id+'@'+s)}));"+
      "const other=exPic(exById('s_leg_press'),40);EX_ICON_OWN_ON=false;return{n:EX_ICON_OWN.length,off:off,bad:bad,other:other.indexOf('/media/ex/icon/')>=0}})()");
    is({n:own.n,off:own.off,bad:own.bad,other:own.other},{n:8,off:[],bad:[],other:false},lang+': our own icons are off for now, and when on the 8 movements Ivan approved show theirs');
    await a.value("(ST.draft=null,save(),1)");
    is(a.clean(),true,lang+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});

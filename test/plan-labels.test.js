/* OVERHUMAN — labels, the gym and the picture of "My programs"
   Ivan, 24 Dec: programmes sorted by gym ("2-3 different gyms and home, a
   programme for each") and by labels of the person's own, without a limit.

   Held here, on the lifter's real plan (Upper/Lower, 9 sessions) and two
   programmes of the app's own library:
     - a label lives while it has a name; renaming to one that exists, or to
       nothing, is refused; deleting takes it off every programme and keeps
       the programmes;
     - the gym is the person's choice, or else the gym of the last workout done
       from that programme, or else nothing — and reading it stores nothing;
     - the filter: the gym AND any of the labels;
     - two devices that label one programme differently keep both labels;
     - the backup file, a copy and a shared folder carry what they should.
   Every expected value is written by hand.

     node test/plan-labels.test.js                                         */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};
const SEED="(function(){const x=programMeso('fb3',null,3),y=programMeso('ul4',null,4);x.active=false;y.active=false;ST.mesos.push(x,y);save()})()";
const SNAP="JSON.stringify(syncSnapshot())";
const loadJs=s=>"(function(){ST=Object.assign(syncFill(blank(),JSON.parse("+JSON.stringify(s)+")),{cloud:ST.cloud,draft:null});CL().rev=1;syncBaseReset();return 1})()";
const mergeJs=s=>"(function(){syncApply(syncCombine(JSON.parse("+JSON.stringify(s)+")));return 1})()";
const T0=Date.parse('2026-12-07T09:00:00'), MIN=60000;

(async()=>{
  const a=await boot({lang:'en',seed:'lifter',state:SEED,clock:'2026-12-07T08:00:00'}); if(!a){console.log('SKIP: playwright is not installed here');process.exit(1)}
  const p=a.page, v=x=>a.value(x);
  const UL=await v("ST.mesos.find(m=>m.active).id"), FB=await v("ST.mesos.find(m=>m.tpl==='fb3').id"), U4=await v("ST.mesos.find(m=>m.tpl==='ul4').id");
  const M=id=>"ST.mesos.find(m=>m.id==='"+id+"')", names=id=>"planLabelsOf("+M(id)+").map(l=>l.name)";
  must(await v("ST.mesos.length")===3,'three programmes');

  /* labels */
  is(await v("[planLabels().length,Object.keys(plansRead().lname).length]"),[0,0],'nothing is made in advance: no label until the person makes one');
  const S=await v("planLabelAdd('  Heavy   strength ','violet')"), B=await v("planLabelAdd('Bulk','')");
  is(await v("planLabels().map(l=>[l.name,l.color])"),[['Heavy strength','violet'],['Bulk','']],'two labels, one coloured and one not, in the order they were made');
  is(await v("[planLabelAdd('bulk','red')==='"+B+"',planLabels().length,planLabelAdd('   ','red')]"),[true,2,null],'the same name again is the same label, and a blank name makes none');
  is(await v("[planLabelSet(['"+FB+"','"+U4+"'],'"+S+"',true),planLabelSet('"+FB+"','"+B+"',true),planLabelSet('"+FB+"','"+B+"',true)]"),[2,1,0],'several programmes at once, several labels on one, and a second time changes nothing');
  is([await v(names(FB)),await v(names(U4)),await v(names(UL))],[['Heavy strength','Bulk'],['Heavy strength'],[]],'each programme wears its own labels');
  is(await v("[planLabelEdit('"+B+"',{name:'HEAVY strength'}),planLabelEdit('"+B+"',{name:' '}),planLabelEdit('"+B+"',{name:'Mass',color:'green'})]"),[false,false,true],'a name another label has, or none, is refused; a new name and colour are taken');
  is(await v("(planLabelReorder(1,0),planLabels().map(l=>[l.name,l.color]))"),[['Mass','green'],['Heavy strength','violet']],'the order is the person\'s');
  is(await v("planLabelsUsed(ST.mesos).map(l=>[l.name,l.n])"),[['Heavy strength',2],['Mass',1]],'the most used comes first in the filter row');

  /* the gym */
  const G=await v("gymAdd('Home').id||gymIds()[1]"); must(await v("gymIds().length")===2,'two gyms');
  is(await v("[planGymOf("+M(UL)+"),planGymOf("+M(FB)+")]"),[null,null],'no workout says its gym and nobody chose: no answer');
  await v("(function(){const s=ST.sessions.filter(x=>x.mesoId==='"+UL+"').sort((a,b)=>a.date<b.date?-1:1);s[0].gym='"+G+"';s[s.length-1].gym='main';save();return 1})()");
  const before=await v("JSON.stringify(ST.plans)");
  is(await v("planGymOf("+M(UL)+")"),'main','the gym of the LAST workout done from it, not of the first');
  is(await v("(function(){ST.sessions.reverse();const g=planGymOf("+M(UL)+");ST.sessions.reverse();return g})()"),'main','whatever order the workouts are stored in');
  is(await v("JSON.stringify(ST.plans)"),before,'and reading it stored nothing');
  is(await v("(planGymSet("+M(UL)+",'"+G+"'),planGymOf("+M(UL)+"))"),G,'the person\'s own choice wins over the workouts');
  await v("(planGymSet("+M(FB)+",''),1)");

  /* the filter */
  const F=(g,l)=>v("ST.mesos.filter(planFilterOf('"+g+"',"+JSON.stringify(l)+")).map(m=>m.id)");
  is(await F('',[]),[UL,FB,U4],'All: every programme');
  is(await F(G,[]),[UL,FB],'one gym: the one set to it and the one for any gym; the unknown one stands under All only');
  is(await F('main',[]),[FB],'the other gym: only the one for any gym');
  is(await F('',[S,B]),[FB,U4],'two labels: any of them');
  is(await F(G,[S]),[FB],'a gym and a label: both must hold');

  /* deleting */
  is(await v("(planLabelDelete('"+B+"'),[planLabels().length,"+names(FB)+",ST.mesos.length,ST.plans.lname['"+B+"'],ST.plans.plab['"+FB+":"+B+"']])"),[1,['Heavy strength'],3,'',false],'a deleted label is off every programme and stored as an empty value; the programmes stay');
  is(await v("[planLabelSet('"+FB+"','"+B+"',true),planLabelEdit('"+B+"',{name:'x'})]"),[0,false],'and cannot be put on again');

  /* a copy */
  is(await v("(planDo('dup','"+U4+"'),(m=>[planLabelsOf(m).map(l=>l.name)])(ST.mesos[ST.mesos.length-1]))"),[['Heavy strength']],'a duplicate keeps the labels');
  await v("(planDelete(ST.mesos[ST.mesos.length-1]),1)");

  /* the folder's picture */
  const D=await v("planFolderAdd('Home',{color:'blue',icon:'star',pic:'f-ghost'})");
  is(await v("[planFolderById('"+D+"').pic,planFolderLook('"+D+"',{pic:'nonsense'}),planFolderById('"+D+"').pic,planFolderById('"+D+"').icon]"),['f-ghost',true,'','star'],'a picture is kept, an unknown one reads as none, and the icon stays');
  await v("(planFolderLook('"+D+"',{pic:'own'}),planMove("+M(FB)+",'"+D+"'),1)");
  is(await v("sharePackOf('folder','"+D+"').folder"),{name:'Home',color:'blue',icon:'star'},'a shared folder never says there is a photo of one\'s own');
  await v("(planFolderLook('"+D+"',{pic:'f-ghost'}),1)");
  is(await v("sharePackOf('folder','"+D+"').folder"),{name:'Home',color:'blue',icon:'star',pic:'f-ghost'},'the picture goes with the folder');
  is(await v("/Heavy strength/.test(JSON.stringify(sharePackOf('folder','"+D+"')))"),false,'the person\'s labels do not go to a friend');

  /* the backup file, restored after everything was cleared */
  const read="({l:planLabels().map(l=>[l.name,l.color]),fb:"+names(FB)+",g:[planGymOf("+M(UL)+"),planGymOf("+M(FB)+")],pic:planFolders().map(f=>[f.name,f.pic])})";
  const want={l:[['Heavy strength','violet']],fb:['Heavy strength'],g:[G,''],pic:[['Home','f-ghost']]};
  is(await v(read),want,'before the backup');
  const file=await p.evaluate(async()=>{let b=null;const was=URL.createObjectURL;URL.createObjectURL=x=>{b=x;return'blob:x'};try{exportData()}finally{URL.createObjectURL=was}return b?await b.text():''});
  await p.evaluate(text=>{ST.plans={};save();if(planLabels().length)throw new Error('ASSUMPTION BROKEN: not cleared');doImport({files:[new File([text],'overhuman.json',{type:'application/json'})]})},file);
  await p.waitForFunction(()=>planLabels().length===1,null,{timeout:10000}).catch(()=>{});
  await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
  is(await v(read),want,'the backup file brings back labels, gyms and pictures, and they are there after a reload');

  /* two devices */
  const base=await v(SNAP), rd="({l:planLabels().map(l=>[l.name,l.color]).sort(),fb:"+names(FB)+".sort(),g:planGymOf("+M(U4)+"),pic:planFolders()[0].pic,n:ST.mesos.length})";
  const two=async(x,y)=>{
    await v(loadJs(base));await p.clock.setFixedTime(new Date(T0+10*MIN));await v(x);const sa=await v(SNAP);
    await v(loadJs(base));await p.clock.setFixedTime(new Date(T0+20*MIN));await v(y);const sb=await v(SNAP);
    await p.clock.setFixedTime(new Date(T0+30*MIN));
    await v(mergeJs(sa));const onB=await v(rd);
    await v(loadJs(sa));await v(mergeJs(sb));return[await v(rd),onB];
  };
  let r=await two("(function(){planLabelSet('"+FB+"',planLabelAdd('Gym A','red'),true);return 1})()","(function(){planLabelSet('"+FB+"',planLabelAdd('Holiday',''),true);return 1})()");
  is(r[0],{l:[['Gym A','red'],['Heavy strength','violet'],['Holiday','']],fb:['Gym A','Heavy strength','Holiday'],g:null,pic:'f-ghost',n:3},'two devices: the same programme labelled differently on each keeps both labels');
  is(r[0],r[1],'two devices: and both devices agree');
  r=await two("(planLabelDelete('"+S+"'),1)","(planGymSet("+M(U4)+",'main'),planFolderLook('"+D+"',{pic:'crown'}),1)");
  is(r[0],{l:[],fb:[],g:'main',pic:'crown',n:3},'two devices: a label deleted on one, a gym and a picture chosen on the other, all arrive');
  is(r[0],r[1],'two devices: and both devices agree');
  r=await two("(planLabelSet('"+FB+"','"+S+"',false),1)","(planLabelEdit('"+S+"',{name:'Power',color:''}),1)");
  is(r[0],{l:[['Power','']],fb:[],g:null,pic:'f-ghost',n:3},'two devices: taken off on one and renamed on the other, both hold');
  r=await two("(planLabelSet('"+FB+"','"+S+"',false),1)","(planLabelSet('"+FB+"','"+S+"',false),planLabelSet('"+FB+"','"+S+"',true),1)");
  is(r.map(x=>x.fb),[['Heavy strength'],['Heavy strength']],'two devices: taken off on one, then taken off and put back later on the other: the later answer holds on both');
  /* a gym deleted since is no answer */
  await v(loadJs(base));
  is(await v("(gymDrop('"+G+"'),[planGymOf("+M(UL)+"),planGymOf("+M(FB)+")])"),['main',''],'a gym deleted since: the choice of it no longer counts, the last workout does; "any gym" stays');
  is(a.clean(),true,'nothing threw'+(a.errors.length?': '+a.errors[0]:''));
  await a.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});

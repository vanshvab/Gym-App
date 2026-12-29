/* OVERHUMAN — the Pro label beside a person's name, and no frame round the face (Ivan, 25 Dec: «Ідея з рамкою ок…
   просто плажку зробити pro на фіолетовому фоні, десь біля імені зверху, справа», then «Рамку прибрати всім»)

   In the running app: friends, chats, a conversation, the feed, a post, a profile, More, one's own profile. Held here: a person
   with Pro has the label, one without has none and is drawn as before; nobody has a frame, and nothing moves;
   everything is gone when Pro ends, when the plan is hidden and when nobody is signed in.

     node test/pro-people.test.js
*/
const {boot}=require('./probe.js');
const {proAnswers,proSet}=require('./pro-seed.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
const A=proAnswers(new Date());
(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',state:"CL().token='tok';CL().user={handle:'anna',name:'Anna'};ST.profile.name='Anna';ST.profile.born=1995;ST.settings.crewVis='all';",page:{viewport:{width:390,height:844},serviceWorkers:'block'}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a);
  let ME=A.paid, HAS=true, MX=false;
  const now=Date.now(), FR=()=>['marta','oleh'].map((h,i)=>({handle:h,name:['Marta','Oleh'][i],status:'accepted',pro:!i&&HAS,max:!i&&HAS&&MX,last_seen:now,ava:null,since:now-9e9}))
    .concat({handle:'bo',name:'Bo',status:'pending',incoming:true,pro:null,ava:null,since:null});
  const post=h=>({id:'p-'+h,mine:false,friend:true,handle:h,name:h==='marta'?'Marta':'Oleh',pro:h==='marta'&&HAS,max:h==='marta'&&HAS&&MX,ava:null,date:'2026-12-20',at:now,title:'Legs',duration_min:50,volume_kg:4000,sets:12,likes:0,liked:false,comments:0,exercises:[],ex_n:0});
  await pg.route('**/api/**',r=>{const u=new URL(r.request().url()),k=u.pathname.split('/api/')[1];
    const b=k==='billing/me'?ME:k==='friends'?{friends:FR(),follow_requests:[],chat_requests:[]}:k==='feed'?{feed:[post('marta'),post('oleh')],muted:[]}:
      k==='messages'?(u.search?{with:{handle:'marta',name:'Marta',pro:HAS,max:HAS&&MX},can_send:true,messages:[{id:'1',mine:false,body:'Hi',at:now-5e5}]}:{threads:['marta','oleh'].map(h=>({handle:h,name:h==='marta'?'Marta':'Oleh',pro:h==='marta'&&HAS,max:h==='marta'&&HAS&&MX,last_body:'Hi',last_at:now,unread:0}))}):
      k==='workout'?{workout:post('marta')}:k==='comments'?{comments:[]}:null;
    return b?r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(b)}):r.abort()});
  /* every place a person is shown: what opens it, and where that person stands */
  const PLACES={
    friends:["setCrew('friends');go('crew')",'.cl-popen','marta'],chats:["setCrew('chats');go('crew')",'.cl-thrd','marta'],feed:["setCrew('feed');go('crew')",'.fhead','marta'],
    post:["postOpen('p-marta')",'.pd-who','marta'],chat:["openChat('marta')",'.cl-headbtn','marta'],profile:["go('friend',{handle:'marta'})",'.cl-phero','marta'],
    more:["",'.frwho','marta'],me:["",'.mehead','anna'],settings:["setSheet()",'.st-me','anna'],'own profile':["idSheet()",'.avaedit','anna']};
  const see=async(k)=>{
    const [js,box]=PLACES[k];
    await ev(([a,js])=>{(0,eval)("if(SHEET)closeSheet();window.visAskSoon=()=>{};CREWDATA={};CREWBUSY={};POST=null;CHAT=null;CLFRWANT=false;FRM={tok:null,at:0,busy:false};NAV=[];TAB='me';"+a+"render();"+js)},[proSet(ME),js]);
    await pg.waitForFunction(b=>!!document.querySelector(b+' .fava,'+b+' .meava,'+b+' .idav'),box,{timeout:20000});await pg.waitForTimeout(350);
    return ev(b=>[...document.querySelectorAll(b)].filter(e=>e.getClientRects().length).slice(0,2).map(e=>{
      const f=e.querySelector('.fava,.meava,.idav'), cell=f.parentElement.classList.contains('cl-face')?f.parentElement:f, s=getComputedStyle(cell), r=f.getBoundingClientRect(), n=e.querySelector('b,.k-label');
      return{frame:s.outlineStyle!=='none'||s.boxShadow.includes('118, 80, 232')||s.borderColor.includes('118, 80, 232'),tag:e.querySelectorAll('.k-pro').length,at:[r.x,r.y,r.width,r.height].map(Math.round),h:Math.round(e.getBoundingClientRect().height),name:n&&n.textContent}}),box)};
  for(const [k,[,,who]] of Object.entries(PLACES))await t(k+': with Pro the label stands and the face has no frame; without it no label, and nothing has moved',async()=>{
    HAS=true;ME=A.paid;const a=await see(k);HAS=false;ME=who==='anna'?A.free:A.paid;const b=await see(k);
    eq([a[0].frame,a[0].tag],[false,1]);eq([b[0].frame,b[0].tag],[false,0],'without Pro');
    eq([b[0].at,b[0].h],[a[0].at,a[0].h],'moved');
    if(a[1]&&who==='marta')eq([a[1].frame,a[1].tag],[false,0],'the friend without Pro')});
  /* What Ivan saw, 29 Dec: «я надав людям Max, а у них ще досі світиться Pro… у мене повинен бути Max». The label said
     "Pro" for every plan: the server sent only yes or no. It names the plan now, one's own from the plan itself. */
  for(const [k,[,,who]] of Object.entries(PLACES))await t(k+': someone on Max is labelled Max, someone on Pro is labelled Pro',async()=>{
    const lab=async()=>(await ev(b=>{const e=[...document.querySelectorAll(b)].find(e=>e.getClientRects().length),x=e&&e.querySelector('.k-pro');return x?[x.textContent,x.classList.contains('max')]:null},PLACES[k][1]));
    HAS=true;MX=true;ME=A.paid;await see(k);const a=await lab();
    MX=false;ME=A.pro;await see(k);const b=await lab();MX=false;ME=A.paid;
    eq([a,b],[['Max',true],['Pro',false]])});
  await t('a friend request says nothing, and neither does someone who is no friend',async()=>{
    HAS=true;ME=A.paid;await see('friends');eq(await ev(()=>[proOf('marta'),proOf('oleh'),proOf('bo'),proOf('nobody'),proOf('')]),['pro',false,false,false,false])});
  await t('with the plan hidden nobody is marked, whatever was said before, and signed out nobody is',async()=>{
    HAS=true;ME=A.paid;await see('friends');
    eq(await ev(()=>{PROON=false;render();const r=[document.querySelectorAll('.k-pro').length,proOf('marta'),proOf('anna')];PROON=true;return r}),[0,false,false]);
    eq(await ev(()=>{const c=CL(),k=c.token;c.token=null;const r=proOf('marta');c.token=k;return r}),false)});
  await t('no errors in the page',async()=>eq(P.errors.filter(e=>!/Failed to load resource/.test(e)),[]));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();

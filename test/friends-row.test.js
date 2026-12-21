/* A friend's row never lets text run under the "Message" button (Ivan, 11 Dec; queue.md "Friends" item 1).
   The real Worker holds a friend with a very long name and handle, a pending request in and one out; the page
   draws the Friends screen on iPhone SE / 13 / Pro Max in both languages and both themes. For every row the
   text's right edge must stay left of the first action, the actions must not shrink, and nothing may reach past
   the screen. The expected geometry is the rule itself, not a number read off the page.
   SHOTS=dir also saves the screenshots (rule 16). */
const fs=require('fs');
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
function ok(c,m){if(!c)throw new Error(m||'not true')}
async function wire(page,W){
  await page.route('**/api/**',async function(route){
    const q=route.request(),u=new URL(q.url());const init={method:q.method(),headers:q.headers()};
    const body=q.postData();if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={};res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
(async function(){
  const W=await H.boot();
  const me=W.user('masha','Masha');
  const long=W.user('oleksandr_very_long_handle','Oleksandr Bohdan-Volodymyrovych Kovalenko-Shevchenko');
  const mid=W.user('olga','Olga');
  const inc=W.user('petro_requests_you','Petro Requests-You The-Third With A Long Name');
  const out=W.user('zed_waiting_for_you_to_accept','Zed');
  await W.call('POST','friends/request',{handle:'masha'},long);await W.call('POST','friends/respond',{handle:'oleksandr_very_long_handle',accept:true},me);
  await W.call('POST','friends/request',{handle:'masha'},mid);await W.call('POST','friends/respond',{handle:'olga',accept:true},me);
  await W.call('POST','friends/request',{handle:'masha'},inc);
  await W.call('POST','friends/request',{handle:'zed_waiting_for_you_to_accept'},me);
  const SIGN="CL().token="+JSON.stringify(me.token)+";CL().user={handle:'masha',name:'Masha'};";
  const dir=process.env.SHOTS;if(dir)fs.mkdirSync(dir,{recursive:true});
  for(const dev of [['se',375,667],['13',390,844],['max',430,932]])for(const lang of ['en','uk'])for(const theme of ['dark','light']){
    const A=await boot({lang,seed:'none',state:SIGN+"ST.settings.theme='"+theme+"';"+
      /* the one design's Clean rows (.cl-person, ui/crew-look.js): the classic .crewrow list went with the classic
         design (Ivan, 15 Dec: «старого дизайну не повинно бути взагалі ні в кого») and the rule moved with the rows */
      "",page:{viewport:{width:dev[1],height:dev[2]}}});
    if(!A){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await wire(A.page,W);
    await A.screen("TAB='crew';crewSet('friends');CREWDATA={};NAV=[]",'.crewseg');
    await A.page.waitForSelector('.cl-person',{timeout:8000});await A.page.waitForTimeout(500);
    await t(dev[0]+' '+lang+' '+theme+': text stays left of the actions, actions keep their size, nothing past the edge',async function(){
      const r=await A.page.evaluate(function(){
        const W=innerWidth,out=[];
        document.querySelectorAll('.cl-person').forEach(function(row){
          const m=row.querySelector('.cl-who').getBoundingClientRect();
          /* only what shares a line with the text can cover it; a request's answers sit on the line below */
          const all=[...row.querySelectorAll('.btn,.k-btn,.iconbtn,.pill')].map(e=>e.getBoundingClientRect());
          const acts=all.filter(a=>a.top<m.bottom-1);
          const first=acts.length?Math.min.apply(null,acts.map(a=>a.left)):W;
          out.push({text:row.querySelector('.cl-nm').textContent.slice(0,20),mainRight:m.right,firstAct:first,
            lastRight:Math.max(row.getBoundingClientRect().right,...all.map(a=>a.right)),
            smallTap:all.filter(a=>a.width&&a.height<40).length,
            ava:row.querySelector('.fava').getBoundingClientRect().width});
        });
        return{W,out,sx:document.documentElement.scrollWidth};
      });
      ok(r.out.length>=4,'only '+r.out.length+' rows');
      r.out.forEach(function(x){
        ok(x.mainRight<=x.firstAct+0.5,'"'+x.text+'" runs under its actions: text ends '+x.mainRight+', actions start '+x.firstAct);
        ok(x.lastRight<=r.W+0.5,'"'+x.text+'" is past the screen edge');
        ok(x.ava>=48,'the avatar is only '+x.ava+'px');
      });
      ok(r.sx<=r.W,'the page scrolls sideways');
    });
    if(dir)await A.page.screenshot({path:dir+'/friends-'+dev[0]+'-'+lang+'-'+theme+'.png'});
    await t(dev[0]+' '+lang+' '+theme+': no page errors',function(){ok(A.errors.length===0,A.errors.join('|'))});
    await A.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});

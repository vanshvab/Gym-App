/* diag only: the second device's sync, many times over, with a random wait before wiring */
const R=require('path').join(__dirname,'..');
const H=require(R+'/test/worker-harness.js');
const {boot}=require(R+'/test/probe.js');
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};CL().consent={sync:{granted:true,at:Date.now()}};ST.settings.aiImport=true;`;
async function wire(page,W,said,T0){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    const init={method:q.method(),headers:q.headers()};
    const body=q.postData(); if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    said.push((Date.now()-T0)+' ROUTED '+init.method+' '+u.pathname+' '+res.status);
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
(async()=>{
  const W=await H.boot({});
  const u=W.user('ivan','Ivan');
  const st={mesos:[{id:'m1',name:'Twelve weeks',weeks:11,days:[]}],sessions:[]};
  let r=await W.call('POST','state',{base:0,enc:'json',data:JSON.stringify(st)},u);
  r=await W.call('POST','state',{base:r.data.rev,enc:'json',data:JSON.stringify(st)},u);
  const N=+process.env.N||20, MAXD=+process.env.MAXD||0; let bad=0;
  for(let i=0;i<N;i++){
    const said=[],T0=Date.now();
    const PRE=process.env.PRE==='1';const q=await boot({lang:i%2?'uk':'en',seed:'none',state:SIGNIN(u),wire:PRE?(pg=>wire(pg,W,said,T0)):undefined});
    said.push('booted '+(Date.now()-T0));
    q.page.context().on('request',rq=>{if(/\/api\//.test(rq.url()))said.push((Date.now()-T0)+' CTX-REQ '+rq.method()+' '+rq.url().replace(/^http:\/\/[^/]+/,'')+' sw='+!!rq.serviceWorker()+' frame='+(()=>{try{return !!rq.frame()}catch(e){return 'x'}})())});
    q.page.on('console',m=>{said.push((Date.now()-T0)+' C '+m.text().slice(0,100))});
    q.page.on('response',rs=>{if(/\/api\//.test(rs.url()))said.push((Date.now()-T0)+' RES '+rs.status()+' '+rs.url().replace(/^http:\/\/[^/]+/,'')+' fromSW='+rs.fromServiceWorker())});
    const d=Math.floor(Math.random()*MAXD);
    if(d)await q.page.waitForTimeout(d);
    const sw=await q.page.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>({ctl:!!navigator.serviceWorker.controller,act:r&&r.active&&r.active.state,inst:r&&r.installing&&r.installing.state,syncing:!!SYNCING})));
    if(!PRE)await wire(q.page,W,said,T0); said.push((Date.now()-T0)+' wired d='+d+' '+JSON.stringify(sw));
    await q.page.evaluate(()=>syncNow&&syncNow(true));
    const ok=await q.page.waitForFunction(()=>ST.mesos&&ST.mesos.some(m=>/Twelve weeks/.test(m.name)),null,{timeout:15000}).then(()=>true,()=>false);
    if(!ok){bad++;const end=await q.page.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>({ctl:!!navigator.serviceWorker.controller,act:r&&r.active&&r.active.state,rev:CL().rev})));
      console.log('FAILED iteration',i,JSON.stringify(end),JSON.stringify(said));}
    console.log('iter',i,ok?'OK':'BAD','ctlAtWire',sw.ctl,'d',d);
    await q.close();
  }
  console.log('qloop: '+N+' runs, '+bad+' failed');
  process.exit(0);
})();

/* OVERHUMAN — technique videos on the exercise card (Ivan, 11 Dec)

   Part 1, the data (domain/exercise-videos.js), read whole with the real
   catalogue:
     - every entry has the agreed shape and a real catalogue id;
     - only the three channels that were agreed (written out here, not read
       from the file, so a new channel has to be added on purpose);
     - the player address is youtube-nocookie, muted, inline, and plays the
       chapter asked for;
     - coverage cannot fall below what was verified (the floor only rises),
       and the movements without a video are printed with the reason.
   Part 2, the card in the running app (test/probe.js), both languages:
     - opening a card requests NOTHING from YouTube or Google, and there is no
       iframe until the tap;
     - the tap puts the privacy-enhanced player, muted, in the same box —
       the card does not move;
     - offline the box says it needs the internet instead of opening a player;
     - the policy (frame-src) lets the player in: a refusal is a page error.

     node test/exercise-videos.test.js                                      */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');

let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

const ctx={console,Math,Object,Array,String,Number,JSON,RegExp};
vm.createContext(ctx);
['domain/muscles.js','domain/catalog.js','domain/exercise-videos.js'].forEach(f=>
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'),ctx,{filename:f}));
vm.runInContext('globalThis.__o={CAT,EXVID,EXVID_NONE,EXVID_CHANNELS,EXVID_OWN,EXVID_PIC,exVideo,exVideoUrl,exVideoChannel,exVideoOwn,exVideoOwnSrc,exVideoOwnPoster,exVideoPic};',ctx);
const {CAT,EXVID,EXVID_NONE,EXVID_CHANNELS,EXVID_OWN,EXVID_PIC,exVideo,exVideoUrl,exVideoChannel,exVideoOwn,exVideoOwnSrc,exVideoOwnPoster,exVideoPic}=ctx.__o;
const byId={};CAT.forEach(e=>byId[e.id]=e);

/* How many movements were verified: 159 on 11 Dec, 206 on 13 Dec (batch 2,
   PureGym demonstrations), 195 after the audit of 14 Dec (Ivan: "Треба
   перевірити кожну вправу ... І нічого не треба фантазувати" — check every
   exercise, invent nothing): 11 clips showed another variant and were taken
   out; two of them were the exact movement of another card and moved there (197).
   A later batch raises this number in the same commit; only an audit
   that finds a wrong clip lowers it, and then the manifest below says why. */
const FLOOR=197;
/* The audit's verdict for every entry, looked at by eye (oEmbed + frames). */
const CHECK=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','video-check.json'),'utf8'));
const TODAY=new Date().toISOString().slice(0,10);

(async()=>{
await t('every entry has the agreed shape',()=>{
  const bad=[];
  Object.entries(EXVID).forEach(([id,v])=>{
    const keys=Object.keys(v).sort().join(',');
    if(keys!=='channel,checked,end,how,lang,start,title,videoId')bad.push(id+': keys '+keys);
    if(!/^[A-Za-z0-9_-]{11}$/.test(v.videoId))bad.push(id+': videoId '+v.videoId);
    if(!Number.isInteger(v.start)||v.start<0)bad.push(id+': start');
    if(!Number.isInteger(v.end)||v.end<0||(v.end>0&&v.end<=v.start))bad.push(id+': end');
    if(v.lang!=='en')bad.push(id+': lang '+v.lang);
    if(!/^\d{4}-\d\d-\d\d$/.test(v.checked)||v.checked>TODAY)bad.push(id+': checked '+v.checked);
    if(typeof v.title!=='string'||!v.title.trim())bad.push(id+': no title');
    /* rule 12: matched by looking; a chapter of a long video says so */
    if(v.how!==(v.start>0||v.end>0?'chapters+frames':'title+frames'))bad.push(id+': how '+v.how);
  });
  is(bad,[],'bad entries:');
});

await t('every entry and every refusal is a movement in the catalogue, and no movement is both',()=>{
  is(Object.keys(EXVID).filter(id=>!byId[id]),[],'videos for ids not in the catalogue:');
  is(Object.keys(EXVID_NONE).filter(id=>!byId[id]),[],'refusals for ids not in the catalogue:');
  is(Object.keys(EXVID_NONE).filter(id=>EXVID[id]),[],'both a video and a refusal:');
  is(Object.entries(EXVID_NONE).filter(([,why])=>typeof why!=='string'||why.length<10).map(([id])=>id),[],'a refusal with no reason:');
});

await t('EXVID is exactly the ok set of the 14 Dec audit (test/fixtures/video-check.json), with the same clip',()=>{
  const okIds=Object.keys(CHECK.items).filter(id=>CHECK.items[id].verdict==='ok').sort();
  is(Object.keys(EXVID).filter(id=>!okIds.includes(id)).sort(),[],'in EXVID but not ok in the audit:');
  is(okIds.filter(id=>!EXVID[id]),[],'ok in the audit but missing from EXVID:');
  is(okIds.filter(id=>EXVID[id].videoId!==CHECK.items[id].videoId),[],'a different clip than the one audited:');
  /* a clip found wrong, unsure or dead stays out, and the card says why */
  const out=Object.keys(CHECK.items).filter(id=>CHECK.items[id].verdict!=='ok');
  is(out.filter(id=>!EXVID_NONE[id]),[],'taken out with no reason in EXVID_NONE:');
  is(Object.values(CHECK.items).filter(v=>!['ok','wrong','unsure','dead'].includes(v.verdict)||(v.verdict!=='ok'&&!(v.note||'').trim())).length,0,'a verdict that is not ok carries a note');
});

await t('only the agreed channels: Renaissance Periodization, Jeff Nippard, PureGym',()=>{
  is(Object.values(EXVID_CHANNELS).sort(),['Jeff Nippard','PureGym','Renaissance Periodization']);
  is(Object.entries(EXVID).filter(([,v])=>!EXVID_CHANNELS[v.channel]).map(([id])=>id),[],'unknown channel:');
});

await t('the same video on two movements only where they are one movement (a straight-bar pushdown is the standard pushdown)',()=>{
  const seen={},dup=[];
  Object.entries(EXVID).forEach(([id,v])=>{if(seen[v.videoId])dup.push(seen[v.videoId]+' + '+id);else seen[v.videoId]=id});
  is(dup,['s_straight_bar_pushdown + s_triceps_pushdown'],'shared videos:');
});

await t('player address: youtube-nocookie, muted, inline, autoplay after the tap, no foreign suggestions',()=>{
  const u=new URL(exVideoUrl(exVideo('s_bench_press')));
  is(u.origin,'https://www.youtube-nocookie.com');
  is(u.pathname,'/embed/gMgvBspQ9lk');
  ['mute','playsinline','autoplay'].forEach(k=>is(u.searchParams.get(k),'1',k));
  is(u.searchParams.get('rel'),'0','rel');
  /* a whole short clip loops (YouTube needs playlist=<id> for loop) */
  is([u.searchParams.get('loop'),u.searchParams.get('playlist'),u.searchParams.get('start')],['1','gMgvBspQ9lk',null]);
});

await t('a chapter of a long video: Jeff Nippard RDL plays 1:22 (setup and execution) to 4:20 (where the mistakes chapter starts), once',()=>{
  /* chapters read off the video page on 11 Dec: 1:22 "RDL setup and execution",
     2:27 "RDL form and technique", 4:20 "Common RDL mistakes" */
  const u=new URL(exVideoUrl(exVideo('s_romanian_deadlift')));
  is([u.searchParams.get('start'),u.searchParams.get('end'),u.searchParams.get('loop'),u.searchParams.get('mute')],['82','260',null,'1']);
  is(exVideoChannel(exVideo('s_romanian_deadlift')),'Jeff Nippard');
});

await t('a movement without a video, a custom movement and a bad id give nothing',()=>{
  is(exVideo('s_cable_lateral_raise'),null);
  is(exVideo('u_123'),null);
  is(exVideo('toString'),null,'a key from Object.prototype');
  is(exVideoUrl({videoId:'"><script>',start:0,end:0}),'');
  is(exVideoUrl(null),'');
});

/* Our own clips (Ivan, 28 Dec: the bench press mannequin video «замість відео з Ютубу»). */
await t('our own clips: a catalogue movement, both files on disk, a safe file name, and the YouTube entry kept',()=>{
  is(Object.keys(EXVID_OWN),['s_bench_press'],'own clips:');
  Object.entries(EXVID_OWN).forEach(([id,o])=>{
    ok(byId[id],id+' not in the catalogue');
    is(Object.keys(o).sort().join(','),'file,how,made,note',id+' keys');
    ok(/^\d{4}-\d\d-\d\d$/.test(o.made)&&o.made<=TODAY,id+' made '+o.made);
    is(exVideoOwnSrc(o),'/media/ex/'+o.file+'.mp4');
    is(exVideoOwnPoster(o),'/media/ex/'+o.file+'.webp');
    [exVideoOwnSrc(o),exVideoOwnPoster(o)].forEach(f=>ok(fs.statSync(path.join(__dirname,'..','public',f)).size>1000,f+' missing or empty'));
    /* nothing goes: the audited YouTube clip stays in EXVID */
    ok(EXVID[id],id+' lost its audited YouTube entry');
  });
  is(exVideoOwn('toString'),null,'a key from Object.prototype');
  is(exVideoOwn('s_lat_pulldown'),null);
  is(exVideoOwnSrc({file:'../x'}),'','a file name that leaves the folder');
});

await t('our own stills (Ivan, 28 Dec): the seven he looked at, each a catalogue movement with a video, each file on disk',()=>{
  is(EXVID_PIC.slice().sort(),['s_back_squat','s_barbell_row','s_deadlift','s_lat_pulldown','s_overhead_press','s_pull_up','s_seated_cable_row']);
  EXVID_PIC.forEach(id=>{
    ok(byId[id],id+' not in the catalogue');
    ok(EXVID[id],id+' has no video box to stand in');
    is(exVideoPic(id),'/media/ex/'+id+'.webp');
    ok(fs.statSync(path.join(__dirname,'..','public','media','ex',id+'.webp')).size>5000,id+' still missing');
  });
  is(exVideoPic('s_cable_lateral_raise'),'');
});

await t('coverage does not fall: at least '+FLOOR+' of '+CAT.length,()=>{
  const have=CAT.filter(e=>EXVID[e.id]).length;
  console.log('  coverage '+have+'/'+CAT.length);
  const without=CAT.filter(e=>!EXVID[e.id]);
  const why=without.filter(e=>EXVID_NONE[e.id]).map(e=>'    '+e.name+' — '+EXVID_NONE[e.id]);
  console.log('  without a video, looked at ('+why.length+'):\n'+why.join('\n'));
  console.log('  without a video, not reviewed yet: '+(without.length-why.length));
  ok(have>=FLOOR,'coverage fell to '+have);
});

/* ---------- part 2: the card in the running app ---------- */
const {boot}=require('./probe.js');
for(const lang of ['en','uk']){
  const wire=async pg=>{
    /* the network outside the test server is not the point here: answer every
       YouTube request with an empty page, so the frame "loads" the same everywhere */
    await pg.route(/youtube-nocookie\.com/,r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>player</title>'}));
    /* the poster shown while the player loads: a real 1x1 JPEG is not needed, an empty 404 is what YouTube answers for a missing thumbnail */
    await pg.route(/i\.ytimg\.com/,r=>r.fulfill({status:404,body:''}));
  };
  const P=await boot({lang,seed:'none',page:{hasTouch:true,isMobile:true,deviceScaleFactor:3},wire});
  if(!P){console.log('FAIL playwright is not installed');fail++;break}
  const yt=[];
  P.page.on('request',r=>{const u=r.url();if(/youtube|ytimg|googlevideo|doubleclick|google\./i.test(u))yt.push(u)});

  await t(lang+': opening the card asks YouTube for nothing and shows our own box, no iframe',async()=>{
    await P.screen("go('ex',{id:'s_dumbbell_bench_press'});exTabSet('tech')",'.exvid');
    await P.page.waitForTimeout(400);
    is(yt,[],'requests before the tap:');
    is(await P.page.$$eval('iframe',f=>f.length),0,'iframes before the tap');
    const lbl=await P.page.getAttribute('.exvid-play','aria-label');
    ok(lang==='en'?/^Play the technique video for /.test(lbl):/^Увімкнути відео техніки: /.test(lbl),'aria-label '+lbl);
    const cap=await P.page.textContent('.exvid-cap');
    ok(cap.includes('Renaissance Periodization'),'channel not named: '+cap);
    ok(lang==='en'?/^Technique video/.test(cap):/^Відео техніки/.test(cap),'caption '+cap);
  });
  await t(lang+': the tap puts the muted nocookie player in the same box; nothing below moves',async()=>{
    const before=await P.page.$eval('.exvid',b=>{const r=b.getBoundingClientRect();return[Math.round(r.top),Math.round(r.height),Math.round(document.querySelector('.extech')?document.querySelector('.extech').getBoundingClientRect().top:-1)]});
    await P.page.tap('.exvid-play');
    await P.page.waitForTimeout(300);
    const src=await P.page.getAttribute('.exvid iframe','src');
    const u=new URL(src);
    is([u.origin,u.searchParams.get('mute'),u.searchParams.get('playsinline')],['https://www.youtube-nocookie.com','1','1']);
    const after=await P.page.$eval('.exvid',b=>{const r=b.getBoundingClientRect();return[Math.round(r.top),Math.round(r.height),Math.round(document.querySelector('.extech')?document.querySelector('.extech').getBoundingClientRect().top:-1)]});
    is(after,before,'box top/height and the steps under it');
    ok(yt.length>0&&yt.every(x=>/^https:\/\/(www\.youtube-nocookie\.com|i\.ytimg\.com)\//.test(x)),'after the tap only the nocookie player and its poster are asked: '+yt.join(' '));
    is(P.errors.filter(e=>/CSP/.test(e)),[],'policy refusals');
  });
  await t(lang+': a background redraw (the sync, every few seconds) leaves the playing video alone; a tap draws fresh',async()=>{
    /* seen live on overhuman.app, 13 Dec: renderBg ran every ~5 s while signed
       in and put the placeholder back over the clip within seconds */
    ok(await P.page.$('.exvid iframe'),'no player to start with');
    const drew=await P.page.evaluate(()=>{const a=renderBg(),b=renderBg();return [a,b]});
    is(drew,[false,false],'renderBg should hold');
    ok(await P.page.$('.exvid iframe'),'the player was torn down by a background redraw');
    is(await P.page.$$eval('.exvid-play',x=>x.length),0,'placeholder back over the clip');
    await P.page.evaluate(()=>render());
    ok(!(await P.page.$('.exvid iframe')),'a tap-driven render() still draws fresh');
    is(await P.page.evaluate(()=>renderBg()),true,'without a player renderBg draws again');
  });
  await t(lang+': offline the box says it needs the internet and opens no player',async()=>{
    await P.page.context().setOffline(true);
    await P.screen("go('ex',{id:'s_lat_pulldown'});exTabSet('tech')",'.exvid');
    const n=yt.length;
    is(await P.page.$$eval('.exvid-play.off',x=>x.length),1,'offline face drawn');
    await P.page.tap('.exvid-play');
    await P.page.waitForTimeout(200);
    is(await P.page.$$eval('iframe',f=>f.length),0,'iframe while offline');
    is(yt.length,n,'requests while offline');
    const cap=await P.page.textContent('.exvid-cap');
    ok(lang==='en'?/^Needs the internet/.test(cap):/^Потрібен інтернет/.test(cap),'offline caption '+cap);
    /* back online, the same tap plays */
    await P.page.context().setOffline(false);
    await P.page.tap('.exvid-play');
    await P.page.waitForTimeout(200);
    is(await P.page.$$eval('.exvid iframe',f=>f.length),1,'plays once back online');
  });
  await t(lang+': the bench press plays our own clip: its first frame from our server, the tap puts a muted looping video in the same box, nothing from YouTube',async()=>{
    await P.page.context().setOffline(false);
    await P.screen("go('ex',{id:'s_bench_press'});exTabSet('tech')",'.exvid.own');
    const n=yt.length;
    is(await P.page.getAttribute('.exvid.own .exvid-poster','src'),'/media/ex/s_bench_press.webp','poster');
    await P.page.waitForFunction(()=>{const i=document.querySelector('.exvid.own .exvid-poster');return i&&i.complete&&i.naturalWidth>0},null,{timeout:5000});
    const lbl=await P.page.getAttribute('.exvid.own .exvid-play','aria-label');
    ok(lang==='en'?/^Play the technique video for /.test(lbl):/^Увімкнути відео техніки: /.test(lbl),'aria-label '+lbl);
    const box=()=>P.page.$eval('.exvid.own',b=>{const r=b.getBoundingClientRect();return[Math.round(r.top),Math.round(r.height)]});
    const before=await box();
    await P.page.tap('.exvid.own .exvid-play');
    await P.page.waitForTimeout(300);
    const v=await P.page.$eval('.exvid.own video',x=>({src:new URL(x.currentSrc||x.src).pathname,muted:x.muted,loop:x.loop,inline:x.playsInline}));
    is(v,{src:'/media/ex/s_bench_press.mp4',muted:true,loop:true,inline:true},'video');
    is(await box(),before,'box top/height');
    is(await P.page.$$eval('iframe',f=>f.length),0,'no YouTube player');
    is(yt.length,n,'requests to YouTube for our own clip');
    is(await P.page.evaluate(()=>renderBg()),false,'a background redraw leaves our clip playing');
  });
  await t(lang+': the lat pulldown box shows our own still under the play button, the channel still named, nothing from YouTube until the tap',async()=>{
    await P.screen("go('ex',{id:'s_lat_pulldown'});exTabSet('tech')",'.exvid.pic');
    const n=yt.length;
    is(await P.page.getAttribute('.exvid.pic .exvid-own','src'),'/media/ex/s_lat_pulldown.webp');
    await P.page.waitForFunction(()=>{const i=document.querySelector('.exvid.pic .exvid-own');return i&&i.complete&&i.naturalWidth>0},null,{timeout:5000});
    ok((await P.page.textContent('.exvid.pic .exvid-cap')).includes('Renaissance Periodization'),'channel named');
    is(yt.length,n,'requests before the tap');
    await P.page.tap('.exvid.pic .exvid-play');
    await P.page.waitForTimeout(300);
    is(await P.page.$$eval('.exvid.pic iframe',f=>f.length),1,'the tap still plays the YouTube clip');
  });
  await t(lang+': a movement with no video draws no box',async()=>{
    await P.screen("go('ex',{id:'s_cable_lateral_raise'});exTabSet('tech')",'.exhead2');
    is(await P.page.$$eval('.exvid',x=>x.length),0);
  });
  await t(lang+': no page errors',async()=>is(P.errors,[]));
  await P.close();
}

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
})();

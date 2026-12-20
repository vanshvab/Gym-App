/* OVERHUMAN — the exercise card: one picture of the movement, and its end above the bars

   Ivan, 13 Dec (a screenshot of Dumbbell Bench Press with the photo crossed out
   above the video): "If there is a video, the photo is not needed." So a
   movement with a verified technique video shows the video alone; one without
   a video keeps its photo frames. The tap puts the video's poster and the
   player in the same box, so the card does not move.

   And from the same screenshot: the text under the video ran behind the
   running-workout bar and the tab bar. At the end of the page the last thing
   on it must stand above both (rule 16), in the old design and the beta, on
   the smallest and a common iPhone, with a workout running and without.

     node test/exercise-card.test.js                                       */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

/* a real 2x2 JPEG (made with Pillow), so a photo frame loads instead of failing and taking its box away */
const JPEG=Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAACAAIDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwAooooA/9k=','base64');
/* The service worker answers the photo set itself and page.route() never sees
   a worker's fetches, so the worker is blocked here: what is under test is the
   card, not the cache. */
async function stubs(page){
  await page.route(/cdn\.jsdelivr\.net/,r=>r.fulfill({status:200,contentType:'image/jpeg',body:JPEG}));
  await page.route(/youtube-nocookie\.com/,r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>player</title>'}));
  await page.route(/i\.ytimg\.com/,r=>r.fulfill({status:200,contentType:'image/jpeg',body:JPEG}));
}

(async()=>{
/* ---------- one picture ---------- */
for(const lang of ['en','uk']){
  const P=await boot({lang,seed:'none',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2,serviceWorkers:'block'}});
  if(!P){console.log('FAIL playwright is not installed');fail++;break}
  await stubs(P.page);
  await t(lang+': Dumbbell Bench Press has a video and a photo set — the card shows the video only',async()=>{
    ok(await P.page.evaluate(()=>!!exVideo('s_dumbbell_bench_press')&&!!exFrames('s_dumbbell_bench_press')),'both a video and frames exist for this movement');
    await P.screen("go('ex',{id:'s_dumbbell_bench_press'});exTabSet('tech')",'.exvid');
    await P.page.waitForTimeout(300);
    is(await P.page.$$eval('#view .exframe',x=>x.length),0,'photo frames on a card with a video');
    is(await P.page.$$eval('#view .exvid',x=>x.length),1,'video box');
  });
  await t(lang+': Cable Lateral Raise has frames and no video — the photo stays',async()=>{
    ok(await P.page.evaluate(()=>!exVideo('s_cable_lateral_raise')&&!!exFrames('s_cable_lateral_raise')),'frames and no video');
    await P.screen("go('ex',{id:'s_cable_lateral_raise'});exTabSet('tech')",'.exhead2');
    await P.page.waitForTimeout(300);
    is(await P.page.$$eval('#view .exframe img',x=>x.length),2,'the two frames');
    is(await P.page.$$eval('#view .exvid',x=>x.length),0,'video box');
  });
  await t(lang+': the tap shows the video\'s own poster under the player in the same box; nothing moves',async()=>{
    await P.screen("go('ex',{id:'s_dumbbell_bench_press'});exTabSet('tech')",'.exvid');
    const box=()=>P.page.$eval('#view .exvid',b=>{const r=b.getBoundingClientRect(),n=document.querySelector('#view .extech');return[Math.round(r.top),Math.round(r.height),n?Math.round(n.getBoundingClientRect().top):-1]});
    const before=await box();
    await P.page.tap('#view .exvid-play');
    await P.page.waitForTimeout(400);
    const id=await P.page.evaluate(()=>exVideo('s_dumbbell_bench_press').videoId);
    is(await P.page.getAttribute('#view .exvid .exvid-poster','src'),'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg','poster');
    ok(await P.page.$('#view .exvid iframe.exvid-frame'),'player');
    /* poster and player fill the same cell of the box */
    const cells=await P.page.$$eval('#view .exvid > *',x=>x.map(e=>{const r=e.getBoundingClientRect();return[Math.round(r.top),Math.round(r.height)]}));
    is(cells.length,2,'poster + player');
    is(cells[0],cells[1],'poster and player cover each other');
    is(await box(),before,'box and the text under it');
    is(P.errors,[],'page errors');
  });
  await P.close();
}

/* ---------- the end of the card is above the bars ---------- */
const PHONES={se:{width:375,height:667},i13:{width:390,height:844}};
for(const design of ['old','beta'])for(const [ph,vp] of Object.entries(PHONES))for(const wk of [true,false]){
  const P=await boot({lang:'en',seed:'lifter',state:design==='beta'?'ST.settings.newDesign=true':'',
    page:{viewport:vp,hasTouch:true,isMobile:true,deviceScaleFactor:2,serviceWorkers:'block'}});
  await stubs(P.page);
  await t(design+' · '+ph+' · '+(wk?'workout running':'no workout')+': at the end of Dumbbell Bench Press the last line stands above the bars',async()=>{
    if(wk)await P.page.evaluate(()=>{NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m))});
    await P.screen("NAV.push({screen:'ex',params:{id:'s_dumbbell_bench_press'}});TAB='train';exTabSet('tech')",'.exvid');
    await P.page.waitForTimeout(400);
    const r=await P.page.evaluate(()=>{
      window.scrollTo(0,1e7);
      const seen=[...document.querySelectorAll('#view *')].filter(e=>{if(e.children.length)return false;const b=e.getBoundingClientRect();return b.height>0&&b.width>0&&getComputedStyle(e).visibility!=='hidden'});
      const last=Math.max(...seen.map(e=>e.getBoundingClientRect().bottom));
      const tops=['#wkbar','nav.tabbar','#tabbar'].map(s=>document.querySelector(s)).filter(e=>e&&e.getBoundingClientRect().height>0).map(e=>e.getBoundingClientRect().top);
      return {last:Math.round(last),bar:Math.round(Math.min(innerHeight,...tops)),wk:!!document.querySelector('#wkbar')}});
    is(r.wk,wk,'the workout bar');
    ok(r.last<=r.bar,'the last line ends at '+r.last+' px, the bars start at '+r.bar+' px');
  });
  await P.close();
}

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
})();

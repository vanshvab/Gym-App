/* OVERHUMAN — a sheet has no close cross, and it still closes every way

   Ivan, 7 Dec, on the folder sheet ("Rename / Delete folder"): "these crosses
   have to go everywhere". A sheet is left the iOS way. Checked on the real app:
     1. no sheet draws a visible close button (the kit's cross is gone, and no
        screen adds one of its own: a source scan finds no button that only
        holds the close icon and closes a sheet);
     2. VoiceOver still has a way out: a named button in the accessibility tree,
        with no size on screen;
     3. a tap on the dimmed backdrop closes it, a tap inside does not;
     4. Esc closes it;
     5. a pull down on the grab bar closes it;
     6. what was typed is not lost: type a body weight, tap the backdrop, open the
        same sheet again — the figure is back; a Save that closes it ends the draft.

     node test/sheet-close.test.js
*/
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const {swipe}=require('./thumb.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}

(async()=>{
  await t('no screen adds a close-only button to a sheet',async()=>{
    const dir=path.join(__dirname,'../public/js'),bad=[];
    (function walk(d){fs.readdirSync(d).forEach(f=>{const p=path.join(d,f);
      if(fs.statSync(p).isDirectory())return walk(p);if(!/\.js$/.test(f))return;
      const src=fs.readFileSync(p,'utf8');
      const re=/<button[^>]*(closeSheet|sheetSoftClose)\(\)[^>]*>'\s*\+\s*icon\('close'[^)]*\)\s*\+\s*'<\/button>/g;
      let m;while((m=re.exec(src)))bad.push(path.relative(dir,p)+': '+m[0].slice(0,80))})})(dir);
    ok(!bad.length,bad.join('\n'));
  });
  const P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}});
  const pg=P.page;
  /* Under the parallel runner a sheet can still be sliding in when the test
     reads where its top is: open() waits for its animations to finish, and a
     close is polled for rather than read once. */
  const open=async()=>{await pg.evaluate(()=>{bwSheet()});
    await pg.evaluate(()=>Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>0))));
    await pg.waitForFunction(()=>{const s=document.querySelector('#scrim .sheet');return s&&!s.getAnimations().length&&getComputedStyle(s).transform.replace(/matrix\(1, 0, 0, 1, 0, 0\)|none/,'')===''},null,{timeout:5000}).catch(()=>{})};
  const isOpen=async()=>{try{await pg.waitForFunction(()=>!document.getElementById('scrim'),null,{timeout:2000});return false}catch(e){return true}};
  try{
    await P.screen("NAV=[];TAB='me'",'#view');
    await t('a sheet shows no close button, and VoiceOver has one',async()=>{
      for(const lang of ['en','uk']){
        await pg.evaluate(l=>{setLang(l)},lang);await open();await pg.waitForTimeout(300);
        const r=await pg.evaluate(()=>{
          const s=document.querySelector('#scrim .sheet'),seen=[];
          s.querySelectorAll('button').forEach(b=>{const q=b.getBoundingClientRect();
            const onlyIcon=!b.textContent.trim()&&b.querySelector('svg');
            if(onlyIcon&&q.width>2&&q.height>2&&/close|закри/i.test(b.getAttribute('aria-label')||''))seen.push(b.outerHTML.slice(0,60))});
          const vo=s.querySelector('button.sheetclose');
          return {seen,vo:vo&&{name:vo.getAttribute('aria-label'),w:vo.getBoundingClientRect().width,disp:getComputedStyle(vo).display,vis:getComputedStyle(vo).visibility}}});
        ok(!r.seen.length,lang+': a visible close button: '+r.seen.join(' '));
        ok(r.vo&&r.vo.name&&r.vo.disp!=='none'&&r.vo.vis!=='hidden'&&r.vo.w<=1,lang+': no reader-only close: '+JSON.stringify(r.vo));
        await pg.evaluate(()=>closeSheet());
      }
      await pg.evaluate(()=>setLang('en'));
    });
    await t('a tap inside stays, a tap on the backdrop closes',async()=>{
      await open();await pg.waitForTimeout(300);
      const h=await pg.evaluate(()=>document.querySelector('#scrim .sheet').getBoundingClientRect().top);
      await pg.mouse.click(195,h+30);await pg.waitForTimeout(300);ok(await pg.evaluate(()=>!!document.getElementById('scrim')),'a tap inside closed it');
      await pg.mouse.click(195,Math.max(20,h-40));await pg.waitForTimeout(300);ok(!await isOpen(),'the backdrop did not close it');
    });
    await t('Esc closes it',async()=>{
      await open();await pg.waitForTimeout(200);await pg.keyboard.press('Escape');await pg.waitForTimeout(250);
      ok(!await isOpen(),'still open after Esc');
    });
    await t('a pull down on the grab bar closes it',async()=>{
      await open();await pg.waitForTimeout(300);
      const g=await pg.evaluate(()=>{const r=document.querySelector('#scrim .grabwrap').getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]});
      await swipe(pg,g[0],g[1],0,420,12);await pg.waitForTimeout(500);
      ok(!await isOpen(),'still open after a pull down');
    });
    await t('typed text survives a backdrop tap; a Save ends the draft',async()=>{
      await open();await pg.waitForTimeout(300);
      await pg.fill('#bwin','81.4');await pg.waitForTimeout(100);
      const h=await pg.evaluate(()=>document.querySelector('#scrim .sheet').getBoundingClientRect().top);
      await pg.mouse.click(195,Math.max(20,h-40));await pg.waitForTimeout(300);
      ok(!await isOpen(),'did not close');
      await open();await pg.waitForTimeout(300);
      const v=await pg.evaluate(()=>document.getElementById('bwin').value);
      ok(v==='81.4','the figure was lost: '+JSON.stringify(v));
      await pg.evaluate(()=>closeSheet());await open();await pg.waitForTimeout(300);
      const v2=await pg.evaluate(()=>document.getElementById('bwin').value);
      ok(v2==='','a closed-by-code sheet kept its draft: '+JSON.stringify(v2));
      await pg.evaluate(()=>closeSheet());
    });
  }finally{await P.close()}
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();

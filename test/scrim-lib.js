/* Shared by the three scrim tests (not a test file: the runner skips it). What a person sees of a
   sheet's backdrop, and the one rule about it - see test/scrim-guard.test.js. */
const {boot,must}=require('./probe.js'),Q=require('./quiet.js');
/* o.hurry: play the page's animations that many times as fast (test/quiet.js) - the sweep only. */
async function open(o){
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-07T14:00:00+01:00',page:{viewport:{width:390,height:664},timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  /* The time a person gives it, then the end of whatever transition of the page is still running: a busy machine starts the
     .3 s one late, and mid-way is not "left blurred" (CI, 23 Dec). A blur nothing is animating is seen as before, and one
     that is still running after 10 s fails here. */
  await Q.watch(P.page);if(o&&o.hurry)await Q.hurry(P.page,o.hurry);
  const pg=P.page, rest=ms=>Q.quiet(pg,ms), settle=async()=>{await rest(900);
    await pg.waitForFunction(()=>['main','.appbar'].every(q=>{const e=document.querySelector(q);return !e||!e.getAnimations().some(a=>a.playState==='running'||a.pending)}),null,{timeout:10000})};
  const look=()=>pg.evaluate(function(){
    const q=s=>document.querySelectorAll(s), s=document.getElementById('scrim'), sh=s&&s.querySelector('.sheet'), r=sh&&sh.getBoundingClientRect();
    const blurred=e=>!!e&&/blur/.test(getComputedStyle(e).filter||'');
    /* any full-screen fixed layer that blurs or dims what is under it, other than the one live scrim */
    const layers=[...document.querySelectorAll('body *')].filter(function(e){
      if(e===s||(s&&s.contains(e)))return false;
      const c=getComputedStyle(e);if(c.position!=='fixed'||c.display==='none'||c.visibility==='hidden')return false;
      const b=e.getBoundingClientRect();if(b.width<innerWidth*.9||b.height<innerHeight*.9)return false;
      const bf=c.backdropFilter||c.webkitBackdropFilter||'none', bg=c.backgroundColor;
      const dim=bg&&!/rgba?\(0, 0, 0, 0\)|transparent/.test(bg)&&!/^rgb\(/.test(bg);
      return bf!=='none'||dim;
    }).map(e=>e.className||e.tagName);
    return{scrims:q('.scrim,#scrim').length,bg:s?s.style.background:'',tr:sh?sh.style.transform:'',top:r?Math.round(r.top):null,h:innerHeight,
      locked:document.documentElement.classList.contains('sheet-open')||document.body.classList.contains('sheet-open'),
      SHEET:!!SHEET,blur:blurred(document.querySelector('main'))||blurred(document.querySelector('.appbar')),layers:layers,
      hit:(function(){const e=document.elementFromPoint(195,300);return !!(e&&e.closest('.scrim'))})()};
  });
  const sane=async function(what){
    /* An open sheet is judged once it has come up: a busy machine draws the slide later than a fixed wait allows. One that
       never comes up is still off the screen after this. */
    await pg.waitForFunction(function(){const s=SHEET&&document.querySelector('#scrim .sheet');return !s||s.getBoundingClientRect().top<innerHeight-60},null,{timeout:5000}).catch(function(){});
    const v=await look();
    must(!v.layers.length,what+': a full-screen layer is left over the page: '+v.layers.join(','));
    if(!v.SHEET){
      must(v.scrims===0,what+': no sheet, but '+v.scrims+' scrim(s) remain');
      must(!v.locked,what+': no sheet, but the page is still locked (sheet-open)');
      must(!v.blur,what+': no sheet, but the page is still blurred');
      must(!v.hit,what+': the middle of the screen is still under a backdrop');
    }else{
      must(v.scrims===1,what+': a sheet is open with '+v.scrims+' scrims');
      must(v.bg==='',what+': the backdrop is left overridden: '+v.bg);
      must(v.tr===''||v.tr==='none',what+': the sheet is left slid off: '+v.tr);
      must(v.top!=null&&v.top<v.h-60,what+': the sheet is off the screen (top '+v.top+')');
    }
  };
  const reset=async function(nd,lang){
    await pg.evaluate(function(a){const m=document.querySelector('main');if(m)m.style.filter='';if(SHEET)closeSheet();ST.settings.newDesign=a.nd;ST.settings.lang=a.lang;ST.settings.theme='';applyTheme();save();TAB='me';NAV=[];render();window.scrollTo(0,0)},{nd,lang});
    await rest(500);
  };
  const pull=async function(){
    const b=await pg.evaluate(function(){const g=document.querySelector('#scrim .grabwrap');if(!g)return null;const r=g.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}});
    if(!b)return;
    await pg.mouse.move(b.x,b.y);await pg.mouse.down();for(let i=1;i<=10;i++)await pg.mouse.move(b.x,b.y+i*40);await pg.mouse.up();
  };

  return {P,pg,settle,rest,look,sane,reset,pull};
}
module.exports={open};

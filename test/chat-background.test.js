/* OVERHUMAN — the chat's backgrounds (Ivan, 24 Dec, of calm light and silk: «шовк фіолетовий теж окей… подобається дуже
   багато градієнтів»)

   The running app, a conversation, each picture background in dark and light, Ukrainian and English:
     - every word is read over it: the real pixels behind each text, the text hidden, 4.5:1 at the worst of them;
     - the time and the day scroll, so they are held against the worst place of the whole picture, not only their own;
     - a tap in the picker changes the conversation behind it at once, the row stays where it was, and «Put it back»
       returns the background the picker opened with;
     - the groups: the switch opens on the chosen one's, a tap brings the group to the edge, sliding the row moves it;
     - one that was chosen before (Dusk, drawn by CSS) is still there, an unknown one falls to Plain;
     - only the chosen picture is fetched at full size: a phone's on a phone, a computer's on a computer, of the theme
       on screen, and the picker brings small ones only;
     - every picture of the list is in the repository, 60 KB at the most;
     - with the keyboard up the picture is not scaled again;
     - the pictures are kept by the service worker in the store a new version does not empty.
   CHATBG_SHOTS=<folder> leaves a picture of each.

     node test/chat-background.test.js                                                                             */
const {boot}=require('./probe.js'),fs=require('fs'),path=require('path');
const DIR=path.join(__dirname,'..','public','img','chatbg'), SHOTS=process.env.CHATBG_SHOTS;
let pass=0,fail=0;
function t(n,c,m){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+': '+m)}}
const TALK=uk=>{const n=Date.now(),m=(id,mine,min,a,b,x)=>Object.assign({id,mine,at:n-min*60000,body:uk?a:b},x);
  api=async()=>{throw new Error('test')};
  CHAT={handle:'masha',data:{with:{handle:'masha',name:uk?'Маша Коваленко':'Masha Kovalenko'},messages:[
    m('a',false,1500,'Їдеш у неділю на Лисогори?','Riding out on Sunday?'),m('b',true,1490,'Так, спокійно, година сорок','Yes, easy, an hour forty'),
    m('c',false,62,'Як присід?','How did the squats go?'),m('d',true,40,'140 на 3, два в запасі','140 for 3, two in reserve'),
    m('e',false,12,'Клас! Тоді в четвер спробуй 145, я підстрахую','Great! Then try 145 on Thursday, I will spot you'),
    m('f',true,3,'Домовились','Deal',{read_at:n-60000})]}};
  TAB='me';NAV=[{screen:'crew',params:{}},{screen:'chat',params:{}}];render()};
/* the lowest contrast of any text on the conversation, from a screenshot with the letters made clear */
async function worst(pg){
  const texts=await pg.evaluate(()=>{const q=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),o=[];
    document.querySelectorAll('.cl-txt,.cl-meta,.cl-day span,.chatwho b,.chatwho span,#msg_in').forEach(e=>{
      const r=document.createRange();r.selectNodeContents(e);let b=r.getBoundingClientRect();if(e.id){const x=e.getBoundingClientRect();b={x:x.x+14,y:x.y+12,width:90,height:x.height-24}}
      if(b.width<1)return;q.clearRect(0,0,1,1);q.fillStyle=getComputedStyle(e,e.id?'::placeholder':null).color;q.fillRect(0,0,1,1);
      o.push({c:[...q.getImageData(0,0,1,1).data],x:b.x,y:b.y,w:b.width,h:b.height,n:e.className||e.id||e.tagName})});return o});
  const st=await pg.addStyleTag({content:'.cl-txt,.cl-meta,.cl-day span,.chatwho *,#msg_in::placeholder{color:transparent!important}'});
  await pg.waitForTimeout(80);const png=(await pg.screenshot()).toString('base64');await st.evaluate(e=>e.remove());
  return pg.evaluate(async([png,texts])=>{const im=new Image();im.src='data:image/png;base64,'+png;await im.decode();
    const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);
    const s=im.width/innerWidth,l=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4},L=(r,g,b)=>.2126*l(r)+.7152*l(g)+.0722*l(b);
    let low=[99,''];for(const r of texts){const d=x.getImageData(r.x*s,r.y*s,Math.max(1,r.w*s),Math.max(1,r.h*s)).data,a=L(...r.c);
      for(let i=0;i<d.length;i+=4){const b=L(d[i],d[i+1],d[i+2]),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);if(k<low[0])low=[+k.toFixed(2),r.n]}}
    return low.concat(texts.length)},[png,texts]);
}
/* the time and the day anywhere on the picture: their colour over their ground over its worst pixel */
async function anywhere(pg){
  const st=await pg.addStyleTag({content:'.chatv>*{visibility:hidden!important}'});await pg.waitForTimeout(60);
  const png=(await pg.screenshot()).toString('base64');await st.evaluate(e=>e.remove());
  return pg.evaluate(async png=>{const im=new Image();im.src='data:image/png;base64,'+png;await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;
    const x=c.getContext('2d',{willReadFrequently:true}),l=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4},L=p=>.2126*l(p[0])+.7152*l(p[1])+.0722*l(p[2]);
    let low=[99,''];for(const e of [document.querySelector('.cl-meta'),document.querySelector('.cl-day span')]){const s=getComputedStyle(e);
      x.globalAlpha=1;x.drawImage(im,0,0);x.fillStyle=s.backgroundColor;x.fillRect(0,0,c.width,c.height);const d=x.getImageData(0,0,c.width,c.height).data;
      x.fillStyle=s.color;x.fillRect(0,0,1,1);const a=L(x.getImageData(0,0,1,1).data);
      for(let i=0;i<d.length;i+=4){const b=L([d[i],d[i+1],d[i+2]]),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);if(k<low[0])low=[+k.toFixed(2),e.className||'day']}}
    return low},png);
}
const settle=pg=>pg.evaluate(async()=>{document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}});
  const b=getComputedStyle(document.getElementById('chatv'),'::before').backgroundImage||'';
  await Promise.all([...b.matchAll(/url\("([^"]+)"\)/g)].map(m=>{const i=new Image();i.src=m[1];return i.decode()}));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});

(async()=>{
  const list=new Function(/const CHATBGS=\[[\s\S]*?\];/.exec(fs.readFileSync(path.join(__dirname,'../public/js/ui/crew-look.js'),'utf8'))[0]+'return CHATBGS')();
  const pics=list.filter(b=>b.pic);
  const big=[],gone=[];for(const b of pics)for(const th of ['d','l'])for(const f of ['','-w','-s'].map(s=>b.pic+'-'+th+s+'.webp').concat(b.over?[b.over+'-'+th+'.svg']:[])){
    const p=path.join(DIR,f);if(!fs.existsSync(p))gone.push(f);else if(fs.statSync(p).size>60*1024)big.push(f)}
  t('every picture of the list is in the repository',pics.length===14&&!gone.length,gone.join(', '));t('none is over 60 KB',!big.length,big.join(', '));
  t('the five there were are still on the list',['plain','dots','lines','plates','dusk'].every(k=>list.some(b=>b.id===k)),list.map(b=>b.id).join());
  const sw=fs.readFileSync(path.join(__dirname,'../public/sw.js'),'utf8');
  /* the worker's own rule, run: which picture goes to the store that outlives a version */
  const kept=(src,p)=>{const m=/caches\.open\(\/(.+?)\/\.test\(url\.pathname\) \? PICS : CACHE\)/.exec(src);return !!m&&new RegExp(m[1]).test(p)};
  t('the service worker answers them from the store a new version keeps',/startsWith\('\/img\/chatbg\/'\)/.test(sw)&&kept(sw,'/img/chatbg/dusk-d.webp')&&!kept(sw,'/img/recipes/x.webp'),'not in sw.js');

  const run=async(lang,th,vp)=>{
    const wide=vp.width>=768,P=await boot({lang,seed:'lifter',page:{viewport:vp,deviceScaleFactor:SHOTS&&!wide?2:1,isMobile:!wide,hasTouch:!wide,colorScheme:th}});
    if(!P){console.log('SKIP no browser');fail++;return}
    const pg=P.page,at=lang+' '+th+(wide?' computer':''),got=[];pg.on('request',r=>{const f=/\/img\/chatbg\/([^?]+)$/.exec(r.url());if(f)got.push(f[1])});
    if(!wide){const c=await pg.context().newCDPSession(pg);await c.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:59,bottom:34}})}
    const shot=async n=>{if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await pg.screenshot({path:path.join(SHOTS,[n,th,lang].join('-')+(wide?'-pc':'')+'.png')})}};
    await pg.evaluate(TALK,lang==='uk');
    const T=th[0],w=wide?'-w':'';
    got.length=0;await pg.evaluate(()=>{viewSet('chat.bg','silk-deep');render()});await settle(pg);
    t(at+': drawn, it fetches its own picture for this theme and this width and no other',got.filter(f=>/webp$/.test(f)).join()==='silk-deep-'+T+w+'.webp',got.join());
    for(const b of (wide&&!SHOTS?[pics[0],pics[9]]:pics)){
      await pg.evaluate(k=>{viewSet('chat.bg',k);render()},b.id);await settle(pg);await shot(b.id);
      const r=await worst(pg);t(at+' '+b.id+': every word is read over it',r[0]>=4.5&&r[2]>=14,r.join(' '));
      const q=await anywhere(pg);t(at+' '+b.id+': the time and the day are read wherever they scroll',q[0]>=4.5,q.join(' '));if(process.env.V)console.log('   ',b.id,th,r[0],q[0]);
    }
    const box=await pg.evaluate(()=>['.composer','.cl-compose','.chathead','.thread'].filter(q=>getComputedStyle(document.querySelector('#chatv '+q)).backgroundColor!=='rgba(0, 0, 0, 0)'));
    t(at+': no part of the conversation lays a box over the picture',!box.length,box.join());
    if(!wide&&th==='dark'){
      await pg.evaluate(()=>{viewSet('chat.bg','dusk');render()});
      t(at+': Dusk, chosen before, is still Dusk',await pg.evaluate(()=>chatBg()==='dusk'&&document.getElementById('chatv').classList.contains('clbg-dusk')),'gone');
      got.length=0;await pg.evaluate(()=>clBgSheet());await pg.waitForTimeout(500);
      t(at+': the picker brings small pictures only',got.length>4&&got.every(f=>/-s\.webp$|\.svg$|^grain/.test(f)),got.join());
      const row=()=>pg.evaluate(()=>{const s=document.querySelector('.cl-bgs'),v=document.getElementById('chatv'),b=document.querySelector('.cl-bgend .k-btn');
        return{x:s.scrollLeft,cls:v.className.match(/clbg-\S+/g).join(),img:getComputedStyle(v,'::before').backgroundImage,back:!b.hidden,on:document.querySelector('.cl-bgopt.on').dataset.bg,stored:viewOf('chat.bg',''),
          say:document.querySelector('.cl-sw').textContent,clear:getComputedStyle(document.getElementById('scrim')).backdropFilter}});
      const a=await row();t(at+': the picker opens on the chosen one, with nothing to put back',a.on==='dusk'&&!a.back&&await pg.evaluate(()=>document.querySelector('#seg-chatbg [aria-selected=true]').dataset.v==='light'),JSON.stringify(a));
      t(at+': the small ones carry two lines of this conversation',lang==='uk'?/145/.test(a.say)&&/Домовились/.test(a.say):/145/.test(a.say)&&/Deal/.test(a.say),a.say);
      t(at+': the conversation above the picker is not blurred',a.clear==='none',a.clear);
      await pg.evaluate(()=>{document.querySelector('.cl-bgs').scrollLeft=330});await pg.waitForTimeout(60);const x0=(await row()).x;
      await pg.click('.cl-bgopt[data-bg="glow-sunset"]');await pg.waitForTimeout(150);const b=await row();
      t(at+': a tap changes the conversation behind at once and is kept',b.stored==='glow-sunset'&&b.cls==='clbg-pic'&&/glow-sunset-d\.webp/.test(b.img)&&b.on==='glow-sunset',JSON.stringify(b));
      t(at+': the row does not jump under the finger',Math.abs(b.x-x0)<=1&&b.x>300,x0+' → '+b.x);await settle(pg);await shot('picker');
      const seg=()=>pg.evaluate(()=>{const r=document.querySelector('.cl-bgs'),l=r.getBoundingClientRect().left;return{on:document.querySelector('#seg-chatbg [aria-selected=true]').dataset.v,
        first:[...r.children].find(o=>o.getBoundingClientRect().left>=l).dataset.in,pill:document.querySelector('#seg-chatbg .k-segpill').style.gridColumn}});
      await pg.click('#seg-chatbg [data-v=pattern]');await pg.waitForTimeout(900);const g1=await seg();
      t(at+': a tap on a group brings it',g1.on==='pattern'&&g1.first==='pattern'&&/^3/.test(g1.pill),JSON.stringify(g1));
      await pg.evaluate(()=>{document.querySelector('.cl-bgs').scrollLeft=0});await pg.waitForTimeout(150);const g2=await seg();
      t(at+': sliding the row back moves the switch',g2.on==='light'&&/^1/.test(g2.pill),JSON.stringify(g2));
      t(at+': Put it back is there once something changed',b.back,'hidden');
      await pg.click('.cl-bgend .k-btn');const c=await row();
      t(at+': and returns the one before',c.stored==='dusk'&&c.cls==='clbg-dusk'&&!c.back,JSON.stringify(c));
      await pg.evaluate(()=>{viewSet('chat.bg','no-such');closeSheet();render()});
      t(at+': a name this version does not know is Plain, never an empty screen',await pg.evaluate(()=>chatBg()==='plain'&&!!document.querySelector('#chatv.clbg-plain')),'not plain');
      await pg.evaluate(()=>{viewSet('chat.bg','silk-deep');render()});await settle(pg);
      const size=()=>pg.evaluate(()=>getComputedStyle(document.getElementById('chatv'),'::before').height);
      const h0=await size();await P.keyboard(336,'#msg_in');const h1=await size(),v=await pg.evaluate(()=>document.getElementById('chatv').offsetHeight);
      t(at+': the keyboard covers the picture and does not scale it',h0===h1&&v<parseFloat(h1),h0+' → '+h1+', conversation '+v);
    }
    t(at+': no page errors',!P.errors.length,P.errors.join(' | '));await P.close();
  };
  const PH={width:390,height:844}, PC={width:1440,height:900};
  await Promise.all([run('uk','dark',PH),run('en','light',PH)]);await Promise.all([run('en','dark',PH),run('uk','light',PH)]);
  await Promise.all([run('uk','dark',PC),run('en','light',PC)]);
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});

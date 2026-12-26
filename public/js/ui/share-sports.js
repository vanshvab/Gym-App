/* OVERHUMAN — the sports of a week, a month or a year as a picture to send (Ivan, 24 Dec, of the Activity card in
   Analytics: «туди треба кнопку поділитися… людина може обрати, чим саме поділитися: місяцем, тижнем чи роком… і чи
   висвітлюється зверху людина на велосипеді, на лижах, біжить або в залі… але щоб вся статистика зберігалася»).

   The numbers are the card's own (actDays, actCount, actMins in screen-train.js), so the picture never says anything the
   card does not. The figure on top is a choice of look alone: the days, the time and every sport's row stay whatever
   figure is chosen. Painted like every other card (ui/share-card.js), in the theme on screen.

     spec {kind:'sports', fmt, head, num, lab, time, lead, hue, big, tiled, rows:[{k,name,time,n,w}], img, pics:{k:Image}} */
let SHSP_OFF=0;
const SHSP_R=[['w','train.actW'],['m','train.actM'],['y','train.actY']];
const shspRange=()=>{const v=viewOf('share.sp.r','m');return SHSP_R.some(x=>x[0]===v)?v:'m'};
const shspFmt=()=>{const v=viewOf('share.sp.fmt','story');return SHARE_FMT[v]?v:'story'};
/* It opens on what the card shows: its period and its sport. */
function shareSports(){
  SHSP_OFF=ACTOFF; viewSet('share.sp.r',actSumRange());
  const p=actPick(); viewSet('share.sp.fig',p==='all'?'':p);
  go('shareSports');
}
function shspSetR(r){SHSP_OFF=0;viewSet('share.sp.r',r);render()}
function shspShift(n){SHSP_OFF=Math.min(0,SHSP_OFF+n);render()}
function shspSetFmt(f){viewSet('share.sp.fmt',SHARE_FMT[f]?f:'story');render()}
function shspSetFig(k){viewSet('share.sp.fig',k);render()}
function shspData(){
  const r=shspRange(), W=actWindow(r,SHSP_OFF), D=actDays(), N=actCount(W,D), figs=N.ks.filter(k=>sportBigSrc(k)), want=viewOf('share.sp.fig','');
  const title=r==='y'?W.from.slice(0,4):r==='w'?shareCpDates(W.from,W.to):new Date(W.from+'T12:00:00').toLocaleDateString(LOC(),{month:'long',year:'numeric'}).replace(/\s*р\.$/,''); /* cyr-ok the date format's own "year" letter, dropped */
  return{r,W,D,N,figs,title,lead:figs.indexOf(want)>=0?want:figs[0]||'gym'};
}
function shspSpec(X){
  const num=fmtNum(X.N.n.all), all=t('train.actDays',{n:X.N.n.all}), min=actMins(X.W,X.D,'all'), top=Math.max(1,...X.N.ks.map(k=>X.N.n[k]));
  return{kind:'sports',fmt:shspFmt(),title:'my-sports',head:X.title,num,lab:all.replace(num,'').trim(),time:min?trdHM(min):'',
    lead:X.lead,hue:shareToken('--mode-'+sportFamily(X.lead),'#A78BFA'),tiled:SPORT_TILED.indexOf(X.lead)>=0,
    rows:X.N.ks.map(k=>{const m=actMins(X.W,X.D,k);return{k,name:actName(k),time:m?trdHM(m):'',n:fmtNum(X.N.n[k]),w:X.N.n[k]/top}})};
}
const SHSP_IMG={};
function shspImg(src){
  if(SHSP_IMG[src])return Promise.resolve(SHSP_IMG[src]);
  return new Promise(res=>{const i=new Image();i.onload=()=>{SHSP_IMG[src]=i;res(i)};i.onerror=()=>res(null);i.src=src});
}
async function shspLoad(s){
  const lt=shareDark()?'':'light/'; s.pics={};
  await Promise.all([shareCpIcon(),shspImg(sportBigSrc(s.lead)).then(i=>{s.img=i})].concat(
    s.rows.filter(r=>sportBigSrc(r.k)).map(r=>shspImg('/img/sport/'+lt+r.k+'.webp').then(i=>{s.pics[r.k]=i}))));
}
function shspReady(X){const s=shspSpec(X);s.ready=shspLoad(s);return s}
function viewShareSports(){
  const X=shspData(), r=X.r, fmt=shspFmt(), has=X.N.n.all>0;
  if(has)recapShDraw(shspReady(X));
  const nav='<div class="spsh-nav"><button type="button" aria-label="'+uiAttr(t('train.actBack'))+'" onclick="shspShift(-1)">'+icon('back',18)+'</button><b>'+esc(X.title)+'</b>'+
    '<button type="button" aria-label="'+uiAttr(t('train.actFwd'))+'"'+(SHSP_OFF>=0?' disabled':'')+' onclick="shspShift(1)">'+icon('fwd',18)+'</button></div>';
  const body=uiStack(
    '<div class="k-group">'+uiSeg({id:'shsp',items:SHSP_R.map(([k,l])=>[k,t(l)]),cur:r,act:'shspSetR({v})',label:t('share.spPeriod')})+nav+'</div>',
    has?'<div class="cps-prev '+fmt+(RECAP_PREV?'':' wait')+'"><img id="rcimg" alt="'+uiAttr(t('share.alt'))+'"'+(RECAP_PREV?' src="'+RECAP_PREV+'"':'')+'>'+uiWaitIn(t('share.drawing'))+'</div>'
      :'<p class="k-sub spsh-none">'+esc(t('share.spNone'))+'</p>',
    has&&X.figs.length>1?'<div class="k-group"><div class="k-sec">'+esc(t('share.spFig'))+'</div><div class="hstrip spsh-figs" role="group" aria-label="'+uiAttr(t('share.spFig'))+'">'+
      X.figs.map(k=>'<button type="button" class="spsh-fig" aria-pressed="'+(k===X.lead)+'"'+sportAttr(k)+' onclick="shspSetFig(\''+k+'\')">'+sportPic(k)+'<span>'+esc(actName(k))+'</span></button>').join('')+'</div></div>':'',
    has?'<div class="k-group"><div class="k-sec">'+esc(t('share.format'))+'</div>'+uiChips(Object.keys(SHARE_FMT).map(k=>[k,t(SHARE_FMT_KEY[k])]),fmt,'shspSetFmt')+'</div>':'');
  return uiScreen({title:t('share.spTitle'),compact:true,body,
    bar:has?uiBtn(t(navigator.share&&typeof File==='function'?'share.send':'share.save'),'shspGo(this)','primary grow cps-go'):''});
}
async function shspGo(btn){
  await uiBusy(btn,async()=>{if(await shareSend(shspReady(shspData()))==='saved')toast(t('share.saved'),{kind:'ok'})});
}

/* hero: the figure's height; num: the large number; row: the tallest a row may be; two: from how many sports on in two columns */
const SHSP_P={story:{hero:206,num:76,row:50,two:9},post:{hero:138,num:58,row:44,two:8},square:{hero:112,num:44,row:38,two:4}};
function shareSportsCanvas(s){
  const fmt=SHARE_FMT[s.fmt]?s.fmt:'story', W=SHARE_FMT[fmt][0], H=SHARE_FMT[fmt][1], P=SHSP_P[fmt], M=SHARE_CP_M;
  const cv=document.createElement('canvas');cv.width=W*SHARE_SCALE;cv.height=H*SHARE_SCALE;
  const c=cv.getContext('2d');c.scale(SHARE_SCALE,SHARE_SCALE);c.textBaseline='alphabetic';c.imageSmoothingQuality='high';
  const col=shareColors(), dark=shareDark(), track=dark?'#2C2C31':'#DDDDE3', plain=dark?'#A4A4AD':'#8A8A94', tile=dark?'#26262B':shareToken('--pic-tile','#D2D2D9');
  const L={left:M-12,right:W-M+1,top:M,bottom:H-M+1,over:[],cut:[],boxes:[]};
  c.fillStyle=col.bg;c.fillRect(0,0,W,H);
  const top=shareCpHead(L,c,W,24,col.fg,true,s.head,col.fg2,SHARE_CP_ICON), h0=top+(fmt==='square'?6:12), h1=h0+P.hero;
  /* the figure, on the right, standing on the first row's line */
  let room0=W-2*M;
  if(s.img){
    const iw=s.img.naturalWidth, ih=s.img.naturalHeight, bw=W*(fmt==='story'?.52:.5), k=Math.min(bw/iw,P.hero/ih), w=iw*k, h=ih*k, x=W-M-w, y=h1-h;
    room0=x-M-12;
    c.save();
    if(s.tiled){shareRound(c,x,y,w,h,22);c.clip();c.fillStyle=tile;c.fillRect(x,y,w,h)}
    c.drawImage(s.img,x,y,w,h);
    if(dark){c.globalCompositeOperation='lighter';c.globalAlpha=.35;c.drawImage(s.img,x,y,w,h)}
    c.restore();
  }
  /* three digits (a year of training) are set smaller beside the figure, never cut */
  let nz=P.num;const set=()=>{c.font=shareUB(nz);shareTrack(c,-nz*.04)};
  L.blk='num';c.fillStyle=col.fg;set();while(nz>30&&c.measureText(s.num).width>room0-2){nz-=2;set()}
  let y=h0+(P.hero-nz*.72-(fmt==='square'?36:48))/2;
  y=shareCpN(L,c,s.num,M-2,y,room0,'left').y;shareTrack(c,0);
  /* beside the figure, never over it: its longest word sets the size */
  let lf=fmt==='story'?17:14;const long=()=>Math.max(...s.lab.split(' ').map(w=>c.measureText(w).width));
  L.blk='lab';c.font=shareFont(lf,600);while(lf>10&&long()>room0)c.font=shareFont(--lf,600);
  y+=fmt==='square'?9:14;
  shareWrap(c,s.lab,room0,2).forEach((x,i)=>{y=shareCpT(L,c,x,M,y+(i?7:0),room0).y});
  if(s.time){c.fillStyle=col.fg2;c.font=shareFont(fmt==='story'?14:12.5,500);shareCpT(L,c,s.time,M,y+(fmt==='square'?8:11),room0)}
  /* every sport of the period, none left out: more of them stand closer, then in two columns */
  const foot=shareCpFoot(L,c,W,H,col.fg2), y0=h1+(fmt==='story'?22:14), y1=foot-(fmt==='story'?18:12), n=s.rows.length;
  const cols=n>=P.two?2:1, per=Math.ceil(n/cols), rh=Math.min(P.row,(y1-y0)/Math.max(per,1)), gap=14, cw=(W-2*M-(cols-1)*gap)/cols;
  const ps=Math.min(cols===2?26:34,rh-6), fs=Math.max(8.5,Math.min(13.5,rh*.33)), free=Math.max(0,y1-y0-rh*per);
  L.blk='rows';
  s.rows.forEach((r,i)=>{
    const x=M+Math.floor(i/per)*(cw+gap), yy=y0+free*(fmt==='story'?.35:.5)+(i%per)*rh, me=r.k===s.lead, im=s.pics&&s.pics[r.k];
    c.save();shareRound(c,x,yy,ps,ps,ps*.28);c.clip();c.fillStyle=tile;c.fillRect(x,yy,ps,ps);
    if(im){c.drawImage(im,x,yy,ps,ps);if(!me){c.globalCompositeOperation='saturation';c.fillStyle='#808080';c.fillRect(x,yy,ps,ps)}}
    else{c.strokeStyle=col.fg;c.lineWidth=1.3;[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(q=>{c.beginPath();c.arc(x+ps/2+q[0]*ps*.12,yy+ps/2+q[1]*ps*.12,ps*.085,0,7);c.stroke()})}
    c.restore();
    const tx=x+ps+(cols===2?7:10), tw=x+cw-tx, by=yy+ps*.5;
    c.fillStyle=col.fg;c.font=shareUB(fs*1.15,'700');const nw=c.measureText(r.n).width;shareNum(L,c,r.n,x+cw,by,60,'right');
    /* a long name is set smaller rather than cut */
    const room=tw-nw-8;let nf=fs;c.font=shareFont(nf,600);while(nf>7&&c.measureText(r.name).width>room)c.font=shareFont(nf-=.5,600);
    shareText(L,c,r.name,tx,by,room);const used=c.measureText(r.name).width;
    c.font=shareFont(fs*.84,500);
    if(cols===1&&r.time&&used+7+c.measureText(r.time).width<=room){c.fillStyle=col.fg2;shareText(L,c,r.time,tx+used+7,by,room)}
    else if(r.time&&cols===2){c.fillStyle=col.fg2;shareText(L,c,r.time,tx,by+fs*1.05,tw)}
    const under=cols===2, ly=yy+ps-4.5;
    if(!under||rh>=36){const lh=under?3:4.5, yb=under?yy+ps+1:ly;
      c.fillStyle=track;shareRound(c,tx,yb,tw,lh,lh/2);c.fill();
      c.fillStyle=me?s.hue:plain;shareRound(c,tx,yb,Math.max(lh,tw*r.w),lh,lh/2);c.fill()}
  });
  cv.shareOverflow=L.over;cv.shareCut=L.cut;cv.shareBoxes=L.boxes;cv.shareW=W;cv.shareH=H;
  return cv;
}

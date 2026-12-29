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
/* Which card: the sports of the period, or how far its kilometres reach (Ivan, 28 Dec) — the second only with a distance. */
const SHSP_KINDS=['sports','far'], SHSP_KIND_KEY={sports:'share.kind.sports',far:'share.kind.far'};
const shspKind=X=>{const v=viewOf('share.sp.kind','sports');return v==='far'&&X.far?'far':'sports'};
function shspSetKind(k){viewSet('share.sp.kind',SHSP_KINDS.indexOf(k)>=0?k:'sports');render()}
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
  const own=farOfActs((typeof acts==='function'?acts():[]).filter(a=>a&&a.date>=W.from&&a.date<=W.to),sportOfAct);
  const far=own&&farPick(own[0],own[1],'far:'+r+':'+W.from,[]);
  return{r,W,D,N,figs,title,lead:figs.indexOf(want)>=0?want:figs[0]||'gym',far:far?{kind:own[0],km:own[1],f:far}:null};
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
function shspReady(X){
  if(shspKind(X)==='far'){const s=shspFarSpec(X);s.ready=shspFarLoad(s);return s}
  const s=shspSpec(X);s.ready=shspLoad(s);return s;
}
function viewShareSports(){
  const X=shspData(), r=X.r, fmt=shspFmt(), has=X.N.n.all>0;
  if(has)recapShDraw(shspReady(X));
  const nav='<div class="spsh-nav"><button type="button" aria-label="'+uiAttr(t('train.actBack'))+'" onclick="shspShift(-1)">'+icon('back',18)+'</button><b>'+esc(X.title)+'</b>'+
    '<button type="button" aria-label="'+uiAttr(t('train.actFwd'))+'"'+(SHSP_OFF>=0?' disabled':'')+' onclick="shspShift(1)">'+icon('fwd',18)+'</button></div>';
  const body=uiStack(
    '<div class="k-group">'+uiSeg({id:'shsp',items:SHSP_R.map(([k,l])=>[k,t(l)]),cur:r,act:'shspSetR({v})',label:t('share.spPeriod')})+nav+'</div>',
    has?'<div class="cps-prev '+fmt+(RECAP_PREV?'':' wait')+'"><img id="rcimg" alt="'+uiAttr(t('share.alt'))+'"'+(RECAP_PREV?' src="'+RECAP_PREV+'"':'')+'>'+uiWaitIn(t('share.drawing'))+'</div>'
      :'<p class="k-sub spsh-none">'+esc(t('share.spNone'))+'</p>',
    has&&X.far?'<div class="k-group"><div class="k-sec">'+esc(t('share.card'))+'</div>'+uiChips(SHSP_KINDS.map(k=>[k,t(SHSP_KIND_KEY[k])]),shspKind(X),'shspSetKind')+'</div>':'',
    has&&X.figs.length>1&&shspKind(X)==='sports'?'<div class="k-group"><div class="k-sec">'+esc(t('share.spFig'))+'</div><div class="hstrip spsh-figs" role="group" aria-label="'+uiAttr(t('share.spFig'))+'">'+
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

/* ---------- how far: one true distance and the place at its end ---------- */
/* The place at the end of the way, one picture, from img/far/ or one of the things where it is already. The start
   and how many times are in the words. */
const FAR_ART={oresund:'oresund',londonBrighton:'pier',osloLillehammer:'lillehammer',osloBergen:'bergen',londonParis:'eiffel',kyivLviv:'lviv',
  osloCopenhagen:'copenhagen',parisBerlin:'berlin',osloLondon:'london',kyivBerlin:'berlin',osloKyiv:'kyiv',lindesnesNordkapp:'lighthouse',
  osloRome:'rome',londonIstanbul:'istanbul',osloAthens:'athens',newYorkLosAngeles:'la',osloNewYork:'liberty',londonTokyo:'tokyo',
  osloCapeTown:'capetown',londonSydney:'sydney',lap:'stadium',half:'marathon',marathon:'marathon',pool:'pool',gibraltar:'channel',
  channel:'channel',equator:'earth'};
const FAR_WAY={oresund:'share.way.oresund',londonBrighton:'share.way.londonBrighton',osloLillehammer:'share.way.osloLillehammer',osloBergen:'share.way.osloBergen',
  londonParis:'share.way.londonParis',kyivLviv:'share.way.kyivLviv',osloCopenhagen:'share.way.osloCopenhagen',parisBerlin:'share.way.parisBerlin',
  osloLondon:'share.way.osloLondon',kyivBerlin:'share.way.kyivBerlin',osloKyiv:'share.way.osloKyiv',lindesnesNordkapp:'share.way.lindesnesNordkapp',
  osloRome:'share.way.osloRome',londonIstanbul:'share.way.londonIstanbul',osloAthens:'share.way.osloAthens',newYorkLosAngeles:'share.way.newYorkLosAngeles',
  osloNewYork:'share.way.osloNewYork',londonTokyo:'share.way.londonTokyo',osloCapeTown:'share.way.osloCapeTown',londonSydney:'share.way.londonSydney',
  gibraltar:'share.way.gibraltar',channel:'share.way.channel',equator:'share.way.equator',half:'share.way.half',marathon:'share.way.marathon'};
const FAR_COUNT={half:'share.race.half',marathon:'share.race.marathon'};
/* The comparison in words. */
function shspFarSay(f){
  if(f.how==='pct')return t('share.farEquator',{p:fmtNum(Math.round(f.n*100))});
  if(f.g==='lap')return t(f.id==='pool'?'share.farPool':'share.farLap',{n:f.n});
  if(f.g==='round')return t('share.farRound',{n:f.n});
  if(f.how==='over')return t('share.farOver',{way:t(FAR_WAY[f.id])});
  if(f.g==='race')return t('share.farRace',{x:f.n===1?t(FAR_WAY[f.id]):t(FAR_COUNT[f.id],{n:f.n})});
  return f.n===1?t('share.farOnce',{way:t(FAR_WAY[f.id])}):f.n===2?t('share.farBack',{way:t(FAR_WAY[f.id])}):t('share.farTimes',{way:t(FAR_WAY[f.id]),n:f.n});
}
/* What one of it measures, under the picture. A lap says nothing more. */
function shspFarLen(f){
  if(f.g==='lap')return'';
  const v=fmtNum(Math.round(f.d*10)/10);
  return t(f.id==='equator'?'share.lenEquator':f.g==='race'?'share.lenRace':f.g==='span'?'share.lenSpan':'share.lenLine',{v});
}
/* The drawn animals in motion take the sport's own picture where they fit it (Ivan, 28 Dec: the giraffe on a bike «для швидкості»):
   a run as long as a race is the elephant breaking the tape with its 42, any ride the giraffe on its bike; else the place. */
const FAR_MOVE={bike:'giraffebike'}, FAR_RACE_ART='elephantrun';
function shspFarArt(f,kind,was){
  const a=kind==='run'&&f.g==='race'?FAR_RACE_ART:FAR_MOVE[kind]||FAR_ART[f.id];
  /* The period before showed this same picture: the place's own one instead, where it has one. */
  return was&&FAR_ART[f.id]&&shspFarArt(was,kind)===a?FAR_ART[f.id]:a;
}
/* The recap's screens take turns among several pictures per sport (Ivan, 28 Dec: «по кілька заготовок, типу різних, щоб не
   повторювалося те саме»): the period's number picks one, so two periods side by side never show the same one. '' is the
   place's own picture. A ride: the giraffe on its bike, the tortoise carrying its motorbike, the place; a swim: the place,
   the hippo in its lane, a swimmer in a bathtub; a run as long as a race: the elephant, the race's own picture, the
   alarm clock running in trainers; any other run: the place, the alarm clock, a pile of worn trainers with a flag on top
   (the last three Ivan's yes of 29 Dec, «да, все публікуємо»). */
const FAR_TURN={bike:['giraffebike','tortoisebike',''],swim:['','hippopool','bathswim'],race:[FAR_RACE_ART,'','clockrun'],
  run:['','clockrun','shoepeak']};
/* A run and a race take from two lists, so the period before's own pick (was, its comparison) is worked out and stepped past. */
function shspFarTurn(f,kind,turn,was){
  const L=FAR_TURN[kind==='run'&&f.g==='race'?'race':kind];
  if(!L)return shspFarArt(f,kind);
  const at=i=>L[Math.abs(Math.round(i))%L.length]||FAR_ART[f.id]||L.find(Boolean), before=was?shspFarTurn(was,kind,turn-1):null;
  return at(turn)===before?at(turn+1):at(turn);
}
function shspFarSrc(f,kind,was,turn){const a=turn!=null?shspFarTurn(f,kind,turn,was):shspFarArt(f,kind,was);return(typeof shareArtUrl==='function'&&shareArtUrl(a))||'img/far/'+a+'.webp'}
function shspFarSpec(X){
  const F=X.far;
  return{kind:'sportsfar',fmt:shspFmt(),title:'my-distance',head:X.title,km:fmtNum(F.km<100?Math.round(F.km*10)/10:Math.round(F.km)),
    say:shspFarSay(F.f),len:shspFarLen(F.f),f:F.f,who:F.kind,hue:shareToken('--mode-'+sportFamily(F.kind==='sum'?X.lead:F.kind),'#A78BFA')};
}
async function shspFarLoad(s){await Promise.all([shareCpIcon(),shspImg(shspFarSrc(s.f,s.who)).then(i=>{s.img=i})])}
/* Head, the lead in the sport's hue, the kilometres large, the comparison, the place standing on the length, the foot. */
const SHSP_FAR_P={story:{num:72,say:22},post:{num:60,say:19},square:{num:46,say:17}};
function shareFarCanvas(s){
  const fmt=SHARE_FMT[s.fmt]?s.fmt:'story', W=SHARE_FMT[fmt][0], H=SHARE_FMT[fmt][1], P=SHSP_FAR_P[fmt], M=SHARE_CP_M, sq=fmt==='square';
  const cv=document.createElement('canvas');cv.width=W*SHARE_SCALE;cv.height=H*SHARE_SCALE;
  const c=cv.getContext('2d');c.scale(SHARE_SCALE,SHARE_SCALE);c.textBaseline='alphabetic';c.imageSmoothingQuality='high';
  const col=shareColors(), L={left:M-12,right:W-M+1,top:M,bottom:H-M+1,over:[],cut:[],boxes:[]}, max=W-2*M;
  c.fillStyle=col.bg;c.fillRect(0,0,W,H);
  let y=shareCpHead(L,c,W,24,col.fg,true,s.head,col.fg2,SHARE_CP_ICON)+(sq?18:28);
  L.blk='lead';c.fillStyle=s.hue;c.font=shareFont(12,700);shareTrack(c,.6);
  y=shareCpT(L,c,t('share.farLead').toUpperCase(),M,y,max).y;shareTrack(c,0);
  L.blk='num';c.fillStyle=col.fg;let nz=P.num;const set=()=>{c.font=shareUB(nz);shareTrack(c,-nz*.04)};set();
  const big=t('share.farKm',{km:s.km});while(nz>30&&c.measureText(big).width>max){nz-=2;set()}
  y=shareCpN(L,c,big,M-2,y+(sq?10:16),max,'left').y;shareTrack(c,0);
  L.blk='say';let sz=P.say;c.font=shareFont(sz,700);
  let lines=shareWrap(c,s.say,max,2);while(sz>13&&lines.join(' ')!==s.say){c.font=shareFont(--sz,700);lines=shareWrap(c,s.say,max,2)}
  y+=sq?12:18;lines.forEach((x,i)=>{y=shareCpT(L,c,x,M,y+(i?6:0),max).y});
  const foot=shareCpFoot(L,c,W,H,col.fg2);
  let b=foot-(sq?14:22);
  if(s.len){L.blk='len';c.fillStyle=col.fg3;c.font=shareFont(11,500);shareText(L,c,s.len,M,b,max);b-=sq?16:22}
  if(s.img){
    const iw=s.img.naturalWidth, ih=s.img.naturalHeight, top=y+(sq?12:24), k=Math.min(max/iw,(b-top)/ih);
    if(k>0){const w=iw*k, h=ih*k, x=M+(max-w)/2, yy=b-h;
      c.drawImage(s.img,x,yy,w,h);shareCpBox(L,x,yy,x+w,yy+h)}
    else L.over.push('art-no-room');
  }else L.over.push('art-missing');
  cv.shareOverflow=L.over;cv.shareCut=L.cut;cv.shareBoxes=L.boxes;cv.shareW=W;cv.shareH=H;
  return cv;
}

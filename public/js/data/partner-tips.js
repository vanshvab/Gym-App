/* OVERHUMAN — the partner programme's ideas: which, for whom, in what order (Ivan, 23 Dec)

   One name is one idea: its picture is img/partner/<name>-<uk|en>.webp and its words are the keys ptip.*.<name>
   (data/strings/partnertips.js). To move, add or drop an idea, edit its line here.
   PT_SOON are ideas whose feature the app does not have yet; they stay out until PARTNER_SOON is on. */
const PARTNER_SOON=false;
const PT_IDEAS={
  shop:['cart','parcel','article','till','setpro','site','shaker'],
  gym:['tv','gtotal','abon','deskp','mach2','locker','trainers','gsoc'],
  coach:['msg','scan','author','lead','reviewc','opentr','prof','vcard'],
  food:['recipe','foodday','smail2','qa'],
  blog:['lifted','story','author','live','post','video','review','progtalk','progview','qa','trans','duo','chal','article'],
  club:['pack','opentr','chal','wall'],
  all:['amb','ever','mats','miss'],
  work:['team','chal','setpro']
};
const PT_SOON=['gtotal','author','recipe','lifted'];
const PT_PIC={reviewc:'review'};         // the same picture, other words
/* What a partner can print or show (Ivan, 23 Dec): the size, and how many designs. A design's picture is
   img/partner/mat/<name>-<n>-<uk|en>.webp. `file` is where the print file will lie once there is one, with {n} and {lang};
   until then the page offers to print it, and no Download that leads nowhere. */
const PT_MATS={
  screen:{size:'1920 × 1080',unit:'px',n:3,w:960,h:540,file:''},
  poster:{size:'2 × 3',unit:'m',n:3,w:600,h:900,file:''},
  stand:{size:'A5',unit:'',n:3,w:600,h:848,file:''},
  stick:{size:'70 × 70',unit:'mm',n:3,w:600,h:600,file:''},
  card:{size:'85 × 55',unit:'mm',n:3,w:850,h:550,file:''},
  parcel:{size:'A6',unit:'',n:3,w:888,h:630,file:''},
  set:{size:'A6',unit:'',n:3,w:888,h:630,file:''}
};
/* The four short names of an idea's steps, words ptip.h.<name>; the step itself says it in full (Ivan, 25 Dec: «Вигляд ок»). */
const PT_HEAD={
  cart:['link','place','send','free'], parcel:['ask','print','pack','watch'], article:['topic','pics','write','ad'], till:['ask','place','spot','say'],
  setpro:['set','free','sign','offer'], site:['pics','place','post','ad'], shaker:['ask','print','spot','why'],
  tv:['ask','place','show','why'], gtotal:['join','count','show','post'], abon:['link','give','open','free'], deskp:['ask','place','spot','say'],
  mach2:['ask','print','spot','start'], locker:['ask','print','spot','people'], trainers:['show','apply','earn','why'], gsoc:['pics','photo','post','rate'],
  msg:['pics','send','free','offer'], scan:['open','scan','scan2','free'], author:['open','check','post','why'], lead:['prep','log','show','free'],
  reviewc:['topic','film','short','ad'], opentr:['time','join','train','free'], prof:['link','place','sign','pin'], vcard:['ask','add','print','time'],
  recipe:['photo','make','check','why'], foodday:['log','photo','show','ad'], smail2:['send','log','review','goal'], qa:['asks','topic','answer','ad'],
  lifted:['train','post','say','why'], story:['train','post','link','ad'], live:['topic','time','train','ad'], post:['open','pics','write','ad'],
  video:['film','show','say','ad'], review:['train','topic','film','ad'], progtalk:['topic','honest','rate','ad'], progview:['topic','train','honest','ad'],
  trans:['log','show','say','honest'], duo:['pair','train','post','ad'], chal:['goal','post','show','cheer'], pack:['ask','pack','scan2','next'],
  wall:['topic','print','spot','why'], amb:['apply','check','deal','cab'], ever:['link','rate','watch','keep'], mats:['ask','topic','print','spot'],
  miss:['asks','send','answer','next'], team:['link','send','join','people']
};
/* Ideas we make and print something for: their button orders it. */
const PT_ORDER=['parcel','till','shaker','tv','deskp','mach2','locker','vcard','pack','wall','mats'];
function partnerIdeas(kind){return PT_IDEAS[kind].filter(function(id){return PARTNER_SOON||PT_SOON.indexOf(id)<0})}

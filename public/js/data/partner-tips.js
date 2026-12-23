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
function partnerIdeas(kind){return PT_IDEAS[kind].filter(function(id){return PARTNER_SOON||PT_SOON.indexOf(id)<0})}

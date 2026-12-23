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
  all:['amb','mats','miss'],
  work:['team','chal','setpro']
};
const PT_SOON=['gtotal','author','recipe','lifted'];
const PT_PIC={reviewc:'review'};         // the same picture, other words
function partnerIdeas(kind){return PT_IDEAS[kind].filter(function(id){return PARTNER_SOON||PT_SOON.indexOf(id)<0})}

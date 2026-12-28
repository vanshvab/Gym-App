/* OVERHUMAN — "When to see a doctor" (Ivan, 28 Dec, by the picture)

   Three groups, the most urgent first, and buttons that call (one where the country has no line for a doctor). It never opens by itself: a quiet row (docRow) leads
   here from the places about pain, and only from those: My body and its place, "It hurts" in a workout, a joint that hurt,
   the pain check. Not from ordinary soreness and not from a day of illness: the signs are those of an injury.
   Whom to call: domain/doctor.js. */
const DOC_NOW=[['chest','doctor.chest'],['bent','doctor.shape'],['crack','doctor.crack'],['tingle','doctor.numb'],['cold','doctor.cold']];
const DOC_TODAY=[['noStep','doctor.step'],['swell','doctor.swell'],['rise','doctor.worse'],['temp','doctor.fever']];
function docGroup(k,sub,signs,cls){
  return'<section class="dct-c'+(cls||'')+'"><h3>'+esc(t(k))+'</h3><p>'+esc(sub)+'</p>'+
    (signs?'<ul>'+signs.map(x=>'<li>'+icon(x[0],26)+'<span>'+esc(t(x[1]))+'</span></li>').join('')+'</ul>':'')+'</section>';
}
function docTel(k,n,cls,pic){
  const who=t(k,{n:n});
  return'<a class="k-btn '+cls+'" href="tel:'+n.replace(/\D/g,'')+'" aria-label="'+esc(t('doctor.callA',{who:who}))+'">'+(pic||'')+'<span>'+esc(who.replace(n,n.replace(/ /g,'\u00a0')))+'</span></a>';
}
function viewDoctor(){
  const cc=docCountry(locZone()), c=docCall(cc);
  return'<div class="dct">'+uiScreen({title:t('doctor.title'),body:
    docGroup('doctor.now',t(c?'doctor.nowSub':'doctor.nowLocal'),DOC_NOW,' now')+
    docGroup('doctor.today',t(c&&c.doc?'doctor.todaySub':'doctor.todayLocal'),DOC_TODAY)+
    docGroup('doctor.visit',t('doctor.visitSub'))+
    '<p class="dct-src">'+(cc==='GB'?esc(t('doctor.ni'))+' ':'')+esc(t('doctor.src'))+'</p>',
    bar:c?(c.doc?docTel('doctor.call',c.doc,'primary dct-doc',icon('phoneCall',24)):'')+docTel('doctor.sos',c.sos,'dct-sos',c.doc?'':icon('phoneCall',24)):''})+'</div>';
}
/* The way here. From a sheet the sheet closes first, and Back opens it again (ui/nav.js SHEET_RETURN). */
function docRow(sheet){
  return uiList([uiRow({cls:'wk-wrap doc-row',pic:icon('aid',20),label:t('doctor.title'),raw:true,chev:true,onclick:(sheet?'closeSheet();':'')+"go('doctor')"})]);
}

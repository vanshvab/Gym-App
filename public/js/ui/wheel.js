/* An iOS-style picker wheel: a column of values that snaps to the middle.
   wheelHtml(id, values, index, labelFn) draws one column; wheelBind(id, fn)
   calls fn(index) when the wheel comes to rest on a value. Several columns
   side by side make a range (5 – 10) or a time. */
const WH_ROW=36;
function wheelHtml(id,values,idx,lab){
  return '<div class="whcol" id="'+id+'" data-idx="'+idx+'" tabindex="0" role="listbox">'+
    '<div class="whpad"></div>'+values.map((v,i)=>'<div class="whit'+(i===idx?' on':'')+'" role="option" data-i="'+i+'">'+esc(lab?lab(v):String(v))+'</div>').join('')+
    '<div class="whpad"></div></div>';
}
function wheelBind(id,fn){
  const el=document.getElementById(id); if(!el)return;
  const idx=+el.getAttribute('data-idx')||0;
  el.scrollTop=idx*WH_ROW;
  let t=null,last=idx;
  const mark=i=>{const it=el.querySelectorAll('.whit');it.forEach((x,k)=>x.classList.toggle('on',k===i))};
  el.addEventListener('scroll',()=>{
    const i=Math.max(0,Math.min(el.querySelectorAll('.whit').length-1,Math.round(el.scrollTop/WH_ROW)));
    mark(i);
    clearTimeout(t);
    t=setTimeout(()=>{if(i!==last){last=i;if(navigator.vibrate)try{navigator.vibrate(3)}catch(e){};fn(i)}},140);
  },{passive:true});
  /* A tap on a value goes to it. */
  el.addEventListener('click',e=>{const it=e.target.closest('.whit');if(it)el.scrollTo({top:+it.getAttribute('data-i')*WH_ROW,behavior:'smooth'})});
  el.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();el.scrollBy({top:e.key==='ArrowDown'?WH_ROW:-WH_ROW,behavior:'smooth'})}});
}
/* Move a wheel to a value from outside (the other end of a range moved). */
function wheelSet(id,i){const el=document.getElementById(id);if(el)el.scrollTo({top:i*WH_ROW,behavior:'smooth'})}

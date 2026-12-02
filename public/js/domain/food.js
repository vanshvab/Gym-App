/* OVERHUMAN — food log
   Daily totals and the food diary itself.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- food ---------- */
const dayFood=d=>ST.food.log.filter(f=>f.date===d);
function dayTotals(d){
  const t={kcal:0,p:0,c:0,f:0};
  dayFood(d).forEach(x=>{const k=x.g/100;t.kcal+=x.per.kcal*k;t.p+=x.per.p*k;t.c+=x.per.c*k;t.f+=x.per.f*k});
  Object.keys(t).forEach(k=>t[k]=Math.round(t[k]));return t;
}
function addFood(o){
  ST.food.log.push({id:uid(),date:o.date||today(),name:o.name,g:o.g,per:o.per,meal:o.meal||'Прийом',code:o.code||null});
  ST.food.recent=[{name:o.name,per:o.per,code:o.code||null}]
    .concat(ST.food.recent.filter(x=>x.name!==o.name)).slice(0,40);
  save();
}
function foodDays(n){
  const out=[];for(let i=n-1;i>=0;i--){const d=addDays(today(),-i);out.push(Object.assign({date:d},dayTotals(d)))}
  return out;
}

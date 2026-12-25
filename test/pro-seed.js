/* GET billing/me as the server answers it, one answer per state of a person's plan
   (the contract of the Pro server, worker/billing.js; the prices are Ivan's, 89 a month; 649 a year waits for his final word).
   Shared by the lint walks and test/pro-screen.test.js. Dates stand around `now`. */
/* shown: the server has a launch date (PRO_LAUNCH). Without one nothing of this is drawn: test/pro-hidden.test.js. */
const OF=v=>({explain:v,weekly:v,swap:v,draft:v,label:v,supp:v,bodyfat:v,periods:v,year:v,strength:v,start:v,api:v});
const SHUT={shown:true,launched:true,canBuy:true,enforced:true,pro:false,until:null,source:null,status:null,renews:false,plan:null,
  features:{ai:false,api:false,coach:false,coachSeats:0,cycling:true,open:OF(false),programmes:5,mesocycles:1,workouts:5,exercises:5,gyms:2,recipes:5,statsMonths:3,integrations:2},prices:{month:8900,year:64900,currency:'NOK'},manage:null};
SHUT.free=SHUT.features;
const SHIP=Object.assign({},SHUT.features,{integrations:null});   // as deployed: connections wait in PRO_LATER, so nothing limits them
const OPEN=Object.assign({},SHUT,{pro:true,features:{ai:true,api:true,coach:true,coachSeats:1,cycling:true,open:OF(true),programmes:null,mesocycles:null,workouts:null,exercises:null,gyms:null,recipes:null,statsMonths:null,integrations:null}});
function proAnswers(now){
  const d=n=>new Date(new Date(now).getTime()+n*864e5).getTime();
  const late=Date.parse(new Date(d(15)).toISOString().slice(0,10)+'T00:00:00+01:00');   // midnight in Oslo after the 14th day
  const paid=Object.assign({},OPEN,{source:'paid',canBuy:false,manage:'stripe',plan:'month',status:'active',renews:true,until:d(31),withdrawUntil:null});
  const contract=Object.assign({},paid);delete contract.withdrawUntil;
  return{
    off:Object.assign({},OPEN,{pro:false,launched:false,canBuy:false,enforced:false}),
    early:Object.assign({},OPEN,{source:'early',canBuy:false,shop:false,until:d(90),free:SHIP}),
    tester:Object.assign({},OPEN,{source:'tester',canBuy:false,shop:false,until:d(365),free:SHIP,seat:{n:12,of:30}}),
    trial:Object.assign({},OPEN,{source:'trial',until:d(14)}),
    free:SHUT,
    monthOnly:Object.assign({},SHUT,{prices:{month:8900,year:null,currency:'NOK'}}),
    paid:paid,
    fresh:Object.assign({},paid,{withdrawUntil:late}),
    contract:contract,                                       // the answer without withdrawUntil, ordered today
    year:Object.assign({},paid,{plan:'year',until:d(365)}),
    ending:Object.assign({},paid,{status:'canceling',renews:false}),
    failing:Object.assign({},paid,{status:'grace',until:d(9)}),
    hold:Object.assign({},SHUT,{status:'on_hold',canBuy:false,manage:'stripe',plan:'month',withdrawUntil:null}),
    gift:Object.assign({},OPEN,{source:'grant',canBuy:false,until:d(30)}),
    good:Object.assign({},OPEN,{source:'friend',canBuy:false}),
    /* the split stands and nothing can be bought (PRO_SPLIT, no Stripe secrets) */
    soon:Object.assign({},SHUT,{canBuy:false,shop:false,features:SHIP,free:SHIP}),
    minor:Object.assign({},SHUT,{canBuy:false})
  };
}
/* The page's own memory of the answer, for a walk that has no server: code to eval after the account is set. */
const proSet=m=>"PROON=true;PRO={tok:String(CL().token),me:"+JSON.stringify(m)+",err:'',busy:null,at:0};PROUI={ok:false,need:false,back:'',run:0,why:''};";
module.exports={proAnswers,proSet};

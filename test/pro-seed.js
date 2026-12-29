/* GET billing/me as the server answers it, one answer per state of a person's plan
   (the contract of the Pro server, worker/billing.js; the Pro prices are an earlier answer, 89 and 649, so the sums below stay worked out by hand; Max 199 and 1 490, the family's
   placeholders of 28 Dec).
   Shared by the lint walks and test/pro-screen.test.js. Dates stand around `now`. */
/* shown: the server has a launch date (PRO_LAUNCH). Without one nothing of this is drawn: test/pro-hidden.test.js. */
const OF=v=>({explain:v,weekly:v,swap:v,draft:v,label:v,supp:v,bodyfat:v,periods:v,year:v,strength:v,start:v,api:v});
const MAXONLY=['workouts','year','start','startWeeks'];   // PRO_ITEMS with max:1
const PRICES={month:8900,year:64900,currency:'NOK',max:{month:19900,year:149000},famPro:{half:199000,year:249000},famMax:{half:299000,year:379000}};
const SHUT={shown:true,tier:null,launched:true,canBuy:true,enforced:true,pro:false,until:null,source:null,status:null,renews:false,plan:null,
  features:{tier:null,aiX:1,maxOnly:MAXONLY,ai:false,api:false,coach:false,coachSeats:0,cycling:true,open:OF(false),programmes:5,mesocycles:1,workouts:5,exercises:5,gyms:2,recipes:5,statsMonths:3,integrations:2,startWeeks:4},prices:PRICES,maxShop:false,famShop:false,manage:null};
SHUT.free=SHUT.features;
const SHIP=Object.assign({},SHUT.features,{integrations:null});   // as deployed: connections wait in PRO_LATER, so nothing limits them
const OPEN=Object.assign({},SHUT,{pro:true,tier:'max',features:{tier:'max',aiX:3,maxOnly:MAXONLY,ai:true,api:true,coach:true,coachSeats:1,cycling:true,open:OF(true),programmes:null,mesocycles:null,workouts:null,exercises:null,gyms:null,recipes:null,statsMonths:null,integrations:null,startWeeks:null}});
/* Pro without Max (bought after Max came): the Max items closed, the plan to a start up to 4 weeks, AI once */
const PRO_ONLY=Object.assign({},OPEN.features,{tier:'pro',aiX:1,open:Object.assign(OF(true),{year:false,start:false}),workouts:5,startWeeks:4});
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
    monthOnly:Object.assign({},SHUT,{prices:Object.assign({},PRICES,{year:null,max:{month:19900,year:null}})}),
    paid:paid,
    pro:Object.assign({},paid,{tier:'pro',features:PRO_ONLY}),
    fresh:Object.assign({},paid,{withdrawUntil:late}),
    contract:contract,                                       // the answer without withdrawUntil, ordered today
    year:Object.assign({},paid,{plan:'year',until:d(365)}),
    ending:Object.assign({},paid,{status:'canceling',renews:false}),
    failing:Object.assign({},paid,{status:'grace',until:d(9)}),
    hold:Object.assign({},SHUT,{status:'on_hold',canBuy:false,manage:'stripe',plan:'month',withdrawUntil:null}),
    gift:Object.assign({},OPEN,{source:'grant',canBuy:false,until:d(30)}),
    good:Object.assign({},OPEN,{source:'friend',canBuy:false,tier:'pro',features:PRO_ONLY}),   // a friend's gift is Pro
    /* the split stands and nothing can be bought (PRO_SPLIT, no Stripe secrets) */
    soon:Object.assign({},SHUT,{canBuy:false,shop:false,features:SHIP,free:SHIP}),
    minor:Object.assign({},SHUT,{canBuy:false})
  };
}
/* The page's own memory of the answer, for a walk that has no server: code to eval after the account is set. */
const proSet=m=>"PROON=true;PRO={tok:String(CL().token),me:"+JSON.stringify(m)+",err:'',busy:null,at:0};PROUI={ok:false,need:false,back:'',run:0,why:''};";
module.exports={proAnswers,proSet};

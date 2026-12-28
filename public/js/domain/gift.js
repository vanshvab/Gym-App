/* OVERHUMAN — what a gift of Pro costs (Ivan, 28 Dec: the first month at the standard price, each next month a set
   percentage cheaper). A price rule, not a training number: the server decides the price (worker/gift.js giftPrice),
   and this is the same rule for the page to show before it asks. test/worker-gift.test.js holds the two equal for
   every length from 1 to 24 months.
     prices  {month, year} in øre with VAT, as billing/me sends them
   The first month is the monthly price and each next one the same share of the one before, up to a year; the share is
   the one that makes twelve months cost exactly the yearly price (so nobody gives Pro to themselves to pay less than the
   yearly plan; 89/649 → 0.903, 129/990 → 0.914). Every month after a year costs a twelfth of the yearly price.
   → øre rounded to whole kroner, or null for a length outside 1–24. */
/* The share r in (0,1] with 1 + r + … + r^11 = year / month, found by halving the interval (the sum rises with r).
   With no yearly price, or one at 12 months or more, every month costs the same. */
function giftStep(prices){
  const want=prices&&prices.year>0?prices.year/prices.month:12;
  if(!(want<12))return 1;
  let lo=0,hi=1;
  for(let i=0;i<60;i++){const r=(lo+hi)/2;let s=0;for(let k=0;k<12;k++)s+=Math.pow(r,k);if(s<want)lo=r;else hi=r}
  return(lo+hi)/2;
}
function giftTotal(months,prices){
  const n=Math.floor(months), stepMonths=12, longest=24;
  if(!(n>=1&&n<=longest)||!prices||!(prices.month>0))return null;
  const step=giftStep(prices), year=prices.year>0?prices.year:prices.month*stepMonths;
  let s=0;
  for(let k=0;k<Math.min(n,stepMonths);k++)s+=prices.month*Math.pow(step,k);
  s+=Math.max(0,n-stepMonths)*year/12;
  return Math.round(s/100)*100;
}
/* How much less than the monthly price for the same months, in whole percent: 3 months → 10. */
function giftSaving(months,prices){
  const p=giftTotal(months,prices);
  return p==null?0:Math.round((1-p/(prices.month*Math.floor(months)))*100);
}

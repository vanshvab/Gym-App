/* OVERHUMAN — the partner programme's terms, one place (Ivan, 21–22 Dec 2026).

   On since 25 Dec 2026 (Ivan): people see the terms and write to us. Nothing is paid out until Pro is on sale and the
   contract is signed, and the page says so.
   PARTNER_ON switches the pages on; INVITE_REWARD the month of Pro for both friends. Off means no row,
   no route and no promise anywhere in the app. */
const PARTNER_ON=true, INVITE_REWARD=false;
const PARTNER_TERMS={
  months:12,                                         // from a person's first payment, a share of each one
  levels:[[0,20],[10,21],[20,23],[50,25]],           // people who ever started paying → % (Ivan, 25 Dec: «Давай 20-25», «Ступеньками на 4 рівня»)
  payout:500,                                        // kr, the least that is paid out
  hold:60                                            // days a payment waits, for refunds
};
/* The share for n people who ever started paying. It counts everyone who ever did, so it never drops. */
function partnerLevel(n){
  const L=PARTNER_TERMS.levels; let i=0;
  while(i+1<L.length&&(+n||0)>=L[i+1][0])i++;
  const up=L[i+1];
  return{i:i,rate:L[i][1],next:up?up[1]:null,left:up?up[0]-(+n||0):0};
}

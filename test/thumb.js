/* OVERHUMAN — a real finger for the browser tests.

   A TouchEvent built in the page fires touch listeners only; the browser
   makes no pointer events, no focus and no click out of it. The swipe rows
   listen to pointer events (ui/swipe-row.js), so a test must touch the way a
   phone does: through the DevTools protocol, which feeds the browser's own
   input pipeline — touch, pointer, focus and click, exactly as on a device.

   Not a test file; the runner skips it.

     const {swipe}=require('./thumb.js');
     await swipe(page, x, y, dx, dy)      // press at (x,y), move by (dx,dy), lift
     await tap(page, x, y)                                                   */
async function cdp(page){ return page.__cdp||(page.__cdp=await page.context().newCDPSession(page)) }
async function swipe(page,x,y,dx,dy,steps){
  const c=await cdp(page), n=steps||12;
  await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  for(let i=1;i<=n;i++){
    await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*i/n,y:y+(dy||0)*i/n}]});
    await page.waitForTimeout(12);
  }
  await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForTimeout(320);
}
async function tap(page,x,y){
  const c=await cdp(page);
  await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForTimeout(200);
}
/* The centre of the first element matching sel, in viewport pixels. */
async function centre(page,sel){
  const b=await page.$eval(sel,e=>{e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}});
  return b;
}
module.exports={swipe,tap,centre};

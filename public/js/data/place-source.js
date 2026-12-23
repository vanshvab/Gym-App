/* OVERHUMAN — where the positions of a walk come from, and what runs the app: the one place that knows either.
   Following a route (ui/screen-routes.js) and the rules (domain/routes.js) see only plain positions, so the store app's own
   source, which goes on with the screen off, takes the place of the browser's here and nowhere else. */

/* The store app (a Capacitor shell, decided and not built yet) says so itself; everything else is the web, a page put on
   the home screen included. Before the store app goes out it must have its own source below: on the strength of this answer
   the screen stops saying that following works only while the screen is on. */
function appNative(){
  const C=typeof window!=='undefined'&&window.Capacitor;
  return !!(C&&typeof C.isNativePlatform==='function'&&C.isNativePlatform());
}
/* The browser's own. A source has can() and watch(got, failed), which gives back the way to stop it. got:
   {lat, lon, acc in metres, head in degrees or null, speed in m/s or null, at in ms}; failed(denied). */
const PLACE_WEB={
  can:()=>typeof navigator!=='undefined'&&!!navigator.geolocation,
  watch(got,failed){
    const id=navigator.geolocation.watchPosition(p=>{const c=p.coords;got({lat:c.latitude,lon:c.longitude,acc:c.accuracy,head:c.heading,speed:c.speed,at:p.timestamp})},
      e=>failed(!!e&&e.code===1),{enableHighAccuracy:true,maximumAge:0,timeout:30000});
    return()=>navigator.geolocation.clearWatch(id);
  }
};
let PLACE_SRC=PLACE_WEB;

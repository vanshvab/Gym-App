/* OVERHUMAN — where the positions of a walk come from: the one place that knows.
   Following a route (ui/screen-routes.js) and the rules (domain/routes.js) see only plain positions, so the store app's own
   source, which goes on with the screen off, takes the place of the browser's here and nowhere else. */

/* Before the store app (storeApp(), core/store-app.js) goes out it must have its own source here: there the screen no longer
   says that following works only while the screen is on. */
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

/* OVERHUMAN — which shell the app runs in (Ivan, 24 Dec: the store review's nine critical points).

   'ios' in the App Store app, 'android' in the Google Play app, '' in a browser and in the PWA. The native shell is
   Capacitor, which defines the global `Capacitor` before the page's own scripts run. This is the ONE place that asks:
   a screen reads storeApp() and never the user agent, because a browser on an iPhone is not the App Store app.
   Anything unknown is '': the web keeps everything it has. */
function storeApp(){
  try{
    const c=globalThis.Capacitor, p=c&&typeof c.getPlatform==='function'?c.getPlatform():'';
    return p==='ios'||p==='android'?p:'';
  }catch(e){return''}
}

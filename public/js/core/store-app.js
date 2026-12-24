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
/* What only the native shell can do: Apple's own sheet, the phone's own age answer. The shell puts one object on the
   page, `OverhumanShell`, and every member may be missing: null then, and the screen does without it. In a browser it is
   always null. The whole contract, for whoever builds the shell: docs/team/specs/store-shell.md. */
function shellHas(name){
  try{const s=storeApp()&&globalThis.OverhumanShell;return s&&s[name]!=null?s[name]:null}catch(e){return null}
}

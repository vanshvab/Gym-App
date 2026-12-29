/* Where a shared or pasted link points (domain/route-link.js): the one reader behind "paste a link" in route planning
   today and the iPhone's "Share → OVERHUMAN" once the App Store app exists (Ivan, 29 Dec: «пересилати з Гугла на застосунок»).

   The links are the formats each maker publishes: Google's Maps URLs (developers.google.com/maps/documentation/urls),
   Apple Maps links (developer.apple.com, "Map Links"), geo: URIs (RFC 5870), plus the long and short forms Google's own
   apps put on the clipboard. The expected places are read off the links by hand.

     node test/route-link.test.js                                                                */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const ctx={console,Math,JSON,Object,Array,String,Number,RegExp,URL,decodeURIComponent,encodeURIComponent};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT,'domain/route-link.js'),'utf8')+'\n;globalThis.__r=routeLinkRead;',ctx);
const read=ctx.__r;
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};

t('Google search link with coordinates is a point',()=>is(read('https://www.google.com/maps/search/?api=1&query=47.5951518%2C-122.3316393'),
  {kind:'point',lat:47.5951518,lon:-122.3316393,name:''}));
t('Google search link with a name is a query',()=>is(read('https://www.google.com/maps/search/?api=1&query=lumen+field'),
  {kind:'query',q:'lumen field',name:'lumen field'}));
t('Google directions link gives its destination, waypoints come along',()=>is(
  read('https://www.google.com/maps/dir/?api=1&origin=Paris%2CFrance&destination=Cherbourg%2CFrance&travelmode=driving&waypoints=Versailles%2CFrance%7CChartres%2CFrance'),
  {kind:'query',q:'Cherbourg,France',name:'Cherbourg,France',via:[{kind:'query',q:'Versailles,France',name:'Versailles,France'},{kind:'query',q:'Chartres,France',name:'Chartres,France'}]}));
t('Google map link gives its centre',()=>is(read('https://www.google.com/maps/@?api=1&map_action=map&center=-33.712206%2C150.311941&zoom=12&basemap=terrain'),
  {kind:'point',lat:-33.712206,lon:150.311941,name:''}));
t('A place link takes the pin, not the middle of the view',()=>is(
  read('https://www.google.com/maps/place/Vigelandsparken/@59.9269,10.6981,16z/data=!3m1!4b1!4m6!3m5!1s0x46416e7e7b4d8b0f:0x5b8b2bb3c4c4e0f4!8m2!3d59.9270!4d10.7006!16s'),
  {kind:'point',lat:59.927,lon:10.7006,name:'Vigelandsparken'}));
t('An old ?q= link with coordinates',()=>is(read('https://maps.google.com/?q=59.9139,10.7522'),{kind:'point',lat:59.9139,lon:10.7522,name:''}));
t('A view link without a pin gives the middle of the view',()=>is(read('https://www.google.com/maps/@59.9139,10.7522,15z'),
  {kind:'point',lat:59.9139,lon:10.7522,name:''}));
t('What Google Maps on a phone shares: name, address, short link',()=>is(
  read('Vigelandsparken\nNobels gate 32, 0268 Oslo\nhttps://maps.app.goo.gl/AbCdEf123'),
  {kind:'short',url:'https://maps.app.goo.gl/AbCdEf123',name:'Vigelandsparken'}));
t('An Apple Maps link with ll and q',()=>is(read('https://maps.apple.com/?ll=59.9270,10.7006&q=Vigelandsparken'),
  {kind:'point',lat:59.927,lon:10.7006,name:'Vigelandsparken'}));
t('An Apple Maps link with only an address',()=>is(read('https://maps.apple.com/?address=Nobels%20gate%2032,%20Oslo'),
  {kind:'query',q:'Nobels gate 32, Oslo',name:'Nobels gate 32, Oslo'}));
t('geo: with a label',()=>is(read('geo:0,0?q=59.9270,10.7006(Vigelandsparken)'),{kind:'point',lat:59.927,lon:10.7006,name:'Vigelandsparken'}));
t('geo: with coordinates',()=>is(read('geo:59.9270,10.7006;u=35'),{kind:'point',lat:59.927,lon:10.7006,name:''}));
t('Coordinates typed alone',()=>is(read(' 59.9270, 10.7006 '),{kind:'point',lat:59.927,lon:10.7006,name:''}));
t('Not on the Earth is not a place',()=>is(read('https://maps.google.com/?q=91,10'),{kind:'query',q:'91,10',name:'91,10'}));
t('A link that is no map is nothing',()=>is(read('https://www.strava.com/routes/123'),null));
t('Text with no link and no coordinates is nothing',()=>is(read('see you at the park'),null));
t('Empty is nothing',()=>is(read(''),null));

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);

/* OVERHUMAN — Back does not move while the page scrolls: the same walk as test/back-steady.test.js, on another phone.

     node test/back-steady-se.test.js                                                                  */
require('./back-steady.test.js').main({name:'iPhone SE, light',w:375,h:667,top:0,theme:'light',seen:350,moved:260});

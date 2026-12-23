/* OVERHUMAN — how our map looks: MapLibre's style, written here, dark and light
   Our own drawing of open data (scripts/maps/build_map.py): land cover, water, height lines, a soft
   shading of the relief, roads that step back and paths that come forward, because a path is what a
   person walks. Names in the app's own font, drawn by the phone: with no "glyphs" in the style MapLibre
   uses the page's fonts, so nothing is fetched for them.

   The greens, blues and browns are the ground's own, not a hue of the app: they never mark a state.
   Strings and numbers only, no DOM. */
const MAP_INK={
  dark:{land:'#202226',forest:'#22362B',grass:'#2A342A',rock:'#34353B',crop:'#2A2C29',urban:'#2B2C31',snow:'#454C57',wet:'#24343C',ice:'#50606F',green:'#26392B',
    water:'#1B4F80',shore:'#2A6AA3',line:'#3B82BD',cont:'rgba(235,232,225,.12)',cont100:'rgba(235,232,225,.24)',contT:'#B9B5AB',
    big:'#6A6A74',mid:'#585862',small:'#474750',edge:'#0C0C0E',rail:'#3A3A42',track:'#B7AFA0',path:'#E9E4D8',cycle:'#8FB08A',
    text:'#FFFFFF',sub:'#DADAE0',halo:'#0B0B0D',waterT:'#A9D2F5',forestT:'#A9CBB1',shade:'rgba(0,0,0,.6)',lit:'rgba(255,250,240,.34)',peak:'#F5F5F7'},
  light:{land:'#F4F2EC',forest:'#DCE8D6',grass:'#E9EFDC',rock:'#EBE8E1',crop:'#F0ECDC',urban:'#EAE8E4',snow:'#F9FBFD',wet:'#DDEAE8',ice:'#E3EFF8',green:'#D3E6CC',
    water:'#B9D6EE',shore:'#94BDE0',line:'#7FB0DA',cont:'rgba(90,86,76,.20)',cont100:'rgba(90,86,76,.42)',contT:'#5D594F',
    big:'#FFFFFF',mid:'#FFFFFF',small:'#FFFFFF',edge:'#C9C5BC',rail:'#A9A6A0',track:'#77746C',path:'#4A4740',cycle:'#3F7A45',
    text:'#0B0B0D',sub:'#4A4A52',halo:'#FBFAF7',waterT:'#1F5E97',forestT:'#476B4B',shade:'rgba(58,56,48,.36)',lit:'rgba(255,255,255,.5)',peak:'#0B0B0D'}
};
/* A width that grows with the zoom: mapW(11,.6,16,3). */
const mapW=(...a)=>['interpolate',['exponential',1.5],['zoom'],...a];
/* tiles: {base, dem, world} addresses with {z}/{x}/{y}; words: {m} the unit after a height. */
/* Out of the fog the dark map is a step brighter, or the opened ground would be as dark as the fog. */
const MAP_LIFT={land:'#2C2F35',forest:'#2C4739',grass:'#3A4839',rock:'#474851',urban:'#3A3C43',snow:'#5C6472',green:'#33503B',big:'#A3A3AE',mid:'#8E8E99',small:'#74747F',edge:'#17181C',path:'#F4F0E6',track:'#CFC7B8',water:'#2360A0',shore:'#3B82C4'};
function mapStyle(dark,tiles,words,lift){
  const C=dark&&lift?Object.assign({},MAP_INK.dark,MAP_LIFT):MAP_INK[dark?'dark':'light'], is=(k,v)=>['==',['get',k],v], any=(k,...v)=>['in',['get',k],['literal',v]];
  const bold=['Onest SemiBold','sans-serif'], plain=['Onest Medium','sans-serif'], m=' '+((words&&words.m)||'m');
  const fill=(id,layer,color,filter,op)=>Object.assign({id:id,type:'fill',source:'base','source-layer':layer,paint:{'fill-color':color,'fill-antialias':false,'fill-opacity':op==null?1:op}},filter?{filter:filter}:{});
  const line=(id,layer,filter,color,width,more)=>Object.assign({id:id,type:'line',source:'base','source-layer':layer,filter:filter,
    layout:{'line-cap':'round','line-join':'round'},paint:Object.assign({'line-color':color,'line-width':width},more||{})});
  const text=(id,layer,filter,size,color,more,paint)=>({id:id,type:'symbol',source:'base','source-layer':layer,filter:filter,
    layout:Object.assign({'text-field':['get','n'],'text-font':plain,'text-size':size,'text-max-width':8,'text-padding':6},more||{}),
    paint:Object.assign({'text-color':color,'text-halo-color':C.halo,'text-halo-width':1.6,'text-halo-blur':.4},paint||{})});
  return{version:8,sources:{
    ln:{type:'geojson',data:{type:'FeatureCollection',features:[]}},
    world:{type:'vector',tiles:[tiles.world],minzoom:0,maxzoom:6},
    base:{type:'vector',tiles:[tiles.base],minzoom:6,maxzoom:14},
    dem:{type:'raster-dem',tiles:[tiles.dem],tileSize:256,minzoom:6,maxzoom:12,encoding:'terrarium'}},
  layers:[
    {id:'land',type:'background',paint:{'background-color':C.land}},
    /* far out: the sea and the big towns of the whole world (scripts/maps/build_world.py); our own areas take over closer */
    {id:'sea',type:'fill',source:'world','source-layer':'sea',maxzoom:9.5,paint:{'fill-color':C.water,'fill-antialias':false,'fill-opacity':['interpolate',['linear'],['zoom'],8.5,1,9.5,0]}},
    fill('cover','cover',['match',['get','c'],'forest',C.forest,['grass','shrub','moss'],C.grass,'barren',C.rock,'crop',C.crop,'urban',C.urban,'snow',C.snow,'wetland',C.wet,C.land]),
    fill('green','green',C.green,null,.8),
    fill('wet','wet',C.wet,null,.7),
    fill('ice','ice',C.ice),
    {id:'relief',type:'hillshade',source:'dem',paint:{'hillshade-shadow-color':C.shade,'hillshade-highlight-color':C.lit,'hillshade-accent-color':C.shade,
      'hillshade-exaggeration':['interpolate',['linear'],['zoom'],7,.35,11,.45,15,.3],'hillshade-illumination-direction':315}},
    line('contour','contour',is('m',0),C.cont,mapW(13,.7,16,1.1)),
    line('contour100','contour',is('m',1),C.cont100,mapW(11,.6,16,1.5)),
    line('stream','stream',['!=',['get','c'],'river'],C.line,mapW(12,.6,16,2)),
    line('river','stream',is('c','river'),C.line,mapW(9,.6,16,4)),
    fill('water','water',C.water),
    line('shore','water',['has','_'],C.shore,1),
    line('ferry','road',is('c','ferry'),C.line,1.2,{'line-dasharray':[4,4]}),
    line('rail','road',is('c','rail'),C.rail,mapW(9,.8,16,2.4)),
    line('smallE','road',is('c','small'),C.edge,mapW(12,1.6,14,4,17,13)),
    line('midE','road',is('c','mid'),C.edge,mapW(9,1.8,14,6,17,17)),
    line('bigE','road',is('c','big'),C.edge,mapW(6,1.4,14,8,17,20)),
    line('small','road',is('c','small'),C.small,mapW(12,.8,14,2.6,17,11)),
    line('mid','road',is('c','mid'),C.mid,mapW(9,.9,14,4.4,17,14)),
    line('big','road',is('c','big'),C.big,mapW(6,.7,14,6,17,17)),
    line('track','road',is('c','track'),C.track,mapW(11,.6,14,1.5,17,3.4),{'line-dasharray':[5,2],'line-opacity':['interpolate',['linear'],['zoom'],9,0,9.8,.4,13,.75]}),
    line('foot','road',is('c','foot'),C.path,mapW(13,.6,17,2.4),{'line-dasharray':[2,2.2],'line-opacity':['interpolate',['linear'],['zoom'],13.4,0,14.4,.55]}),
    line('path','road',is('c','path'),C.path,mapW(9,1,14,1.5,17,3),{'line-dasharray':[2,2],'line-opacity':['interpolate',['linear'],['zoom'],9,0,9.5,.6,13,.85,14.5,1]}),
    line('cycle','road',is('c','cycle'),C.cycle,mapW(12,.8,17,3.4),{'line-opacity':['interpolate',['linear'],['zoom'],11,.3,13.5,.9]}),
    /* heights on the height lines and names on the roads, at the points mapLineNames (ui/map-view.js) finds for them */
    {id:'alongT',type:'symbol',source:'ln',layout:{'text-field':['get','n'],'text-font':plain,'text-size':['case',is('k','e'),11,12],'text-rotate':['get','a'],'text-rotation-alignment':'map','text-max-width':99,'text-padding':4,'symbol-sort-key':['case',is('k','e'),1,0]},
      paint:{'text-color':['case',is('k','e'),C.contT,C.sub],'text-halo-color':C.halo,'text-halo-width':1.5}},
    text('waterT','name',is('k','water'),['interpolate',['linear'],['zoom'],9,12,15,15],C.waterT,{'symbol-sort-key':['get','r']}),
    text('fallT','name',any('k','fall','ice','park'),12,['match',['get','k'],'park',C.forestT,C.waterT]),
    text('minorT','name',['all',is('k','place'),['>=',['get','r'],30000000]],['interpolate',['linear'],['zoom'],12,12,15,14],C.sub,{'symbol-sort-key':['get','r']}),
    {id:'peak',type:'symbol',source:'base','source-layer':'peak',filter:['any',['has','e'],['>=',['zoom'],13]],
      layout:{'text-field':['case',['has','e'],['format','▲\n',{'font-scale':.7},['get','n'],{},'\n',{},['concat',['to-string',['get','e']],m],{'font-scale':.86,'text-color':C.sub}],['format','▲\n',{'font-scale':.6},['get','n'],{}]],
        'text-font':bold,'text-size':['interpolate',['linear'],['zoom'],10,12,15,14.5],'text-anchor':'top','text-offset':[0,-.5],'text-max-width':8,'symbol-sort-key':['get','r'],'text-padding':8,'text-line-height':1.15},
      paint:{'text-color':C.peak,'text-halo-color':C.halo,'text-halo-width':1.8}},
    /* a hut: a small roof over its name */
    text('hutT','name',is('k','hut'),13,C.text,{'text-font':bold,'text-field':['format','⌂\n',{'font-scale':1.25},['get','n'],{}],'text-anchor':'top','text-offset':[0,-.8],'text-line-height':1.05}),
    text('placeT','name',['all',is('k','place'),['<',['get','r'],30000000]],['interpolate',['linear'],['zoom'],7,13,14,17],C.text,{'text-font':bold,'symbol-sort-key':['get','r']}),
    {id:'townT',type:'symbol',source:'world','source-layer':'town',maxzoom:9,layout:{'text-field':['get','n'],'text-font':bold,'text-size':13,'symbol-sort-key':['get','r'],'text-padding':10},
      paint:{'text-color':C.text,'text-halo-color':C.halo,'text-halo-width':1.6}}
  ]};
}
/* The layers of names that stand at a point, with the room each needs round it: a name nearer the map's edge than this is
   left out, so none is cut in half (mapNamesIn, ui/map-view.js). [left and right, above, below] in pixels. */
const MAP_NAMES={waterT:[62,24,24],fallT:[56,18,18],minorT:[56,18,18],peak:[66,12,54],hutT:[66,14,48],placeT:[64,24,24],townT:[60,14,14]};

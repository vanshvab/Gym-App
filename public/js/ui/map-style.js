/* OVERHUMAN — how our map looks: MapLibre's style, written here, dark and light
   Our own drawing of open data (scripts/maps/build_map.py): land cover, water, height lines, a soft
   shading of the relief, roads that step back and paths that come forward, because a path is what a
   person walks. Names in the app's own font, drawn by the phone: with no "glyphs" in the style MapLibre
   uses the page's fonts, so nothing is fetched for them.

   The greens, blues and browns are the ground's own, not a hue of the app: they never mark a state.
   Strings and numbers only, no DOM. */
const SUMMIT_SIGN='▲\n';   // the map's own sign of a top over its name, as on paper maps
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
function mapStyle(dark,tiles,words){
  const C=MAP_INK[dark?'dark':'light'], is=(k,v)=>['==',['get',k],v], any=(k,...v)=>['in',['get',k],['literal',v]];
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
      layout:{'text-field':['case',['has','e'],['format',SUMMIT_SIGN,{'font-scale':.7},['get','n'],{},'\n',{},['concat',['to-string',['get','e']],m],{'font-scale':.86,'text-color':C.sub}],['format',SUMMIT_SIGN,{'font-scale':.6},['get','n'],{}]],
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

/* My map: the opened ground under the clouds, in graphite in dark and as light as Routes in light (Ivan, 23 Dec), one colour for where the person went. No building
   outlines in our data, so the shape of a town is its blocks: the ground lifted, its streets cut out of it. Zoomed out the
   cuts close and the town is one shape. look, the same number as in FOGS (ui/map-fog.js): 1 the lantern, 2 relief, 3 blocks, 4 on paper, no clouds;
   5 the light page: the ground of Routes, a thin veil in place of the clouds.
   The walked lines are white, ink on the light page: violet is strength's alone since 27 Dec (ui/sport-hue.js). */
const MINE_INK={
  1:{land:'#2A2A31',dark:'#212127',water:'#08080B',street:'#74747F',glow:'#F5F5F7',name:'#FFFFFF',halo:'#101014',up:.42,shade:'#060609',lit:'#8A8A99',cont:'rgba(255,255,255,.07)',trail:'#8D8D99',todo:'#A4A4B2'},
  2:{land:'#34343C',dark:'#2A2A31',water:'#0A0B11',street:'#50505B',glow:'#F5F5F7',name:'#FFFFFF',halo:'#121217',up:.85,shade:'#030305',lit:'#B4B4C4',cont:'rgba(255,255,255,.04)',trail:'#9C9CA8'},
  3:{land:'#4A4A55',dark:'#1E1E24',water:'#050507',street:'#0A0A0D',glow:'#F5F5F7',name:'#FFFFFF',halo:'#0A0A0D',up:.5,shade:'#050507',lit:'#9A9AAA',cont:'rgba(255,255,255,.06)',trail:'#8D8D99',cut:1},
  4:{land:'#1B1B21',dark:'#A9A9B6',water:'#D3D4DE',street:'#F4F4F6',glow:'#F5F5F7',name:'#0B0B0D',halo:'#F4F4F6',up:.3,shade:'#000000',lit:'#6A6A78',cont:'rgba(255,255,255,.1)',trail:'#DADAE2',cut:1},
  5:{land:'#F4F2EC',dark:'#DCE8D6',water:'#B9D6EE',street:'#A9A59B',glow:'#0B0B0D',name:'#0B0B0D',halo:'#FBFAF7',up:.3,shade:'#8A8578',lit:'#FFFFFF',cont:'rgba(90,86,76,.22)',trail:'#6E6A60',todo:'#8C877B'}
};
function mapMine(look,hills,tiles,hue){
  const C=MINE_INK[look], is=(k,v)=>['==',['get',k],v], cut=C.cut&&!hills, z=(...a)=>['interpolate',['linear'],['zoom'],...a];
  const fill=(id,layer,color,filter)=>Object.assign({id:id,type:'fill',source:'base','source-layer':layer,paint:{'fill-color':color,'fill-antialias':false}},filter?{filter:filter}:{});
  const line=(id,layer,c,color,width,more)=>({id:id,type:'line',source:'base','source-layer':layer,filter:c,layout:{'line-cap':'round','line-join':'round'},paint:Object.assign({'line-color':color,'line-width':width},more||{})});
  const road=(id,c,w,o)=>line(id,'road',is('c',c),C.street,w,o?{'line-opacity':o}:null), bold=['Onest SemiBold','sans-serif'];
  /* walked: once, now and then, often (EXPLORE_OFTEN) - a stronger line, never another colour; far out only the strong ones stay */
  const lit=(id,s,w,o)=>({id:id,type:'line',source:'lit',filter:is('s',s),layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':hue||C.glow,'line-width':w,'line-opacity':o}}), h=hills?1:0;
  const e=look===4||cut?'#FFFFFF':C.name;
  return{version:8,sources:{
    ln:{type:'geojson',data:{type:'FeatureCollection',features:[]}},
    lit:{type:'geojson',data:mapLit(),tolerance:.8},todo:{type:'geojson',data:mapLit('todo'),tolerance:.8},
    base:{type:'vector',tiles:[tiles.base],minzoom:6,maxzoom:14},
    dem:{type:'raster-dem',tiles:[tiles.dem],tileSize:256,minzoom:6,maxzoom:12,encoding:'terrarium'}},
  layers:[
    {id:'land',type:'background',paint:{'background-color':hills&&look<4?MINE_INK[2].land:C.land}},
    /* the land cover takes a garden suburb for a wood, so in a town with blocks only the parks are darker */
    ...(cut?[]:[fill('cover','cover',C.dark,['in',['get','c'],['literal',hills?['forest']:['forest','grass','shrub','moss','crop','wetland']]])]),
    fill('green','green',C.dark),
    {id:'relief',type:'hillshade',source:'dem',paint:{'hillshade-shadow-color':C.shade,'hillshade-highlight-color':C.lit,'hillshade-accent-color':C.shade,'hillshade-illumination-direction':315,
      'hillshade-exaggeration':cut?.12:hills?Math.min(1,C.up+.1):z(9,C.up,13,C.up*.9,16,C.up*.6)}},
    line('contour','contour',is('m',0),C.cont,mapW(13,.6,16,1)),line('contour100','contour',is('m',1),C.cont,mapW(11,.6,16,1.3)),
    line('stream','stream',is('c','river'),C.water,mapW(9,.6,16,5)),
    fill('water','water',C.water),
    road('small','small',cut?mapW(11,.15,13,.9,14.5,4.2,17,18):mapW(12,.3,14,1.1,17,7),cut?null:z(11.5,0,13,1)),
    road('mid','mid',cut?mapW(10,.3,13,1.6,14.5,6,17,24):mapW(10,.3,14,1.9,17,10)),
    road('big','big',cut?mapW(9,.5,13,2.4,14.5,8,17,28):mapW(9,.6,14,2.8,17,13)),
    line('track','road',is('c','track'),C.trail,mapW(12,.5,16,1.6),{'line-opacity':hills?.4:0}),
    line('path','road',is('c','path'),C.trail,mapW(9,.6,14,1.2,17,2.4),{'line-dasharray':[2,2],'line-opacity':hills?.7:z(13.5,0,14.5,.35)}),
    /* what the share is counted of and is not passed yet: seen through the clouds, so it is clear how much is left */
    {id:'todo',type:'line',source:'todo',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':C.todo||C.trail,'line-width':h?mapW(8,1,12,1.6,16,3.4):mapW(10,.45,12,.9,14.5,2,17,6),'line-opacity':h?.95:z(10,.75,13,.95)}},
    lit('lit1',1,h?mapW(8,2,12,2.8,16,5.5):mapW(10,.5,12,1,14.5,2.6,17,7),h?1:z(10.5,.3,12.5,.6,14,.8)),
    lit('lit2',2,h?mapW(8,2.6,12,3.6,16,6.5):mapW(10,.9,12,1.8,14.5,4,17,10),h?1:z(10.5,.75,13,.95)),
    lit('lit3',3,h?mapW(8,3,12,4,16,8):mapW(10,1.9,12,3,14.5,6,17,14),1),
    {id:'alongT',type:'symbol',source:'ln',layout:{'text-field':['get','n'],'text-font':['case',is('k','p'),['literal',bold],['literal',['Onest Medium','sans-serif']]],'text-size':['case',is('k','p'),14,12],'text-rotate':['get','a'],'text-rotation-alignment':'map','text-max-width':8,'text-padding':4,'symbol-sort-key':['case',is('k','p'),0,1]},
      paint:{'text-color':e,'text-halo-color':cut?'#0B0B0D':C.halo,'text-halo-width':1.8}}
  ]};
}

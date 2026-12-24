/* Which language a document opens in. The address of the English one (/terms) is the address every link has always had, so it
   also decides: the language chosen on the site, else the app's, else the browser's. The Ukrainian and the Norwegian ones have
   their own address and always stay. Old links (#uk, #age-uk) still lead to their place. */
(function(){
  var K='overhuman.doclang', DIR={uk:'/uk',nb:'/no'}, h=location.hash, old=/^#uk$|-uk$/.test(h), want='';
  function get(){try{return localStorage.getItem(K)||''}catch(e){return''}}
  function app(){try{return(JSON.parse(localStorage.getItem('overhuman.v1')).settings||{}).lang||''}catch(e){return''}}
  /* the first of the browser's languages that the site has; detectLang (js/core/lang.js) knows the app's two */
  function browser(){var l=(navigator.languages||[navigator.language]).map(function(x){return String(x||'').slice(0,2).toLowerCase()});
    for(var i=0;i<l.length;i++){if(/^n[bon]$/.test(l[i]))return'nb';if(l[i]==='uk'||l[i]==='en')return l[i]}return detectLang()}
  want=old?'uk':h==='#en'?'en':get()||app()||browser();
  if(document.documentElement.lang==='en'&&DIR[want]){location.replace(DIR[want]+location.pathname+location.search+(old?(h==='#uk'?'':h.slice(0,-3)):h));return}
  function open(){var id=location.hash.slice(1),d=id&&document.getElementById(id);if(d&&d.tagName==='DETAILS'){d.open=true;d.scrollIntoView()}}
  addEventListener('hashchange',open);
  addEventListener('DOMContentLoaded',function(){
    open();
    var m=document.querySelector('.lgm'), b=m.firstElementChild;
    m.addEventListener('click',function(e){var a=e.target.closest('.lgl a');if(!a)return;
      try{localStorage.setItem(K,a.dataset.l)}catch(x){}
      a.href=a.getAttribute('href').split('#')[0]+location.hash;
    });
    document.addEventListener('click',function(e){if(!m.contains(e.target))m.open=false});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&m.open){m.open=false;b.focus()}});
    m.addEventListener('focusout',function(e){if(e.relatedTarget&&!m.contains(e.relatedTarget))m.open=false});
  });
})();

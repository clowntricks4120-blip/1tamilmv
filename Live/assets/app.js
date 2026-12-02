'use strict';
/* ═══════════════════════════════════════════════════
   1TamilMV Live — app.js
   Ads: bellnewyork.org (same keys as 1tamilmv)
   TMDB: trending + search + hero carousel
═══════════════════════════════════════════════════ */

/* ── AD UNITS ── */
var AD = {
  mobile:    {key:'bc7edf687d275b253a7333dee0bfb342',w:320,h:50},
  desktop:   {key:'3051c0543ae398e3c48f677e93512df6',w:728,h:90},
  rectangle: {key:'02cbf7b4d5bbefd12651b02b34743b11',w:300,h:250},
};
var NATIVE_KEY='b3ab22ebc0d9aee79ab8d96cdbc43c5a';
var _adQ=Promise.resolve();

function loadBanner(el,type){
  var u=AD[type]; if(!u||!el)return;
  _adQ=_adQ.catch(function(){}).then(function(){
    return new Promise(function(res){
      el.style.minHeight=u.h+'px';
      window.atOptions={key:u.key,format:'iframe',height:u.h,width:u.w,params:{}};
      var s=document.createElement('script');
      s.src='https://bellnewyork.org/22/'+u.key;
      s.async=false; s.referrerPolicy='strict-origin-when-cross-origin';
      var d=false,f=function(){if(!d){d=true;res();}};
      s.onload=f;s.onerror=f;setTimeout(f,12000);
      el.appendChild(s);
    });
  });
}
function loadNative(el){
  if(!el)return;
  var w=document.createElement('div');
  w.id='container-'+NATIVE_KEY; el.appendChild(w);
  var s=document.createElement('script');
  s.async=true;s.dataset.cfasync='false';
  s.src='https://bellnewyork.org/21/'+NATIVE_KEY;
  el.insertBefore(s,w);
}
function initAds(){
  var mob=window.innerWidth<768;
  loadBanner(document.getElementById('ad-top'),mob?'mobile':'desktop');
  loadNative(document.getElementById('ad-native'));
  loadBanner(document.getElementById('ad-modal'),'rectangle');
}

/* ── TMDB ── */
var KEY='85cda2b6642f1d761622af7fe7ac62e8';
var IMG='https://image.tmdb.org/t/p/';
function tf(path){
  var sep=path.includes('?')?'&':'?';
  return fetch('https://api.themoviedb.org/3'+path+sep+'api_key='+KEY+'&language=en-US').then(function(r){return r.json();});
}
function poster(p,s){return p?IMG+(s||'w300')+p:'https://placehold.co/300x450/13131c/444?text=No+Image';}
function yr(d){return d?d.slice(0,4):'';}
function rat(r){return r?'⭐ '+parseFloat(r).toFixed(1):'';}

/* ── STATE ── */
var SERVERS=[],QUICK=[];
var curMovie=null,curType='movie',activeTab='movie';
var searchTimer=null;

/* ── SPLASH ── */
(function(){
  var greetings={en:'Hello',ta:'வணக்கம்',hi:'नमस्ते',fr:'Bonjour',es:'Hola',de:'Hallo',ja:'こんにちは',zh:'你好',ar:'مرحباً',ko:'안녕하세요'};
  var lang=(navigator.language||'en').split('-')[0].toLowerCase();
  var word=greetings[lang]||'Hello';
  document.getElementById('splash-title').textContent=word;

  /* particle canvas */
  var c=document.getElementById('splash-canvas'),ctx=c.getContext('2d');
  c.width=innerWidth;c.height=innerHeight;
  var icons=['🎬','🍿','🎞️','⭐','🎭','🎥','🌟'];
  var pts=Array.from({length:12},function(){return{x:Math.random()*c.width,y:-40-Math.random()*c.height,vy:.4+Math.random()*.5,vx:(Math.random()-.5)*.3,r:Math.random()*6.28,rv:(Math.random()-.5)*.02,ic:icons[Math.floor(Math.random()*icons.length)],a:.15+Math.random()*.35};});
  var rafId;
  function draw(){
    ctx.clearRect(0,0,c.width,c.height);ctx.font='20px serif';
    pts.forEach(function(p){
      p.y+=p.vy;p.x+=p.vx;p.r+=p.rv;
      if(p.y>c.height+40){p.y=-40;p.x=Math.random()*c.width;}
      ctx.save();ctx.globalAlpha=p.a;ctx.translate(p.x,p.y);ctx.rotate(p.r);ctx.fillText(p.ic,-10,10);ctx.restore();
    });
    rafId=requestAnimationFrame(draw);
  }
  draw();

  /* animate in */
  setTimeout(function(){document.getElementById('splash-logo').classList.add('show');},100);
  setTimeout(function(){document.getElementById('splash-title').classList.add('show');},400);
  setTimeout(function(){document.getElementById('splash-line').classList.add('show');},700);
  setTimeout(function(){document.getElementById('splash-sub').classList.add('show');},900);
  document.getElementById('splash-progress').style.width='100%';

  /* dismiss */
  setTimeout(function(){
    cancelAnimationFrame(rafId);
    document.getElementById('splash').classList.add('done');
    setTimeout(function(){document.getElementById('splash').style.display='none';},700);
  },3200);
})();

/* ── LOAD CONFIG ── */
function loadConfig(){
  Promise.all([fetch('cfg.json'),fetch('srv.json')])
    .then(function(rs){return Promise.all(rs.map(function(r){return r.json();}));})
    .then(function(d){SERVERS=d[1].watch_servers||[];QUICK=d[1].quick_servers||[];buildQuickBar();})
    .catch(function(){})
    .finally(function(){loadHome();});
}

/* ── QUICK BAR ── */
function buildQuickBar(){
  var bar=document.getElementById('quick-bar');
  if(!QUICK.length)return;
  bar.innerHTML=QUICK.map(function(q){return '<div class="qsrv" data-sid="'+q.server_id+'">'+q.label+'</div>';}).join('');
  bar.querySelectorAll('.qsrv').forEach(function(el){
    el.addEventListener('click',function(){
      if(curMovie)switchServer(+el.dataset.sid);
      bar.querySelectorAll('.qsrv').forEach(function(e){e.classList.remove('active');});
      el.classList.add('active');
    });
  });
}

/* ── HERO CAROUSEL ── */
var heroItems=[],heroIdx=0,heroTimer=null;

function buildHero(items){
  heroItems=items.slice(0,8);
  var slides=document.getElementById('hero-slides');
  var dots=document.getElementById('hero-dots');
  slides.innerHTML=heroItems.map(function(m,i){
    var bg=m.backdrop_path?IMG+'w1280'+m.backdrop_path:'';
    return '<div class="hero-slide'+(i===0?' active':'')+'" style="background-image:url(\''+bg+'\')" data-idx="'+i+'"></div>';
  }).join('');
  dots.innerHTML=heroItems.map(function(m,i){return '<button class="hero-dot'+(i===0?' active':'')+'" onclick="gotoHero('+i+')"></button>';}).join('');
  showHero(0);
  startHeroTimer();
}

function showHero(idx){
  heroIdx=idx;
  var m=heroItems[idx]; if(!m)return;
  document.querySelectorAll('.hero-slide').forEach(function(s,i){s.classList.toggle('active',i===idx);});
  document.querySelectorAll('.hero-dot').forEach(function(d,i){d.classList.toggle('active',i===idx);});
  var type=m.media_type||activeTab;
  var title=m.title||m.name||'';
  document.getElementById('hero-title').textContent=title;
  document.getElementById('hero-overview').textContent=m.overview||'';
  document.getElementById('hero-badges').innerHTML=
    '<span class="hero-badge '+(type==='tv'?'tv':'')+'">'+( type==='tv'?'TV Show':'Movie')+'</span>'+
    (m.vote_average?'<span class="hero-badge rating">'+parseFloat(m.vote_average).toFixed(1)+' ★</span>':'')+
    (yr(m.release_date||m.first_air_date)?'<span class="hero-badge" style="background:rgba(255,255,255,.12);color:#ccc">'+yr(m.release_date||m.first_air_date)+'</span>':'');
  document.getElementById('hero-meta').innerHTML=
    (m.vote_count?'<span>'+m.vote_count.toLocaleString()+' votes</span>':'')+
    (m.original_language?'<span style="text-transform:uppercase">'+m.original_language+'</span>':'');
  document.getElementById('hero-play').dataset.id=m.id;
  document.getElementById('hero-play').dataset.type=type;
}

function heroPlay(){
  var btn=document.getElementById('hero-play');
  openPlayer(+btn.dataset.id,btn.dataset.type);
}

function heroSlide(dir){
  gotoHero((heroIdx+dir+heroItems.length)%heroItems.length);
  resetHeroTimer();
}
function gotoHero(i){showHero(i);resetHeroTimer();}
function startHeroTimer(){heroTimer=setInterval(function(){heroSlide(1);},6000);}
function resetHeroTimer(){clearInterval(heroTimer);startHeroTimer();}

/* ── RENDER ── */
function skelCards(n){
  return Array.from({length:n||10},function(){
    return '<div class="card"><div class="poster skel" style="aspect-ratio:2/3"></div><div class="info"><div class="skel" style="height:11px;margin-top:8px;border-radius:4px"></div></div></div>';
  }).join('');
}

function cardHtml(m,type){
  var title=m.title||m.name||'Unknown';
  return '<div class="card" data-id="'+m.id+'" data-type="'+type+'">'
    +'<div class="poster">'
    +'<img src="'+poster(m.poster_path)+'" alt="" loading="lazy" onerror="this.src=\'https://placehold.co/300x450/13131c/444?text=No+Image\'">'
    +'<span class="badge badge-type'+(type==='tv'?' tv':'')+'">'+( type==='tv'?'TV':'Movie')+'</span>'
    +'<span class="badge badge-hd">HD</span>'
    +'<div class="overlay"><div class="play-circle">▶</div></div>'
    +'</div>'
    +'<div class="info">'
    +'<div class="c-title">'+title+'</div>'
    +'<div class="c-meta">'+(rat(m.vote_average)?'<span class="rat">'+rat(m.vote_average)+'</span>':'')+yr(m.release_date||m.first_air_date)+'</div>'
    +'</div></div>';
}

function bindCards(box){
  box.querySelectorAll('.card').forEach(function(c){
    c.addEventListener('click',function(){openPlayer(+c.dataset.id,c.dataset.type);});
  });
}

function makeSection(id,title,emoji){
  return '<div class="section"><div class="sec-hdr"><div class="bar"></div><h2>'+emoji+' '+title+'</h2></div><div class="grid" id="'+id+'">'+skelCards(10)+'</div></div>';
}

function fillSection(id,items,type){
  var box=document.getElementById(id); if(!box)return;
  var html='';
  items.forEach(function(m,i){
    html+=cardHtml(m,type);
    if(i===9) html+='<div class="grid-ad-row"><div class="ad-inline-'+id+'"></div></div>';
  });
  box.innerHTML=html;
  bindCards(box);
  var inlineEl=box.querySelector('.ad-inline-'+id);
  if(inlineEl) loadBanner(inlineEl,'rectangle');
}

/* ── HOME ── */
function loadHome(){
  showSec('home');
  var sec=document.getElementById('sections');

  if(activeTab==='movie'){
    sec.innerHTML=
      makeSection('trending-movies','Trending Now','🔥')+
      makeSection('popular-movies','Popular Movies','🎬')+
      makeSection('top-movies','Top Rated','🏆')+
      makeSection('upcoming-movies','Coming Soon','🗓️');

    tf('/trending/movie/week').then(function(d){
      var items=(d.results||[]).slice(0,20);
      fillSection('trending-movies',items,'movie');
      if(items.length) buildHero(items.map(function(m){m.media_type='movie';return m;}));
    });
    tf('/movie/popular').then(function(d){fillSection('popular-movies',(d.results||[]).slice(0,20),'movie');});
    tf('/movie/top_rated').then(function(d){fillSection('top-movies',(d.results||[]).slice(0,20),'movie');});
    tf('/movie/upcoming').then(function(d){fillSection('upcoming-movies',(d.results||[]).slice(0,20),'movie');});
  } else {
    sec.innerHTML=
      makeSection('trending-tv','Trending Now','🔥')+
      makeSection('popular-tv','Popular Shows','📺')+
      makeSection('top-tv','Top Rated','🏆')+
      makeSection('airing-tv','Airing Today','🗓️');

    tf('/trending/tv/week').then(function(d){
      var items=(d.results||[]).slice(0,20);
      fillSection('trending-tv',items,'tv');
      if(items.length) buildHero(items.map(function(m){m.media_type='tv';return m;}));
    });
    tf('/tv/popular').then(function(d){fillSection('popular-tv',(d.results||[]).slice(0,20),'tv');});
    tf('/tv/top_rated').then(function(d){fillSection('top-tv',(d.results||[]).slice(0,20),'tv');});
    tf('/tv/airing_today').then(function(d){fillSection('airing-tv',(d.results||[]).slice(0,20),'tv');});
  }
}

/* ── TABS ── */
function setTab(tab,el){
  if(activeTab===tab)return;
  activeTab=tab;
  document.querySelectorAll('.tab').forEach(function(t){t.classList.remove('active');});
  el.classList.add('active');
  loadHome();
}

/* ── SEARCH ── */
function handleSearch(q){
  q=(q||'').trim();
  document.getElementById('s-clear').style.display=q?'block':'none';
  if(!q){showSec('home');return;}
  clearTimeout(searchTimer);
  searchTimer=setTimeout(function(){doSearch(q);},420);
}

function doSearch(q){
  showSec('search');
  document.getElementById('search-title').textContent='Results for "'+q+'"';
  var box=document.getElementById('search-results');
  box.innerHTML=skelCards(8);
  Promise.all([
    tf('/search/movie?query='+encodeURIComponent(q)),
    tf('/search/tv?query='+encodeURIComponent(q))
  ]).then(function(rs){
    var mv=(rs[0].results||[]).map(function(m){m._t='movie';return m;});
    var tv=(rs[1].results||[]).map(function(m){m._t='tv';return m;});
    var all=mv.concat(tv).sort(function(a,b){return(b.popularity||0)-(a.popularity||0);}).slice(0,24);
    if(!all.length){box.innerHTML='<div class="empty">🎬 No results for "'+q+'"</div>';return;}
    box.innerHTML=all.map(function(m){return cardHtml(m,m._t);}).join('');
    bindCards(box);
  });
}

function clearSearch(){
  document.getElementById('s-input').value='';
  document.getElementById('s-clear').style.display='none';
  showSec('home');
}

/* ── SECTION SWITCH ── */
function showSec(name){
  document.getElementById('home-sec').style.display=name==='home'?'block':'none';
  document.getElementById('search-sec').style.display=name==='search'?'block':'none';
}
function goHome(){
  document.getElementById('s-input').value='';
  document.getElementById('s-clear').style.display='none';
  showSec('home');
}

/* ── PLAYER ── */
function openPlayer(id,type){
  curType=type;
  var modal=document.getElementById('modal');
  modal.classList.add('open');
  document.body.style.overflow='hidden';

  /* reset */
  document.getElementById('m-title').textContent='Loading…';
  document.getElementById('m-chips').innerHTML='';
  document.getElementById('m-overview').textContent='';
  document.getElementById('m-poster').src='';
  document.getElementById('player-iframe').src='about:blank';
  document.getElementById('iframe-loader').style.display='flex';
  document.getElementById('srv-scroll').innerHTML='';

  tf('/'+type+'/'+id).then(function(d){
    curMovie=d;
    document.getElementById('m-title').textContent=d.title||d.name||'Unknown';
    document.getElementById('m-poster').src=poster(d.poster_path,'w185');
    document.getElementById('m-overview').textContent=d.overview||'';
    var chips=[];
    if(yr(d.release_date||d.first_air_date)) chips.push('<span class="chip">'+yr(d.release_date||d.first_air_date)+'</span>');
    if(d.vote_average) chips.push('<span class="chip gold">⭐ '+parseFloat(d.vote_average).toFixed(1)+'</span>');
    if(d.runtime) chips.push('<span class="chip">'+d.runtime+' min</span>');
    if(type==='tv'&&d.number_of_seasons) chips.push('<span class="chip">'+d.number_of_seasons+' Season'+(d.number_of_seasons>1?'s':'')+'</span>');
    document.getElementById('m-chips').innerHTML=chips.join('');
    buildSrvScroll(id,type);
    var pri=SERVERS.find(function(s){return s.is_primary;})||SERVERS[0];
    if(pri)loadServer(pri,id,type);
  }).catch(function(){
    curMovie={id:id};
    var pri=SERVERS.find(function(s){return s.is_primary;})||SERVERS[0];
    if(pri)loadServer(pri,id,type);
  });
}

function buildSrvScroll(id,type){
  var pri=SERVERS.filter(function(s){return s.is_primary;});
  var oth=SERVERS.filter(function(s){return !s.is_primary;}).slice(0,20);
  var list=pri.concat(oth);
  var wrap=document.getElementById('srv-scroll');
  wrap.innerHTML=list.map(function(s,i){
    var b=s.badge?'<span class="srv-badge">'+s.badge+'</span>':'';
    return '<button class="srv-btn'+(i===0?' active':'')+'" data-sid="'+s.id+'">'+s.name+b+'</button>';
  }).join('');
  wrap.querySelectorAll('.srv-btn').forEach(function(btn){
    btn.addEventListener('click',function(){
      wrap.querySelectorAll('.srv-btn').forEach(function(b){b.classList.remove('active');});
      btn.classList.add('active');
      switchServer(+btn.dataset.sid);
    });
  });
}

function switchServer(sid){
  var srv=SERVERS.find(function(s){return s.id===sid;});
  if(!srv||!curMovie)return;
  loadServer(srv,curMovie.id,curType);
}

function loadServer(srv,id,type){
  document.getElementById('iframe-loader').style.display='flex';
  var iframe=document.getElementById('player-iframe');
  var url=type==='movie'
    ?(srv.url_movie||'').replace(/\{id\}/g,id).replace(/\{tmdbId\}/g,id)
    :(srv.url_tv||'').replace(/\{id\}/g,id).replace(/\{tmdbId\}/g,id).replace(/\{s\}/g,1).replace(/\{e\}/g,1).replace(/\{season\}/g,1).replace(/\{episode\}/g,1);
  iframe.src='';
  setTimeout(function(){
    iframe.src=url;
    iframe.onload=function(){document.getElementById('iframe-loader').style.display='none';};
    setTimeout(function(){document.getElementById('iframe-loader').style.display='none';},5000);
  },80);
}

function closePlayer(){
  document.getElementById('modal').classList.remove('open');
  document.body.style.overflow='';
  document.getElementById('player-iframe').src='about:blank';
  curMovie=null;
}

/* ── TOAST ── */
var _tt;
function toast(msg){
  var el=document.getElementById('toast');
  el.textContent=msg;el.classList.add('show');
  clearTimeout(_tt);_tt=setTimeout(function(){el.classList.remove('show');},2600);
}

/* ── KEYBOARD ── */
document.addEventListener('keydown',function(e){if(e.key==='Escape')closePlayer();});

/* ── OVERVIEW EXPAND ── */
document.addEventListener('DOMContentLoaded',function(){
  document.getElementById('m-overview').addEventListener('click',function(){this.classList.toggle('exp');});
  initAds();
  loadConfig();
});

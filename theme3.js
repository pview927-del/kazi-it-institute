/* KAZI IT — Premium Liquid Glass interaction layer (design only, features unchanged, no emoji) */
(function(){
  "use strict";
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var CHEVRON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';

  function chrome(){
    if(!document.querySelector(".p3-orb")){
      ["o1","o2"].forEach(function(c){ var d=document.createElement("div"); d.className="p3-orb "+c; document.body.appendChild(d); });
    }
    if(!document.getElementById("p3-progress")){
      var p=document.createElement("div"); p.id="p3-progress"; document.body.appendChild(p);
    }
    if(!document.getElementById("p3-top")){
      var t=document.createElement("button"); t.id="p3-top"; t.type="button"; t.setAttribute("aria-label","উপরে যান"); t.innerHTML=CHEVRON;
      t.addEventListener("click",function(){ window.scrollTo({top:0,behavior:reduced?"auto":"smooth"}); });
      document.body.appendChild(t);
    }
  }
  function onScroll(){
    var h=document.documentElement, max=h.scrollHeight-h.clientHeight;
    var bar=document.getElementById("p3-progress"); if(bar) bar.style.width=(max>0?(h.scrollTop/max)*100:0)+"%";
    var top=document.getElementById("p3-top"); if(top) top.classList.toggle("show", h.scrollTop>560);
  }
  window.addEventListener("scroll", onScroll, {passive:true});

  /* gentle reveal */
  var targets=".hero-grid>div, .section-head, .card, .course-card, .illustration-box, .content, .branch-card, .notice-item, .form-card, .install-card, .site-banner, .check, .approach-link, .step-grid>div, .album-grid figure, .page-hero .wrap, .login-wrap, .cta-inner";
  var io=null;
  if("IntersectionObserver" in window && !reduced){
    io=new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add("in"); io.unobserve(e.target); } }); },{threshold:.1, rootMargin:"0px 0px -4% 0px"});
  }
  function arm(el){
    if(el.classList.contains("p3rv")||el.classList.contains("in")) return;
    el.classList.add("p3rv"); if(io) io.observe(el); else el.classList.add("in");
  }
  function scan(root){ (root||document).querySelectorAll(targets).forEach(function(el){
    var i=el.parentElement?Array.prototype.indexOf.call(el.parentElement.children, el):0;
    el.style.transitionDelay=Math.min(i*55,300)+"ms"; arm(el); }); }

  /* soft ripple on primary buttons */
  document.addEventListener("click",function(ev){
    var b=ev.target.closest?ev.target.closest(".btn"):null; if(!b||reduced) return;
    var r=b.getBoundingClientRect(); if(!r.width) return;
    var s=document.createElement("span"); s.className="p3-ripple";
    var z=Math.max(r.width,r.height); s.style.width=s.style.height=z+"px";
    s.style.left=(ev.clientX-r.left-z/2)+"px"; s.style.top=(ev.clientY-r.top-z/2)+"px";
    b.appendChild(s); setTimeout(function(){ s.remove(); },600);
  },true);

  /* course search (courses page) */
  function search(){
    var grid=document.getElementById("public-courses");
    if(!grid||document.getElementById("p3-course-search")) return;
    var input=document.createElement("input"); input.id="p3-course-search"; input.type="search";
    input.placeholder="কোর্স খুঁজুন — যেমন Excel, Design, Marketing"; input.setAttribute("aria-label","কোর্স খুঁজুন");
    grid.parentElement.insertBefore(input, grid);
    input.addEventListener("input",function(){
      var q=input.value.trim().toLowerCase();
      grid.querySelectorAll(".course-card").forEach(function(c){ c.classList.toggle("p3-hide", !!q && c.textContent.toLowerCase().indexOf(q)===-1); });
    });
  }

  /* live course-count chip in hero (real count from loaded cards) */
  function chip(){
    var grid=document.getElementById("homepage-courses"), hero=document.querySelector(".hero .actions");
    if(!grid||!hero) return;
    var n=grid.querySelectorAll(".course-card").length; if(!n) return;
    var el=document.getElementById("p3-course-chip");
    if(!el){ el=document.createElement("div"); el.id="p3-course-chip"; hero.parentElement.appendChild(el); }
    el.style.display="inline-flex";
    el.textContent="বর্তমানে "+n.toLocaleString("bn-BD")+"টি কোর্সে ভর্তি চলছে";
  }

  function init(){
    chrome(); onScroll(); scan(document); search(); chip();
    var mo=new MutationObserver(function(ms){ ms.forEach(function(m){ m.addedNodes.forEach(function(n){
      if(n.nodeType===1) scan(n.parentElement||document);
    }); }); chip(); });
    mo.observe(document.body,{childList:true,subtree:true});
    setTimeout(function(){ mo.disconnect(); },20000);
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init); else init();
})();

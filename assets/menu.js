/* Open each header dropdown right below its own link, kept inside the screen. */
(function(){
  function place(el){
    var m=el.querySelector('.areas-m'),a=el.querySelector(':scope>a');
    if(!m||!a||getComputedStyle(m).display==='none')return;
    var op=m.offsetParent||document.body,o=op.getBoundingClientRect(),r=a.getBoundingClientRect(),
        w=m.offsetWidth,vw=document.documentElement.clientWidth,
        x=Math.max(16,Math.min(r.left-32,vw-w-16));
    m.style.right='auto';m.style.left=(x-o.left)+'px';
  }
  document.querySelectorAll('.areas').forEach(function(el){
    el.addEventListener('mouseenter',function(){place(el)});
    el.addEventListener('focusin',function(){place(el)});
  });
})();

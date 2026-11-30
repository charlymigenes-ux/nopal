  // visor ampliado: en Capturas muestra la ficha completa; en la portada, solo la imagen
  var lightbox = document.getElementById('lightbox');
  var lbImg = document.getElementById('lightbox-img');
  var lbCap = document.getElementById('lightbox-cap');
  var lbItems = [], lbIndex = 0, lbOpener = null;

  function showSlide(i){
    lbIndex = (i + lbItems.length) % lbItems.length;
    var item = lbItems[lbIndex];
    lbImg.src = item.src; lbImg.alt = item.alt;
    lbCap.innerHTML = item.caption;
    lbCap.hidden = !item.caption;
  }
  function openLightbox(items, index, opener){
    lbItems = items; lbOpener = opener;
    showSlide(index);
    lightbox.classList.toggle('single', items.length < 2); // una sola imagen: sin flechas
    lightbox.classList.add('open');
    document.body.style.overflow = 'hidden';
    lightbox.querySelector('.close').focus();
  }
  function closeLightbox(){
    lightbox.classList.remove('open');
    document.body.style.overflow = '';
    if(lbOpener){ lbOpener.focus({preventScroll:true}); lbOpener = null; }
  }
  function bindGroup(selector, read){
    var els = Array.prototype.slice.call(document.querySelectorAll(selector));
    var items = els.map(read);
    els.forEach(function(el, i){
      el.addEventListener('click', function(){ openLightbox(items, i, el); });
      if(el.tagName !== 'BUTTON'){
        el.addEventListener('keydown', function(e){
          if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); openLightbox(items, i, el); }
        });
      }
    });
  }
  bindGroup('.gitem', function(el){
    return {src: el.getAttribute('data-full'), alt: el.querySelector('img').alt, caption: el.querySelector('.cap').innerHTML};
  });
  bindGroup('.hshot', function(el){
    var img = el.querySelector('img');
    return {src: img.getAttribute('src'), alt: img.alt, caption: ''};
  });
  // imagenes sueltas: la del panel (con titulo y texto de su tarjeta) y el diagrama (con el titulo de su seccion)
  Array.prototype.forEach.call(document.querySelectorAll('.zoomable'), function(el){
    el.addEventListener('click', function(){
      var card = el.closest('.fcard');
      var title = (card || el.closest('section')).querySelector(card ? 'h3' : 'h2');
      var img = el.querySelector('img');
      var caption = '<b>' + title.innerHTML + '</b>' + (card ? card.querySelector('p').innerHTML : '');
      openLightbox([{src: el.getAttribute('data-full'), alt: img ? img.alt : title.textContent, caption: caption}], 0, el);
    });
  });
  lightbox.querySelector('.close').addEventListener('click', closeLightbox);
  lightbox.querySelector('.lb-prev').addEventListener('click', function(){ showSlide(lbIndex - 1); });
  lightbox.querySelector('.lb-next').addEventListener('click', function(){ showSlide(lbIndex + 1); });
  lightbox.addEventListener('click', function(e){
    if(e.target === this) closeLightbox();
  });
  document.addEventListener('keydown', function(e){
    if(!lightbox.classList.contains('open')) return;
    if(e.key === 'Escape') closeLightbox();
    else if(e.key === 'ArrowLeft') showSlide(lbIndex - 1);
    else if(e.key === 'ArrowRight') showSlide(lbIndex + 1);
    else if(e.key === 'Tab'){ // el foco no sale del visor
      var f = Array.prototype.filter.call(lightbox.querySelectorAll('button'), function(b){ return b.offsetParent !== null; });
      var n = (f.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + f.length) % f.length;
      e.preventDefault(); f[n].focus();
    }
  });
  // deslizar con el dedo
  var touchX = null;
  lightbox.addEventListener('touchstart', function(e){ touchX = e.touches.length === 1 ? e.touches[0].clientX : null; }, {passive:true});
  lightbox.addEventListener('touchend', function(e){
    if(touchX === null) return;
    var dx = e.changedTouches[0].clientX - touchX; touchX = null;
    if(Math.abs(dx) > 50) showSlide(lbIndex + (dx < 0 ? 1 : -1));
  }, {passive:true});

  // mobile menu
  var burger = document.getElementById('menuToggle');
  var navlinks = document.getElementById('navlinks');
  burger.addEventListener('click', function(){
    var open = navlinks.classList.toggle('open');
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  document.querySelectorAll('.navlinks a').forEach(function(a){
    a.addEventListener('click', function(){
      navlinks.classList.remove('open');
      burger.setAttribute('aria-expanded', 'false');
    });
  });

  // copy install code
  function copyCode(btn){
    var box = btn.closest('.codebox').querySelector('pre');
    var text = box.innerText.trim();
    navigator.clipboard.writeText(text).then(function(){
      var old = btn.innerHTML;
      btn.innerHTML = document.documentElement.lang === 'en' ? 'Copied!' : '¡Copiado!';
      setTimeout(function(){ btn.innerHTML = old; }, 1500);
    });
  }

  // scroll reveal
  if('IntersectionObserver' in window){
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(entry){
        if(entry.isIntersecting){
          entry.target.classList.add('in-view');
          io.unobserve(entry.target);
        }
      });
    }, {threshold:0.12, rootMargin:'0px 0px -40px 0px'});
    document.querySelectorAll('.reveal').forEach(function(el){ io.observe(el); });
  } else {
    document.querySelectorAll('.reveal').forEach(function(el){ el.classList.add('in-view'); });
  }

  // scrollspy
  var navA = document.querySelectorAll('.navlinks a[href^="#"]');
  var sections = Array.prototype.slice.call(navA).map(function(a){
    return document.querySelector(a.getAttribute('href'));
  }).filter(Boolean);
  if('IntersectionObserver' in window && sections.length){
    var spy = new IntersectionObserver(function(entries){
      entries.forEach(function(entry){
        var id = '#' + entry.target.id;
        var link = document.querySelector('.navlinks a[href="'+id+'"]');
        if(!link) return;
        if(entry.isIntersecting){
          navA.forEach(function(a){ a.classList.remove('active'); });
          link.classList.add('active');
        }
      });
    }, {rootMargin:'-45% 0px -50% 0px'});
    sections.forEach(function(s){ spy.observe(s); });
  }

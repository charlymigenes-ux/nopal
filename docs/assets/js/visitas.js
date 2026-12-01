/* Cuenta las visitas de la pagina publica. Sin cookies: solo avisa que pagina se abrio.
   Para no contar tus propias visitas en un equipo, abre la pagina una vez con ?contar=no
   (se deshace con ?contar=si). */
(function () {
  'use strict';
  var DESTINO = 'https://klippers.tail3e0a7c.ts.net/visita';
  var CLAVE = 'nopal_no_contar';
  var etiqueta = document.currentScript;
  var pagina = etiqueta && etiqueta.getAttribute('data-pagina');

  try {
    var pedido = new URLSearchParams(location.search).get('contar');
    if (pedido === 'no') localStorage.setItem(CLAVE, '1');
    if (pedido === 'si') localStorage.removeItem(CLAVE);
    if (pedido === 'no' || localStorage.getItem(CLAVE)) return;
  } catch (e) { /* sin almacenamiento: se cuenta normal */ }

  // las copias locales y los navegadores automatizados no cuentan
  if (!pagina || location.hostname !== 'charlymigenes-ux.github.io' || navigator.webdriver) return;

  fetch(DESTINO, {
    method: 'POST', mode: 'cors', credentials: 'omit', keepalive: true,
    headers: { 'Content-Type': 'text/plain' }, body: pagina
  }).catch(function () { /* si el contador no responde, la pagina sigue igual */ });
})();

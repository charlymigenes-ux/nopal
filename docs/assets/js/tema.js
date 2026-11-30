/* Tema claro (por defecto) u oscuro. Se carga en el <head> para aplicarlo antes de pintar. */
(function () {
  "use strict";
  var KEY = "nopal_tema";
  var root = document.documentElement;
  var dark = false;
  try { dark = localStorage.getItem(KEY) === "oscuro"; } catch (e) { /* sin almacenamiento */ }

  function paint() {
    if (dark) root.setAttribute("data-theme", "dark");
    else root.removeAttribute("data-theme");
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#29211a" : "#fcf8f0");
    Array.prototype.forEach.call(document.querySelectorAll("[data-theme-toggle]"), function (b) {
      b.setAttribute("aria-pressed", String(dark));
    });
  }

  paint();
  document.addEventListener("DOMContentLoaded", function () {
    paint();
    Array.prototype.forEach.call(document.querySelectorAll("[data-theme-toggle]"), function (b) {
      b.addEventListener("click", function () {
        dark = !dark;
        try { localStorage.setItem(KEY, dark ? "oscuro" : "claro"); } catch (e) { /* se ignora */ }
        paint();
      });
    });
  });
})();

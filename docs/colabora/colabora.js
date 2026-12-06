(function () {
  "use strict";

  /* ==================================================
     IDIOMA
     Se decide con el atributo lang del <html>: /colabora/ (es) y
     /colabora/en/ (en) comparten este archivo.
     ================================================== */
  const LANG = (document.documentElement.lang || "es").toLowerCase().indexOf("en") === 0 ? "en" : "es";

  const T = {
    es: {
      one: "1 opción elegida", many: "{n} opciones elegidas",
      required: "Revisa los campos marcados con * antes de enviar.",
      badEmail: "Escribe un correo electrónico válido.",
      needOption: "Elige al menos una forma de colaborar.",
      needConsent: "Para enviar necesitamos que aceptes que te contactemos.",
      sending: "Enviando…",
      tooMany: "Se recibieron demasiados envíos seguidos. Espera unos minutos e inténtalo de nuevo.",
      failed: "No pudimos enviar tu colaboración. Lo que escribiste sigue aquí: inténtalo de nuevo en unos minutos o ",
      failedLink: "avísanos en GitHub (es un espacio público: no pongas ahí tus datos de contacto)",
      title: { inicio: "Colabora — NOPAL", fabricantes: "Fabricantes y marcas — NOPAL", personas: "Personas y talleres — NOPAL" }
    },
    en: {
      one: "1 option selected", many: "{n} options selected",
      required: "Check the fields marked with * before sending.",
      badEmail: "Enter a valid email address.",
      needOption: "Choose at least one way to collaborate.",
      needConsent: "To send this we need your permission to contact you.",
      sending: "Sending…",
      tooMany: "Too many submissions in a row. Wait a few minutes and try again.",
      failed: "We could not send your collaboration. What you typed is still here: try again in a few minutes or ",
      failedLink: "let us know on GitHub (it is public: do not post your contact details there)",
      title: { inicio: "Collaborate — NOPAL", fabricantes: "Manufacturers and brands — NOPAL", personas: "Makers and workshops — NOPAL" }
    }
  }[LANG];

  /* ==================================================
     DESTINO DE LOS ENVÍOS (doble escritura)
     1) Servidor del proyecto (Tailscale Funnel): copia local del Home Lab.
        Si no responde o falla, no se pierde nada: es informativo.
     2) Supabase, proyecto "NOPAL Colab": SIEMPRE se escribe aquí, porque es
        la fuente que consulta el panel interno (collab-admin.html). La clave
        publishable es segura en el cliente: RLS solo permite INSERT con
        consent = true.
     Ambos reciben el mismo JSON, con las columnas de public.collaborations.
     ================================================== */
  const PRIMARY_ENDPOINT = "https://klippers.tail3e0a7c.ts.net/registros";
  const BACKUP_ENDPOINT = "https://vphmstxbejjcnwltrffa.supabase.co/rest/v1/collaborations";
  const BACKUP_KEY = "sb_publishable_kDfqzwYTK5dCf5wmVI5oOw_2g6Ip5X2";
  const TIMEOUT_MS = 8000;
  const ISSUES_URL = "https://github.com/charlymigenes-ux/nopal/issues/new/choose";
  // La columna location_country es obligatoria y estos formularios no piden país.
  const NO_COUNTRY = "No indicado";

  async function post(url, headers, row) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      return await fetch(url, {
        method: "POST",
        headers: Object.assign({ "Content-Type": "application/json" }, headers),
        body: JSON.stringify(row),
        signal: ctrl.signal
      });
    } finally {
      clearTimeout(timer);
    }
  }

  function httpError(status) {
    const err = new Error("HTTP " + status);
    err.status = status;
    return err;
  }

  async function send(row) {
    // 1) Home Lab (funnel). Es opcional: si falla, aborta o no tiene CORS,
    //    seguimos igual porque Supabase guarda la copia buena. 409 = id ya
    //    guardado en un intento anterior, cuenta como OK.
    try {
      const res = await post(PRIMARY_ENDPOINT, {}, row);
      if (res && !res.ok && res.status !== 409) console.warn("[NOPAL Colabora] Home Lab respondió HTTP " + res.status);
    } catch (e) { /* sin conexión, timeout o CORS bloqueado: se ignora */ }

    // 2) Supabase: escritura obligatoria. Si esto falla, sí es un error real.
    const backup = await post(BACKUP_ENDPOINT, {
      "apikey": BACKUP_KEY,
      "Authorization": "Bearer " + BACKUP_KEY,
      "Prefer": "return=minimal"
    }, row);
    if (!backup.ok && backup.status !== 409) throw httpError(backup.status);
  }

  /* El id debe ser un UUID válido: la columna de Supabase es de tipo uuid. */
  function newId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, x => x.toString(16).padStart(2, "0")).join("");
    return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-");
  }

  function buildRow(kind, v, types) {
    const clean = k => (v[k] || "").trim() || null;
    const row = {
      contact_name: (v.name || "").trim(),
      contact_email: (v.email || "").trim(),
      location_country: NO_COUNTRY,
      consent: v.consent === true
    };
    if (kind === "maker") {
      return Object.assign(row, {
        collaboration_types: ["fabricante"],
        equipment_type: "fabricante",
        equipment_brand: clean("company"),
        equipment_model: clean("models"),
        technical_notes: clean("techData"),
        condition_description: clean("comments"),
        availability_options: v.lend ? ["prestar-maquina"] : []
      });
    }
    return Object.assign(row, {
      collaboration_types: types,
      equipment_model: clean("machine"),
      condition_description: clean("help"),
      technical_notes: clean("comments")
    });
  }

  /* ==================================================
     BORRADOR LOCAL (nunca guarda el consentimiento)
     ================================================== */
  const STORAGE_KEY = "nopal_colabora_v2";
  let draft = { types: [], maker: {}, people: {} };
  try {
    localStorage.removeItem("nopal_colabora_v1"); // borrador del formulario anterior
    draft = Object.assign(draft, JSON.parse(localStorage.getItem(STORAGE_KEY)) || {});
  } catch (e) { /* almacenamiento no disponible o dañado */ }
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(draft)); } catch (e) { /* se ignora */ }
  }

  /* ==================================================
     OPCIONES: la pantalla principal y el formulario comparten selección
     ================================================== */
  const boxes = Array.from(document.querySelectorAll("[data-collab]"));
  const counter = document.querySelector("[data-count]");

  function paintTypes() {
    boxes.forEach(b => { b.checked = draft.types.indexOf(b.value) !== -1; });
    const n = draft.types.length;
    counter.textContent = n === 0 ? counter.dataset.none : n === 1 ? T.one : T.many.replace("{n}", n);
  }

  boxes.forEach(box => box.addEventListener("change", () => {
    draft.types = draft.types.filter(v => v !== box.value);
    if (box.checked) draft.types.push(box.value);
    document.getElementById("pick").classList.remove("bad");
    paintTypes();
    save();
  }));

  /* ==================================================
     FORMULARIOS
     ================================================== */
  function values(form) {
    const out = {};
    form.querySelectorAll("[name]").forEach(el => {
      out[el.name] = el.type === "checkbox" ? el.checked : el.value;
    });
    return out;
  }

  function showError(form, message, withLink) {
    const box = form.querySelector(".form-error");
    box.textContent = message;
    if (withLink) {
      const a = document.createElement("a");
      a.href = ISSUES_URL;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = T.failedLink;
      box.appendChild(a);
      box.appendChild(document.createTextNode("."));
    }
    box.hidden = false;
  }

  function validate(form, kind) {
    let first = null, message = "";
    const fail = (el, msg) => { if (!first) { first = el; message = msg; } };

    if (kind === "people") {
      const pick = document.getElementById("pick");
      const bad = draft.types.length === 0;
      pick.classList.toggle("bad", bad);
      if (bad) fail(pick.querySelector("input"), T.needOption);
    }
    form.querySelectorAll("input[required]:not([type=checkbox]),textarea[required]").forEach(el => {
      const empty = !el.value.trim();
      const badMail = el.type === "email" && !empty && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim());
      el.setAttribute("aria-invalid", String(empty || badMail));
      if (empty) fail(el, T.required);
      else if (badMail) fail(el, T.badEmail);
    });
    const consent = form.querySelector("[name=consent]");
    consent.closest(".consent").classList.toggle("bad", !consent.checked);
    if (!consent.checked) fail(consent, T.needConsent);

    if (first) { showError(form, message, false); first.focus(); }
    return !first;
  }

  document.querySelectorAll("form[data-kind]").forEach(form => {
    const kind = form.dataset.kind;
    const done = form.parentElement.querySelector(".done");
    const button = form.querySelector("[type=submit]");
    const label = button.textContent;
    let pendingId = null; // se reutiliza al reintentar para no duplicar el registro

    Object.keys(draft[kind] || {}).forEach(name => {
      const el = form.elements[name];
      if (!el) return;
      if (el.type === "checkbox") el.checked = !!draft[kind][name];
      else el.value = draft[kind][name];
    });

    form.addEventListener("input", e => {
      const v = values(form);
      delete v.consent;
      delete v.nopal_hp;
      draft[kind] = v;
      save();
      e.target.removeAttribute("aria-invalid");
      if (e.target.name === "consent") e.target.closest(".consent").classList.remove("bad");
      form.querySelector(".form-error").hidden = true;
    });

    function finish() {
      form.reset();
      draft[kind] = {};
      if (kind === "people") { draft.types = []; paintTypes(); }
      save();
      pendingId = null;
      form.hidden = true;
      done.hidden = false;
      done.focus();
    }

    form.addEventListener("submit", async e => {
      e.preventDefault();
      if (button.disabled) return;
      form.querySelector(".form-error").hidden = true;
      if (!validate(form, kind)) return;

      const v = values(form);
      if (v.nopal_hp) { finish(); return; } // campo trampa para bots

      pendingId = pendingId || newId();
      const row = Object.assign({ id: pendingId }, buildRow(kind, v, draft.types.slice()));

      button.disabled = true;
      button.textContent = T.sending;
      try {
        await send(row);
        finish();
      } catch (err) {
        console.warn("[NOPAL Colabora] envío fallido:", err.message);
        if (err.status === 429) showError(form, T.tooMany, false);
        else showError(form, T.failed, true);
      } finally {
        button.disabled = false;
        button.textContent = label;
      }
    });

    done.querySelector("[data-again]").addEventListener("click", () => {
      done.hidden = true;
      form.hidden = false;
      form.querySelector("input").focus();
    });
  });

  /* ==================================================
     LAS 3 PANTALLAS (#inicio, #fabricantes, #personas)
     ================================================== */
  const screens = Array.from(document.querySelectorAll(".screen"));
  const langLink = document.querySelector("[data-lang-link]");
  const langBase = langLink.getAttribute("href");

  function route(moveFocus) {
    const wanted = location.hash.slice(1);
    // El enlace "saltar al contenido" no cambia de pantalla.
    if (wanted === "contenido") return;
    const name = Object.prototype.hasOwnProperty.call(T.title, wanted) ? wanted : "inicio";
    screens.forEach(s => { s.hidden = s.dataset.screen !== name; });
    document.title = T.title[name];
    langLink.setAttribute("href", langBase + (name === "inicio" ? "" : "#" + name));
    if (moveFocus) {
      window.scrollTo(0, 0);
      screens.find(s => !s.hidden).querySelector("h1").focus({ preventScroll: true });
    }
  }

  window.addEventListener("hashchange", () => route(true));
  paintTypes();
  route(false);
})();

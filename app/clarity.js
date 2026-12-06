/* Clarity: a clean, fast launcher for LG webOS TVs. / Lanzador limpio y rápido para TVs LG webOS.
   Ideas tomadas de Free My TV (MIT, github.com/danielthejoker18/FreeMyTvWebOS):
   permiso por SSAP para listar apps en webOS nuevos, reordenar con el control,
   fondo según la hora y avisos al abrir apps. Código escrito desde cero. */
(function () {
  "use strict";

  var CFG = window.CLARITY_CONFIG;
  var $ = function (id) { return document.getElementById(id); };
  var enTV = typeof window.PalmServiceBridge !== "undefined";
  var DEMO = /[?&]demo=1/.test(location.search);
  var COLS = 5;

  // ---------- Íconos de línea ----------
  var ICONOS = {
    tv: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>',
    hdmi: '<path d="M3 8h18v5l-3 3H6l-3-3z"/><path d="M8 11h8"/>',
    casa: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    ajustes: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
    consola: '<path d="M7 8h10a4 4 0 0 1 4 4v2.5a2.5 2.5 0 0 1-4.6 1.4L15 14H9l-1.4 1.9A2.5 2.5 0 0 1 3 14.5V12a4 4 0 0 1 4-4z"/><path d="M8 10.5v3M6.5 12h3"/><path d="M15.5 11.5h.01M17.5 12.5h.01"/>',
    caja: '<rect x="3" y="8" width="18" height="8" rx="2"/><path d="M7 19.5h10"/><path d="M16.5 12h.01"/>',
    editar: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
    app: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    ordenar: '<path d="M7 4v16M7 4L4 7M7 4l3 3M17 20V4M17 20l-3-3M17 20l3-3"/>',
    buscar: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
    listo: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    luna: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    nube: '<path d="M7 18h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.4 1.6A3.3 3.3 0 0 0 7 18z"/>',
    lluvia: '<path d="M7 15h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.4 1.6A3.3 3.3 0 0 0 7 15z"/><path d="M9 18l-1 3M13 18l-1 3M17 18l-1 3"/>',
    tormenta: '<path d="M7 15h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.4 1.6A3.3 3.3 0 0 0 7 15z"/><path d="M12 15l-2 4h4l-2 4"/>',
    nieve: '<path d="M7 15h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.4 1.6A3.3 3.3 0 0 0 7 15z"/><path d="M9 19h.01M13 19h.01M11 22h.01M15 22h.01"/>',
    niebla: '<path d="M4 9h16M3 13h18M5 17h14"/>'
  };
  var GLIFOS = { play: '<svg class="glifo" viewBox="0 0 28 20"><rect width="28" height="20" rx="5.5" fill="currentColor"/><path d="M11 5.5v9l8-4.5z" fill="#fff" stroke="none"/></svg>' };
  function svg(n) { return '<svg viewBox="0 0 24 24">' + (ICONOS[n] || ICONOS.app) + "</svg>"; }

  // ---------- Puente con webOS (sin librerías) ----------
  var vivas = [];
  function luna(uri, params, cb) {
    if (!enTV) return false;
    var b = new window.PalmServiceBridge();
    vivas.push(b);   // si no se guarda, el recolector de basura cancela la llamada
    b.onservicecallback = function (msg) {
      var i = vivas.indexOf(b); if (i >= 0) vivas.splice(i, 1);
      var r; try { r = JSON.parse(msg); } catch (e) { r = { returnValue: false }; }
      if (cb) cb(r);
    };
    b.call(uri, JSON.stringify(params || {}));
    return true;
  }

  // ---------- Diagnóstico (se abre desde la Mac con {"diag":true}) ----------
  var registro = [];
  function diag(t) {
    registro.push(new Date().toTimeString().slice(0, 8) + "  " + t);
    if (registro.length > 40) registro.shift();
    var c = $("diag"); if (c) c.textContent = registro.join("\n");
  }
  function paramsLanzamiento() {
    try { return JSON.parse((window.PalmSystem && window.PalmSystem.launchParams) || "{}") || {}; } catch (e) { return {}; }
  }
  function revisarDiag() {
    if (!(paramsLanzamiento().diag || /[?&]diag=1/.test(location.search))) return;
    if (!$("diag")) {
      var c = document.createElement("pre"); c.id = "diag";
      c.style.cssText = "position:fixed;right:1rem;bottom:1rem;width:62rem;max-height:60vh;overflow:hidden;background:rgba(0,0,0,.88);color:#9f9;font:1.05rem/1.35 monospace;padding:1rem;border-radius:.6rem;white-space:pre-wrap;word-break:break-all;z-index:9";
      document.body.appendChild(c);
    }
    $("diag").textContent = registro.join("\n");
  }

  // ---------- Aviso en pantalla ----------
  function avisar(t, ms) {
    var a = $("aviso");
    a.textContent = t; a.className = "ver";
    clearTimeout(avisar.t);
    avisar.t = setTimeout(function () { a.className = ""; }, ms || 3000);
  }

  // ---------- Guardado en la TV ----------
  var K_FAV = "clarity.favoritos.v2", K_APPS = "clarity.apps.v2", K_SSAP = "clarity.ssap.v1";
  function leer(k, def) {
    try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch (e) { return def; }
  }
  function escribir(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  // ---------- Preferencias (se guardan en la TV) ----------
  var K_PREF = "clarity.prefs.v1";
  var PREF = leer(K_PREF, {});
  if (!PREF.clima && CFG.clima) PREF.clima = CFG.clima;
  if (!PREF.clima && DEMO) PREF.clima = { lugar: "Ciudad de México", lat: 19.4326, lon: -99.1332 };
  var BASE = CFG.prefs || {};             // valores iniciales opcionales de config.js / config.local.js
  PREF.hora = PREF.hora || BASE.hora || "12";          // "12" | "24"
  PREF.unidad = PREF.unidad || BASE.unidad || "c";     // "c" | "f"
  PREF.idioma = PREF.idioma || BASE.idioma || "auto";  // "auto" | "es" | "en"
  PREF.estilo = PREF.estilo || BASE.estilo || "vidrio";  // "vidrio" | "clasico"
  PREF.estrenos = PREF.estrenos || BASE.estrenos || "si";      // pósters de novedades: "si" | "no"
  PREF.protector = PREF.protector || BASE.protector || "5";    // minutos sin usar el control; "0" = apagado
  var estiloURL = location.search.match(/[?&]estilo=(clasico|vidrio)/);
  if (estiloURL) PREF.estilo = estiloURL[1];
  var faseURL = DEMO && location.search.match(/[?&]fase=(dia|tarde|noche)/);   // capturas: fondo fijo
  function vidrio() { return PREF.estilo === "vidrio"; }
  var langURL = location.search.match(/[?&]lang=(es|en)/);   // para capturas: ?demo=1&lang=en
  if (langURL) PREF.idioma = langURL[1];
  function guardarPref() { escribir(K_PREF, PREF); }

  // ---------- Textos en español e inglés ----------
  var TXT = {
    es: {
      accesos: "Accesos", ok: "OK", atras: "Atrás", flechas: "Flechas", abrir: "abrir", salir: "salir",
      tomar: "tomar o soltar", moverL: "mover", terminar: "terminar", editar: "Editar",
      elegir: "Elegir accesos", elegirSub: "Marca con OK las apps que quieres ver. Aparecen en el orden en que las marques.",
      disponibles: "Disponibles", ordenar: "Ordenar", buscarApps: "Buscar apps", listo: "Listo", prefs: "Preferencias",
      barra: "Barra de sonido", conectado: "Conectado", sinConectar: "Sin conectar",
      nuevoAparato: "{0} conectado en {1}: ya está en tus accesos", nApps: "{0} apps encontradas",
      soloTV: "Esto solo funciona en la TV", buscando: "Buscando apps de la TV…",
      sinLista: "No se pudo leer la lista de apps de la TV",
      aceptaAviso: "Acepta el aviso de la TV para que Clarity pueda ver tus apps y aparatos",
      rechazado: "Permiso rechazado. Puedes volver a intentarlo en Editar → Buscar apps",
      vista: "Vista previa: en la TV se abriría {0}", abriendo: "Abriendo {0}…",
      sinResp: "Sin respuesta al abrir {0}. Inténtalo otra vez.", noInstalada: "{0} no está instalada en esta TV",
      noAbrir: "No se pudo abrir {0}", alMenosUno: "Elige al menos un acceso",
      primeroElige: "Primero elige algunos accesos", ordenGuardado: "Orden guardado",
      dias: ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"],
      meses: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
      buenasNoches: "Buenas noches", buenosDias: "Buenos días", buenasTardes: "Buenas tardes",
      am: "a. m.", pm: "p. m.", max: "Máx", min: "Mín",
      cDespejado: "Despejado", cParcial: "Parcialmente nublado", cNublado: "Nublado", cNiebla: "Niebla",
      cLlovizna: "Llovizna", cLluvia: "Lluvia", cNieve: "Nieve", cChubascos: "Chubascos", cNevadas: "Nevadas", cTormenta: "Tormenta",
      eligeCiudad: "Elegir ciudad para el clima",
      prefSub: "Se guardan en esta TV.", ciudad: "Ciudad del clima", ciudadPh: "Escribe tu ciudad y pulsa OK",
      buscarCiudad: "Buscar", buscandoCiudad: "Buscando…", sinResultados: "No encontré esa ciudad. Prueba con otro nombre.",
      sinRed: "Sin conexión a internet", climaDe: "Clima de {0}", sinCiudad: "Sin ciudad",
      estilo: "Estilo", vidrio: "Vidrio", clasico: "Clásico",
      proximas: "Próximas horas", ahora: "Ahora", lloviendo: "Lloviendo ahora",
      lluviaEn: "Lluvia en unos {0} min", lluviaPara: "Lloviendo · para en unos {0} min", sinLluvia: "Sin lluvia en las próximas 2 horas",
      estrenos: "Novedades en tus apps", estreno: "Estreno", nuevaTemp: "Nueva temporada", temporadaEp: "T{0} E{1}",
      protector: "Protector de pantalla", mostrar: "Mostrar", ocultar: "Ocultar", apagado: "Apagado", nMin: "{0} min",
      hora: "Formato de hora", h12: "12 horas", h24: "24 horas", temp: "Temperatura", idioma: "Idioma", auto: "Automático"
    },
    en: {
      accesos: "Your apps", ok: "OK", atras: "Back", flechas: "Arrows", abrir: "open", salir: "exit",
      tomar: "pick up or drop", moverL: "move", terminar: "finish", editar: "Edit",
      elegir: "Choose your apps", elegirSub: "Press OK on the apps you want. They appear in the order you pick them.",
      disponibles: "Available", ordenar: "Reorder", buscarApps: "Find apps", listo: "Done", prefs: "Preferences",
      barra: "Soundbar", conectado: "Connected", sinConectar: "Not connected",
      nuevoAparato: "{0} connected on {1}: added to your apps", nApps: "{0} apps found",
      soloTV: "This only works on the TV", buscando: "Looking for TV apps…",
      sinLista: "Couldn't read the TV's app list",
      aceptaAviso: "Accept the prompt on the TV so Clarity can see your apps and devices",
      rechazado: "Permission denied. You can try again in Edit → Find apps",
      vista: "Preview: on the TV this would open {0}", abriendo: "Opening {0}…",
      sinResp: "{0} didn't respond. Try again.", noInstalada: "{0} isn't installed on this TV",
      noAbrir: "Couldn't open {0}", alMenosUno: "Pick at least one app",
      primeroElige: "Pick some apps first", ordenGuardado: "Order saved",
      dias: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
      meses: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
      buenasNoches: "Good evening", buenosDias: "Good morning", buenasTardes: "Good afternoon",
      am: "AM", pm: "PM", max: "High", min: "Low",
      cDespejado: "Clear", cParcial: "Partly cloudy", cNublado: "Cloudy", cNiebla: "Fog",
      cLlovizna: "Drizzle", cLluvia: "Rain", cNieve: "Snow", cChubascos: "Showers", cNevadas: "Snow showers", cTormenta: "Thunderstorm",
      eligeCiudad: "Choose a city for the weather",
      prefSub: "Saved on this TV.", ciudad: "Weather city", ciudadPh: "Type your city and press OK",
      buscarCiudad: "Search", buscandoCiudad: "Searching…", sinResultados: "Couldn't find that city. Try another name.",
      sinRed: "No internet connection", climaDe: "Weather for {0}", sinCiudad: "No city",
      estilo: "Style", vidrio: "Glass", clasico: "Classic",
      proximas: "Next hours", ahora: "Now", lloviendo: "Raining now",
      lluviaEn: "Rain in about {0} min", lluviaPara: "Raining · stops in about {0} min", sinLluvia: "No rain in the next 2 hours",
      estrenos: "New on your apps", estreno: "New series", nuevaTemp: "New season", temporadaEp: "S{0} E{1}",
      protector: "Screensaver", mostrar: "Show", ocultar: "Hide", apagado: "Off", nMin: "{0} min",
      hora: "Time format", h12: "12-hour", h24: "24-hour", temp: "Temperature", idioma: "Language", auto: "Automatic"
    }
  };
  function idioma() {
    if (PREF.idioma === "es" || PREF.idioma === "en") return PREF.idioma;
    return /^es/i.test(navigator.language || "") ? "es" : "en";
  }
  function t(k) {
    var v = TXT[idioma()][k]; if (v == null) v = TXT.es[k];
    for (var i = 1; i < arguments.length; i++) v = v.replace("{" + (i - 1) + "}", arguments[i]);
    return v;
  }
  function nombreDe(it) {
    var n = it.nombre;
    if (n && typeof n === "object") return n[idioma()] || n.es || n.en || it.id;
    return n || it.id;
  }
  function pie(pares) {   // textos propios (no vienen de la TV): seguro como HTML
    return pares.map(function (p) { return "<span><b>" + t(p[0]) + "</b> " + t(p[1]) + "</span>"; }).join("");
  }
  function aplicarTextos() {
    document.documentElement.lang = idioma();
    $("titulo-accesos").textContent = t("accesos");
    $("pie-normal").innerHTML = pie([["ok", "abrir"], ["atras", "salir"]]);
    $("pie-orden").innerHTML = pie([["ok", "tomar"], ["flechas", "moverL"], ["atras", "terminar"]]);
    $("ed-titulo").textContent = t("elegir"); $("ed-sub").textContent = t("elegirSub");
    $("titulo-todas").textContent = t("disponibles");
    $("b-ordenar").innerHTML = svg("ordenar") + t("ordenar");
    $("b-buscar").innerHTML = svg("buscar") + t("buscarApps");
    $("b-prefs").innerHTML = svg("ajustes") + t("prefs");
    $("b-listo").innerHTML = svg("listo") + t("listo");
    $("clima-elegir").innerHTML = svg("sol") + t("eligeCiudad");
  }

  // ---------- Catálogo ----------
  var catalogo = {}, ordenCatalogo = [];
  function agregar(it) {
    var k = it.clave || it.id;
    var ya = catalogo[k];
    if (ya) {   // lo del catálogo base manda; de la TV solo se toma el ícono
      if (it.imgs && it.imgs.length && !ya.icono) ya.imgs = it.imgs;   // HDMI, TV, etc. conservan su ícono de línea
      if (!ya.nombre && it.nombre) ya.nombre = it.nombre;
      return;
    }
    it.clave = k; catalogo[k] = it; ordenCatalogo.push(k);
  }
  CFG.catalogo.forEach(function (c) {
    var o = {}; for (var p in c) o[p] = c[p]; o.base = true; agregar(o);
  });
  leer(K_APPS, []).forEach(agregar);   // apps encontradas la última vez: ícono al instante
  var instaladas = {};   // las que de verdad están en la TV (los pósters solo muestran esas)
  leer(K_APPS, []).forEach(function (a) { instaladas[a.id] = true; });

  // ---------- Entradas HDMI: el nombre del aparato conectado ----------
  var K_HDMI = "clarity.hdmi.v1";
  function aparatoConocido(n) {
    var l = CFG.aparatos || [];
    for (var i = 0; i < l.length; i++) {
      try { if (new RegExp(l[i].patron, "i").test(n)) return l[i]; } catch (e) {}
    }
    return null;
  }
  // De la lista de la TV (ssap://tv/getExternalInputList) saca cómo mostrar cada HDMI.
  function resumirEntradas(devs) {
    var r = {};
    devs.forEach(function (e) {
      if (!/^com\.webos\.app\.hdmi\d$/.test(e.appId || "")) return;
      var puerto = "HDMI " + e.port, fuente = "", audio = false;
      (e.subList || []).forEach(function (s) {
        if (s.id !== "SIMPLINK" || !s.osdName) return;
        if (s.cecpDevType === 5) audio = true;          // barra de sonido / receptor
        else if (!fuente) fuente = s.osdName;
      });
      var x = { puerto: puerto, fuente: fuente };
      if (fuente || e.modified) {
        var c = aparatoConocido(fuente || e.label);
        x.nombre = e.modified ? e.label : (c ? c.nombre : fuente);
        x.color = c ? c.color : null;
        x.icono = c ? c.icono : "caja";
        x.detalle = puerto;
      } else {
        x.nombre = puerto;
        x.detalle = audio ? "@barra" : (e.connected ? "@conectado" : "@sinConectar");
      }
      r[e.appId] = x;
    });
    return r;
  }
  function aplicarEntradas(info) {
    Object.keys(info).forEach(function (id) {
      var it = catalogo[id], x = info[id];
      if (!it) return;
      it.nombre = x.nombre; it.detalle = x.detalle;
      it.icono = x.icono || "hdmi"; it.color = x.color || null;
    });
    // los HDMI que esta TV no tiene, fuera del editor
    ordenCatalogo = ordenCatalogo.filter(function (k) {
      if (/^com\.webos\.app\.hdmi\d$/.test(k) && !info[k]) { delete catalogo[k]; return false; }
      return true;
    });
  }
  var entradasPrevias = leer(K_HDMI, null);
  if (entradasPrevias) aplicarEntradas(entradasPrevias);

  function recibirEntradas(devs) {
    var info = resumirEntradas(devs), antes = entradasPrevias || {}, nuevo = null;
    if (!Object.keys(info).length) return;
    Object.keys(info).forEach(function (id) {
      // un aparato nuevo en un puerto: se agrega solo a los accesos
      if (entradasPrevias && info[id].fuente && (!antes[id] || antes[id].fuente !== info[id].fuente)) {
        if (favoritos.indexOf(id) < 0) {
          var i = favoritos.indexOf("com.webos.app.hdmi1");
          favoritos.splice(i >= 0 ? i + 1 : favoritos.length, 0, id);
          escribir(K_FAV, favoritos);
        }
        nuevo = info[id];
      }
    });
    var cambio = JSON.stringify(info) !== JSON.stringify(antes);
    entradasPrevias = info; escribir(K_HDMI, info);
    if (cambio) { aplicarEntradas(info); repintar(); }
    if (nuevo) avisar(t("nuevoAparato", nuevo.nombre, nuevo.puerto), 6000);
  }

  var favoritos = leer(K_FAV, null) || CFG.favoritos.slice();

  // Posibles rutas del ícono, de mejor a peor. En webOS 25 las de red
  // (https://IP:3001/...) usan un certificado propio que el navegador rechaza,
  // así que primero se prueban los archivos locales de la TV.
  function iconosDe(lp) {
    var red = [], locales = [];
    function poner(l, u) { if (u && red.indexOf(u) < 0 && locales.indexOf(u) < 0) l.push(u); }
    ["largeIcon", "icon", "extraLargeIcon", "mediumLargeIcon"].forEach(function (campo) {
      var ic = lp[campo] || "";
      if (!ic) return;
      // la TV sirve los íconos por su canal local en http://127.0.0.1:3000 (lo que sí carga)
      var m = ic.match(/^https?:\/\/[^\/]+:300[01](\/resources\/.*)$/);
      if (m) { poner(red, "http://127.0.0.1:3000" + m[1]); return; }
      var lista = locales, poner1 = function (u) { poner(lista, u); };
      if (/^(https?:|file:|data:image\/)/i.test(ic)) { poner1(ic); return; }
      if (ic.charAt(0) === "/") { poner1("file://" + ic); return; }
      if (lp.folderPath) poner1("file://" + lp.folderPath.replace(/\/$/, "") + "/" + ic);
    });
    return red.concat(locales);
  }

  function recibirApps(lps) {
    var guardar = [];
    lps.forEach(function (lp) { if (lp.id === "netflix") diag("netflix rutas: " + iconosDe(lp).join("  |  ")); });
    lps.forEach(function (lp) {
      var id = lp.appId || lp.id;
      if (!id || id === "com.guidatronics.clarity") return;   // Clarity no se lista a sí misma
      if (lp.systemApp && !catalogo[id]) return;  // apps internas de LG que no sirven como acceso
      var it = { id: id, nombre: lp.title || id, imgs: iconosDe(lp) };
      guardar.push(it);
      agregar({ id: it.id, nombre: it.nombre, imgs: it.imgs });
    });
    escribir(K_APPS, guardar);
    instaladas = {};
    guardar.forEach(function (a) { instaladas[a.id] = true; });
    repintar();
    pintarEstrenos();
    return guardar.length;
  }

  // ---------- Descubrir apps instaladas ----------
  var DEMO_APPS = [
    { id: "spotify-beehive", title: "Spotify" }, { id: "com.apple.appletv", title: "Apple TV" },
    { id: "com.crunchyroll.webapp", title: "Crunchyroll" }, { id: "cdp-30", title: "Plex" },
    { id: "com.webos.app.lgchannels", title: "LG Channels" }, { id: "com.hbo.hbomax", title: "Max" }
  ];
  var DEMO_ENTRADAS = [
    { appId: "com.webos.app.hdmi1", port: 1, label: "Amazon Fire T", connected: true,
      subList: [{ id: "SIMPLINK", osdName: "Amazon Fire T", cecpDevType: 4 }] },
    { appId: "com.webos.app.hdmi2", port: 2, label: "Sound Bar", connected: true,
      subList: [{ id: "SIMPLINK", osdName: "Sound Bar", cecpDevType: 5 }] },
    { appId: "com.webos.app.hdmi3", port: 3, label: "PS5", connected: true,
      subList: [{ id: "SIMPLINK", osdName: "PS5", cecpDevType: 4 }] }
  ];
  // Vuelve a mirar los HDMI (al volver a Clarity y cada minuto): así aparece lo que conectes.
  var ultimaRevision = 0, sinPermiso = false;
  function revisarEntradas() {
    if (!enTV || sinPermiso || document.hidden || Date.now() - ultimaRevision < 5000) return;
    ultimaRevision = Date.now();
    viaSSAP(0, false, true);
  }
  setInterval(revisarEntradas, 60e3);

  function descubrir(manual) {
    if (DEMO) { var n = recibirApps(DEMO_APPS); recibirEntradas(DEMO_ENTRADAS); if (manual) avisar(t("nApps", n)); return; }
    if (!enTV) { if (manual) avisar(t("soloTV")); return; }
    if (manual) avisar(t("buscando"), 4000);
    ultimaRevision = Date.now(); sinPermiso = false;
    luna("luna://com.webos.applicationManager/listLaunchPoints", {}, function (r) {
      diag("luna listLaunchPoints: " + (r.launchPoints ? r.launchPoints.length + " apps" : "fallo " + (r.errorText || r.errorCode || "")));
      if (r.returnValue !== false && r.launchPoints) {
        var n = recibirApps(r.launchPoints);
        if (manual) avisar(t("nApps", n));
        viaSSAP(0, false, true);
      } else {
        viaSSAP(0, manual);   // webOS nuevos niegan la lista a apps del modo desarrollador
      }
    });
  }

  // El canal de control remoto de la propia TV sí da la lista, tras aceptar
  // una sola vez un aviso en pantalla. La llave se guarda para no volver a preguntar.
  var REINTENTOS = [2000, 5000, 15000];
  function viaSSAP(intento, manual, soloEntradas) {
    var ws, timer, cerrado = false, pregunto = false, faltan = soloEntradas ? 1 : 2;
    function listo() { if (--faltan <= 0) fin(false); }
    function fin(reintentar) {
      if (cerrado) return; cerrado = true;
      clearTimeout(timer); try { ws.close(); } catch (e) {}
      if (reintentar && intento < REINTENTOS.length) {
        setTimeout(function () { viaSSAP(intento + 1, manual, soloEntradas); }, REINTENTOS[intento]);
      } else if (reintentar && manual && !soloEntradas) {
        avisar(t("sinLista"));
      }
    }
    function esperar() { clearTimeout(timer); timer = setTimeout(function () { fin(true); }, 8000); }
    diag("ssap intento " + intento);
    try { ws = new WebSocket("ws://127.0.0.1:3000"); } catch (e) { diag("ssap no abre: " + e); fin(true); return; }
    esperar();
    ws.onopen = function () {
      var p = { pairingType: "PROMPT",
                manifest: { manifestVersion: 1, appVersion: "1.0", permissions: ["READ_INSTALLED_APPS", "READ_INPUT_DEVICE_LIST"] } };
      var llave = leer(K_SSAP, null);
      if (llave) p["client-key"] = llave;
      ws.send(JSON.stringify({ id: "registro", type: "register", payload: p }));
    };
    ws.onclose = function () { fin(!pregunto); };
    ws.onmessage = function (ev) {
      var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      diag("ssap ← " + m.id + " " + m.type + (m.error ? " " + m.error : ""));
      if (m.id === "registro") {
        if (m.type === "response" && m.payload && m.payload.pairingType === "PROMPT") {
          pregunto = true; clearTimeout(timer);
          avisar(t("aceptaAviso"), 15000);
        } else if (m.type === "registered") {
          escribir(K_SSAP, m.payload["client-key"]);
          if (!soloEntradas)
            ws.send(JSON.stringify({ id: "apps", type: "request",
                                     uri: "ssap://com.webos.applicationManager/listLaunchPoints" }));
          ws.send(JSON.stringify({ id: "entradas", type: "request", uri: "ssap://tv/getExternalInputList" }));
          esperar();
        } else if (m.type === "error") {
          if (pregunto) sinPermiso = true;   // no volver a preguntar cada minuto
          if (manual || pregunto) avisar(t("rechazado"));
          fin(false);
        }
      } else if (m.id === "apps") {
        if (m.payload && m.payload.launchPoints) {
          var n = recibirApps(m.payload.launchPoints);
          if (manual || pregunto) avisar(t("nApps", n));
        }
        listo();
      } else if (m.id === "entradas") {
        if (m.payload && m.payload.devices) recibirEntradas(m.payload.devices);
        listo();
      }
    };
  }

  // ---------- Abrir apps ----------
  var abriendo = null;
  function abrir(it) {
    if (abriendo) return;   // evita abrir dos veces por pulsar repetido
    var nom = nombreDe(it);
    if (!enTV) { avisar(t("vista", nom)); return; }
    var p = it.url ? { id: "com.webos.app.browser", params: { target: it.url } } : { id: it.id };
    var yo = abriendo = {};
    avisar(t("abriendo", nom), 8000);
    var espera = setTimeout(function () {
      if (abriendo !== yo) return;
      abriendo = null; avisar(t("sinResp", nom));
    }, 8000);
    luna("luna://com.webos.applicationManager/launch", p, function (r) {
      if (abriendo !== yo) return;
      clearTimeout(espera); abriendo = null;
      if (r.returnValue === false) {
        var txt = r.errorText || "";
        avisar(/not installed|not found|does not exist|unknown app/i.test(txt)
          ? t("noInstalada", nom)
          : t("noAbrir", nom));
      } else {
        avisar(t("abriendo", nom), 1500);
      }
    });
  }

  // ---------- Cuadros ----------
  function crearTile(it) {
    var d = document.createElement("div");
    d.className = "tile f";
    var mc = vidrio() && CFG.marcas && CFG.marcas[it.id];
    d._color = mc ? mc.fondo : it.color;           // tiñe el fondo cuando el cuadro tiene el foco
    if (mc) {
      d.className += " marca-app";
      d.style.background = mc.fondo; d.style.color = mc.color;
      var mt = document.createElement("span");
      mt.className = "marca-texto"; mt.textContent = mc.texto;
      if (mc.peso) mt.style.fontWeight = mc.peso;
      if (mc.espacio) mt.style.letterSpacing = mc.espacio;
      if (mc.glifo && GLIFOS[mc.glifo]) {
        var g = document.createElement("span"); g.innerHTML = GLIFOS[mc.glifo];
        if (mc.glifoColor) g.firstChild.style.color = mc.glifoColor;
        mt.insertBefore(g.firstChild, mt.firstChild);
      }
      d.appendChild(mt);
      return d;
    }
    function iconoLinea() {
      var s = document.createElement("span"); s.innerHTML = svg(it.icono || "app");
      d.insertBefore(s.firstChild, d.firstChild);
    }
    if (it.imgs && it.imgs.length) {
      var im = document.createElement("img"), n = 0;
      im.alt = "";
      var limite;
      function probar() {   // cada ruta tiene 3 s; si se cuelga se pasa a la siguiente
        clearTimeout(limite);
        limite = setTimeout(function () { if (!im.complete || !im.naturalWidth) im.onerror(); }, 3000);
        im.src = it.imgs[n];
      }
      im.onload = function () { clearTimeout(limite); if (it.id === "netflix") diag("netflix OK: " + im.src); };
      im.onerror = function () {   // probar la siguiente ruta; si ninguna sirve, texto o ícono de línea
        clearTimeout(limite);
        if (it.id === "netflix") diag("netflix falla: " + im.src);
        n++;
        if (n < it.imgs.length) { probar(); return; }
        if (im.parentNode) im.parentNode.removeChild(im);
        if (it.color) d.className += " de-color"; else iconoLinea();
      };
      probar();
      d.appendChild(im);
      if (it.color) d.style.background = it.color;
    } else if (it.icono) {
      iconoLinea();
      if (it.color) d.style.background = it.color;
    } else if (it.color) {
      d.className += " de-color"; d.style.background = it.color;
    } else {
      iconoLinea();
    }
    var n = document.createElement("span");
    n.className = "nombre"; n.textContent = nombreDe(it);   // texto de la TV: nunca como HTML
    d.appendChild(n);
    if (it.detalle) {
      var dt = document.createElement("span");
      dt.className = "detalle";
      dt.textContent = it.detalle.charAt(0) === "@" ? t(it.detalle.slice(1)) : it.detalle;
      d.appendChild(dt);
    }
    if (d.style.background) d.className += " con-color";
    return d;
  }

  var modo = "normal";   // normal | editar | ordenar
  var moviendo = null;   // clave del cuadro que se está moviendo
  var listaEditor = [];

  function pintarPrincipal(enfocarClave) {
    var cont = $("accesos");
    cont.innerHTML = "";
    var foco = null;
    favoritos.forEach(function (k) {
      var it = catalogo[k];
      if (!it) return;   // app desinstalada o aún no encontrada
      var d = crearTile(it);
      d.dataset.clave = k;
      if (k === moviendo) d.className += " moviendo";
      d._ok = function () {
        if (modo === "ordenar") { moviendo = moviendo === k ? null : k; pintarPrincipal(k); }
        else abrir(it);
      };
      cont.appendChild(d);
      if (k === enfocarClave) foco = d;
    });
    var ed = document.createElement("div");
    ed.className = "tile chico f"; ed.id = "t-editar";
    ed._color = null;
    ed.innerHTML = svg("editar") + "<span>" + t("editar") + "</span>";
    ed._ok = function () { entrarEditor(); };
    cont.appendChild(ed);
    enfocar(foco || (enfocarClave === "editar" ? ed : cont.querySelector(".f")));
  }

  function pintarEditor(enfocarClave) {
    var cont = $("todas"), pos = {}, foco = null;
    favoritos.forEach(function (k, i) { pos[k] = i + 1; });
    cont.innerHTML = "";
    listaEditor.forEach(function (k) {
      var it = catalogo[k];
      if (!it) return;
      var d = crearTile(it);
      if (pos[k]) d.className += " elegido";
      var m = document.createElement("span"); m.className = "marca"; d.appendChild(m);
      if (pos[k]) { var o = document.createElement("span"); o.className = "orden"; o.textContent = pos[k]; d.appendChild(o); }
      d._ok = function () {
        var i = favoritos.indexOf(k);
        if (i >= 0) favoritos.splice(i, 1); else favoritos.push(k);
        escribir(K_FAV, favoritos);
        pintarEditor(k);
      };
      d.dataset.clave = k;
      cont.appendChild(d);
      if (k === enfocarClave) foco = d;
    });
    if (foco) enfocar(foco);
  }

  function repintar() {
    if (modo === "editar") {
      ordenCatalogo.forEach(function (k) { if (listaEditor.indexOf(k) < 0) listaEditor.push(k); });
      pintarEditor(actual && actual.dataset.clave);
    } else {
      pintarPrincipal(actual && actual.dataset.clave);
    }
  }

  function entrarEditor() {
    modo = "editar"; document.body.className = document.body.className.replace(/\s*(editando|ordenando)/g, "") + " editando";
    // Primero lo elegido (en su orden) y luego todo lo demás. El orden no cambia mientras editas.
    listaEditor = favoritos.filter(function (k) { return catalogo[k]; });
    ordenCatalogo.forEach(function (k) { if (listaEditor.indexOf(k) < 0) listaEditor.push(k); });
    pintarEditor();
    enfocar($("todas").querySelector(".f"));
  }
  function salirEditor() {
    if (!favoritos.length) { avisar(t("alMenosUno")); return; }
    escribir(K_FAV, favoritos);
    modo = "normal"; quitarClase("editando");
    pintarPrincipal("editar");
  }
  function entrarOrdenar() {
    if (!favoritos.length) { avisar(t("primeroElige")); return; }
    escribir(K_FAV, favoritos);
    modo = "ordenar"; moviendo = null;
    quitarClase("editando"); document.body.className += " ordenando";
    pintarPrincipal();
  }
  function salirOrdenar() {
    moviendo = null; modo = "normal"; quitarClase("ordenando");
    escribir(K_FAV, favoritos);
    avisar(t("ordenGuardado"), 1500);
    pintarPrincipal();
  }
  function quitarClase(c) { document.body.className = document.body.className.replace(new RegExp("\\s*" + c, "g"), ""); }

  // Mover el cuadro tomado dentro de la lista
  function moverTomado(delta) {
    var visibles = favoritos.filter(function (k) { return catalogo[k]; });
    var i = visibles.indexOf(moviendo), j = Math.max(0, Math.min(visibles.length - 1, i + delta));
    if (i < 0 || i === j) return;
    visibles.splice(i, 1); visibles.splice(j, 0, moviendo);
    // conservar al final las claves ocultas (apps aún no encontradas)
    favoritos = visibles.concat(favoritos.filter(function (k) { return !catalogo[k]; }));
    pintarPrincipal(moviendo);
  }

  // ---------- Botones del editor ----------
  $("b-ordenar")._ok = entrarOrdenar;
  $("b-buscar")._ok = function () { descubrir(true); };
  $("b-listo")._ok = salirEditor;
  $("b-prefs")._ok = function () { entrarPrefs(); };
  $("clima-elegir")._ok = function () { entrarPrefs(true); };

  // ---------- Navegación espacial con el control ----------
  var actual = null;
  function enfocar(e) {
    if (!e) return;
    if (actual && actual !== e) actual.classList.remove("foco");
    actual = e; e.classList.add("foco");
    if (vidrio()) brillo(e._color);
    var g = e.parentNode;   // mantener visible dentro de la lista del editor
    if (g && ((g.id === "accesos" && vidrio()) || g.id === "estrenos-lista")) {   // filas de una sola línea
      var izq = e.offsetLeft - g.scrollLeft, margen = 40;
      if (izq + e.offsetWidth > g.clientWidth - margen) g.scrollLeft += izq + e.offsetWidth - g.clientWidth + margen;
      if (izq < margen) g.scrollLeft = Math.max(0, g.scrollLeft + izq - margen);
    }
    var pl = $("prefs-lista");
    if (modo === "prefs" && pl && pl.contains(e)) {   // Preferencias: la lista se desplaza con el foco
      var r = e.getBoundingClientRect(), c = pl.getBoundingClientRect();
      if (r.bottom > c.bottom - 10) pl.scrollTop += r.bottom - c.bottom + 30;
      if (r.top < c.top + 10) pl.scrollTop = Math.max(0, pl.scrollTop - (c.top - r.top) - 30);
    }
    if (g && g.id === "todas") {
      if (e.offsetTop + e.offsetHeight > g.scrollTop + g.clientHeight) g.scrollTop = e.offsetTop + e.offsetHeight - g.clientHeight + 20;
      if (e.offsetTop < g.scrollTop) g.scrollTop = e.offsetTop - 20;
    }
  }
  function visibles() {
    return Array.prototype.filter.call(document.querySelectorAll(".f"), function (e) {
      return e.offsetParent !== null && getComputedStyle(e).visibility !== "hidden";
    });
  }
  function mover(dx, dy) {
    var todos = visibles();
    if (!actual || todos.indexOf(actual) < 0) { enfocar(todos[0]); return; }
    var a = actual.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    var mejor = null, puntos = Infinity;
    todos.forEach(function (c) {
      if (c === actual) return;
      var r = c.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var prim = dx ? (cx - ax) * dx : (cy - ay) * dy;     // avance en la dirección pedida
      var orto = dx ? Math.abs(cy - ay) : Math.abs(cx - ax);
      if (prim <= 4) return;
      var p = prim + orto * (dx ? 3 : 1.5);
      if (p < puntos) { puntos = p; mejor = c; }
    });
    if (mejor) enfocar(mejor);
  }

  function ok() { if (actual && actual._ok) actual._ok(); }
  function atras() {
    if (modo === "ordenar") { if (moviendo) { moviendo = null; pintarPrincipal(actual && actual.dataset.clave); } else salirOrdenar(); return; }
    if (modo === "editar") { salirEditor(); return; }
    if (modo === "prefs") { salirPrefs(); return; }
    if (enTV) window.close();
  }

  document.addEventListener("keydown", function (e) {
    if (protegiendo) { quitarProtector(); e.preventDefault(); return; }   // la tecla solo despierta
    uso();
    var k = e.keyCode, campo = document.activeElement && document.activeElement.tagName === "INPUT" ? document.activeElement : null;
    if (campo) {   // escribiendo la ciudad: el teclado de la TV manda las letras
      if (k === 13) { buscarCiudad(campo.value); e.preventDefault(); return; }
      if (k === 38 || k === 40 || k === 461 || k === 27) { campo.blur(); if (k === 461 || k === 27) { e.preventDefault(); return; } }
      else return;
    }
    if (modo === "ordenar" && moviendo && k >= 37 && k <= 40) {
      moverTomado(k === 37 ? -1 : k === 39 ? 1 : k === 38 ? -COLS : COLS);
      e.preventDefault(); return;
    }
    switch (k) {
      case 37: mover(-1, 0); break;
      case 39: mover(1, 0); break;
      case 38: mover(0, -1); break;
      case 40: mover(0, 1); break;
      case 13: ok(); break;
      case 461: case 27: case 8: atras(); break;   // 461 = Atrás del control LG
      default: return;
    }
    e.preventDefault();
  });
  // Puntero del control Magic: pasar por encima enfoca, clic activa.
  function cercano(t) { while (t && t !== document && !(t.classList && t.classList.contains("f"))) t = t.parentNode; return t && t.classList ? t : null; }
  var px = -1, py = -1;
  document.addEventListener("mousemove", function (e) {
    var movio = Math.abs(e.clientX - px) + Math.abs(e.clientY - py) > 12;   // ignora movimientos falsos
    px = e.clientX; py = e.clientY;
    if (!movio) return;
    if (protegiendo) { quitarProtector(); return; }
    uso();
    var t = cercano(e.target); if (t && t !== actual) enfocar(t);
  });
  document.addEventListener("click", function (e) {
    if (protegiendo) { quitarProtector(); return; }
    uso();
    var t = cercano(e.target); if (t) { enfocar(t); ok(); }
  });

  // ---------- Reloj, fecha y fondo ----------
  var solDatos = null;   // {salida, puesta} en ms, del clima
  function reloj() {
    var d = new Date(), h = d.getHours(), m = d.getMinutes(), mm = (m < 10 ? "0" : "") + m;
    $("reloj").innerHTML = PREF.hora === "24" ? h + ":" + mm
      : (h % 12 || 12) + ":" + mm + "<small>" + (h < 12 ? t("am") : t("pm")) + "</small>";
    var saludo = t(h < 6 ? "buenasNoches" : h < 12 ? "buenosDias" : h < 19 ? "buenasTardes" : "buenasNoches");
    var dia = t("dias")[d.getDay()], mes = t("meses")[d.getMonth()];
    $("fecha").textContent = saludo + " · " + (idioma() === "en" ? dia + ", " + mes + " " + d.getDate()
                                                                 : dia + " " + d.getDate() + " de " + mes);
    // fondo: día, atardecer (1 h antes y después de la puesta) o noche
    var tt = d.getTime(), fase;
    if (solDatos) fase = tt < solDatos.salida || tt > solDatos.puesta + 3600e3 ? "noche" : tt > solDatos.puesta - 3600e3 ? "tarde" : "dia";
    else fase = h < 7 || h >= 20 ? "noche" : h >= 18 ? "tarde" : "dia";
    if (faseURL) fase = faseURL[1];
    if (document.body.className.indexOf(fase) < 0) document.body.className = document.body.className.replace(/\b(dia|tarde|noche)\b/, fase);
    if (protegiendo) pintarProtector();
  }

  // ---------- Clima (Open-Meteo, sin clave) ----------
  function textoClima(c) {
    if (c === 0) return t("cDespejado");
    if (c <= 2) return t("cParcial");
    if (c === 3) return t("cNublado");
    if (c === 45 || c === 48) return t("cNiebla");
    if (c >= 51 && c <= 57) return t("cLlovizna");
    if (c >= 61 && c <= 67) return t("cLluvia");
    if (c >= 71 && c <= 77) return t("cNieve");
    if (c >= 80 && c <= 82) return t("cChubascos");
    if (c === 85 || c === 86) return t("cNevadas");
    if (c >= 95) return t("cTormenta");
    return "";
  }
  function iconoClima(c, dia) {
    if (c <= 1) return dia ? "sol" : "luna";
    if (c <= 3) return "nube";
    if (c === 45 || c === 48) return "niebla";
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return "nieve";
    if (c >= 95) return "tormenta";
    return "lluvia";
  }
  var climaN = 0;
  function clima() {
    var c = PREF.clima, yo = ++climaN;
    $("clima-elegir").hidden = !!c;
    if (!c) { $("clima").hidden = true; return; }
    if (!window.fetch) return;
    var url = "https://api.open-meteo.com/v1/forecast?latitude=" + c.lat + "&longitude=" + c.lon +
      "&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=auto&forecast_days=2" +
      "&hourly=temperature_2m,weather_code,precipitation_probability,is_day&forecast_hours=7" +
      "&minutely_15=precipitation&forecast_minutely_15=9" +
      (PREF.unidad === "f" ? "&temperature_unit=fahrenheit" : "");
    fetch(url).then(function (r) { return r.json(); }).then(function (d) {
      if (yo !== climaN) return;   // llegó una respuesta vieja (se cambió la ciudad)
      var a = d.current, dd = d.daily;
      $("clima-icono").innerHTML = svg(iconoClima(a.weather_code, a.is_day));
      $("clima-temp").textContent = Math.round(a.temperature_2m) + "°";
      $("clima-texto").textContent = textoClima(a.weather_code) + " · " + c.lugar;
      $("clima-rango").textContent = t("max") + " " + Math.round(dd.temperature_2m_max[0]) + "°  " + t("min") + " " + Math.round(dd.temperature_2m_min[0]) + "°";
      // horas locales del lugar → hora de la TV (misma zona horaria)
      solDatos = { salida: new Date(dd.sunrise[0]).getTime(), puesta: new Date(dd.sunset[0]).getTime() };
      $("clima").hidden = false;
      pintarHoras(d);
      reloj();
    }).catch(function () { /* sin internet: se oculta el clima */ });
  }

  // Próximas horas y aviso de lluvia (estilo Vidrio)
  function horaCorta(iso, primera) {
    if (primera) return t("ahora");
    var h = +iso.slice(11, 13);
    if (PREF.hora === "24") return (h < 10 ? "0" : "") + h + ":00";
    var en = idioma() === "en";
    return (h % 12 || 12) + (h < 12 ? (en ? " AM" : " a. m.") : (en ? " PM" : " p. m."));
  }
  function pintarHoras(d) {
    var cont = $("horas-lista"), hh = d.hourly, m = d.minutely_15;
    if (!cont || !hh) return;
    cont.innerHTML = "";
    for (var i = 0; i < hh.time.length && i < 7; i++) {
      var c = document.createElement("div"); c.className = "hora-c";
      var p = hh.precipitation_probability ? hh.precipitation_probability[i] : null;
      c.innerHTML = '<span class="h-t"></span>' + svg(iconoClima(hh.weather_code[i], hh.is_day[i])) +
        '<span class="h-g"></span><span class="h-p"></span>';
      c.children[0].textContent = horaCorta(hh.time[i], i === 0);
      c.children[2].textContent = Math.round(hh.temperature_2m[i]) + "°";
      c.children[3].textContent = p >= 20 ? p + "%" : "";
      cont.appendChild(c);
    }
    // lluvia en las próximas 2 horas, en tramos de 15 min
    var txt = t("sinLluvia"), llueve = false;
    if (m && m.precipitation) {
      var pr = m.precipitation, ahora = pr[0] >= 0.1, j;
      if (ahora) {
        for (j = 1; j < pr.length && pr[j] >= 0.1; j++) {}
        txt = j >= pr.length ? t("lloviendo") : t("lluviaPara", j * 15);
        llueve = true;
      } else {
        for (j = 1; j < pr.length && pr[j] < 0.1; j++) {}
        if (j < pr.length) { txt = t("lluviaEn", j * 15); llueve = true; }
      }
    }
    $("lluvia").innerHTML = svg(llueve ? "lluvia" : "sol") + "<span></span>";
    $("lluvia").lastChild.textContent = txt;
    $("lluvia").className = llueve ? "llueve" : "";
    $("horas-titulo").textContent = t("proximas");
    $("horas").hidden = !vidrio();
  }

  // ---------- Novedades en tus apps (TVmaze, sin clave) ----------
  // Episodios de los últimos días en los servicios que tienes instalados, ordenados por
  // popularidad. Se piden cada 6 horas y se guardan en la TV. OK abre la app del servicio.
  var K_ESTRENOS = "clarity.estrenos.v1", DIAS_ESTRENOS = 5;
  var estrenosDatos = null, pidiendoEstrenos = false;
  var DEMO_ESTRENOS = [   // capturas: títulos inventados, sin carátulas reales
    { titulo: "Marea alta", servicio: "Netflix", app: "netflix", t: 1, e: 1, c1: "#0e3b43", c2: "#3fb8a5" },
    { titulo: "El último faro", servicio: "Prime Video", app: "amazon", t: 2, e: 4, c1: "#1d2b4f", c2: "#5b7bd5" },
    { titulo: "Cometa", servicio: "Disney+", app: "com.disney.disneyplus-prod", t: 1, e: 6, c1: "#2a1748", c2: "#9b6be0" },
    { titulo: "Norte", servicio: "Netflix", app: "netflix", t: 3, e: 2, c1: "#3a1d14", c2: "#e0743f" },
    { titulo: "Los Valdés", servicio: "Netflix", app: "netflix", t: 1, e: 3, c1: "#20321a", c2: "#8cc152" },
    { titulo: "Ciudad de papel", servicio: "Prime Video", app: "amazon", t: 1, e: 1, c1: "#3b2f12", c2: "#e6b93f" },
    { titulo: "Órbita", servicio: "Disney+", app: "com.disney.disneyplus-prod", t: 2, e: 8, c1: "#102a3a", c2: "#45a6d8" },
    { titulo: "La casa azul", servicio: "Netflix", app: "netflix", t: 4, e: 5, c1: "#14213d", c2: "#4f7cac" },
    { titulo: "Sal y limón", servicio: "Prime Video", app: "amazon", t: 1, e: 2, c1: "#3d1530", c2: "#e0609c" }
  ];
  function fechaLocal(dias) {
    var d = new Date(Date.now() - dias * 864e5), m = d.getMonth() + 1, dd = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (dd < 10 ? "0" : "") + dd;
  }
  function estrenos() {
    if (DEMO) { estrenosDatos = DEMO_ESTRENOS; pintarEstrenos(); return; }
    var cache = leer(K_ESTRENOS, null);
    if (cache && cache.lista && !estrenosDatos) { estrenosDatos = cache.lista; pintarEstrenos(); }
    if (!vidrio() || PREF.estrenos === "no" || !window.fetch || pidiendoEstrenos) return;
    if (cache && Date.now() - cache.t < 6 * 3600e3) return;
    pidiendoEstrenos = true;
    var shows = {}, faltan = DIAS_ESTRENOS, bien = 0;
    function guardarDia(lista) {
      bien++;
      lista.forEach(function (ep) {
        var s = ep._embedded && ep._embedded.show, canal = s && s.webChannel && s.webChannel.name;
        var app = canal && CFG.servicios && CFG.servicios[canal];
        if (!app || !s.image) return;
        var ya = shows[s.id];
        if (ya && ya.fecha >= (ep.airdate || "")) return;   // se queda el episodio más nuevo
        shows[s.id] = { titulo: s.name, img: (s.image.medium || s.image.original || "").replace(/^http:/, "https:"),
                        servicio: canal, app: app, peso: s.weight || 0, fecha: ep.airdate || "", t: ep.season, e: ep.number };
      });
    }
    function terminado() {
      if (--faltan) return;
      pidiendoEstrenos = false;
      if (!bien) return;   // sin internet: se queda lo que estaba guardado
      var lista = Object.keys(shows).map(function (k) { return shows[k]; });
      lista.sort(function (a, b) { return b.peso - a.peso || (b.fecha > a.fecha ? 1 : b.fecha < a.fecha ? -1 : 0); });
      lista = lista.slice(0, 40);
      escribir(K_ESTRENOS, { t: Date.now(), lista: lista });
      estrenosDatos = lista; pintarEstrenos();
    }
    for (var i = 0; i < DIAS_ESTRENOS; i++) {
      fetch("https://api.tvmaze.com/schedule/web?date=" + fechaLocal(i))
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(guardarDia)
        .catch(function () {})
        .then(terminado);
    }
  }
  function instalada(id) { return DEMO ? !!catalogo[id] : !!instaladas[id]; }
  function infoEstreno(x) {
    if (x.t === 1 && x.e === 1) return x.servicio + " · " + t("estreno");
    if (x.e === 1 && x.t > 1 && x.t < 100) return x.servicio + " · " + t("nuevaTemp");
    if (x.t && x.e && x.t < 100) return x.servicio + " · " + t("temporadaEp", x.t, x.e);
    return x.servicio;
  }
  function pintarEstrenos() {
    var caja = $("estrenos"), cont = $("estrenos-lista");
    if (!caja) return;
    var lista = [], cuenta = {};
    if (estrenosDatos && vidrio() && PREF.estrenos !== "no") estrenosDatos.forEach(function (x) {
      if (lista.length >= 14 || !instalada(x.app)) return;
      cuenta[x.app] = (cuenta[x.app] || 0) + 1;
      if (cuenta[x.app] <= 5) lista.push(x);   // que no sea todo de un solo servicio
    });
    var antes = actual && actual.parentNode === cont ? actual.dataset.clave : null, foco = null;
    cont.innerHTML = "";
    lista.forEach(function (x) {
      var d = document.createElement("div"); d.className = "poster f"; d.dataset.clave = x.titulo;
      var mc = CFG.marcas && CFG.marcas[x.app], it = catalogo[x.app];
      d._color = mc ? mc.fondo : it && it.color;
      var arte = document.createElement("div"); arte.className = "p-arte";
      if (x.img) {
        var im = new Image(); im.alt = "";
        im.onerror = function () { if (im.parentNode) arte.removeChild(im); };
        im.src = x.img; arte.appendChild(im);
      } else {
        arte.style.background = "linear-gradient(160deg, " + x.c1 + ", " + x.c2 + ")";
        var g = document.createElement("span"); g.className = "p-grande"; g.textContent = x.titulo; arte.appendChild(g);
      }
      var ti = document.createElement("span"); ti.className = "p-titulo"; ti.textContent = x.titulo;
      var inf = document.createElement("span"); inf.className = "p-info"; inf.textContent = infoEstreno(x);
      d.appendChild(arte); if (x.img) d.appendChild(ti); d.appendChild(inf);   // sin imagen el título va en el arte
      d._ok = function () { abrir(it || { id: x.app, nombre: x.servicio }); };
      cont.appendChild(d);
      if (x.titulo === antes) foco = d;
    });
    $("estrenos-titulo").textContent = t("estrenos");
    caja.hidden = !lista.length;
    acomodarHoras(lista.length > 0);
    if (antes) enfocar(foco || cont.querySelector(".f") || $("accesos").querySelector(".f"));
  }
  // Con pósters, las próximas horas se hacen chicas y suben junto al clima.
  function acomodarHoras(compacto) {
    var h = $("horas"), lado = $("lado"), principal = $("principal");
    if (compacto) { if (h.parentNode !== lado) lado.appendChild(h); }
    else if (h.parentNode !== principal) principal.insertBefore(h, $("estrenos"));
    quitarClase("con-estrenos");
    if (compacto) document.body.className += " con-estrenos";
  }

  // ---------- Protector de pantalla: reloj grande que cambia de lugar ----------
  var ultimoUso = Date.now(), protegiendo = false, ultimoSalto = 0;
  function uso() { ultimoUso = Date.now(); }
  function revisarProtector() {
    var min = +PREF.protector;
    if (!min || protegiendo || modo !== "normal" || document.hidden) return;
    if (Date.now() - ultimoUso >= min * 60e3) mostrarProtector();
  }
  function mostrarProtector() {
    protegiendo = true; ultimoSalto = 0;
    $("protector").hidden = false;
    pintarProtector();
  }
  function quitarProtector() {
    uso();
    if (!protegiendo) return;
    protegiendo = false;
    $("protector").hidden = true;
  }
  function pintarProtector() {
    $("pt-reloj").innerHTML = $("reloj").innerHTML;
    $("pt-fecha").textContent = $("fecha").textContent;
    $("pt-clima").innerHTML = $("clima").hidden ? "" : $("clima-icono").innerHTML + "<span></span>";
    if ($("pt-clima").lastChild) $("pt-clima").lastChild.textContent = $("clima-temp").textContent + "  " + $("clima-texto").textContent;
    if (Date.now() - ultimoSalto < 60e3) return;   // cada minuto cambia de lugar (cuida la pantalla)
    ultimoSalto = Date.now();
    var caja = $("pt-caja"), p = $("protector");
    caja.className = "salto";
    setTimeout(function () {
      var x = Math.random() * Math.max(0, p.clientWidth - caja.offsetWidth);
      var y = Math.random() * Math.max(0, p.clientHeight - caja.offsetHeight);
      caja.style.transform = "translate(" + Math.round(x) + "px, " + Math.round(y) + "px)";
      caja.className = "";
    }, 800);
  }
  setInterval(revisarProtector, 10e3);

  // El protector de LG sale antes que el nuestro. webOS pregunta a las apps antes de mostrarlo:
  // en la pantalla principal (y con nuestro protector activo) respondemos que no.
  var puenteLG = null;
  function frenarProtectorLG() {
    if (!enTV || puenteLG) return;
    puenteLG = new window.PalmServiceBridge();
    puenteLG.onservicecallback = function (msg) {
      var r; try { r = JSON.parse(msg); } catch (e) { return; }
      if (r.returnValue === false) { diag("protector LG: " + (r.errorText || r.errorCode)); return; }
      if (r.timestamp == null) return;
      var nuestro = +PREF.protector > 0 && modo === "normal" && !document.hidden;
      luna("luna://com.webos.service.tvpower/power/responseScreenSaverRequest",
           { clientName: "com.guidatronics.clarity", ack: !nuestro, timestamp: r.timestamp });
      if (nuestro && !protegiendo) mostrarProtector();   // LG quería protector: sale el nuestro
      diag("protector LG pedido → " + (nuestro ? "el de Clarity" : "el de LG"));
    };
    puenteLG.call("luna://com.webos.service.tvpower/power/registerScreenSaverRequest",
                  JSON.stringify({ subscribe: true, clientName: "com.guidatronics.clarity" }));
  }
  frenarProtectorLG();

  // Fondo teñido con el color del cuadro enfocado: dos capas que se cruzan (solo opacidad)
  var capaBrillo = 0, colorBrillo = null;
  function brillo(color) {
    color = color || null;
    if (color === colorBrillo) return;
    colorBrillo = color;
    var a = $("brillo" + capaBrillo), b = $("brillo" + (1 - capaBrillo));
    if (!a || !b) return;
    if (color) b.style.background = "radial-gradient(ellipse 70% 60% at 50% 105%, " + color + " 0%, rgba(0,0,0,0) 100%)";
    b.className = color ? "brillo ver" : "brillo";
    a.className = "brillo";
    capaBrillo = 1 - capaBrillo;
  }
  function aplicarEstilo() {
    quitarClase("vidrio");
    if (vidrio()) document.body.className += " vidrio";
    else { brillo(null); }
    $("horas").hidden = !vidrio() || !$("horas-lista").children.length;
    pintarEstrenos();
    if (vidrio()) estrenos();
  }

  // ---------- Preferencias ----------
  var desdePrefs = "normal", resultados = [], ultimaBusqueda = "";
  function opcion(texto, elegida, alElegir) {
    var b = document.createElement("div");
    b.className = "opcion f" + (elegida ? " sel" : "");
    b.textContent = texto;
    b._ok = alElegir;
    return b;
  }
  function fila(titulo, hijos) {
    var f = document.createElement("div"); f.className = "pref";
    var l = document.createElement("div"); l.className = "pref-titulo"; l.textContent = titulo;
    var o = document.createElement("div"); o.className = "pref-opciones";
    hijos.forEach(function (h) { o.appendChild(h); });
    f.appendChild(l); f.appendChild(o);
    return f;
  }
  function cambiar(clave, valor) {
    PREF[clave] = valor; guardarPref();
    if (clave === "idioma") { aplicarTextos(); }
    if (clave === "estilo") { aplicarEstilo(); }
    if (clave === "estrenos") { estrenos(); }
    pintarEstrenos(); reloj(); clima();
    pintarPrefs(clave + ":" + valor);
  }
  function pintarPrefs(enfocarClave) {
    var cont = $("prefs-lista"), foco = null;
    cont.innerHTML = "";
    $("pr-titulo").textContent = t("prefs"); $("pr-sub").textContent = t("prefSub");
    $("b-prefs-listo").innerHTML = svg("listo") + t("listo");

    // Ciudad
    var entrada = document.createElement("input");
    entrada.id = "p-ciudad"; entrada.className = "campo f"; entrada.type = "text";
    entrada.placeholder = t("ciudadPh"); entrada.dataset.clave = "ciudad";
    entrada.value = resultados.length ? ultimaBusqueda : "";
    entrada.setAttribute("autocomplete", "off");
    entrada._ok = function () { entrada.focus(); };
    var actualC = document.createElement("div"); actualC.className = "pref-actual";
    actualC.textContent = PREF.clima ? t("climaDe", PREF.clima.lugar) : t("sinCiudad");
    var hijosC = [entrada];
    resultados.forEach(function (r, i) {
      var b = opcion(r.texto, false, function () {
        PREF.clima = { lugar: r.nombre, lat: r.lat, lon: r.lon };
        resultados = []; guardarPref(); clima(); pintarPrefs("ciudad");
        avisar(t("climaDe", r.nombre), 2000);
      });
      b.dataset.clave = "res:" + i; b.className += " resultado";
      hijosC.push(b);
    });
    var fc = fila(t("ciudad"), hijosC); fc.querySelector(".pref-titulo").appendChild(actualC);
    cont.appendChild(fc);

    cont.appendChild(fila(t("hora"), [
      opcion(t("h12"), PREF.hora === "12", function () { cambiar("hora", "12"); }),
      opcion(t("h24"), PREF.hora === "24", function () { cambiar("hora", "24"); })
    ]));
    cont.appendChild(fila(t("temp"), [
      opcion("°C", PREF.unidad === "c", function () { cambiar("unidad", "c"); }),
      opcion("°F", PREF.unidad === "f", function () { cambiar("unidad", "f"); })
    ]));
    cont.appendChild(fila(t("idioma"), [
      opcion(t("auto"), PREF.idioma === "auto", function () { cambiar("idioma", "auto"); }),
      opcion("Español", PREF.idioma === "es", function () { cambiar("idioma", "es"); }),
      opcion("English", PREF.idioma === "en", function () { cambiar("idioma", "en"); })
    ]));
    cont.appendChild(fila(t("estilo"), [
      opcion(t("vidrio"), PREF.estilo === "vidrio", function () { cambiar("estilo", "vidrio"); }),
      opcion(t("clasico"), PREF.estilo === "clasico", function () { cambiar("estilo", "clasico"); })
    ]));
    cont.appendChild(fila(t("estrenos"), [
      opcion(t("mostrar"), PREF.estrenos !== "no", function () { cambiar("estrenos", "si"); }),
      opcion(t("ocultar"), PREF.estrenos === "no", function () { cambiar("estrenos", "no"); })
    ]));
    cont.appendChild(fila(t("protector"), [
      opcion(t("nMin", 5), PREF.protector === "5", function () { cambiar("protector", "5"); }),
      opcion(t("nMin", 15), PREF.protector === "15", function () { cambiar("protector", "15"); }),
      opcion(t("apagado"), PREF.protector === "0", function () { cambiar("protector", "0"); })
    ]));
    // claves para volver a enfocar lo mismo tras repintar
    var ops = cont.querySelectorAll(".pref:not(:first-child) .opcion");
    var nombres = ["hora:12", "hora:24", "unidad:c", "unidad:f", "idioma:auto", "idioma:es", "idioma:en", "estilo:vidrio", "estilo:clasico",
                   "estrenos:si", "estrenos:no", "protector:5", "protector:15", "protector:0"];
    Array.prototype.forEach.call(ops, function (o, i) { o.dataset.clave = nombres[i]; });
    if (enfocarClave) foco = cont.querySelector('[data-clave="' + enfocarClave + '"]');
    enfocar(foco || entrada);
  }
  function buscarCiudad(texto) {
    texto = (texto || "").trim();
    if (texto.length < 2) return;
    ultimaBusqueda = texto;
    if (!window.fetch) return;
    avisar(t("buscandoCiudad"), 4000);
    fetch("https://geocoding-api.open-meteo.com/v1/search?count=5&format=json&language=" + idioma() +
          "&name=" + encodeURIComponent(texto))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        resultados = (d.results || []).map(function (r) {
          var extra = [r.admin1, r.country].filter(function (x) { return x && x !== r.name; }).join(", ");
          return { nombre: r.name, lat: r.latitude, lon: r.longitude, texto: r.name + (extra ? " · " + extra : "") };
        });
        if (!resultados.length) { avisar(t("sinResultados"), 4000); return; }
        $("aviso").className = "";
        pintarPrefs("res:0");
      })
      .catch(function () { avisar(t("sinRed"), 4000); });
  }
  function entrarPrefs(ciudad) {
    desdePrefs = modo; modo = "prefs"; resultados = [];
    quitarClase("editando"); quitarClase("ordenando"); document.body.className += " prefs";
    pintarPrefs(ciudad ? "ciudad" : null);
  }
  function salirPrefs() {
    var e = document.activeElement; if (e && e.blur) e.blur();
    quitarClase("prefs"); resultados = [];
    if (desdePrefs === "editar") { modo = "editar"; document.body.className += " editando"; pintarEditor(); enfocar($("b-prefs")); }
    else { modo = "normal"; pintarPrincipal(); }
  }
  $("b-prefs-listo")._ok = salirPrefs;

  // ---------- Arranque ----------
  document.addEventListener("webOSRelaunch", function () {
    revisarDiag(); if ($("diag")) descubrir(true); else revisarEntradas();
    if (modo !== "normal") { modo = "normal"; moviendo = null; quitarClase("editando"); quitarClase("ordenando"); quitarClase("prefs"); }
    quitarProtector();
    pintarPrincipal(); reloj();
  });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) { quitarProtector(); reloj(); clima(); estrenos(); revisarEntradas(); }
  });

  aplicarTextos();
  aplicarEstilo();
  revisarDiag();
  diag("arranque " + location.href.slice(0, 60) + " enTV=" + enTV);
  reloj(); setInterval(reloj, 15000);
  clima(); setInterval(clima, 20 * 60e3);
  setInterval(estrenos, 60 * 60e3);   // aplicarEstilo() ya los pidió al arrancar
  pintarPrincipal();
  if (!PREF.clima && !DEMO) avisar(t("eligeCiudad"), 5000);
  var pantallaURL = location.search.match(/[?&]screen=(edit|prefs)/);   // capturas del modo demo
  if (DEMO && /[?&]protector=1/.test(location.search)) setTimeout(mostrarProtector, 600);
  if (DEMO && pantallaURL) setTimeout(function () { if (pantallaURL[1] === "edit") entrarEditor(); else entrarPrefs(); }, 300);
  descubrir(false);
})();

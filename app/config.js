// Clarity configuration / Configuración de Clarity.
// What you pick on the TV (Edit, Preferences) is saved on the TV and wins over this file.
// Lo que eliges en la TV (Editar, Preferencias) se guarda en la TV y manda sobre este archivo.
window.CLARITY_CONFIG = {
  // Weather city: set it on the TV in Preferences (no location by IP).
  // Ciudad del clima: se elige en la TV, en Preferencias (no se usa ubicación por IP).
  //   Optional default / Opcional: clima: { lugar: "Madrid", lat: 40.4168, lon: -3.7038 },
  clima: null,

  // Optional starting preferences / Preferencias iniciales opcionales:
  //   prefs: { hora: "24", unidad: "f", idioma: "en", estilo: "clasico", estrenos: "no", protector: "15" },
  //   estrenos: "si" | "no" (posters / pósters)   protector: "5" | "15" | "0" (screensaver minutes, 0 = off)

  // Personal overrides that stay out of git: create app/config.local.js, e.g.
  // Ajustes personales fuera de git: crea app/config.local.js, por ejemplo
  //   CLARITY_CONFIG.clima = { lugar: "Madrid", lat: 40.4168, lon: -3.7038 };

  // Tiles shown the first time, in this order (catalog keys).
  favoritos: [
    "netflix", "youtube.leanback.v4", "amazon", "com.disney.disneyplus-prod",
    "com.webos.app.hdmi1", "com.palm.app.settings"
  ],

  // Base catalog. Apps installed on the TV are added automatically.
  //   id:    webOS app id                    url:   opens the page in the TV browser
  //   nombre: text or { es, en }             color: tile background
  //   icono: tv, hdmi, casa, ajustes, web, caja, consola
  catalogo: [
    { id: "netflix",                    nombre: "Netflix",     color: "#b20710" },
    { id: "youtube.leanback.v4",        nombre: "YouTube",     color: "#c4302b" },
    { id: "amazon",                     nombre: "Prime Video", color: "#1a6fb0" },
    { id: "com.disney.disneyplus-prod", nombre: "Disney+",     color: "#1b2a6b" },
    { id: "com.webos.app.livetv",       nombre: { es: "TV en vivo", en: "Live TV" }, icono: "tv" },
    { id: "com.webos.app.hdmi1",        nombre: "HDMI 1",      icono: "hdmi" },
    { id: "com.webos.app.hdmi2",        nombre: "HDMI 2",      icono: "hdmi" },
    { id: "com.webos.app.hdmi3",        nombre: "HDMI 3",      icono: "hdmi" },
    { id: "com.webos.app.hdmi4",        nombre: "HDMI 4",      icono: "hdmi" },
    { id: "com.webos.app.browser",      nombre: { es: "Navegador", en: "Browser" }, icono: "web" },
    { id: "com.palm.app.settings",      nombre: { es: "Ajustes", en: "Settings" }, icono: "ajustes" }
  ],

  // "New on your apps" posters (TVmaze): streaming service name → app id. Only services whose app
  // is installed are shown. / Pósters de novedades (TVmaze): nombre del servicio → id de la app.
  // Solo salen los servicios con la app instalada.
  servicios: {
    "Netflix": "netflix", "Prime Video": "amazon", "Disney+": "com.disney.disneyplus-prod",
    "Apple TV": "com.apple.appletv", "Apple TV+": "com.apple.appletv",
    "HBO Max": "com.hbo.hbomax", "Max": "com.hbo.hbomax", "Crunchyroll": "com.crunchyroll.webapp",
    "ViX": "vix", "YouTube": "youtube.leanback.v4", "YouTube Premium": "youtube.leanback.v4"
  },

  // "Glass" style: how each app's tile looks (background, text color, wordmark).
  // Estilo "Vidrio": cómo se ve el cuadro de cada app (fondo, color del texto, nombre).
  //   glifo: "play" draws a small play button before the name.
  marcas: {
    "netflix":                    { fondo: "#000000", color: "#e50914", texto: "NETFLIX", peso: 800, espacio: ".06em" },
    "youtube.leanback.v4":        { fondo: "#ffffff", color: "#0f0f0f", texto: "YouTube", peso: 700, glifo: "play", glifoColor: "#ff0000" },
    "amazon":                     { fondo: "#1399ff", color: "#ffffff", texto: "prime video", peso: 700 },
    "com.disney.disneyplus-prod": { fondo: "#0b1d5a", color: "#ffffff", texto: "Disney+", peso: 600 },
    "com.hbo.hbomax":             { fondo: "#002be7", color: "#ffffff", texto: "max", peso: 800 },
    "com.apple.appletv":          { fondo: "#000000", color: "#ffffff", texto: "Apple TV", peso: 600 },
    "spotify-beehive":            { fondo: "#121212", color: "#1ed760", texto: "Spotify", peso: 700 },
    "com.crunchyroll.webapp":     { fondo: "#f47521", color: "#ffffff", texto: "crunchyroll", peso: 700 },
    "cdp-30":                     { fondo: "#1f1f1f", color: "#e5a00d", texto: "plex", peso: 800 }
  },

  // Devices on HDMI: the TV reports the name each device announces over HDMI-CEC
  // (max. 13 letters). If it matches a pattern it gets a nice name, color and icon.
  // If you rename the input in the TV settings, that name wins.
  aparatos: [
    { patron: "fire ?tv|amazon fire|^aft",       nombre: "Fire TV",         color: "#232f3e", icono: "caja" },
    { patron: "playstation|^ps ?[2-5]\\b|sony comp", nombre: "PlayStation",  color: "#00439c", icono: "consola" },
    { patron: "xbox",                            nombre: "Xbox",            color: "#107c10", icono: "consola" },
    { patron: "nintendo|switch",                 nombre: "Nintendo Switch", color: "#c8102e", icono: "consola" },
    { patron: "apple ?tv",                       nombre: "Apple TV",        color: "#1c1c1e", icono: "caja" },
    { patron: "chromecast|google ?tv",           nombre: "Google TV",       color: "#1f4fa8", icono: "caja" },
    { patron: "roku",                            nombre: "Roku",            color: "#662d91", icono: "caja" },
    { patron: "shield",                          nombre: "Nvidia Shield",   color: "#3a5a12", icono: "caja" }
  ]
};

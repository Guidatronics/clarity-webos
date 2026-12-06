<p align="center"><img src="marca/clarity-1024.png" width="120" alt="Logo de Clarity"></p>

<h1 align="center">Clarity para webOS</h1>

<p align="center">Una pantalla de inicio limpia y rápida para TVs LG webOS. Sin anuncios ni tendencias, solo tus apps.<br>
<a href="README.md">Read in English</a></p>

<p align="center"><a href="https://paypal.me/FranciscoGuida1"><img alt="Donar con PayPal" src="https://img.shields.io/badge/PayPal-Donar-4fe3c1?style=flat-square&logo=paypal&logoColor=white"></a></p>

![Pantalla de inicio de Clarity](docs/main-es.jpg)

La pantalla de inicio de LG está llena de cosas y es lenta en las TVs de gama de entrada. Clarity
es un lanzador ligero que abres con un botón: cuadros grandes con las apps que de verdad usas, la
hora y el clima.

## Qué hace

- **Tus apps, en tu orden.** Elige las apps que quieres y ordénalas con el control.
- **Los HDMI con el nombre del aparato.** Cada entrada muestra lo que tiene conectado (Fire TV,
  PlayStation, Xbox, Switch, Apple TV…) con su color, leído por HDMI-CEC. Si conectas algo nuevo,
  aparece solo.
- **Vidrio, claro de día y oscuro de noche.** Tus apps van en una barra de vidrio, cada cuadro
  con los colores de su servicio, y la pantalla sigue la salida y la puesta del sol de tu ciudad.
  El aspecto clásico se elige en Preferencias.
- **Hora y clima.** Las próximas horas de un vistazo y un aviso si va a llover en las próximas
  dos horas, en la ciudad que elijas.
- **Novedades en tus apps.** Pósters de los episodios más recientes en los servicios que tienes
  instalados (Netflix, Prime Video, Disney+, Apple TV…). Con OK se abre su app. Se pueden ocultar en
  Preferencias.
- **Reloj protector de pantalla.** Si dejas el control unos minutos, en lugar del protector de LG
  aparece un reloj grande con el clima, que cambia de lugar y se atenúa de noche. Si lo apagas en
  Preferencias, vuelve el de LG.
- **Español e inglés**, reloj de 12 o 24 horas, °C o °F.
- **Ligera.** Unos 90 KB, sin librerías ni efectos pesados. Hecha para procesadores modestos.
- **Privada.** Sin rastreo ni cuentas. Las preferencias se quedan en la TV. Los únicos servicios
  externos son [Open-Meteo](https://open-meteo.com) para el clima y [TVmaze](https://www.tvmaze.com)
  para los pósters, los dos sin claves.

| Elegir accesos | Preferencias | Protector de pantalla |
| --- | --- | --- |
| ![Pantalla de edición](docs/edit-es.jpg) | ![Pantalla de preferencias](docs/prefs-es.jpg) | ![Reloj protector](docs/screensaver-es.jpg) |

## Instalación

Clarity se instala con el **modo desarrollador** gratuito de LG. No hace falta rootear la TV.

1. **Activa el modo desarrollador en la TV.**
   1. Crea una cuenta gratis en [webostv.developer.lge.com](https://webostv.developer.lge.com/).
      Si no acepta tu país, elige Estados Unidos.
   2. En la TV, instala la app **Developer Mode** desde la tienda de LG e inicia sesión.
   3. Activa **Dev Mode Status** (la TV se reinicia) y luego **Key Server**.
2. **Instala [webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop)** en tu
   computadora (Windows, macOS o Linux) y agrega tu TV con la clave que muestra la app Developer
   Mode.
3. **Descarga `com.guidatronics.clarity_x.y.z_all.ipk`** de [Releases](../../releases) e
   instálalo con Dev Manager.
4. **Abre Clarity** en la TV. Acepta el aviso que sale una sola vez: permite que Clarity vea tus
   apps y tus aparatos HDMI.
5. Entra a **Editar → Preferencias** para elegir la ciudad del clima, el idioma y las unidades.

### Consejos

- **Ábrela con un botón:** dentro de Clarity, mantén pulsada una tecla numérica (por ejemplo el
  **1**) para asignársela.
- **Ponla primero:** en la barra de apps de LG, mantén OK sobre Clarity y muévela al inicio.
- **Encendido rápido:** activa *Inicio rápido+* en los ajustes de la TV.
- **Que no caduque el modo desarrollador:** la sesión dura unas 1000 horas. Dev Manager puede
  renovarla, y también `scripts/renovar.py`. Si caduca, LG borra la app y hay que instalarla otra
  vez.

## Herramientas de terminal (opcionales, macOS y Linux)

Scripts de Python 3 sin dependencias.

| Script | Qué hace |
| --- | --- |
| `scripts/empaquetar.py` | Crea `dist/*.ipk` a partir de `app/` |
| `scripts/instalar.py [IP]` | Instala en la TV por SSH (pide la clave una sola vez) |
| `scripts/renovar.py --instalar` | Renueva el modo desarrollador cada día (launchd de macOS). En Linux, corre `scripts/renovar.py` con cron |
| `scripts/arranque.py --instalar` | Abre Clarity cada vez que se prende la TV (macOS, la computadora debe estar encendida) |
| `scripts/tv.py` | Control desde la terminal: capturas, botones, abrir apps |
| `scripts/visor.py` | La pantalla de la TV y un control remoto en el navegador, en `http://localhost:8766` |

Para probar la interfaz en tu computadora, sirve `app/` y abre `index.html?demo=1`
(también sirven `&lang=es`, `&screen=edit` o `&screen=prefs`, y `&protector=1` para el protector).
Los pósters de la demo son inventados.

## Personalizar

`app/config.js` tiene los accesos iniciales, el catálogo base, los patrones de aparatos HDMI
(nombre, color e ícono), qué servicios de streaming muestran los pósters (`servicios`) y
preferencias iniciales opcionales. Lo que se elige en la TV (Editar,
Preferencias) tiene prioridad.

Para tu propia TV, pon tus ajustes personales en `app/config.local.js` (git lo ignora), por
ejemplo `CLARITY_CONFIG.clima = { lugar: "Madrid", lat: 40.4168, lon: -3.7038 };`. Se incluye al
empaquetar con `scripts/empaquetar.py`, así que no compartas ese paquete.

`scripts/renovar.py` avisa con notificaciones de macOS. Para recibir los avisos de otra forma
(Telegram, correo…), define `CLARITY_AVISO` con un comando antes de `--instalar`; recibe el texto
como último argumento.

## Límites

- Probada en una LG NanoCell (2023) con **webOS 25**. Otros modelos deberían funcionar, pero no
  están probados.
- Necesita el modo desarrollador, y hay que renovarlo.
- Las apps con protección de contenido (Netflix, HDMI…) salen en negro en las capturas de
  `tv.py`/`visor.py`. Es la TV, no Clarity.
- LG no deja que una app sea la de arranque. `scripts/arranque.py` lo resuelve desde una
  computadora.

## Créditos

- La barra de vidrio, el tema claro de día, la fila de pósters y el reloj protector se inspiran en
  [Free My TV](https://github.com/simbasjungles/free-my-tv) (MIT).
- La idea de usar el canal de control remoto de la TV para listar apps en webOS nuevos viene de
  [Free My TV](https://github.com/danielthejoker18/FreeMyTvWebOS) (MIT). El código de Clarity está
  escrito desde cero.
- Datos del clima de [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0).
- Datos de series y pósters de [TVmaze.com](https://www.tvmaze.com/) (CC BY-SA 4.0).
- LG, webOS, Netflix, YouTube y los demás nombres son marcas de sus dueños. Este proyecto no está
  afiliado a ellos.

## Apoya el proyecto

Clarity es gratis y lo seguirá siendo. Si hizo más agradable tu TV, puedes invitarme un café:

[![Donar con PayPal](https://img.shields.io/badge/PayPal-Donar-4fe3c1?style=for-the-badge&logo=paypal&logoColor=white)](https://paypal.me/FranciscoGuida1)

Darle una estrella ⭐ al repositorio y contar cómo te funcionó con tu modelo de TV también ayuda mucho.

## Licencia

[MIT](LICENSE) · Hecho por [Guidatronics](https://github.com/Guidatronics)

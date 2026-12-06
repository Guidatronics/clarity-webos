<p align="center"><img src="marca/clarity-1024.png" width="120" alt="Clarity logo"></p>

<h1 align="center">Clarity for webOS</h1>

<p align="center">A clean, fast home screen for LG webOS TVs. No ads, no trending rows, just your apps.<br>
<a href="README.es.md">Leer en español</a></p>

<p align="center"><a href="https://paypal.me/FranciscoGuida1"><img alt="Donate with PayPal" src="https://img.shields.io/badge/PayPal-Donate-4fe3c1?style=flat-square&logo=paypal&logoColor=white"></a></p>

![Clarity home screen](docs/main-en.jpg)

LG's home screen is busy and slow on entry-level TVs. Clarity is a lightweight launcher you open
with one button: big tiles for the apps you actually use, the time, and the weather.

## Features

- **Your apps, your order.** Pick the apps you want and reorder them with the remote.
- **HDMI devices by name.** Inputs show the connected device (Fire TV, PlayStation, Xbox, Switch,
  Apple TV…) with its color, read over HDMI-CEC. Plug in something new and it appears on its own.
- **Glass look, light by day and dark by night.** Your apps sit on a glass shelf, each tile in its
  service's colors, and the screen follows your city's sunrise and sunset. The classic look is
  one switch away in Preferences.
- **Clock and weather.** The next hours at a glance and a heads-up when rain is coming in the next
  two hours, for any city you choose.
- **New on your apps.** Posters of the latest episodes on the streaming services you have installed
  (Netflix, Prime Video, Disney+, Apple TV…). Press OK on one to open its app. You can hide them in
  Preferences.
- **Screensaver clock.** When you leave the remote alone for a few minutes, a big clock with the
  weather replaces LG's screensaver. It moves around the screen and dims at night. Turn it off in
  Preferences to get LG's back.
- **English and Spanish**, 12 or 24-hour clock, °C or °F.
- **Light.** About 90 KB, no frameworks, no heavy effects. Made for modest TV processors.
- **Private.** No tracking and no accounts. Settings stay on the TV. The only outside services are
  [Open-Meteo](https://open-meteo.com) for the weather and [TVmaze](https://www.tvmaze.com) for the
  posters, both without keys.

| Choose your apps | Preferences | Screensaver |
| --- | --- | --- |
| ![Edit screen](docs/edit-en.jpg) | ![Preferences screen](docs/prefs-en.jpg) | ![Screensaver clock](docs/screensaver-en.jpg) |

## Install

Clarity is installed with LG's free **Developer Mode**. You don't need root.

1. **Turn on Developer Mode on the TV.**
   1. Create a free account at [webostv.developer.lge.com](https://webostv.developer.lge.com/).
      If your country isn't accepted, choosing United States works.
   2. On the TV, install the **Developer Mode** app from the LG Content Store and sign in.
   3. Turn on **Dev Mode Status** (the TV restarts), then turn on **Key Server**.
2. **Install [webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop)** on your
   computer (Windows, macOS or Linux) and add your TV with the passphrase shown in the Developer
   Mode app.
3. **Download `com.guidatronics.clarity_x.y.z_all.ipk`** from
   [Releases](../../releases) and install it with Dev Manager.
4. **Open Clarity** on the TV. Accept the prompt that appears once: it lets Clarity list your
   apps and HDMI devices.
5. Go to **Edit → Preferences** to choose your weather city, language and units.

### Tips

- **Open it with one button:** inside Clarity, press and hold a number key (for example **1**) to
  assign it.
- **Put it first:** in LG's app bar, hold OK on Clarity and move it to the front.
- **Faster power-on:** turn on *Quick Start+* in the TV settings.
- **Keep Developer Mode alive:** the session lasts about 1000 hours. Dev Manager can renew it, and
  so can `scripts/renovar.py` below. If it expires, LG removes the app and you install it again.

## Command-line tools (optional, macOS and Linux)

Python 3 scripts with no dependencies. Their messages are in Spanish.

| Script | What it does |
| --- | --- |
| `scripts/empaquetar.py` | Builds `dist/*.ipk` from `app/` |
| `scripts/instalar.py [IP]` | Installs on the TV over SSH (asks for the passphrase once) |
| `scripts/renovar.py --instalar` | Renews Developer Mode every day (macOS launchd). On Linux, run `scripts/renovar.py` from cron |
| `scripts/arranque.py --instalar` | Opens Clarity every time the TV turns on (macOS, computer must stay on) |
| `scripts/tv.py` | Remote control from the terminal: screenshots, buttons, launch apps |
| `scripts/visor.py` | TV screen and remote in your browser at `http://localhost:8766` |

To try the interface on your computer, serve `app/` and open `index.html?demo=1`
(`&lang=en`, `&screen=edit` or `&screen=prefs`, and `&protector=1` for the screensaver also work).
Demo posters are made up.

## Customize

`app/config.js` holds the starting tiles, the base catalog, the HDMI device patterns
(name, color, icon), which streaming services the posters show (`servicios`) and optional
starting preferences. Changes made on the TV (Edit, Preferences)
take priority.

For your own TV, put personal settings in `app/config.local.js` (ignored by git), for example
`CLARITY_CONFIG.clima = { lugar: "Madrid", lat: 40.4168, lon: -3.7038 };`. It is included when
you build with `scripts/empaquetar.py`, so don't share that package.

`scripts/renovar.py` sends alerts as macOS notifications. To get them another way (Telegram,
email…), set `CLARITY_AVISO` to a command before `--instalar`; it receives the text as its last
argument.

## Limitations

- Tested on an LG NanoCell (2023) with **webOS 25**. Other models should work but aren't tested.
- Developer Mode is required, and it has to be renewed.
- Apps with copy protection (Netflix, HDMI…) show black in `tv.py`/`visor.py` screenshots. That's
  the TV, not Clarity.
- LG doesn't let an app become the startup app. `scripts/arranque.py` works around it from a
  computer.

## Credits

- The glass shelf, the light-by-day look, the posters row and the screensaver clock are inspired by
  [Free My TV](https://github.com/simbasjungles/free-my-tv) (MIT).
- The idea of using the TV's remote-control channel to list apps on new webOS versions comes from
  [Free My TV](https://github.com/danielthejoker18/FreeMyTvWebOS) (MIT). Clarity's code is
  written from scratch.
- Weather data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0).
- Show data and posters from [TVmaze.com](https://www.tvmaze.com/) (CC BY-SA 4.0).
- LG, webOS, Netflix, YouTube and the other names are trademarks of their owners. This project
  is not affiliated with them.

## Support the project

Clarity is free and always will be. If it made your TV nicer to use, you can buy me a coffee:

[![Donate with PayPal](https://img.shields.io/badge/PayPal-Donate-4fe3c1?style=for-the-badge&logo=paypal&logoColor=white)](https://paypal.me/FranciscoGuida1)

Starring ⭐ the repo and reporting how it works on your TV model also help a lot.

## License

[MIT](LICENSE) · Made by [Guidatronics](https://github.com/Guidatronics)

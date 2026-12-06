#!/usr/bin/env python3
"""Renueva solo el modo desarrollador de la TV para que LG no borre Clarity.

  python3 scripts/renovar.py --instalar   # lee el código de la TV y programa la renovación diaria
                                          # (CLARITY_AVISO="comando" antes, para recibir los avisos a tu manera)
  python3 scripts/renovar.py --estado     # cuánto tiempo le queda (no renueva)
  python3 scripts/renovar.py              # renueva ahora
  python3 scripts/renovar.py --quitar     # deja de renovar solo

Cómo funciona: la TV guarda un código de sesión (/var/luna/preferences/devmode_enabled)
que la Mac lee una vez por SSH. Con él, la Mac le pide a LG que reinicie el contador,
sin tocar la TV. Si el código deja de valer (por ejemplo, si reactivas el modo
desarrollador), lo vuelve a leer de la TV si está encendida; si no puede, avisa (notificación o el comando de CLARITY_AVISO).

El código se guarda en ~/.config/clarity/devmode.json (solo tuyo).
"""
import html
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.parse
import urllib.request

CONF = os.path.expanduser("~/.config/clarity")
TOKEN = os.path.join(CONF, "devmode.json")
REGISTRO = os.path.join(CONF, "renovar.log")
COPIA = os.path.join(CONF, "renovar.py")        # launchd no puede leer ~/Desktop
ETIQUETA = "com.guidatronics.clarity.renovar"
PLIST = os.path.expanduser(f"~/Library/LaunchAgents/{ETIQUETA}.plist")
LLAVE_SSH = os.path.expanduser("~/.ssh/webos_clarity")
HOSTS_SSH = os.path.expanduser("~/.ssh/webos_clarity_known_hosts")
LG = "https://developer.lge.com/secure/{}.dev?sessionToken={}"
PYTHON = "/usr/bin/python3"     # el de macOS: sus certificados funcionan con LG


def log(texto):
    linea = time.strftime("%Y-%m-%d %H:%M:%S ") + texto
    print(linea)
    os.makedirs(CONF, mode=0o700, exist_ok=True)
    with open(REGISTRO, "a") as f:
        f.write(linea + "\n")
    # que el registro no crezca sin fin
    with open(REGISTRO) as f:
        lineas = f.readlines()
    if len(lineas) > 400:
        with open(REGISTRO, "w") as f:
            f.writelines(lineas[-300:])


def guardado():
    try:
        return json.load(open(TOKEN))
    except (OSError, ValueError):
        return {}


def guardar(datos):
    os.makedirs(CONF, mode=0o700, exist_ok=True)
    fd = os.open(TOKEN, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        json.dump(datos, f)


def ip_tv():
    d = guardado()
    if d.get("ip"):
        return d["ip"]
    f = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".tv-ip")
    if os.path.exists(f):
        return open(f).read().strip()
    sys.exit("No sé la IP de la TV: falta .tv-ip")


def leer_de_tv(ip):
    """Lee el código de sesión de la TV por SSH (no cambia nada en la TV)."""
    r = subprocess.run(["ssh", "-i", LLAVE_SSH, "-p", "9922", "-o", "BatchMode=yes",
                        "-o", "ConnectTimeout=8", "-o", f"UserKnownHostsFile={HOSTS_SSH}",
                        "-o", "HostKeyAlgorithms=+ssh-rsa", "-o", "PubkeyAcceptedAlgorithms=+ssh-rsa",
                        f"prisoner@{ip}", "cat /var/luna/preferences/devmode_enabled"],
                       capture_output=True, text=True, timeout=30)
    t = r.stdout.strip()
    if r.returncode != 0 or not re.fullmatch(r"[0-9A-Za-z]{16,256}", t):
        raise RuntimeError("no pude leer el código de la TV (¿está apagada o sin modo desarrollador?)")
    guardar({"ip": ip, "token": t, "leido": time.strftime("%Y-%m-%d %H:%M")})
    return t


def lg(accion, token):
    u = LG.format(accion, urllib.parse.quote(token, safe=""))
    with urllib.request.urlopen(u, timeout=20) as f:
        r = json.loads(f.read().decode())
    return r


def restante(token):
    """Horas que le quedan, o None si LG no reconoce el código."""
    r = lg("CheckDevModeSession", token)
    m = re.fullmatch(r"(\d+):(\d+):(\d+)", str(r.get("errorMsg", "")))
    if r.get("result") != "success" or not m:
        return None
    h, mi, s = map(int, m.groups())
    return h + mi / 60 + s / 3600


def avisar(texto):
    """Avisa de un problema. Si defines CLARITY_AVISO (un comando), se ejecuta con el
    texto como último argumento: por ejemplo un script que mande Telegram o un correo.
    Si no, notificación de macOS o mensaje en la terminal."""
    texto = "Clarity (TV): " + texto
    cmd = os.environ.get("CLARITY_AVISO")
    if cmd:
        try:
            subprocess.run(cmd.split() + [texto], timeout=60)
            return
        except Exception as e:
            log(f"CLARITY_AVISO falló: {e}")
    if sys.platform == "darwin":
        subprocess.run(["osascript", "-e", f"display notification {json.dumps(texto[:200])} with title \"Clarity\""])
    else:
        print(texto, file=sys.stderr)


def renovar(solo_estado=False):
    ip = ip_tv()
    token = guardado().get("token")
    try:
        h = restante(token) if token else None
        if h is None:                          # código viejo o sin leer: pedirlo a la TV
            token = leer_de_tv(ip)
            h = restante(token)
            if h is None:
                raise RuntimeError("LG no reconoce el código de la TV: abre la app Developer Mode e inicia sesión")
        if solo_estado:
            log(f"le quedan {h:.0f} h ({h / 24:.1f} días)")
            return
        r = lg("ResetDevModeSession", token)
        if r.get("result") != "success":
            raise RuntimeError(f"LG rechazó la renovación: {r.get('errorMsg') or r}")
        despues = restante(token)
        log(f"renovado: {h:.0f} h → {despues:.0f} h")
        if despues is not None and despues < 48:
            avisar(f"La renovación respondió bien pero solo quedan {despues:.0f} h. Ábrela a mano: "
                   "Developer Mode → Extend.")
    except Exception as e:
        log(f"ERROR: {e}")
        if not solo_estado:
            avisar(f"No pude renovar el modo desarrollador: {e}\n"
                   "Si caduca, LG borra la app Clarity. Renovar a mano: app Developer Mode → Extend.")
        sys.exit(1)


def instalar():
    token = guardado().get("token")
    h = restante(token) if token else None
    if h is None:                              # sin código guardado o ya no vale: leerlo de la TV
        token = leer_de_tv(ip_tv())
        h = restante(token)
    if h is None:
        sys.exit("LG no reconoce el código de la TV: abre la app Developer Mode e inicia sesión.")
    aviso = os.environ.get("CLARITY_AVISO")    # se guarda para que launchd también lo use
    entorno = (f" <key>EnvironmentVariables</key><dict><key>CLARITY_AVISO</key>"
               f"<string>{html.escape(aviso)}</string></dict>\n") if aviso else ""
    os.makedirs(CONF, mode=0o700, exist_ok=True)
    shutil.copy(os.path.abspath(__file__), COPIA)
    os.chmod(COPIA, 0o700)
    # Todos los días a las 10:00; si la Mac estaba dormida, launchd lo corre al despertar.
    plist = f"""<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
 <key>Label</key><string>{ETIQUETA}</string>
 <key>ProgramArguments</key><array><string>{PYTHON}</string><string>{COPIA}</string></array>
{entorno} <key>StartCalendarInterval</key><dict><key>Hour</key><integer>10</integer><key>Minute</key><integer>0</integer></dict>
 <key>StandardOutPath</key><string>/dev/null</string>
 <key>StandardErrorPath</key><string>{CONF}/renovar.err</string>
</dict></plist>
"""
    with open(PLIST, "w") as f:
        f.write(plist)
    uid = os.getuid()
    subprocess.run(["launchctl", "bootout", f"gui/{uid}/{ETIQUETA}"], capture_output=True)
    subprocess.run(["launchctl", "bootstrap", f"gui/{uid}", PLIST], check=True)
    log(f"instalado: renovación diaria a las 10:00 (ahora le quedan {h:.0f} h)")


def quitar():
    subprocess.run(["launchctl", "bootout", f"gui/{os.getuid()}/{ETIQUETA}"], capture_output=True)
    for f in (PLIST, COPIA):
        if os.path.exists(f):
            os.remove(f)
    log("renovación automática quitada")


if __name__ == "__main__":
    a = sys.argv[1:]
    if "--instalar" in a:
        instalar()
    elif "--quitar" in a:
        quitar()
    elif "--estado" in a:
        renovar(solo_estado=True)
    else:
        renovar()

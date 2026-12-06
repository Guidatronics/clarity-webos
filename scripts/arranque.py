#!/usr/bin/env python3
"""Abre Clarity cada vez que prendes la TV (LG no deja elegir la app de arranque).

  python3 scripts/arranque.py --instalar   # corre solo en la Mac, siempre
  python3 scripts/arranque.py --quitar
  python3 scripts/arranque.py              # en primer plano, para probar

La Mac escucha el estado de encendido de la TV por su canal de control (SSAP).
Al pasar de apagada a encendida espera 3 s y abre Clarity, salvo que lo que
la encendió fuera un aparato HDMI (por ejemplo el control del Fire TV): eso se
nota porque la TV cambia sola a una entrada HDMI distinta de la que tenía al apagarse.
"""
import json
import os
import shutil
import subprocess
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tv  # noqa: E402

APP = "com.guidatronics.clarity"
CONF = os.path.expanduser("~/.config/clarity")
REGISTRO = os.path.join(CONF, "arranque.log")
ETIQUETA = "com.guidatronics.clarity.arranque"
PLIST = os.path.expanduser(f"~/Library/LaunchAgents/{ETIQUETA}.plist")
ENCENDIDA = ("Active", "Screen Saver")
APAGADA = ("Active Standby", "Suspend", "Power Off", "Screen Off Standby")
ESPERA = 3


def log(texto):
    linea = time.strftime("%Y-%m-%d %H:%M:%S ") + texto
    print(linea, flush=True)
    os.makedirs(CONF, mode=0o700, exist_ok=True)
    with open(REGISTRO, "a") as f:
        f.write(linea + "\n")
    if os.path.getsize(REGISTRO) > 200_000:
        with open(REGISTRO) as f:
            resto = f.readlines()[-500:]
        with open(REGISTRO, "w") as f:
            f.writelines(resto)


class Vigilante:
    def __init__(self, ip):
        self.ip = ip
        self.estado = None          # último estado de encendido conocido
        self.app = None             # app en pantalla ahora
        self.app_al_apagar = None   # app que había cuando se apagó
        self.perdida = None         # desde cuándo no hay conexión con la TV
        self.n = 0

    def _sub(self, ws, rid, uri):
        ws.enviar({"id": rid, "type": "subscribe", "uri": uri})

    def _req(self, ws, uri, payload=None):
        self.n += 1
        m = {"id": f"r{self.n}", "type": "request", "uri": uri}
        if payload is not None:
            m["payload"] = payload
        ws.enviar(m)

    def encendio(self, ws):
        """La TV acaba de prenderse: decidir si se abre Clarity."""
        fin = time.time() + ESPERA
        while time.time() < fin:            # seguir leyendo cambios de app mientras tanto
            try:
                self.atender(ws.recibir(timeout=max(0.2, fin - time.time())), ws, decidir=False)
            except TimeoutError:
                break
            except OSError as e:
                if "timed out" in str(e):
                    break
                raise
        ahora, antes = self.app or "", self.app_al_apagar or ""
        if ahora == APP:
            log("encendida: ya está en Clarity")
        elif ahora.startswith("com.webos.app.hdmi") and ahora != antes:
            log(f"encendida por un aparato HDMI ({ahora}): no se toca")
        else:
            self._req(ws, "ssap://system.launcher/launch", {"id": APP})
            log(f"encendida (estaba en {ahora or '?'}): abro Clarity")

    def atender(self, m, ws, decidir=True):
        p = m.get("payload") or {}
        if m.get("id") == "fg" and p.get("appId") is not None:
            self.app = p.get("appId") or None
        elif m.get("id") == "pw" and p.get("state"):
            nuevo, previo = p["state"], self.estado
            if nuevo != previo:
                log(f"estado: {previo} → {nuevo}")
            if nuevo in APAGADA and previo in ENCENDIDA:
                self.app_al_apagar = self.app
            self.estado = nuevo
            if decidir and nuevo == "Active" and previo in APAGADA:
                self.encendio(ws)

    def sesion(self):
        ws = tv.conectar(self.ip, espera_aviso=20)
        sin_tv = time.time() - self.perdida if self.perdida else 0
        self.perdida = None
        if sin_tv > 20:                     # estuvo inalcanzable: cuenta como apagada
            self.estado = "Power Off"
        log(f"conectado a la TV ({self.ip})" + (f" tras {sin_tv:.0f} s sin respuesta" if sin_tv else ""))
        self._sub(ws, "fg", "ssap://com.webos.applicationManager/getForegroundAppInfo")
        self._sub(ws, "pw", "ssap://com.webos.service.tvpower/power/getPowerState")
        while True:
            try:
                m = ws.recibir(timeout=45)
            except (TimeoutError, OSError) as e:
                if isinstance(e, TimeoutError) or "timed out" in str(e):
                    self._req(ws, "ssap://com.webos.service.tvpower/power/getPowerState")  # ¿sigue viva?
                    m = ws.recibir(timeout=10)
                else:
                    raise
            self.atender(m, ws)

    def correr(self):
        while True:
            try:
                self.sesion()
            except Exception as e:
                if self.perdida is None:
                    self.perdida = time.time()
                    if self.estado in ENCENDIDA:      # se fue sin avisar: apagada
                        self.app_al_apagar = self.app
                    log(f"sin conexión con la TV: {e}")
                time.sleep(4)


def instalar(ip):
    dest = CONF
    os.makedirs(dest, mode=0o700, exist_ok=True)
    aqui = os.path.dirname(os.path.abspath(__file__))
    for f in ("arranque.py", "tv.py"):          # launchd no puede leer ~/Desktop
        shutil.copy(os.path.join(aqui, f), os.path.join(dest, f))
        os.chmod(os.path.join(dest, f), 0o700)
    plist = f"""<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
 <key>Label</key><string>{ETIQUETA}</string>
 <key>ProgramArguments</key><array><string>/usr/bin/python3</string><string>{dest}/arranque.py</string><string>--ip</string><string>{ip}</string></array>
 <key>RunAtLoad</key><true/>
 <key>KeepAlive</key><true/>
 <key>ThrottleInterval</key><integer>30</integer>
 <key>StandardOutPath</key><string>/dev/null</string>
 <key>StandardErrorPath</key><string>{dest}/arranque.err</string>
</dict></plist>
"""
    with open(PLIST, "w") as f:
        f.write(plist)
    uid = os.getuid()
    subprocess.run(["launchctl", "bootout", f"gui/{uid}/{ETIQUETA}"], capture_output=True)
    subprocess.run(["launchctl", "bootstrap", f"gui/{uid}", PLIST], check=True)
    log("instalado: Clarity se abrirá al prender la TV")


def quitar():
    subprocess.run(["launchctl", "bootout", f"gui/{os.getuid()}/{ETIQUETA}"], capture_output=True)
    for f in (PLIST, os.path.join(CONF, "arranque.py")):
        if os.path.exists(f):
            os.remove(f)
    log("quitado: la TV vuelve a arrancar donde se quedó")


if __name__ == "__main__":
    ip = tv.ip_tv() if "--ip" in sys.argv or os.path.exists(os.path.join(tv.RAIZ, ".tv-ip")) else None
    if "--quitar" in sys.argv:
        quitar()
    elif "--instalar" in sys.argv:
        instalar(ip)
    else:
        if not ip:
            sys.exit("Falta la IP: arranque.py --ip 192.168.x.x")
        Vigilante(ip).correr()

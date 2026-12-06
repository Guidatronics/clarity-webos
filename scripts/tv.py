#!/usr/bin/env python3
"""Control de la TV LG desde la Mac por su API de control remoto (SSAP), sin librerías.

  python3 scripts/tv.py registrar             # empareja (aceptar aviso en la TV)
  python3 scripts/tv.py aviso "texto"         # mensaje en la TV
  python3 scripts/tv.py abrir ID [JSON]       # abre una app, con parámetros opcionales
  python3 scripts/tv.py app                   # qué app está en pantalla
  python3 scripts/tv.py apps                  # lista de apps instaladas
  python3 scripts/tv.py captura [ARCHIVO]     # foto de la pantalla (JPG)
  python3 scripts/tv.py boton NOMBRE [...]    # HOME, BACK, UP, DOWN, LEFT, RIGHT, ENTER, EXIT, MENU...
  python3 scripts/tv.py control               # control remoto con el teclado de la Mac
  python3 scripts/tv.py pedir URI [JSON]      # cualquier petición ssap://

La llave de emparejamiento se guarda en ~/.config/clarity/ssap.json (solo tuya).
"""
import base64
import json
import os
import socket
import ssl
import struct
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONF = os.path.expanduser("~/.config/clarity")
LLAVE = os.path.join(CONF, "ssap.json")
PERMISOS = ["LAUNCH", "LAUNCH_WEBAPP", "APP_TO_APP", "CONTROL_AUDIO", "CONTROL_DISPLAY",
            "CONTROL_INPUT_TEXT", "CONTROL_POWER", "READ_INSTALLED_APPS", "READ_RUNNING_APPS",
            "READ_CURRENT_CHANNEL", "READ_INPUT_DEVICE_LIST", "READ_TV_CURRENT_TIME",
            "READ_APP_STATUS", "WRITE_NOTIFICATION_TOAST", "READ_NOTIFICATIONS",
            "CONTROL_MOUSE_AND_KEYBOARD", "CONTROL_INPUT_JOYSTICK", "CONTROL_INPUT_TV",
            "CONTROL_INPUT_MEDIA_PLAYBACK", "CONTROL_TV_SCREEN", "READ_SETTINGS"]


def ip_tv():
    if len(sys.argv) > 2 and sys.argv[1] == "--ip":
        ip = sys.argv[2]; del sys.argv[1:3]; return ip
    f = os.path.join(RAIZ, ".tv-ip")
    if os.path.exists(f):
        return open(f).read().strip()
    sys.exit("Falta la IP: python3 scripts/tv.py --ip 192.168.x.x ...")


class WS:
    """Cliente WebSocket mínimo (texto), suficiente para SSAP."""

    def __init__(self, ip, ruta="/", destinos=((3001, True), (3000, False))):
        ultimo = None
        for puerto, seguro in destinos:
            try:
                s = socket.create_connection((ip, puerto), timeout=8)
                if seguro:
                    ctx = ssl.create_default_context()
                    ctx.check_hostname = False
                    ctx.verify_mode = ssl.CERT_NONE   # la TV usa un certificado propio
                    s = ctx.wrap_socket(s, server_hostname=ip)
                clave = base64.b64encode(os.urandom(16)).decode()
                s.sendall((f"GET {ruta} HTTP/1.1\r\nHost: {ip}:{puerto}\r\nUpgrade: websocket\r\n"
                           f"Connection: Upgrade\r\nSec-WebSocket-Key: {clave}\r\n"
                           f"Sec-WebSocket-Version: 13\r\n\r\n").encode())
                cab = b""
                while b"\r\n\r\n" not in cab:
                    trozo = s.recv(1024)
                    if not trozo:
                        raise ConnectionError("cerrada durante el saludo")
                    cab += trozo
                if b" 101 " not in cab.split(b"\r\n")[0]:
                    raise ConnectionError(cab.split(b"\r\n")[0].decode(errors="ignore"))
                self.s, self.resto, self.puerto = s, cab.split(b"\r\n\r\n", 1)[1], puerto
                return
            except Exception as e:
                ultimo = e
        raise ConnectionError(f"No se pudo conectar con la TV en {ip}: {ultimo}")

    def enviar(self, obj):
        datos = obj.encode() if isinstance(obj, str) else json.dumps(obj).encode()
        n = len(datos)
        cab = bytearray([0x81])
        if n < 126:
            cab.append(0x80 | n)
        elif n < 65536:
            cab.append(0x80 | 126); cab += struct.pack(">H", n)
        else:
            cab.append(0x80 | 127); cab += struct.pack(">Q", n)
        masc = os.urandom(4)
        self.s.sendall(bytes(cab) + masc + bytes(b ^ masc[i % 4] for i, b in enumerate(datos)))

    def _leer(self, n):
        while len(self.resto) < n:
            t = self.s.recv(65536)
            if not t:
                raise ConnectionError("la TV cerró la conexión")
            self.resto += t
        b, self.resto = self.resto[:n], self.resto[n:]
        return b

    def recibir(self, timeout=30):
        self.s.settimeout(timeout)
        mensaje = b""
        while True:
            b1, b2 = self._leer(2)
            op, n = b1 & 0x0F, b2 & 0x7F
            if n == 126:
                n = struct.unpack(">H", self._leer(2))[0]
            elif n == 127:
                n = struct.unpack(">Q", self._leer(8))[0]
            masc = self._leer(4) if b2 & 0x80 else None
            datos = self._leer(n)
            if masc:
                datos = bytes(b ^ masc[i % 4] for i, b in enumerate(datos))
            if op == 0x9:      # ping → pong
                self.s.sendall(bytes([0x8A, 0x80 | len(datos)]) + b"\0\0\0\0" + datos)
                continue
            if op == 0x8:
                raise ConnectionError("la TV cerró la conexión")
            mensaje += datos
            if b1 & 0x80:
                return json.loads(mensaje.decode())


def conectar(ip, espera_aviso=60):
    ws = WS(ip)
    guardado = {}
    if os.path.exists(LLAVE):
        guardado = json.load(open(LLAVE))
    carga = {"forcePairing": False, "pairingType": "PROMPT",
             "manifest": {"manifestVersion": 1, "appVersion": "1.0", "permissions": PERMISOS}}
    if guardado.get(ip):
        carga["client-key"] = guardado[ip]
    ws.enviar({"id": "registro", "type": "register", "payload": carga})
    while True:
        m = ws.recibir(timeout=espera_aviso)
        if m.get("id") != "registro":
            continue
        if m.get("type") == "response" and m.get("payload", {}).get("pairingType") == "PROMPT":
            print(">> Acepta el aviso que acaba de salir en la TV (tienes 60 segundos)...", flush=True)
            continue
        if m.get("type") == "registered":
            guardado[ip] = m["payload"]["client-key"]
            os.makedirs(CONF, mode=0o700, exist_ok=True)
            fd = os.open(LLAVE, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            with os.fdopen(fd, "w") as f:
                json.dump(guardado, f)
            return ws
        raise ConnectionError(f"La TV rechazó el emparejamiento: {m.get('error') or m}")


_n = 0
def pedir(ws, uri, payload=None):
    global _n
    _n += 1
    rid = f"p{_n}"
    msg = {"id": rid, "type": "request", "uri": uri}
    if payload is not None:
        msg["payload"] = payload
    ws.enviar(msg)
    while True:
        m = ws.recibir()
        if m.get("id") == rid:
            return m


def abrir_puntero(ip, ws):
    """Canal de botones del control (el mismo que usa la app LG ThinQ)."""
    from urllib.parse import urlparse
    r = pedir(ws, "ssap://com.webos.service.networkinput/getPointerInputSocket")
    url = r.get("payload", {}).get("socketPath")
    if not url:
        sys.exit(f"La TV no dio el canal de botones: {r}")
    u = urlparse(url)
    return WS(u.hostname, u.path + (("?" + u.query) if u.query else ""),
              ((u.port or (3001 if u.scheme == "wss" else 3000), u.scheme == "wss"),))


def control_teclado(ptr):
    import termios, tty
    teclas = {"\x1b[A": "UP", "\x1b[B": "DOWN", "\x1b[C": "RIGHT", "\x1b[D": "LEFT",
              "\r": "ENTER", "\x7f": "BACK", "h": "HOME", "m": "MENU", "+": "VOLUMEUP",
              "-": "VOLUMEDOWN", "x": "EXIT", "s": "MUTE"}
    print("Control remoto: flechas, Enter=OK, Borrar=Atrás, h=Home, m=Menú, +/- volumen, s=silencio, q=salir")
    fd = sys.stdin.fileno(); viejo = termios.tcgetattr(fd)
    try:
        tty.setraw(fd)
        while True:
            c = os.read(fd, 3).decode(errors="ignore")
            if c in ("q", "\x03"):
                break
            if c in teclas:
                ptr.enviar(f"type:button\nname:{teclas[c]}\n\n")
    finally:
        termios.tcsetattr(fd, termios.TCSADRAIN, viejo)
    print("\r\nControl cerrado.")


def main():
    ip = ip_tv()
    if len(sys.argv) < 2:
        print(__doc__); return
    cmd, args = sys.argv[1], sys.argv[2:]
    ws = conectar(ip)
    print(f"Conectado a la TV {ip} (puerto {ws.puerto})")
    if cmd == "registrar":
        r = pedir(ws, "ssap://system.notifications/createToast", {"message": "Mac conectada a la TV"})
    elif cmd == "aviso":
        r = pedir(ws, "ssap://system.notifications/createToast", {"message": " ".join(args)})
    elif cmd == "abrir":
        p = {"id": args[0]}
        if len(args) > 1:
            p["params"] = json.loads(args[1])
        r = pedir(ws, "ssap://system.launcher/launch", p)
    elif cmd == "app":
        r = pedir(ws, "ssap://com.webos.applicationManager/getForegroundAppInfo")
    elif cmd == "apps":
        r = pedir(ws, "ssap://com.webos.applicationManager/listLaunchPoints")
        for lp in r.get("payload", {}).get("launchPoints", []):
            print(f"  {lp.get('id'):45} {lp.get('title')}")
        return
    elif cmd == "captura":
        import ssl as _ssl, urllib.request
        u = pedir(ws, "ssap://tv/executeOneShot", {})["payload"]["imageUri"]
        ctx = _ssl.create_default_context(); ctx.check_hostname = False; ctx.verify_mode = _ssl.CERT_NONE
        destino = args[0] if args else "captura-tv.jpg"
        with urllib.request.urlopen(u, context=ctx, timeout=10) as r, open(destino, "wb") as f:
            f.write(r.read())
        print(f"Captura guardada en {destino}")
        return
    elif cmd in ("boton", "control"):
        ptr = abrir_puntero(ip, ws)
        if cmd == "boton":
            import time
            for b in args:
                ptr.enviar(f"type:button\nname:{b.upper()}\n\n")
                time.sleep(0.35)
            print("Enviado:", " ".join(a.upper() for a in args))
        else:
            control_teclado(ptr)
        return
    elif cmd == "pedir":
        r = pedir(ws, args[0], json.loads(args[1]) if len(args) > 1 else None)
    else:
        sys.exit(f"Comando desconocido: {cmd}")
    print(json.dumps(r.get("payload", r), ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()

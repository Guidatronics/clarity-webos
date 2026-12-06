#!/usr/bin/env python3
"""Visor de la TV en el navegador de la Mac: pantalla casi en vivo (~5 imágenes/s)
y control remoto. Sin librerías.

  python3 scripts/visor.py        →  abre http://localhost:8766

Las apps con protección de contenido (Netflix, Disney+, HDMI...) se ven en negro:
la TV no permite capturarlas.
"""
import os
import socket
import ssl
import sys
import threading
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tv  # noqa: E402

PUERTO = 8766
BOTONES = {"UP", "DOWN", "LEFT", "RIGHT", "ENTER", "BACK", "HOME", "MENU", "EXIT",
           "VOLUMEUP", "VOLUMEDOWN", "MUTE", "PLAY", "PAUSE", "REWIND", "FASTFORWARD",
           "CHANNELUP", "CHANNELDOWN", "INFO", "RED", "GREEN", "YELLOW", "BLUE",
           "0", "1", "2", "3", "4", "5", "6", "7", "8", "9"}
CTX = ssl.create_default_context()
CTX.check_hostname = False
CTX.verify_mode = ssl.CERT_NONE


class TV:
    def __init__(self, ip):
        self.ip = ip
        self.lock_cap = threading.Lock()
        self.lock_btn = threading.Lock()
        self.ws = self.ptr = None
        self.ultimo_btn = 0

    def _ws(self):
        if self.ws is None:
            self.ws = tv.conectar(self.ip)
        return self.ws

    def captura(self):
        with self.lock_cap:
            for intento in (1, 2):
                try:
                    r = tv.pedir(self._ws(), "ssap://tv/executeOneShot", {})
                    u = r["payload"]["imageUri"]
                    with urllib.request.urlopen(u, context=CTX, timeout=8) as f:
                        return f.read()
                except Exception:
                    self.ws = None          # reconectar una vez
                    if intento == 2:
                        raise

    def _puntero_vivo(self):
        """La TV cierra el canal de botones si pasa un rato sin uso, sin avisar:
        se renueva si lleva más de 10 s quieto o si el socket ya está cerrado."""
        import select, time
        p = self.ptr
        if p is None or time.time() - self.ultimo_btn > 10:
            return False
        try:
            listo, _, _ = select.select([p.s], [], [], 0)
            if listo and not p.s.recv(1, socket.MSG_PEEK):
                return False
        except Exception:
            return False
        return True

    def boton(self, nombre):
        import time
        with self.lock_btn:
            for intento in (1, 2):
                try:
                    if not self._puntero_vivo():
                        try:
                            self.ptr and self.ptr.s.close()
                        except Exception:
                            pass
                        with self.lock_cap:
                            self.ptr = tv.abrir_puntero(self.ip, self._ws())
                    self.ptr.enviar(f"type:button\nname:{nombre}\n\n")
                    self.ultimo_btn = time.time()
                    return
                except Exception:
                    self.ptr = None
                    if intento == 2:
                        raise


PAGINA = r"""<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>TV</title>
<style>
 *{box-sizing:border-box;margin:0}
 body{background:#0b0d10;color:#c3c8cf;font:14px -apple-system,Helvetica,Arial,sans-serif;
      display:flex;flex-direction:column;align-items:center;gap:14px;padding:14px;min-height:100vh}
 #pantalla{width:min(100%,calc((100vh - 230px) * 16 / 9));aspect-ratio:16/9;background:#000;
      border-radius:10px;border:1px solid #23272e;display:block;object-fit:contain}
 .fila{display:flex;gap:18px;align-items:center;flex-wrap:wrap;justify-content:center}
 .pad{display:grid;grid-template-columns:repeat(3,46px);grid-template-rows:repeat(3,46px);gap:6px}
 button{background:#1d2127;color:#eef0f3;border:1px solid #2a2f37;border-radius:10px;
      font:inherit;cursor:pointer;min-width:46px;height:46px;padding:0 12px}
 button:hover{border-color:#f5933a} button:active{background:#f5933a;color:#16110b}
 .ok{background:#f5933a;color:#16110b;font-weight:600;border-color:#f5933a}
 .grupo{display:flex;flex-direction:column;gap:6px}
 #estado{font-size:12px;color:#6f7782}
 kbd{background:#1d2127;border-radius:4px;padding:1px 5px;font-size:11px}
</style></head><body>
<img id="pantalla" alt="Pantalla de la TV">
<div class="fila">
 <div class="grupo"><button data-b="HOME">Home</button><button data-b="BACK">Atrás</button><button data-b="MENU">Menú</button></div>
 <div class="pad">
  <span></span><button data-b="UP">▲</button><span></span>
  <button data-b="LEFT">◀</button><button class="ok" data-b="ENTER">OK</button><button data-b="RIGHT">▶</button>
  <span></span><button data-b="DOWN">▼</button><span></span>
 </div>
 <div class="grupo"><button data-b="VOLUMEUP">Vol +</button><button data-b="VOLUMEDOWN">Vol −</button><button data-b="MUTE">Silencio</button></div>
 <div class="grupo"><button data-b="PLAY">Play</button><button data-b="PAUSE">Pausa</button><button data-b="EXIT">Salir</button></div>
</div>
<div id="estado">Teclado: <kbd>flechas</kbd> <kbd>Enter</kbd> OK · <kbd>Borrar</kbd> Atrás · <kbd>h</kbd> Home · <kbd>+</kbd><kbd>−</kbd> volumen · <kbd>espacio</kbd> pausa/play</div>
<script>
const img=document.getElementById('pantalla'), est=document.getElementById('estado'), txt=est.innerHTML;
let fallos=0, pausado=false;
async function bucle(){
  for(;;){
    if(document.hidden){await new Promise(r=>setTimeout(r,500));continue;}
    try{
      const r=await fetch('/cuadro?'+Date.now()); if(!r.ok) throw 0;
      const u=URL.createObjectURL(await r.blob()); const viejo=img.src; img.src=u;
      if(viejo) setTimeout(()=>URL.revokeObjectURL(viejo),1000);
      if(fallos){fallos=0; est.innerHTML=txt;}
    }catch(e){ fallos++; est.textContent='Sin conexión con la TV, reintentando…'; await new Promise(r=>setTimeout(r,1500)); }
  }
}
function boton(b){ fetch('/boton?n='+b,{method:'POST'}); }
document.querySelectorAll('[data-b]').forEach(e=>e.onclick=()=>boton(e.dataset.b));
const T={ArrowUp:'UP',ArrowDown:'DOWN',ArrowLeft:'LEFT',ArrowRight:'RIGHT',Enter:'ENTER',Backspace:'BACK',
         Escape:'BACK',h:'HOME',m:'MENU','+':'VOLUMEUP','=':'VOLUMEUP','-':'VOLUMEDOWN',s:'MUTE'};
document.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey) return;
  if(e.key===' '){ pausado=!pausado; boton(pausado?'PAUSE':'PLAY'); e.preventDefault(); return; }
  const b=T[e.key] || (/^[0-9]$/.test(e.key)?e.key:null);
  if(b){ boton(b); e.preventDefault(); }
});
bucle();
</script></body></html>"""


class Manejador(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _resp(self, codigo, tipo, cuerpo):
        self.send_response(codigo)
        self.send_header("Content-Type", tipo)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(cuerpo)))
        self.end_headers()
        self.wfile.write(cuerpo)

    def do_GET(self):
        if self.path == "/" or self.path.startswith("/?"):
            self._resp(200, "text/html; charset=utf-8", PAGINA.encode())
        elif self.path.startswith("/cuadro"):
            try:
                self._resp(200, "image/jpeg", TELE.captura())
            except Exception as e:
                self._resp(502, "text/plain; charset=utf-8", f"TV no disponible: {e}".encode())
        else:
            self._resp(404, "text/plain", b"no")

    def do_POST(self):
        if self.path.startswith("/boton?n="):
            n = self.path.split("=", 1)[1].upper()
            if n not in BOTONES:
                return self._resp(400, "text/plain", b"boton desconocido")
            try:
                TELE.boton(n)
                self._resp(200, "text/plain", b"ok")
            except Exception as e:
                self._resp(502, "text/plain; charset=utf-8", f"TV no disponible: {e}".encode())
        else:
            self._resp(404, "text/plain", b"no")


if __name__ == "__main__":
    import subprocess
    url = f"http://localhost:{PUERTO}"
    TELE = TV(tv.ip_tv())
    try:
        srv = ThreadingHTTPServer(("127.0.0.1", PUERTO), Manejador)   # solo esta Mac
    except OSError:
        try:
            ya = b"Pantalla de la TV" in urllib.request.urlopen(url, timeout=3).read()
        except Exception:
            ya = False
        if ya:
            print(f"El visor ya estaba abierto: {url}")
            subprocess.run(["open", url])
            sys.exit(0)
        sys.exit(f"El puerto {PUERTO} lo está usando otro programa.")
    print(f"Visor de la TV en {url}  (Ctrl-C para cerrar)")
    subprocess.run(["open", url])
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nVisor cerrado.")

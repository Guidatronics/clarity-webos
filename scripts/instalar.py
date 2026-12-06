#!/usr/bin/env python3
"""Instala Clarity en la TV LG (modo desarrollador), solo con lo que trae la Mac:
python3, ssh/scp y openssl. Sin npm ni librerías extra.

Uso:  python3 scripts/instalar.py [IP_DE_LA_TV]

La primera vez pide la frase clave que muestra la app Developer Mode
(con Key Server activado), baja la llave de la TV y la guarda descifrada en
~/.ssh/webos_clarity (solo legible por ti). Después ya no la vuelve a pedir.
"""
import getpass
import json
import os
import shutil
import subprocess
import sys
import urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import empaquetar  # noqa: E402

ARCHIVO_IP = os.path.join(RAIZ, ".tv-ip")
SSH = os.path.expanduser("~/.ssh")
LLAVE = os.path.join(SSH, "webos_clarity")
CONOCIDOS = os.path.join(SSH, "webos_clarity_known_hosts")
DESTINO = "/media/developer/temp/clarity.ipk"


def fallo(msg):
    print(f"\n[!] {msg}")
    sys.exit(1)


def obtener_ip():
    if len(sys.argv) > 1:
        ip = sys.argv[1].strip()
    elif os.path.exists(ARCHIVO_IP):
        ip = open(ARCHIVO_IP).read().strip()
        print(f"[*] Usando la TV guardada: {ip}")
    else:
        ip = input("IP de la TV (la muestra la app Developer Mode): ").strip()
    if not ip:
        fallo("Falta la IP de la TV.")
    with open(ARCHIVO_IP, "w") as f:
        f.write(ip + "\n")
    return ip


def preparar_llave(ip):
    if os.path.exists(LLAVE):
        return
    os.makedirs(SSH, mode=0o700, exist_ok=True)
    print(f"[*] Bajando la llave de la TV (http://{ip}:9991) ...")
    try:
        with urllib.request.urlopen(f"http://{ip}:9991/webos_rsa", timeout=6) as r:
            cifrada = r.read()
    except Exception as e:
        fallo(f"No se pudo bajar la llave ({e}).\n    En la TV: app Developer Mode → activa 'Key Server'.")
    frase = getpass.getpass("Frase clave que muestra la TV (6 caracteres): ").strip()
    tmp = LLAVE + ".cifrada"
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "wb") as f:
        f.write(cifrada)
    antes = os.umask(0o077)   # la llave nace solo legible por ti
    try:
        # la frase va por stdin, no queda en la lista de procesos
        r = subprocess.run(["openssl", "rsa", "-in", tmp, "-out", LLAVE, "-passin", "stdin"],
                           input=(frase + "\n").encode(), capture_output=True)
    finally:
        os.umask(antes)
        os.remove(tmp)
    if r.returncode != 0 or not os.path.exists(LLAVE):
        if os.path.exists(LLAVE):
            os.remove(LLAVE)
        fallo("La frase clave no coincide. Revísala en la TV e inténtalo otra vez.")
    os.chmod(LLAVE, 0o600)
    print("[+] Llave guardada. Ya puedes apagar 'Key Server' en la TV.")


def opciones_ssh():
    return ["-o", "StrictHostKeyChecking=accept-new", "-o", f"UserKnownHostsFile={CONOCIDOS}",
            "-o", "HostKeyAlgorithms=+ssh-rsa", "-o", "PubkeyAcceptedKeyTypes=+ssh-rsa",
            "-o", "ConnectTimeout=8", "-o", "IdentitiesOnly=yes", "-i", LLAVE]


def remoto(ip, comando):
    """Corre un comando en la TV. luna-send-pub solo imprime con terminal (-tt)."""
    base = ["ssh", *opciones_ssh(), "-p", "9922", f"prisoner@{ip}"]
    r = subprocess.run([base[0], "-tt", *base[1:], comando], capture_output=True, text=True)
    if "PTY allocation request failed" in (r.stderr or ""):
        r = subprocess.run([*base, comando], capture_output=True, text=True)
    return r


def con_limite(ip, segundos, comando):
    r = remoto(ip, f"timeout {segundos} {comando}")
    texto = (r.stdout or "") + (r.stderr or "")
    if "can't execute" in texto or "nknown option" in texto or "invalid option" in texto:
        r = remoto(ip, f"timeout -t {segundos} {comando}")   # busybox antiguo
    return r


def main():
    for prog in ("ssh", "scp", "openssl"):
        if not shutil.which(prog):
            fallo(f"Falta '{prog}' en esta computadora.")
    ip = obtener_ip()
    preparar_llave(ip)

    ipk = empaquetar.empaquetar()
    app_id, _ = empaquetar.info()

    print("[*] Copiando a la TV ...")
    r = subprocess.run(["scp", *opciones_ssh(), "-P", "9922", ipk, f"prisoner@{ip}:{DESTINO}"],
                       capture_output=True, text=True)
    if r.returncode != 0:
        msg = (r.stderr or "").strip()
        if "Permission denied" in msg:
            fallo("La TV no aceptó la llave. Borra ~/.ssh/webos_clarity y vuelve a ejecutar con Key Server activado.")
        if "REMOTE HOST IDENTIFICATION HAS CHANGED" in msg:
            fallo(f"La TV en {ip} tiene otra identidad. Si reiniciaste el modo desarrollador, borra {CONOCIDOS} y repite.")
        fallo("No se pudo copiar a la TV. ¿Está encendida, en la misma red y con el modo desarrollador activo?\n    " + msg)

    print("[*] Instalando ...")
    carga = json.dumps({"id": app_id, "ipkUrl": DESTINO, "subscribe": True}, separators=(",", ":"))
    r = con_limite(ip, 60, f"luna-send-pub -n 30 luna://com.webos.appInstallService/dev/install '{carga}'")
    if '"state":"installed"' not in (r.stdout or "").replace(" ", ""):
        print(r.stdout or "(sin salida)")
        print(r.stderr or "")
        fallo("La TV no confirmó la instalación (arriba está su respuesta).")

    remoto(ip, f"rm -f {DESTINO}")
    print("[*] Abriendo Clarity en la TV ...")
    carga = json.dumps({"id": app_id}, separators=(",", ":"))
    remoto(ip, f"luna-send-pub -n 1 luna://com.webos.applicationManager/launch '{carga}'")
    print("\n[+] Listo. Clarity está instalado en la TV.")


if __name__ == "__main__":
    main()

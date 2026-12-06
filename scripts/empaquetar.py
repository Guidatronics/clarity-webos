#!/usr/bin/env python3
"""Empaqueta app/ en un .ipk instalable en LG webOS, sin herramientas de LG.

Un .ipk es un archivo "ar" con debian-binary, control.tar.gz y data.tar.gz;
la app va dentro de /usr/palm/applications/<id>/. Las fechas internas se
ponen a la hora actual (webOS 5 rechaza fechas de 1970).
"""
import io
import json
import os
import sys
import tarfile
import time

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(RAIZ, "app")
DIST = os.path.join(RAIZ, "dist")
IGNORAR = {".DS_Store"}


def info():
    with open(os.path.join(APP, "appinfo.json"), encoding="utf-8") as f:
        d = json.load(f)
    return d["id"], d["version"]


def archivos():
    for raiz, dirs, files in os.walk(APP):
        dirs[:] = sorted(d for d in dirs if not d.startswith("."))
        for f in sorted(files):
            if f in IGNORAR or f.startswith("."):
                continue
            yield os.path.join(raiz, f)


def tgz(entradas, ahora):
    """entradas: lista de (nombre_en_tar, bytes)."""
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz", format=tarfile.GNU_FORMAT) as t:
        carpetas = set()
        for nombre, datos in entradas:
            partes = nombre.strip("./").split("/")[:-1]
            for i in range(1, len(partes) + 1):
                c = "./" + "/".join(partes[:i])
                if c not in carpetas:
                    carpetas.add(c)
                    ti = tarfile.TarInfo(c)
                    ti.type, ti.mode, ti.mtime = tarfile.DIRTYPE, 0o755, ahora
                    t.addfile(ti)
            ti = tarfile.TarInfo(nombre)
            ti.size, ti.mode, ti.mtime = len(datos), 0o644, ahora
            t.addfile(ti, io.BytesIO(datos))
    return buf.getvalue()


def empaquetar():
    app_id, version = info()
    ahora = int(time.time())
    datos, tam = [], 0
    for ruta in archivos():
        rel = os.path.relpath(ruta, APP).replace(os.sep, "/")
        with open(ruta, "rb") as f:
            b = f.read()
        tam += len(b)
        datos.append((f"./usr/palm/applications/{app_id}/{rel}", b))

    control = (
        f"Package: {app_id}\nVersion: {version}\nSection: misc\nPriority: optional\n"
        f"Installed-Size: {tam}\nArchitecture: all\nMaintainer: Casa\n"
        f"Description: Clarity, a clean launcher for LG webOS TVs\n"
    ).encode()

    miembros = [
        ("debian-binary", b"2.0\n"),
        ("control.tar.gz", tgz([("./control", control)], ahora)),
        ("data.tar.gz", tgz(datos, ahora)),
    ]
    os.makedirs(DIST, exist_ok=True)
    salida = os.path.join(DIST, f"{app_id}_{version}_all.ipk")
    with open(salida, "wb") as f:
        f.write(b"!<arch>\n")
        for nombre, b in miembros:
            f.write(f"{nombre:<16}{ahora:<12}{0:<6}{0:<6}{'100644':<8}{len(b):<10}`\n".encode("ascii"))
            f.write(b)
            if len(b) % 2:
                f.write(b"\n")
    print(f"Paquete listo: {salida} ({os.path.getsize(salida) // 1024} KB, {len(datos)} archivos)")
    if os.path.exists(os.path.join(APP, "config.local.js")):
        print("Incluye app/config.local.js (tus ajustes personales): no publiques este paquete.")
    return salida


if __name__ == "__main__":
    empaquetar()
    sys.exit(0)
